/*
 * Wraps the in-browser chemistry engine (Indigo, WebAssembly).
 *  - one call at a time: the engine matches replies by command type, so
 *    overlapping calls of the same type could receive each other's result
 *  - MRV accepted everywhere the engine accepts a structure, including
 *    paste and drag-and-drop in the editor window
 *  - reaction roles handled by reaction.js in both directions
 */
import { StandaloneStructServiceProvider } from 'ketcher-standalone/dist/binaryWasm';
import { ConversionError, as3d, isMrv, isRenumbered, mol3dText, parseMrv, parseV3000, molText, rxnText } from './mrv.js';
import { canSplit, formatRecord, isSdf, joinRecords, parseSdf, splitRecords } from './sdf.js';
import { assignRoles, layOutReaction } from './reaction.js';

const QUEUED = [
  'info', 'convert', 'layout', 'clean', 'aromatize', 'dearomatize', 'calculateCip', 'automap',
  'check', 'calculate', 'getInChIKey', 'generateImageAsBase64', 'toggleExplicitHydrogens',
];
const KET = 'chemical/x-indigo-ket';
const MOL = 'chemical/x-mdl-molfile';
const RXN = 'chemical/x-mdl-rxnfile';
const SDF = 'chemical/x-sdf';
const SMILES = 'chemical/x-daylight-smiles';
const V3000 = { 'molfile-saving-mode': '3000' };
/** Single MOL block with at least one non-zero z coordinate. */
const isMol3d = (s) => {
  if (typeof s !== 'string' || s.includes('$$$$') || s.includes('$RXN') || !/V[23]000/.test(s)) return false;
  const lines = s.split(/\r?\n/);
  if (/V2000\s*$/.test(lines[3] || '')) return lines.slice(4, 4 + Number(lines[3].slice(0, 3))).some((l) => Math.abs(parseFloat(l.slice(20, 30))) > 1e-3);
  return lines.some((l) => /^M {2}V30 \d+ \S+ -?[\d.]+ -?[\d.]+ -?(?!0*\.?0*\s)[\d.]+ /.test(l));
};
const isRxn = (s) => typeof s === 'string' && s.trimStart().startsWith('$RXN');

/** The engine lists every format it tried; the first message is the relevant one. */
function readable(e) {
  const text = e?.message || String(e);
  const first = /see the error messages: '([^']+)'/.exec(text);
  return first ? new Error(first[1].replace(/^molecule auto loader: /, ''), { cause: e }) : e instanceof Error ? e : new Error(text);
}

/** Structures that must be read by toKet() instead of the engine directly. */
export const needsOwnReader = (s) => isMrv(s) || isRxn(s) || isSdf(s) || isMol3d(s) || (typeof s === 'string' && isRenumbered(s));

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
    const service = this.inner.createStructService(options);
    for (const name of QUEUED) {
      const raw = service[name].bind(service);
      this.raw[name] = raw;
      service[name] = (data, ...rest) => this.exclusive(() => this.dispatch(name, data, rest));
    }
    this.service = service;
    return service;
  }

  async dispatch(name, data, rest) {
    const struct = data?.struct;
    if (name === 'convert' || name === 'layout') {
      if (data.output_format === KET && needsOwnReader(struct)) return { struct: await this.toKet(struct, rest[0]), format: KET };
      if (name === 'convert' && data.output_format !== KET) {
        const reaction = await this.reactionFromKet(struct);
        if (!reaction && data.output_format === SDF && typeof struct === 'string' && struct.trimStart().startsWith('{'))
          return { struct: await this.toSdf(JSON.parse(struct), rest[0]), format: SDF };
        if (reaction) {
          const text = rxnText(reaction);
          if (data.output_format === RXN && rest[0]?.['molfile-saving-mode'] === '3000') return { struct: text, format: RXN };
          return this.raw.convert({ ...data, struct: text, input_format: undefined }, ...rest);
        }
      }
    }
    return this.raw[name](data, ...rest);
  }

  /** KET -> SDF, one record per molecule entry, not per disconnected part. */
  async toSdf(ket, options) {
    let out = '';
    for (const r of splitRecords(ket)) {
      const mol = (await this.raw.convert({ struct: JSON.stringify(r.ket), output_format: MOL }, options)).struct;
      out += formatRecord(mol, r.properties);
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
        // SMILES states 3D stereo explicitly, and laying it out draws the matching wedges.
        if (solid.sgroups.length) this.onWarnings(['S-groups were not kept when flattening the 3D structure.']);
        return JSON.stringify(await this.flatten(solid, options));
      }
      const noDrawing = atoms.length > 1 && (atoms.some((a) => !a.placed) || atoms.every((a) => a.x === atoms[0].x && a.y === atoms[0].y));
      const data = { struct: molText(parsed.graph), output_format: KET };
      return (await (noDrawing ? this.raw.layout(data, options) : this.raw.convert(data, options))).struct;
    }
    if (atoms.some((a) => !a.placed) || (atoms.length > 1 && atoms.every((a) => a.x === atoms[0].x && a.y === atoms[0].y)))
      return (await this.raw.layout({ struct: rxnText(parsed.reaction), output_format: KET }, options)).struct;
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
    const smilesOf = async (g) => (await this.raw.convert({ struct: mol3dText(g), output_format: SMILES }, options)).struct.replace(/\s+\|.*$/s, '');
    const layout = async (smiles) => JSON.parse((await this.raw.layout({ struct: smiles, output_format: KET }, options)).struct);
    const plain = await smilesOf(graph);
    const grouped = graph.atoms.filter((a) => /^(RAC|REL)/.test(a.stereoGroup || ''));
    if (!grouped.length) return layout(plain);

    const lost = () => new ConversionError('The AND/OR stereo groups of this 3D structure cannot be kept');
    const TAG = 500;
    if (grouped.length > 400) throw lost();
    const tags = new Map(grouped.map((a, i) => [a.id, TAG + i]));
    const ket = await layout(await smilesOf({ ...graph, atoms: graph.atoms.map((a) => (tags.has(a.id) ? { ...a, props: { ...a.props, MASS: tags.get(a.id) } } : a)) }));
    const atoms = Object.entries(ket).filter(([k]) => /^mol\d+$/.test(k)).flatMap(([, m]) => m.atoms || []);
    let found = 0;
    for (const a of atoms) {
      if (!(a.isotope >= TAG)) continue;
      const source = grouped[a.isotope - TAG];
      if (!source || !a.stereoLabel) throw lost();
      const [, kind, n] = /^(RAC|REL)(\d*)$/.exec(source.stereoGroup);
      a.stereoLabel = `${kind === 'RAC' ? '&' : 'or'}${n || 1}`;
      if (Number(source.props.MASS || 0)) a.isotope = Number(source.props.MASS);
      else delete a.isotope;
      found += 1;
    }
    // Marking must not have created or removed a stereocenter.
    const centers = (plain.match(/\[[^\]]*@[^\]]*\]/g) || []).length;
    if (found !== grouped.length || atoms.filter((a) => a.stereoLabel).length !== centers) throw lost();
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
      const reaction = await this.reactionFromKet(ket);
      if (reaction) return { reaction };
      return parseV3000((await this.raw.convert({ struct: ket, output_format: MOL }, V3000)).struct);
    });
  }
}
