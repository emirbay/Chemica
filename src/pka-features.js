// Sparse counts shared by the offline ridge fit and browser estimator.
// Distances start at the ionizing atom of the neutral parent. Counting the
// attachment point distinguishes ortho/meta/para without using atom order.
export function pkaFeatures({ atoms, near }, { group, index: center }) {
  const family = {
    'Aryl thiol': 'thiol', 'Thiol': 'thiol',
    'Carboxylic acid': 'acid', 'Phenol': 'phenol', 'Aromatic amine': 'aniline',
    'Pyridine-like N': 'pyridine', 'Primary amine': 'amine',
    'Secondary amine': 'amine', 'Tertiary amine': 'amine',
  }[group];
  if (!family || atoms.length > 30) return null;
  const z = (i) => atoms[i].number;
  const has = (i, order, number) => near[i].some((e) =>
    !e.aromatic && e.order === order && (!number || z(e.to) === number));
  // Avoid extrapolating the single-site fit to unmodeled heterocycles or ions.
  if (atoms.some((a, i) => i !== center && (
    a.number === 15 || (a.number === 16 && a.hydrogens) ||
    (a.number === 8 && a.hydrogens && !near[i].some(({ to }) => z(to) === 6 && atoms[to].valence === atoms[to].connections)) ||
    (a.number === 7 && !has(i, 3, 6) && !(a.charge === 1 && has(i, 2, 8)) &&
      !near[i].some(({ to }) => z(to) === 6 && has(to, 2, 8)))
  ))) return null;

  if (family === 'acid') {
    // The acid series has almost no simple saturated aliphatic examples.
    // Retain the existing alpha-halogen / hydroxy / alkyl rules there.
    const carbon = near[center][0].to;
    const alpha = near[carbon].find((e) => z(e.to) === 6)?.to;
    if (alpha === undefined || (!atoms[alpha].aromatic && !has(alpha, 2) && !has(alpha, 3))) return null;
  }
  const features = {};
  const add = (key) => { features[key] = (features[key] || 0) + 1; };
  const distance = new Map([[center, 0]]);
  for (const [i, d] of distance) {
    if (d === 6) continue;
    for (const { to } of near[i]) if (!distance.has(to)) distance.set(to, d + 1);
  }
  if (family === 'amine' || family === 'aniline') {
    add('degree' + atoms[center].degree);
    if (near[center].some((e) => e.ring)) add('cyclic');
    if (near[center].some(({ to }) => near[to].some((e) => e.to !== center && hasEdge(e.to, center)))) add('threeRing');
  }
  function hasEdge(i, j) { return near[i].some((e) => e.to === j); }
  for (const [i, d] of distance) {
    if (!d || (family === 'acid' && d === 1)) continue;
    const atom = atoms[i];
    const inward = near[i].filter(({ to }) => distance.get(to) < d);
    // Count nitro and cyano once at the atom attached to the rest of the molecule.
    if (inward.some(({ to }) => z(to) === 7 && to !== center)) continue;
    let role;
    if (z(i) === 7) {
      if (atom.charge === 1) role = 'nitro';
    } else if (z(i) === 6) {
      if (atom.aromatic) {
        if (!inward.some((e) => e.aromatic)) role = 'aryl';
        if (near[i].filter((e) => e.aromatic).length === 3) add(d + ':fusion');
      } else if (has(i, 3, 7)) role = 'cyano';
      else if (has(i, 2, 8)) role = 'carbonyl';
      else if (has(i, 3)) role = 'alkyne';
      else if (has(i, 2)) role = 'alkene';
      else if (near[i].filter(({ to }) => z(to) === 9).length >= 2) role = 'fluoroalkyl';
      else if (d <= 2 || inward.some(({ to }) => atoms[to].aromatic)) {
        role = 'alkyl';
        if (atom.degree > 2) add(d + ':branched');
      }
    } else if (z(i) === 8) {
      if (!has(i, 2)) role = atom.hydrogens ? 'hydroxyl' : 'ether';
    } else if (z(i) === 16) role = 'sulfur';
    else {
      role = 'halogen';
      if (z(i) === 9) add(d + ':F');
    }
    if (role) add(d + ':' + role);
    // Pool evidence for sparse electron-withdrawing substituents. Separate
    // ring positions above still capture the position-specific residual.
    if (['cyano', 'carbonyl', 'nitro', 'fluoroalkyl', 'halogen'].includes(role)) {
      if (role !== 'halogen' || !inward.some(({ to }) => near[to].filter((e) => z(e.to) === 9).length >= 2)) {
        add('withdraw');
        if (role !== 'halogen') add('polar');
        if (d <= (family === 'pyridine' ? 2 : 3)) add('close');
      }
    }
  }
  // The unsubstituted aromatic parent already contributes its group prior.
  const anchor = { acid: '2:aryl', phenol: '1:aryl', aniline: '1:aryl' }[family];
  if (features[anchor] && --features[anchor] === 0) delete features[anchor];
  return { family, features };
}
