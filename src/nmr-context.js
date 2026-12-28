import { Canonizer, Molecule } from 'openchemlib';

// OpenChemLib adds temporary stereo bonds while identifying equivalent sites.
// Unknown relative stereochemistry can then depend on a drawing's layout.
// Standardize coordinates on a copy only if the encoded structure is preserved.
export function carbonEnvironments(mol) {
  mol.ensureHelperArrays(Molecule.cHelperParities);
  let centers = 0, unknown = false;
  for (let i = 0; i < mol.getAtoms(); i++) {
    const parity = mol.getAtomParity(i);
    if (parity !== Molecule.cAtomParityNone) centers++;
    if (parity === Molecule.cAtomParityUnknown) unknown = true;
  }
  const ambiguous = unknown && centers > 1;
  if (ambiguous) {
    const canonical = new Canonizer(mol);
    const code = canonical.getIDCode();
    const copy = Molecule.fromIDCode(code);
    const order = canonical.getGraphIndexes();
    if (copy.getIDCode() === code && order.length === mol.getAtoms()) {
      const ids = copy.getDiastereotopicAtomIDs();
      return { ids: order.map(i => ids[i]), ambiguous };
    }
  }
  return { ids: mol.getCompactCopy().getDiastereotopicAtomIDs(), ambiguous };
}

// At shallow depths a HOSE fragment cuts off the substituents on its rim.
// Retain the H counts, pi bonding, charge and ring environment of that rim.
// The underlying HOSE code still identifies the atoms and bonds in the fragment.
export function rimKey(mol, center, radius) {
  mol.ensureHelperArrays(Molecule.cHelperRings);
  const seen = new Set([center]);
  let shell = [center];
  for (let depth = 0; depth < radius; depth++) {
    const next = [];
    for (const atom of shell) {
      for (let j = 0; j < mol.getConnAtoms(atom); j++) {
        const other = mol.getConnAtom(atom, j);
        if (!seen.has(other)) {
          seen.add(other);
          next.push(other);
        }
      }
    }
    shell = next;
  }
  function signature(i) {
    return [mol.getAtomicNo(i), mol.getAtomCharge(i), mol.getAllHydrogens(i),
      mol.isAromaticAtom(i) ? 'a' : mol.getAtomPi(i), Math.min(8, mol.getAtomRingSize(i))].join('.');
  }
  return signature(center) + '/' + shell.map(signature).sort().join('/');
}
