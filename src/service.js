/*
 * Wraps the in-browser chemistry engine (Indigo, WebAssembly).
 *  - one call at a time: the engine matches replies by command type, so
 *    overlapping calls of the same type could receive each other's result
 *  - an engine that died is restarted and the call repeated (worker.js)
 *  - MRV accepted everywhere the engine accepts a structure, including
 *    paste and drag-and-drop in the editor window
 *  - reaction roles handled by reaction.js in both directions
 *  - double bonds without a stated geometry stay that way (openbonds.js)
 */
import { StandaloneStructServiceProvider } from 'ketcher-standalone/dist/binaryWasm';
import { ConversionError, as3d, isMrv, isRenumbered, mol3dText, parseMrv, parseV3000, molText, rxnText } from './mrv.js';
import { canSplit, formatRecord, isSdf, joinRecords, parseSdf, splitRecords } from './sdf.js';
import { assignRoles, layOutReaction } from './reaction.js';
import { placeDoubleBonds } from './kekule.js';
import { keepAlive } from './worker.js';
import { hasOpenBonds, hasRingGeometry, isStacked, markOpenBonds, withoutExtras } from './openbonds.js';

const QUEUED = [
  'info', 'convert', 'layout', 'clean', 'aromatize', 'dearomatize', 'calculateCip', 'automap',
  'check', 'calculate', 'getInChIKey', 'generateImageAsBase64', 'toggleExplicitHydrogens',
];
const KET = 'chemical/x-indigo-ket';
const MOL = 'chemical/x-mdl-molfile';
const RXN = 'chemical/x-mdl-rxnfile';
const SDF = 'chemical/x-sdf';
const RDF = 'chemical/x-rdf';
const SMILES = 'chemical/x-daylight-smiles';
const CXSMILES = 'chemical/x-chemaxon-cxsmiles';
/** The engine's usual layout draws large rings as regular polygons, which turns a trans double bond in the ring into cis. The "smart" one does not. */
const KEEP_RINGS = { 'smart-layout': true };
/** Temporary isotope numbers that no real isotope has; three digits are the most the formats allow. */
const TAG = 500;
const TAGS = 499;
const V3000 = { 'molfile-saving-mode': '3000' };
/** Single MOL block with at least one non-zero z coordinate. */
const isMol3d = (s) => {
  if (typeof s !== 'string' || s.includes('$$$$') || s.includes('$RXN') || !/V[23]000/.test(s)) return false;
  const lines = s.split(/\r?\n/);
  if (/V2000\s*$/.test(lines[3] || '')) return lines.slice(4, 4 + Number(lines[3].slice(0, 3))).some((l) => Math.abs(parseFloat(l.slice(20, 30))) > 1e-3);
  return lines.some((l) => /^M {2}V30 \d+ \S+ -?[\d.]+ -?[\d.]+ -?(?!0*\.?0*\s)[\d.]+ /.test(l));
};
const isInchi = (s) => typeof s === 'string' && s.trimStart().startsWith('InChI=');
const isKet = (s) => typeof s === 'string' && s.trimStart().startsWith('{');
/** One line that is not another format: SMILES, CXSMILES, reaction SMILES or SMARTS. CDX in base64 is far longer than its first line suggests, and starts with VjCD. */
export const isLine = (s) => typeof s === 'string' && !/[\r\n]/.test(s.trim()) && !/^\s*([<{$]|InChI=|VjCD)/.test(s);
const isRxn = (s) => typeof s === 'string' && s.trimStart().startsWith('$RXN');

/** The engine writes "either" on a double bond as 4 in V2000; the format says 3, and 4 is for wavy single bonds. */
const fixEither = (text) => text.replace(/^([ \d]{6} {2}2) {2}4(?=(?: {2}0)* *\r?$)/gm, '$1  3');

/** The engine lists every format it tried; the first message is the relevant one. */
function readable(e) {
  const text = e?.message || String(e);
  const first = /see the error messages: '([^']+)'/.exec(text);
  return first ? new Error(first[1].replace(/^molecule auto loader: /, ''), { cause: e }) : e instanceof Error ? e : new Error(text);
}

/** MOL file whose atoms all sit in one point. The editor would take V2000 for a drawing. */
const isUnplacedMol = (s) => {
  if (typeof s !== 'string' || s.includes('$$$$') || s.includes('$RXN') || !/V[23]000/.test(s)) return false;
  const lines = s.split(/\r?\n/);
  const places = /V2000\s*$/.test(lines[3] || '')
    ? lines.slice(4, 4 + Number(lines[3].slice(0, 3))).map((l) => l.slice(0, 30))
    : [...s.matchAll(/^M {2}V30 \d+ \S+ (-?[\d.]+ -?[\d.]+ -?[\d.]+) \d/gm)].map((m) => m[1]);
  return places.length > 1 && new Set(places).size === 1;
};
/** The engine lays these out by itself, without saying so. */
const isUnplacedCml = (s) => typeof s === 'string' && /<(cml|molecule)\b/.test(s) && /<atom\b/.test(s) && !/\bx[23]\s*=|<coordinate/.test(s) && !isMrv(s);

/**
 * The engine writes atom map numbers into the SMILES of a reaction, but leaves
 * them out for a molecule. So the atoms are marked, to put the numbers in afterwards.
 */
function tagMapped(text) {
  const none = { ket: text, maps: [] };
  if (!text.includes('"mapping"') || text.includes('"arrow"')) return none;
  const ket = JSON.parse(text);
  const maps = [];
  for (const mol of Object.values(ket)) {
    if (mol?.type !== 'molecule') continue;
    for (const a of mol.atoms) {
      if (!a.mapping || a.type || !/^[A-Z][a-z]?$/.test(a.label) || /^[AQXMRGL]$/.test(a.label)) continue;
      maps.push({ map: a.mapping, isotope: a.isotope });
      a.isotope = TAG + maps.length - 1;
    }
  }
  return maps.length > TAGS ? none : { ket: JSON.stringify(ket), maps };
}

/**
 * KET for writing as MOL, RXN, SDF or MRV: rings such as pyrrole, where the
 * hydrogen would be lost, get single and double bonds. Others stay as drawn.
 */
export function stateHydrogens(text) {
  if (!/"type":\s*4\b/.test(text)) return { text, stated: true };
  const ket = JSON.parse(text);
  const before = JSON.stringify(ket);
  const stated = placeDoubleBonds(ket);
  const after = JSON.stringify(ket);
  return { text: stated && after !== before ? after : text, stated };
}

/** Structures that must be read by toKet() instead of the engine directly. */
export const needsOwnReader = (s) => isMrv(s) || isRxn(s) || isSdf(s) || isMol3d(s) || isUnplacedMol(s) || (typeof s === 'string' && isRenumbered(s));

export class ChemicaServiceProvider {
  constructor() {
    this.mode = 'standalone';
    this.inner = new StandaloneStructServiceProvider();
    this.service = null;
    this.raw = {};
    this.lastError = null;
    this.onWarnings = () => {};
    this.tail = Promise.resolve();
  }

  /** Runs fn when no other engine call is in flight. */
  exclusive(fn) {
    const run = this.tail.then(async () => {
      try {
        return await fn();
      } catch (e) {
        this.lastError = readable(e);
        throw this.lastError;
      }
    });
    this.tail = run.catch(() => {});
    return run;
  }

  createStructService(options) {
    const { service, guard } = keepAlive(() => this.inner.createStructService(options));
    for (const name of QUEUED) {
      const raw = guard(service[name].bind(service));
      this.raw[name] = raw;
      service[name] = (data, ...rest) => this.exclusive(() => this.dispatch(name, data, rest));
    }
    this.service = service;
    return service;
  }

  async dispatch(name, data, rest) {
    if (name === 'convert' && [MOL, RXN, SDF, RDF].includes(data?.output_format) && isKet(data.struct)) data = { ...data, struct: stateHydrogens(data.struct).text };
    const struct = data?.struct;
    if (name === 'convert' || name === 'layout') {
      if (data.output_format === KET && needsOwnReader(struct)) return { struct: await this.toKet(struct, rest[0]), format: KET };
      if (data.output_format === KET && typeof struct === 'string' && !isKet(struct)) {
        if (isLine(struct) || isInchi(struct) || isUnplacedCml(struct)) return { struct: await this.layOut(struct, rest[0], data), format: KET };
        const result = await this.raw.convert(data, ...rest);
        // Files without coordinates
        if (isStacked(JSON.parse(result.struct))) return { struct: await this.layOut(struct, rest[0], data), format: KET };
        if (name === 'convert') return result;
      }
      if (name === 'convert' && data.output_format !== KET) {
        const reaction = await this.reactionFromKet(struct);
        if (!reaction && data.output_format === SDF && typeof struct === 'string' && struct.trimStart().startsWith('{'))
          return { struct: await this.toSdf(JSON.parse(struct), rest[0]), format: SDF };
        if (reaction) {
          const text = rxnText(reaction);
          if (data.output_format === RXN && rest[0]?.['molfile-saving-mode'] === '3000') return { struct: text, format: RXN };
          const result = await this.raw.convert({ ...data, struct: text, input_format: undefined }, ...rest);
          return data.output_format === RXN ? { ...result, struct: fixEither(result.struct) } : result;
        }
      }
    }
    if (name === 'convert' && [SMILES, CXSMILES].includes(data.output_format) && isKet(struct)) {
      const { ket, maps } = tagMapped(struct);
      if (maps.length) {
        const result = await this.raw.convert({ ...data, struct: ket }, ...rest);
        return { ...result, struct: result.struct.replace(/\[(\d{3})([^\]]*)\]/g, (all, tag, body) => {
          const m = maps[Number(tag) - TAG];
          return m ? `[${m.isotope || ''}${body}:${m.map}]` : all;
        }) };
      }
    }
    if (name === 'getInChIKey') {
      // Refuses a wavy bond drawn from an atom that is not a stereocenter; the conversion does not.
      return this.raw[name](data, ...rest).catch(async (e) => {
        if (typeof data !== 'string' || !/query molecule/.test(e?.message || e)) throw e;
        return (await this.raw.convert({ struct: data, output_format: 'chemical/x-inchi-key' })).struct;
      });
    }
    if ((name === 'layout' || name === 'clean') && isKet(struct) && hasRingGeometry(JSON.parse(struct))) rest = [{ ...rest[0], ...KEEP_RINGS }, ...rest.slice(1)];
    const result = await this.raw[name](data, ...rest);
    if (name === 'dearomatize' && data.output_format === KET) {
      const ket = JSON.parse(result.struct);
      placeDoubleBonds(ket, true); // what the engine left aromatic
      return { ...result, struct: JSON.stringify(ket) };
    }
    if (name === 'convert' && [MOL, RXN, RDF].includes(data.output_format)) return { ...result, struct: fixEither(result.struct) };
    return result;
  }

  /** Structure without coordinates -> KET with a layout that adds no stereochemistry of its own. */
  async layOut(source, options, data = {}) {
    const plain = (format) => ({ ...data, struct: source, output_format: format });
    let smiles = null;
    if (isInchi(source)) {
      source = (await this.raw.convert(plain(SMILES), options)).struct;
      smiles = source;
    } else if (isLine(source)) smiles = source;
    const layout = async (extra) => {
      const result = JSON.parse((await this.raw.layout(plain(KET), { ...options, ...extra })).struct);
      return [result, markOpenBonds(result, smiles)];
    };
    let [ket, sure] = await layout();
    if (hasRingGeometry(ket)) [ket, sure] = await layout(KEEP_RINGS);
    if (!sure) this.onWarnings(['Check the double bonds: some may be drawn as cis or trans although the source does not say which.']);
    return JSON.stringify(ket);
  }

  /** KET -> SDF, one record per molecule entry, not per disconnected part. */
  async toSdf(ket, options) {
    let out = '';
    for (const r of splitRecords(ket)) {
      const mol = (await this.raw.convert({ struct: JSON.stringify(r.ket), output_format: MOL }, options)).struct;
      out += formatRecord(fixEither(mol), r.properties);
    }
    return out;
  }

  async readSdf(source, options) {
    const records = parseSdf(source);
    const kets = [];
    for (const { mol } of records)
      kets.push(JSON.parse(needsOwnReader(mol) ? await this.toKet(mol, options) : (await this.raw.convert({ struct: mol, output_format: KET }, options)).struct));
    // R-group files carry numbered cross references that cannot be merged.
    if (kets.length > 1 && !kets.every(canSplit)) return (await this.raw.convert({ struct: source, output_format: KET }, options)).struct;
    return JSON.stringify(canSplit(kets[0]) ? joinRecords(kets, records) : kets[0]);
  }

  /** MRV, RXN, SDF or 3D MOL text -> KET, the editor's own format. */
  async toKet(source, options) {
    if (isSdf(source)) return this.readSdf(source, options);
    let parsed;
    if (isMrv(source)) {
      parsed = parseMrv(source);
      this.onWarnings(parsed.warnings);
    } else if (!isRxn(source)) {
      const v3 = /V3000/.test(source) ? source : (await this.raw.convert({ struct: source, output_format: MOL }, V3000)).struct;
      parsed = parseV3000(v3);
    } else {
      const v3 = /V3000/.test(source.split('\n', 1)[0]) ? source : (await this.raw.convert({ struct: source, output_format: RXN }, V3000)).struct;
      parsed = parseV3000(v3);
    }
    const graphs = parsed.graph ? [parsed.graph] : [...parsed.reaction.reactants, ...parsed.reaction.agents, ...parsed.reaction.products];
    const atoms = graphs.flatMap((g) => g.atoms);
    if (parsed.graph) {
      const solid = as3d(parsed.graph);
      if (solid) {
        // Coordination and hydrogen bonds have no place in SMILES, so such a structure
        // cannot be redrawn flat. It is kept as it is and shown as a projection.
        if (solid.bonds.some((b) => b.type > 8)) {
          this.onWarnings(['The 3D structure has coordination or hydrogen bonds, so it is shown as a projection of its 3D coordinates instead of being redrawn flat.']);
          return (await this.raw.convert({ struct: molText(solid), output_format: KET }, options)).struct;
        }
        // SMILES states 3D stereo explicitly, and laying it out draws the matching wedges.
        if (solid.sgroups.length) this.onWarnings(['S-groups were not kept when flattening the 3D structure.']);
        return JSON.stringify(await this.flatten(solid, options));
      }
      const noDrawing = atoms.length > 1 && (atoms.some((a) => !a.placed) || atoms.every((a) => a.x === atoms[0].x && a.y === atoms[0].y));
      const struct = molText(parsed.graph);
      if (!noDrawing) return (await this.raw.convert({ struct, output_format: KET }, options)).struct;
      const ket = await this.layOut(struct, options);
      if (parsed.graph.bonds.some((b) => b.cisTrans) && hasOpenBonds(JSON.parse(ket)))
        throw new ConversionError('MRV: cis/trans bonds cannot be read from a file without coordinates');
      return ket;
    }
    if (atoms.some((a) => !a.placed) || (atoms.length > 1 && atoms.every((a) => a.x === atoms[0].x && a.y === atoms[0].y)))
      return this.layOut(rxnText(parsed.reaction), options);
    const { graph, arrow, pluses } = layOutReaction(parsed.reaction);
    const ket = JSON.parse((await this.raw.convert({ struct: molText(graph), output_format: KET }, options)).struct);
    ket.root.nodes.push(
      { type: 'arrow', data: { mode: 'open-angle', pos: arrow.map(({ x, y }) => ({ x, y, z: 0 })) } },
      ...pluses.map(({ x, y }) => ({ type: 'plus', location: [x, y, 0], prop: {} })),
    );
    return JSON.stringify(ket);
  }

  /**
   * 3D graph -> 2D KET. The way there is SMILES, which has no room for AND/OR
   * groups, so their atoms travel marked with an otherwise impossible isotope.
   */
  async flatten(graph, options) {
    const smilesOf = async (tag) => {
      const atoms = graph.atoms.map((a, i) => (tag(i) ? { ...a, props: { ...a.props, MASS: TAG + i } } : a));
      return withoutExtras((await this.raw.convert({ struct: mol3dText({ ...graph, atoms }), output_format: SMILES }, options)).struct);
    };
    const plain = await smilesOf(() => false);
    const grouped = graph.atoms.filter((a) => /^(RAC|REL)/.test(a.stereoGroup || ''));
    const mapped = graph.atoms.some((a) => a.map);
    if (!grouped.length && !mapped) return JSON.parse(await this.layOut(plain, options));

    // The SMILES has the atoms in another order. A number on every atom says which is which.
    const failed = () => {
      if (grouped.length) throw new ConversionError('The AND/OR stereo groups of this 3D structure cannot be kept');
      this.onWarnings(['The atom map numbers of this 3D structure could not be kept.']);
      return this.layOut(plain, options).then(JSON.parse);
    };
    if (graph.atoms.length > TAGS) return failed();
    const tagged = await smilesOf(() => true);
    // Two equal substituents are no longer equal once they are numbered, which looks like a stereocenter.
    const real = new Set();
    for (const [, tag] of tagged.matchAll(/\[(\d+)[^\]]*@[^\]]*\]/g)) {
      const only = Number(tag) - TAG;
      if (/\[\d{3}[^\]]*@/.test(await smilesOf((i) => i === only))) real.add(only);
    }
    const numbered = tagged.replace(/\[(\d+)([^\]]*)\]/g, (_, tag, rest) => {
      const i = Number(tag) - TAG;
      const mass = Number(graph.atoms[i]?.props.MASS || 0);
      return `[${mass || ''}${real.has(i) ? rest : rest.replace(/@+/, '')}:${i + 1}]`;
    });
    const ket = JSON.parse(await this.layOut(numbered, options));
    const atoms = Object.entries(ket).filter(([k]) => /^mol\d+$/.test(k)).flatMap(([, m]) => m.atoms || []);
    let kept = 0;
    for (const a of atoms) {
      const source = graph.atoms[a.mapping - 1];
      if (!source || source.label !== a.label.replace(/^[DT]$/, 'H')) return failed();
      if (source.map) a.mapping = source.map;
      else delete a.mapping;
      const group = /^(RAC|REL)(\d*)$/.exec(source.stereoGroup || '');
      if (!group) continue;
      if (!a.stereoLabel) return failed();
      a.stereoLabel = `${group[1] === 'RAC' ? '&' : 'or'}${group[2] || 1}`;
      kept += 1;
    }
    // Numbering must not have created or removed a stereocenter.
    const centers = (plain.match(/\[[^\]]*@[^\]]*\]/g) || []).length;
    if (atoms.length !== graph.atoms.length || kept !== grouped.length || atoms.filter((a) => a.stereoLabel).length !== centers) return failed();
    return ket;
  }

  /** null when the drawing is not a simple one-arrow reaction */
  async reactionFromKet(source) {
    if (typeof source !== 'string' || !source.includes('"arrow"')) return null;
    let ket;
    try {
      ket = JSON.parse(source);
    } catch {
      return null;
    }
    const nodes = ket.root?.nodes || [];
    const arrows = nodes.filter((n) => n.type === 'arrow');
    if (arrows.length !== 1 || nodes.some((n) => n.type === 'multi-tailed-arrow')) return null;
    const pluses = nodes.filter((n) => n.type === 'plus').map((n) => ({ x: n.location[0], y: n.location[1] }));
    const structures = { ...ket, root: { ...ket.root, nodes: nodes.filter((n) => n.$ref) } };
    const { graph } = structures.root.nodes.length
      ? parseV3000((await this.raw.convert({ struct: JSON.stringify(structures), output_format: MOL }, V3000)).struct)
      : { graph: { atoms: [], bonds: [], sgroups: [], chiral: false } };
    return assignRoles(graph, arrows[0].data.pos, pluses);
  }

  /** Current drawing as { graph } or { reaction }. */
  read(ket) {
    return this.exclusive(async () => {
      ket = stateHydrogens(ket).text;
      const reaction = await this.reactionFromKet(ket);
      if (reaction) return { reaction };
      return parseV3000((await this.raw.convert({ struct: ket, output_format: MOL }, V3000)).struct);
    });
  }
}
