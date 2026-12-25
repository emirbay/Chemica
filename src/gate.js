/*
 * The one place all structure text passes through, whoever brings it: the API,
 * Open from File, paste, or drag and drop. Ketcher creates a "formatter" for
 * every read and write, so its factory is where both checks belong.
 */
import { FormatterFactory, KetSerializer, StereoValidator } from 'ketcher-core';
import { checkMdl } from './validate.js';
import { isMrv, parseMrv } from './mrv.js';
import { hasRingGeometry } from './openbonds.js';
import { isLine, needsOwnReader, stateHydrogens } from './service.js';

function isEmptyKet(s) {
  if (!s.trimStart().startsWith('{')) return false;
  try {
    return JSON.parse(s).root.nodes.length === 0;
  } catch {
    return false;
  }
}

/** What an empty canvas looks like in the formats the engine reads itself. */
const isEmptyFile = (s) =>
  /^\s*(<\?xml[^>]*>\s*)?<cml[^>]*>\s*(<molecule[^>]*\/>\s*)?<\/cml>\s*$/.test(s) ||
  (/^\s*(<\?xml[^>]*>\s*)?(<!DOCTYPE CDXML[^>]*>\s*)?<CDXML\b/.test(s) && /<\/CDXML>\s*$/.test(s) && !/<(fragment|n|b|group|page>\s*<(?!\/page))\b/.test(s)) ||
  isEmptyKet(s);

/** The engine reads a SMILES that was cut off inside a branch as if it were complete. */
function checkBranches(source) {
  let atom = 0;
  let branch = 0;
  for (const c of source.trim().split(/\s/, 1)[0]) {
    if (c === '[') atom += 1;
    else if (c === ']') atom -= 1;
    else if (!atom && c === '(') branch += 1;
    else if (!atom && c === ')') branch -= 1;
    if (atom < 0 || branch < 0) break;
  }
  if (atom || branch) throw new Error(`The SMILES is damaged or incomplete: ${atom ? 'square brackets' : 'parentheses'} do not match`);
}

/**
 * Throws if the text is damaged.
 * @returns {boolean} true if it is a valid file without a structure
 */
export function inspect(format, source) {
  if (isMrv(source)) {
    const { graph } = parseMrv(source);
    return Boolean(graph) && !graph.atoms.length;
  }
  if (isLine(source)) checkBranches(source);
  const mdl = checkMdl(format, source);
  return mdl.handled ? mdl.empty : isEmptyFile(source);
}

/** Formats that cannot say "racemic" (&) or "one of two enantiomers" (or). */
const FLAT_STEREO = { mol: 'MOL V2000', rxn: 'RXN V2000', smiles: 'SMILES', smarts: 'SMARTS', sdf: 'SDF', rdf: 'RDF', cml: 'CML', inchi: 'InChI', inchikey: 'InChIKey' };
const KEEPS_STEREO = { mol: 'MOL V3000 ("mol:V3")', rxn: 'RXN V3000 ("rxn:V3")', smiles: 'Extended SMILES ("cxsmiles")' };

/** What a drawing would lose in a format; empty when nothing. */
export function stereoLosses(struct, format) {
  const f = String(format).toLowerCase();
  if (!FLAT_STEREO[f] || struct.isBlank()) return [];
  const losses = [];
  const kinds = new Set();
  struct.atoms.forEach((a) => {
    if (/^&/.test(a.stereoLabel || '')) kinds.add('racemic (&)');
    else if (/^or/i.test(a.stereoLabel || '')) kinds.add('either/or');
  });
  if (kinds.size) losses.push(`${FLAT_STEREO[f]} cannot store the ${[...kinds].join(' and ')} stereo groups in this drawing; they are lost.${KEEPS_STEREO[f] ? ` Use ${KEEPS_STEREO[f]} to keep them.` : ''}`);
  if ((f === 'smiles' || f === 'smarts') && [...struct.bonds.values()].some((b) => b.type === 2) && hasRingGeometry(JSON.parse(new KetSerializer().serialize(struct))))
    losses.push(`${FLAT_STEREO[f]} is written without the cis or trans of double bonds in large rings. Use ${KEEPS_STEREO.smiles} to keep it.`);
  return losses;
}

const WEDGES = [1, 6]; // up, down
const OPEN = [3, 4]; // crossed double bond, wavy bond

/**
 * A wavy or crossed bond says that the stereochemistry is unknown. Ketcher calls
 * the atom where it starts an absolute stereocenter, and exports then pick an
 * enantiomer nobody drew, or write nonsense such as C[C@@H]=CC.
 */
function dropFalseCenters(struct) {
  const wedged = new Set();
  const open = new Set();
  struct.bonds.forEach((b) => {
    if (WEDGES.includes(b.stereo)) wedged.add(b.begin);
    else if (OPEN.includes(b.stereo)) open.add(b.begin);
  });
  open.forEach((id) => {
    const atom = struct.atoms.get(id);
    if (wedged.has(id) || !atom?.stereoLabel) return;
    atom.stereoLabel = null;
    atom.stereoParity = 0;
    struct.frags.get(atom.fragment)?.updateStereoAtom?.(struct, id, atom.fragment, false);
  });
}

/**
 * Ketcher accepts values it cannot draw, and stops halfway when it tries.
 * Such a file is damaged; it must not get that far.
 */
function checkDrawable(struct) {
  const fail = (what) => {
    throw new Error(`The file is damaged or incomplete: ${what}`);
  };
  const within = (v, low, high) => v === null || v === undefined || (Number.isInteger(v) && v >= low && v <= high);
  struct.atoms.forEach((a, id) => {
    const n = `atom ${id + 1}`;
    if (!a.label || !String(a.label).trim()) fail(`${n} has no element`);
    if (![a.pp.x, a.pp.y, a.pp.z].every(Number.isFinite)) fail(`${n} has no position`);
    if (!within(a.charge, -999, 999)) fail(`the charge of ${n} is not valid`);
    if (!within(a.explicitValence, -1, 14)) fail(`the valence of ${n} is not valid`);
    if (!within(a.invRet, 0, 2) || !within(a.exactChangeFlag, 0, 1) || !within(a.unsaturatedAtom, 0, 1)
      || !within(a.ringBondCount, -2, Infinity) || !within(a.substitutionCount, -2, Infinity) || !within(a.aam, 0, Infinity)) fail(`${n} has a property that is not valid`);
  });
  struct.bonds.forEach((b, id) => {
    const n = `bond ${id + 1}`;
    if (!struct.atoms.has(b.begin) || !struct.atoms.has(b.end) || b.begin === b.end) fail(`${n} does not connect two atoms`);
    if (!within(b.type, 1, 10) || !b.type) fail(`the type of ${n} is not valid`);
    if (![0, 1, 3, 4, 6].includes(b.stereo || 0)) fail(`the stereo value of ${n} is not valid`);
  });
  // One wrong digit in a coordinate: drawing a wedge that long can take minutes or crash the browser.
  const lengths = [...struct.bonds.values()].map((b) => {
    const [p, q] = [struct.atoms.get(b.begin).pp, struct.atoms.get(b.end).pp];
    return Math.hypot(p.x - q.x, p.y - q.y);
  }).filter((l) => l > 0).sort((x, y) => x - y);
  if (lengths.length && lengths.at(-1) > 100 * lengths[Math.floor((lengths.length - 1) / 2)]) fail('an atom is far away from the atoms it is bonded to');
}

export function installGate(provider, notice) {
  // The same for bonds the user draws.
  const isCenter = StereoValidator.isCorrectStereoCenter;
  StereoValidator.isCorrectStereoCenter = (bond, ...rest) => WEDGES.includes(bond.stereo) && isCenter(bond, ...rest);
  const create = FormatterFactory.prototype.create;
  /** Ketcher writes V2000 itself and leaves out the hydrogen of pyrrole and the like. */
  async function writeMol(struct, write, args) {
    if (struct.isBlank()) return write(struct, ...args);
    const ket = new KetSerializer().serialize(struct);
    const { text, stated } = stateHydrogens(ket);
    if (!stated) // the engine at least adds a note about the hydrogen
      return (await provider.service.convert({ struct: ket, output_format: 'chemical/x-mdl-molfile' }, { 'molfile-saving-mode': '2000' })).struct;
    return write(text === ket ? struct : await create.call(this, 'ket', {}).getStructureFromStringAsync(text), ...args);
  }
  FormatterFactory.prototype.create = function (format, ...rest) {
    const formatter = create.call(this, format, ...rest);
    const read = formatter.getStructureFromStringAsync?.bind(formatter);
    const write = formatter.getStringFromStructureAsync?.bind(formatter);
    if (read) {
      formatter.getStructureFromStringAsync = async (text) => {
        const empty = inspect(null, text);
        const struct = needsOwnReader(text)
          ? await create.call(this, 'ket', {}).getStructureFromStringAsync(await provider.exclusive(() => provider.toKet(text)))
          : await read(text);
        checkDrawable(struct);
        dropFalseCenters(struct);
        if (!empty && struct.isBlank()) throw new Error('nothing was found in it');
        return struct;
      };
    }
    if (write) {
      formatter.getStringFromStructureAsync = (struct, ...args) => {
        const losses = stereoLosses(struct, format);
        if (losses.length) notice(losses.join(' '));
        else if (format !== 'ket') notice(false);
        return format === 'mol' ? writeMol.call(this, struct, write, args) : write(struct, ...args);
      };
    }
    return formatter;
  };
}
