import { Molecule, Util } from 'openchemlib';
import { aromaticFeatures } from './proton-aromatic.js';

// A cut HOSE fragment can hide an adjacent carbonyl, double bond or ring.
// A second set of keys preserves the atom types and ring sizes at the cut.
// Preserve multiplicity of paths but never depend on editor atom order.
function branch(mol, atom, previous, depth) {
  const aromatic = mol.isAromaticAtom(atom);
  const info = [mol.getAtomicNo(atom), aromatic ? 'a' : mol.getAtomPi(atom),
    mol.getAllHydrogens(atom), Math.min(8, mol.getAtomRingSize(atom))].join('.');
  if (!depth) return info;
  const children = [];
  for (let j = 0; j < mol.getConnAtoms(atom); j++) {
    const next = mol.getConnAtom(atom, j);
    if (next === previous || mol.getAtomicNo(next) === 1) continue;
    const bond = mol.isAromaticBond(mol.getConnBond(atom, j)) ? 'a' : mol.getConnBondOrder(atom, j);
    children.push(bond + ':' + branch(mol, next, atom, depth - 1));
  }
  return info + '(' + children.sort().join(',') + ')';
}

// Distinguish C–OH, C–O–C(=O) and C–O–C even when a key ends at O.
// A peroxide, phosphate or other heteroatom link must not enter an ether bin.
function oxygenClass(mol, parent, oxygen) {
  if (mol.getAllHydrogens(oxygen)) return 'OH';
  for (let i = 0; i < mol.getConnAtoms(oxygen); i++) {
    const other = mol.getConnAtom(oxygen, i);
    if (other === parent || mol.getAtomicNo(other) !== 6) continue;
    for (let j = 0; j < mol.getConnAtoms(other); j++) {
      const a = mol.getConnAtom(other, j);
      if (mol.getAtomicNo(a) === 8 && mol.getConnBondOrder(other, j) === 2) return 'acyl';
    }
    return 'ether';
  }
  return 'other';
}

// A plain two-sphere proton fragment can be just H–C. Keep the carbon's
// bonding and first neighbors even for the least specific match.
function keysFor(mol, parent, id) {
  const codes = Util.getHoseCodesFromDiastereotopicID(id, { maxSphereSize: 5, type: 0 });
  const keys = [];
  for (let i = codes.length - 1; i >= 3; i--) {
    keys.push({ level: i + 1, key: codes[i], refined: false });
  }
  if (mol.getConnAtoms(parent)) {
    for (const depth of [3, 2, 1]) {
      keys.push({ level: depth + 2, key: 'b' + depth + ':' + branch(mol, parent, -1, depth), refined: true });
    }
  }
  const pi = i => mol.isAromaticAtom(i) ? 'a' : mol.getAtomPi(i);
  const center = [mol.getAllHydrogens(parent), pi(parent), mol.getAtomCharge(parent)].join('.');
  const near = [], oxygens = [];
  for (let j = 0; j < mol.getConnAtoms(parent); j++) {
    const atom = mol.getConnAtom(parent, j);
    if (mol.getAtomicNo(atom) === 1) continue;
    const outer = [];
    for (let k = 0; k < mol.getConnAtoms(atom); k++) {
      const other = mol.getConnAtom(atom, k);
      if (other !== parent && mol.getAtomicNo(other) !== 1) {
        const order = mol.isAromaticBond(mol.getConnBond(atom, k)) ? 'a' : mol.getConnBondOrder(atom, k);
        outer.push(order + '.' + mol.getAtomicNo(other));
      }
    }
    const number = mol.getAtomicNo(atom);
    if (number === 8 && pi(parent) === 0 && pi(atom) === 0) {
      oxygens.push(oxygenClass(mol, parent, atom));
    }
    const base = [number, pi(atom), mol.getAtomCharge(atom)].join('.');
    near.push([base + '(' + outer.sort().join(',') + ')', base, number]);
  }
  if (near.length) {
    for (const [i, prefix] of ['r', 'n', 'p'].entries()) {
      const key = prefix + ':' + center + '/' + near.map(a => a[i]).sort().join('/');
      keys.push({ level: 3, key, refined: true });
    }
  }
  if (oxygens.length) {
    const suffix = '/' + oxygens.sort().join('+');
    for (const [source, prefix] of [['b1:', 'o1:'], ['n:', 'ox:']]) {
      const original = keys.find(k => k.key.startsWith(source));
      if (original) keys.push({ level: 3, key: prefix + original.key.slice(source.length) + suffix, refined: true });
    }
  }
  return keys;
}

// D and T still occupy bonds but do not contribute to ¹H integration.
function parentType(mol, parent) {
  let d = 0, t = 0;
  for (let k = 0; k < mol.getAllConnAtoms(parent); k++) {
    const i = mol.getConnAtom(parent, k);
    if (mol.getAtomicNo(i) !== 1) continue;
    if (mol.getAtomMass(i) === 2) d++;
    if (mol.getAtomMass(i) === 3) t++;
  }
  const label = (symbol, count) => count ? symbol + (count > 1 ? count : '') : '';
  return mol.getAtomLabel(parent) + label('H', mol.getAllHydrogens(parent) - d - t) + label('D', d) + label('T', t);
}

// The editor and the SD importer map every drawn atom before converting it.
// Rely on those maps, since the MOL reader may move explicit H to the end.
export function protonEnvironments(molfile) {
  const mol = Molecule.fromMolfile(molfile);
  for (let i = 0; i < mol.getAllAtoms(); i++) {
    if (mol.getAtomicNo(i) === 1 && mol.getAtomMass(i) === 1) mol.setAtomMass(i, 0);
  }
  mol.addImplicitHydrogens();
  mol.ensureHelperArrays(Molecule.cHelperParities);
  const positions = [];
  let ambiguous = false;
  for (let i = 0; i < mol.getAllAtoms(); i++) {
    positions.push(mol.getAtomMapNo(i));
    mol.setAtomMapNo(i, 0);
    if (mol.getAtomParity(i) === Molecule.cAtomParityUnknown) ambiguous = true;
  }
  const ids = mol.getCompactCopy().getDiastereotopicAtomIDs();
  const byId = new Map();
  for (let i = 0; i < mol.getAllAtoms(); i++) {
    if (mol.getAtomicNo(i) !== 1 || mol.getAtomMass(i) > 1) continue;
    const parent = mol.getConnAtom(i, 0);
    const atom = positions[parent];
    if (!atom || !ids[i]) throw new Error('Unable to map protons back to the drawing.');
    const element = mol.getAtomLabel(parent);
    const exchangeable = ['O','N','S'].includes(element);
    // Keep every H on a donor together and merge only equivalent donors.
    const id = exchangeable ? 'exchange-' + (ids[parent] || atom) : ids[i];
    if (!byId.has(id)) {
      byId.set(id, {
        atoms: [], hydrogens: [], count: 0, type: parentType(mol, parent), exchangeable,
        keys: element === 'C' ? keysFor(mol, parent, id) : [],
        aromatic: element === 'C' && mol.isAromaticAtom(parent) ? aromaticFeatures(mol, parent) : null,
      });
    }
    const group = byId.get(id);
    group.count++;
    if (!group.atoms.includes(atom)) group.atoms.push(atom);
    if (positions[i]) group.hydrogens.push(positions[i]);
  }
  const groups = [...byId.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([, group], i) => {
      group.atoms.sort((a,b) => a-b);
      group.hydrogens.sort((a,b) => a-b);
      return { id: 'h' + (i + 1), ...group };
    });
  return { groups, ambiguous };
}
