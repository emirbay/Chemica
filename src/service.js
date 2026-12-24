/*
 * Wraps the in-browser chemistry engine (Indigo, WebAssembly).
 *  - one call at a time: the engine matches replies by command type, so
 *    overlapping calls of the same type could receive each other's result
 *  - MRV accepted everywhere the engine accepts a structure, including
 *    paste and drag-and-drop in the editor window
 *  - reaction roles handled by reaction.js in both directions
 */
import { StandaloneStructServiceProvider } from 'ketcher-standalone/dist/binaryWasm';
import { as3d, isMrv, mol3dText, parseMrv, parseV3000, molText, rxnText } from './mrv.js';
import { assignRoles, layOutReaction } from './reaction.js';

const QUEUED = [
  'info', 'convert', 'layout', 'clean', 'aromatize', 'dearomatize', 'calculateCip', 'automap',
  'check', 'calculate', 'getInChIKey', 'generateImageAsBase64', 'toggleExplicitHydrogens',
];
const KET = 'chemical/x-indigo-ket';
const MOL = 'chemical/x-mdl-molfile';
const RXN = 'chemical/x-mdl-rxnfile';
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
export const needsOwnReader = (s) => isMrv(s) || isRxn(s) || isMol3d(s);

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
        if (reaction) {
          const text = rxnText(reaction);
          if (data.output_format === RXN && rest[0]?.['molfile-saving-mode'] === '3000') return { struct: text, format: RXN };
          return this.raw.convert({ ...data, struct: text, input_format: undefined }, ...rest);
        }
      }
    }
    return this.raw[name](data, ...rest);
  }

  /** MRV, RXN or 3D MOL text -> KET, the editor's own format. */
  async toKet(source, options) {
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
        const smiles = (await this.raw.convert({ struct: mol3dText(solid), output_format: SMILES }, options)).struct.replace(/\s+\|.*$/s, '');
        return (await this.raw.layout({ struct: smiles, output_format: KET }, options)).struct;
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
