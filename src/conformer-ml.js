import model from '../data/conformers/ranker.json' with { type: 'json' };
import { featureRows } from './conformer-features.js';
import { diverseOrder, greedyOrder, shapeMetrics } from './conformer-ranking.js';

// Compiled from the ONNX TreeEnsembleRegressor. Input features and the
// accumulated score use float32, consistent with XGBoost and ONNX Runtime.
export function preference(features) {
  const x = model.features.map(key => Math.fround(features[key]));
  if (!x.every(Number.isFinite)) throw new Error('Missing 3D ranking feature.');
  let score = 0;
  for (const tree of model.trees) {
    let node = tree[0];
    while (node.length > 1) {
      const [feature, threshold, yes, no] = node;
      node = tree[x[feature] < threshold ? yes : no];
    }
    score = Math.fround(score + node[0]);
  }
  return score;
}

export function rankConformers(atoms,bonds,rows) {
  const metrics = shapeMetrics(atoms,rows);
  const diverse = diverseOrder(atoms,rows,metrics);
  const size = atoms.filter(a => a.element !== 'H').length;
  let reason;
  if (rows.length < 2) reason = 'Only one shape was retained.';
  else if (size < 6 || size > 40) reason = 'ML ranking covers molecules with 6–40 non-hydrogen atoms.';
  else if (atoms.some(a => a.charge || a.isotope)) reason = 'ML ranking excludes formal charges and isotope labels.';
  if (reason) return { diverseOrder: diverse, mlOrder: null, rankingReason: reason };

  // Scores compare poses of the same molecule. They are neither energies
  // nor estimates of an absolute RMSD. Retain the original MMFF94 sorting.
  const features = featureRows(atoms,bonds,rows,metrics);
  const cost = features.map(f =>
    model.priorWeight * (f.energy+1.5*f.meanDistance-0.75*f.radius) - preference(f));
  const mlOrder = greedyOrder(cost,metrics.distance,model.diversityWeight);
  return { diverseOrder: diverse, mlOrder, rankingReason: null };
}
