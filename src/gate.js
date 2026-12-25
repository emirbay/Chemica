/*
 * The one place all structure text passes through, whoever brings it: the API,
 * Open from File, paste, or drag and drop. Ketcher creates a "formatter" for
 * every read and write, so its factory is where both checks belong.
 */
import { FormatterFactory, KetSerializer, StereoValidator } from 'ketcher-core';
import { checkMdl } from './validate.js';
import { isMrv, parseMrv } from './mrv.js';
import { hasRingGeometry } from './openbonds.js';
import { needsOwnReader } from './service.js';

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

/**
 * Throws if the text is damaged.
 * @returns {boolean} true if it is a valid file without a structure
 */
export function inspect(format, source) {
  if (isMrv(source)) {
    const { graph } = parseMrv(source);
    return Boolean(graph) && !graph.atoms.length;
  }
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

export function installGate(provider, notice) {
  // The same for bonds the user draws.
  const isCenter = StereoValidator.isCorrectStereoCenter;
  StereoValidator.isCorrectStereoCenter = (bond, ...rest) => WEDGES.includes(bond.stereo) && isCenter(bond, ...rest);
  const create = FormatterFactory.prototype.create;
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
        return write(struct, ...args);
      };
    }
    return formatter;
  };
}
