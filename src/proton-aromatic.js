// Local atom and bond counts for aromatic C–H sites. Distances are shortest
// heavy-atom paths, so a fused ring never counts the same atom twice.
export function aromaticFeatures(mol, parent) {
  const distance = new Map([[parent, 0]]);
  const features = [];
  for (const [i, d] of distance) {
    const aromatic = mol.isAromaticAtom(i);
    const element = mol.getAtomLabel(i);
    const base = element + (aromatic ? 'a' : mol.getAtomPi(i));
    const type = base + 'H' + mol.getAllHydrogens(i);
    const size = Math.min(8, mol.getAtomRingSize(i));
    const neighbors = [];
    for (let j = 0; j < mol.getConnAtoms(i); j++) {
      const a = mol.getConnAtom(i, j);
      if (mol.getAtomicNo(a) === 1) continue;
      if (d < 5 && !distance.has(a)) distance.set(a, d + 1);
      const bond = mol.getConnBond(i, j);
      const order = mol.isAromaticBond(bond) ? 'a' : mol.getBondOrder(bond);
      neighbors.push(order + mol.getAtomLabel(a) + (mol.isAromaticAtom(a) ? 'a' : mol.getAtomPi(a)));
    }
    const shell = d + ':';
    const ring = type + 'R' + size;
    features.push(shell + base, shell + type, shell + ring,
      shell + ring + '/' + neighbors.sort().join('.'));
  }
  return features.sort();
}

// The reference shift retains more weight at deep, tightly matched sites.
// Skip unfamiliar patterns and bound the adjustment for unusual drawings.
export function adjustAromatic(features, match, model) {
  if (!features || !model) return null;
  let supported = 0, estimate = model.intercept;
  for (const feature of features) {
    const beta = model.coefficients[feature];
    if (beta == null) continue;
    estimate += beta;
    supported++;
  }
  if (supported < features.length * .75 || !Number.isFinite(estimate)) return null;
  const weight = match.level === 3 ? .9 : match.level === 4 ? .8 : match.std > .25 ? .75 : .5;
  const adjustment = Math.max(-1.5, Math.min(1.5, weight * (estimate - match.ppm)));
  const aromaticCorrection = +adjustment.toFixed(3);
  return { referencePpm: match.ppm, aromaticCorrection, ppm: +(match.ppm + aromaticCorrection).toFixed(3) };
}
