import { Molecule, Util } from 'openchemlib';

// Qualitative support for the local match. These thresholds are heuristics,
// not probabilities or a calibrated error model.
//
// Whole-query coverage removes the depth penalty for small molecules.
// Observation counts may include equivalent atoms from the same spectrum.
export function confidence(level, observations, std, saturated) {
  if (saturated) {
    if (std != null && std > 5) return 'low';
    return std != null && std <= 2 && observations >= 3 ? 'high' : 'medium';
  }
  if (level === 2 || observations < 3 || std == null || std > 5) return 'low';
  if (level >= 4 && observations >= 10 && std <= 2) return 'high';
  return 'medium';
}

// Experimental comparisons stay separate from HOSE results. Only the exact
// ion qualifies, irrespective of atom order, never its neutral counterpart.
const ionReferences = [
  {
    smiles: 'C[NH3+]', sample: 'Methylammonium iodide', solvent: 'DMSO-d₆',
    ppm: [25.00], citation: 'US 2025/0214937 A1', url: 'https://patents.google.com/patent/US20250214937A1/en',
  },
  {
    smiles: 'CC(=O)[O-]', sample: 'Sodium acetate', solvent: 'D₂O',
    ppm: [181.4, 23.1], citation: 'NMIA QNMR006', url: 'https://www.lgcstandards.com/medias/sys_master/root/he9/h8d/11115651825694/COA_NMIAQNMR006_ST-WB-CERT-6905048-1-1-1/COA-NMIAQNMR006-ST-WB-CERT-6905048-1-1-1.PDF#page=4',
  },
];
const measured = new Map(ionReferences.map((r) => [Molecule.fromSmiles(r.smiles).getIDCode(), r]));

// Carbon-only adaptation of cheminfo nmr-predictor 1.2.0, queryByHose.js
// and normalizeOptions.js (MIT, see LICENSE-nmr-predictor.txt). Try the
// most specific environment first, with no element-only fallback.
const MAX_SPHERES = 5;

// Whether every atom lies within the given number of bonds of this one, so the
// matched code describes the entire structure rather than a part of it.
function reachesWholeMolecule(mol, atom, radius) {
  const seen = new Set([atom]);
  let shell = [atom];
  for (let s = 0; s < radius && seen.size < mol.getAllAtoms(); s++) {
    const next = [];
    for (const from of shell) {
      for (let i = 0; i < mol.getAllConnAtoms(from); i++) {
        const to = mol.getConnAtom(from, i);
        if (seen.has(to)) continue;
        seen.add(to);
        next.push(to);
      }
    }
    shell = next;
  }
  return seen.size === mol.getAllAtoms();
}

export function hoseCodes(id) {
  return Util.getHoseCodesFromDiastereotopicID(id, { maxSphereSize: MAX_SPHERES, type: 0 });
}

function lookup(id, levels, mol, atom) {
  const codes = hoseCodes(id);
  for (let i = Math.min(codes.length, levels.length) - 1; i >= 1; i--) {
    const match = levels[i][codes[i]];
    if (!Array.isArray(match)) continue;
    const [ppm, observations, std] = match;
    const level = i + 1;
    // codes[0] contains the center alone. Level L reaches exactly L - 1 bonds.
    const saturated = reachesWholeMolecule(mol, atom, level - 1);
    return { ppm, observations, std, level, saturated, confidence: confidence(level, observations, std, saturated) };
  }
  return null;
}

export function predict({ molfile, carbonAtoms, deuterated, hasFormalCharge }, levels) {
  const mol = Molecule.fromMolfile(molfile);
  mol.removeExplicitHydrogens();
  mol.ensureHelperArrays(Molecule.cHelperNeighbours);
  // Read the map after hydrogen removal, then remove it before testing symmetry.
  const positions = [];
  const expected = new Set(carbonAtoms);
  for (let i = 0; i < mol.getAllAtoms(); i++) {
    const position = mol.getAtomMapNo(i);
    if (mol.getAtomicNo(i) === 6) {
      if (!expected.delete(position)) throw new Error('Cannot map the carbon atoms back to this drawing.');
      positions[i] = position;
    }
    mol.setAtomMapNo(i, 0);
  }
  if (expected.size) throw new Error('Some carbons were lost in conversion. Check the structure.');
  const ids = mol.getDiastereotopicAtomIDs();
  const groups = new Map();
  positions.forEach((atom, i) => {
    const id = ids[i];
    if (!id) throw new Error('Could not identify the environment of carbon ' + atom + '.');
    if (!groups.has(id)) {
      const hydrogens = mol.getAllHydrogens(i);
      groups.set(id, { atoms: [], type: ['C', 'CH', 'CH2', 'CH3', 'CH4'][hydrogens] || 'C', index: i });
    }
    groups.get(id).atoms.push(atom);
  });
  const signals = [], unmatched = [];
  for (const [id, { index, ...group }] of groups) {
    group.atoms.sort((a,b) => a-b);
    const match = lookup(id, levels, mol, index);
    if (match) signals.push({ ...group, ...match });
    else unmatched.push(group);
  }
  signals.sort((a,b) => b.ppm - a.ppm || a.atoms[0] - b.atoms[0]);
  const warnings = [];
  if (deuterated) warnings.push('Deuterium is counted as hydrogen for matching and CH labels. Isotope shifts and C–D splitting are omitted.');
  const missing = unmatched.flatMap((s) => s.atoms).sort((a, b) => a - b);
  if (missing.length) warnings.push('No matching reference in the HOSE index for ' + (missing.length === 1 ? 'atom ' : 'atoms ') + missing.join(', ') + '.');
  if (hasFormalCharge) warnings.push('Charged environments are sparse in the HOSE index. Chemica keeps formal charges as drawn.');
  const reference = hasFormalCharge && !deuterated ? measured.get(mol.getIDCode()) ?? null : null;
  return {
    nucleus: '13C', method: 'HOSE', source: 'nmrshiftdb2', carbonCount: carbonAtoms.length,
    signals, unmatched, warnings, reference, hasFormalCharge, deuterated,
  };
}
