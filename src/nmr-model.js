import { Molecule, Util } from 'openchemlib';
import { carbonGraph, correctCarbon } from './carbon-ridge.js';
import { carbonEnvironments, rimKey } from './nmr-context.js';

// Calibrated on the 615 CDCl3 structures. A category describes a group of
// matches and cannot guarantee the error of an individual chemical shift.
export function confidence(level, observations, std, saturated, equivalents = 1, structures) {
  if (std != null && std > 5) return 'low';
  const tight = std != null && std <= 2;
  if (saturated) {
    // A single spectrum can contribute every equivalent atom to a bucket.
    const enough = structures != null ? structures >= 3 : observations >= 3 * equivalents;
    return tight && enough ? 'high' : 'medium';
  }
  if (level === 2) return 'low';
  if (level === 3) return tight && observations >= 10 ? 'medium' : 'low';
  if (tight && observations >= (level === 5 ? 3 : 10)) return 'high';
  return 'medium';
}

// Experimental comparisons stay separate from HOSE results. Only the exact
// ion qualifies, irrespective of atom order, never its neutral counterpart.
function aqueous(smiles, sample, accession, values) {
  return {
    smiles, sample, solvent: 'D₂O, pH 7.4, 298 K (DSS)', values,
    ppm: [...new Set(values)].sort((a,b) => b - a),
    citation: 'BMRB ' + accession, url: 'https://bmrb.io/metabolomics/mol_summary/show_data.php?id=' + accession,
  };
}

// Values follow the carbons in the reference SMILES. For choline and betaine
// use the central reported component for each split resonance.
const ionReferences = [
  aqueous('[NH3+]CC(=O)[O-]', 'Glycine', 'bmse000089', [44.133, 175.225]),
  aqueous('CCC(=O)[O-]', 'Propionic acid', 'bmse000179', [12.89, 33.416, 187.747]),
  aqueous('C[NH+](C)C', 'Trimethylamine', 'bmse000224', [47.359, 47.359, 47.359]),
  aqueous('C[N+](C)(C)CCO', 'Choline', 'bmse000285', [56.584, 56.584, 56.584, 70.117, 58.325]),
  aqueous('C[N+](C)(C)CC(=O)[O-]', 'Betaine', 'bmse000069', [56.053, 56.053, 56.053, 68.839, 172.009]),
  {
    smiles: 'C[NH3+]', sample: 'Methylammonium iodide', solvent: 'DMSO-d₆',
    ppm: [25.00], values: [25.00], citation: 'US 2025/0214937 A1', url: 'https://patents.google.com/patent/US20250214937A1/en',
  },
  {
    smiles: 'CC(=O)[O-]', sample: 'Sodium acetate', solvent: 'D₂O',
    ppm: [181.4, 23.1], values: [23.1, 181.4], citation: 'NMIA QNMR006', url: 'https://www.lgcstandards.com/medias/sys_master/root/he9/h8d/11115651825694/COA_NMIAQNMR006_ST-WB-CERT-6905048-1-1-1/COA-NMIAQNMR006-ST-WB-CERT-6905048-1-1-1.PDF#page=4',
  },
];
const measured = new Map(ionReferences.map(({ values, ...reference }) => {
  const molecule = Molecule.fromSmiles(reference.smiles);
  const { ids } = carbonEnvironments(molecule);
  const shifts = new Map();
  let index = 0;
  ids.forEach((id, i) => {
    if (molecule.getAtomicNo(i) === 6) shifts.set(id, values[index++]);
  });
  return [molecule.getIDCode(), { reference, shifts }];
}));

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

// Aromatic ions may be encoded as saturated fragments when the ring is cut.
// Reject a lost pi bond instead of assigning an aliphatic reference.
function lostAromaticBond(mol, atom, code) {
  const fragment = Molecule.fromIDCode(code);
  fragment.ensureHelperArrays(Molecule.cHelperNeighbours);
  for (let i = 0; i < fragment.getAtoms(); i++) {
    if (fragment.getAtomMass(i) === 5) return mol.getAtomPi(atom) > 0 && fragment.getAtomPi(i) === 0;
  }
  return false;
}

function lookup(id, levels, mol, atom, equivalents, charged, ambiguous) {
  const codes = hoseCodes(id);
  if (charged && codes[1] && mol.isAromaticAtom(atom) && lostAromaticBond(mol, atom, codes[1])) return null;
  for (let i = Math.min(codes.length, levels.length) - 1; i >= 1; i--) {
    const match = levels[i][codes[i]];
    if (!Array.isArray(match)) continue;
    const level = i + 1;
    // codes[0] contains the center alone. Level L reaches exactly L - 1 bonds.
    const saturated = reachesWholeMolecule(mol, atom, level - 1);
    const refined = !saturated && i <= 2 && levels[i][codes[i] + '\t' + rimKey(mol, atom, i)];
    const [ppm, observations, std, structures] = refined || match;
    const rating = confidence(level, observations, std, saturated, equivalents, structures);
    return { ppm, observations, std, level, saturated, refined: !!refined, structures: structures ?? null,
      confidence: (charged || ambiguous) && rating === 'high' ? 'medium' : rating };
  }
  return null;
}

export function predict({ molfile, carbonAtoms, deuterated, hasFormalCharge }, levels, ridge = null) {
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
  const comparison = hasFormalCharge && !deuterated ? measured.get(mol.getIDCode()) : null;
  const { ids, ambiguous } = carbonEnvironments(mol);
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
  const nodes = ridge && !hasFormalCharge ? carbonGraph(mol) : null;
  const signals = [], unmatched = [];
  for (const [id, { index, ...group }] of groups) {
    group.atoms.sort((a,b) => a-b);
    const observed = comparison?.shifts.get(id);
    if (observed != null) group.experimentalPpm = observed;
    const match = lookup(id, levels, mol, index, group.atoms.length, hasFormalCharge, ambiguous);
    if (match) signals.push({ ...group, ...correctCarbon(match, ridge, nodes, index) });
    else unmatched.push(group);
  }
  signals.sort((a,b) => b.ppm - a.ppm || a.atoms[0] - b.atoms[0]);
  const warnings = [];
  if (deuterated) warnings.push('Deuterium is counted as hydrogen for matching and CH labels. Isotope shifts and C–D splitting are omitted.');
  const missing = unmatched.flatMap((s) => s.atoms).sort((a, b) => a - b);
  if (missing.length) warnings.push('No matching reference in the HOSE index for ' + (missing.length === 1 ? 'atom ' : 'atoms ') + missing.join(', ') + '.');
  if (hasFormalCharge) warnings.push('Charged environments are sparse in the HOSE index. Chemica keeps formal charges as drawn.');
  if (ambiguous) warnings.push('Relative stereochemistry is unspecified. Draw the stereobonds to distinguish possible assignments.');
  const reference = comparison?.reference ?? null;
  return {
    nucleus: '13C', method: signals.some(s => s.ridgeCorrection != null) ? 'HOSE+ridge' : 'HOSE',
    source: 'nmrshiftdb2', carbonCount: carbonAtoms.length,
    signals, unmatched, warnings, reference, hasFormalCharge, deuterated, ambiguousStereo: ambiguous,
  };
}
