import { Molecule } from 'openchemlib';

export const carbonFamilies = ['aromatic', 'carbonyl', 'unsaturated', 'halogen', 'heteroatom', 'aliphatic'];

// Shared by fitting and prediction. Work on the heavy-atom graph, independent
// of atom maps, coordinates, and the choice of aromatic Kekulé form.
export function carbonGraph(mol) {
  mol.ensureHelperArrays(Molecule.cHelperRings);
  const nodes = [];
  for (let i = 0; i < mol.getAtoms(); i++) {
    if (mol.getAtomCharge(i) || mol.getAtomRadical(i)) return null;
    const element = mol.getAtomLabel(i);
    const pi = mol.isAromaticAtom(i) ? 'a' : mol.getAtomPi(i);
    const kind = element + pi;
    const type = kind + 'h' + mol.getAllHydrogens(i);
    const ring = Math.min(8, mol.getAtomRingSize(i));
    const links = [];
    for (let j = 0; j < mol.getConnAtoms(i); j++) {
      const bond = mol.getConnBond(i,j);
      const order = mol.isAromaticBond(bond) ? 'a' : mol.getBondOrder(bond);
      links.push({ i: mol.getConnAtom(i,j), order });
    }
    nodes.push({ element, pi, kind, type, ring, links });
  }
  for (const node of nodes) {
    node.neighbors = node.links.map(({i, order}) => order + nodes[i].kind).sort().join('');
    node.local = node.type + '/' + node.neighbors;
  }
  return nodes;
}

function familyOf(nodes, root) {
  const { pi, links } = nodes[root];
  if (pi === 'a') return 'aromatic';
  if (links.some(({i, order}) => order === 2 && nodes[i].element === 'O')) return 'carbonyl';
  if (pi) return 'unsaturated';
  if (links.some(({i}) => /^(F|Cl|Br|I)$/.test(nodes[i].element))) return 'halogen';
  if (links.some(({i}) => /^[ON]$/.test(nodes[i].element))) return 'heteroatom';
  return 'aliphatic';
}

// Keep repeated terms. Two neighboring oxygens contribute twice. General
// features share data between substituents even if a specific branch is rare.
export function carbonFeatures(nodes, root) {
  const center = nodes[root];
  const core = center.type + '/' + center.links.map(({i, order}) => order + nodes[i].element).sort().join('');
  const features = ['T'+center.type, 'R'+center.ring, 'H'+center.type+':'+center.ring,
    'K'+core, 'L'+center.local, 'J'+center.local+':'+center.ring];
  for (const {i, order} of center.links) {
    const a = nodes[i];
    features.push('B'+order+a.element, 'D'+center.type+order+a.kind, 'N'+order+a.type,
      'I'+center.type+order+a.type, 'S'+center.type+order+a.local, 'A'+center.local+':'+a.type);
    for (const next of a.links) {
      if (next.i === root) continue;
      const b = nodes[next.i];
      features.push('P'+a.kind+next.order+b.kind, 'Q'+a.type+next.order+b.type);
    }
  }
  const seen = new Set([root]);
  let shell = [root];
  for (let d = 1; d <= 5 && shell.length; d++) {
    const next = [];
    for (const at of shell) {
      for (const { i } of nodes[at].links) {
        if (seen.has(i)) continue;
        seen.add(i);
        const a = nodes[i];
        features.push(d+'e'+a.element, d+'k'+a.kind, d+'t'+a.type);
        if (d <= 4) features.push(d+'l'+a.local, d+'r'+a.type+':'+a.ring);
        if (d <= 3) features.push(d+'c'+center.type+':'+a.type);
        next.push(i);
      }
    }
    shell = next;
  }
  return { family: familyOf(nodes, root), core: 'K'+core, features: features.sort() };
}

export function ridgeEstimate(model, nodes, index) {
  const { family, features, core } = carbonFeatures(nodes, index);
  const { intercept, coefficients } = model.families[family];
  if (!Object.hasOwn(coefficients, core)) return null;
  let value = intercept, matched = 0;
  for (const feature of features) {
    if (!Object.hasOwn(coefficients, feature)) continue;
    value += coefficients[feature];
    matched++;
  }
  if (matched < 0.75 * features.length || !Number.isFinite(value) || value < -50 || value > 300) return null;
  return { family, value };
}

// Blend weights chosen on the separate 615-molecule calibration panel.
// Cap the change, and never fabricate a match if HOSE has no reference.
export function correctCarbon(match, model, nodes, index) {
  if (!nodes || match.saturated || match.level === 5 || match.confidence === 'high') return match;
  const estimate = ridgeEstimate(model, nodes, index);
  if (!estimate) return match;
  const { family, value } = estimate;
  const tight = match.std != null && match.std <= 2;
  let weight;
  if (match.level === 2) weight = 0.95;
  else if (match.level === 3) weight = tight ? 0.65 : 0.85;
  else if (match.std > 5) weight = 0.8;
  else if (family === 'aromatic') weight = tight ? 0.4 : 0.65;
  else weight = tight ? 0.2 : 0.35;
  const change = Math.max(-30, Math.min(30, (value - match.ppm) * weight));
  const ppm = +(match.ppm + change).toFixed(2);
  if (ppm === match.ppm) return match;
  return { ...match, ppm, referencePpm: match.ppm,
    ridgeCorrection: +(ppm - match.ppm).toFixed(2), ridgeFamily: family };
}

export function validCarbonModel(model) {
  return model?.nucleus === '13C' && model.version === 1 && carbonFamilies.every(name => {
    const family = model.families?.[name];
    const values = Object.values(family?.coefficients || {});
    return Number.isFinite(family?.intercept) && values.length && values.every(Number.isFinite);
  });
}
