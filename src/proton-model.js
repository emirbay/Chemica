import { protonEnvironments } from './proton-context.js';
import { adjustAromatic } from './proton-aromatic.js';
import { validateSolvent } from './proton-solvents.js';

function confidence({ level, structures, std, unresolved, pairLevel }, ambiguous) {
  if (unresolved || level === 3 || pairLevel === 3 || structures < 2 || std == null || std > 0.45) return 'low';
  if (!ambiguous && !pairLevel && level === 5 && structures >= 3 && std <= 0.25) return 'high';
  return 'medium';
}

// At each depth, prefer a key which retains the bonds and ring sizes at
// the fragment boundary. Flat HOSE codes are the next choice at that depth.
const priority = ['b3', '5', 'b2', '4', 'o1', 'b1', 'r', 'ox', 'n', 'p'];
const rank = k => priority.indexOf(k.refined ? k.key.split(':')[0] : String(k.level));
export const bySpecificity = (a, b) => rank(a) - rank(b);
function lookup(keys, database, solvent, gap = false) {
  for (const { key, level, refined } of keys) {
    // Do not estimate geminal separations from element-only neighborhoods.
    if (gap && /^(?:[np]|ox):/.test(key)) continue;
    const pooled = database.entries[key];
    if (!Array.isArray(pooled) || (gap && !(pooled[4] >= 3))) continue;
    const oxygen = /^(?:o1|ox):/.test(key);
    if (oxygen && pooled[1] < 3) continue;
    const specific = database.solvents?.[solvent]?.[key];
    const useSolvent = specific?.[gap ? 4 : 1] >= 3;
    const [ppm, structures, std, separation, pairs] = useSolvent ? specific : pooled;
    const used = useSolvent ? solvent : 'all';
    if (gap) return { pairGap: separation, pairStructures: pairs, pairLevel: level, pairSolvent: used };
    const hit = { ppm, structures, std, observations: structures, level, refined, solventUsed: used };
    if (oxygen) hit.oxygenEnvironment = key.slice(key.lastIndexOf('/') + 1);
    return hit;
  }
}

export function predictProtons({ molfile, deuterated = false, tritiated = false, solvent = 'all' }, database) {
  validateSolvent(solvent);
  const { groups, ambiguous } = protonEnvironments(molfile);
  const signals = [], unmatched = [], exchangeable = [], warnings = [];
  const methylenes = new Map();
  for (const g of groups) {
    if (g.type !== 'CH2' || g.count !== g.atoms.length) continue;
    const key = g.atoms.join(',');
    if (!methylenes.has(key)) methylenes.set(key, []);
    methylenes.get(key).push(g);
  }
  let protonCount = 0;
  for (const { keys, aromatic, ...group } of groups) {
    protonCount += group.count;
    group.unresolved = false;
    if (group.exchangeable) {
      exchangeable.push({ ...group, status: 'exchangeable' });
      continue;
    }
    // Estimate a common midpoint first. A stereotopic ID cannot tell us
    // which hydrogen was downfield in an unordered reference assignment.
    const pair = group.type === 'CH2' && methylenes.get(group.atoms.join(','));
    const paired = pair?.length === 2;
    const common = paired ? keys.filter(k => pair.every(g => g.keys.some(t => t.key === k.key))) : keys;
    common.sort(bySpecificity);
    const match = lookup(common, database, solvent);
    if (!match) {
      unmatched.push({ ...group, status: 'unmatched' });
      continue;
    }
    const signal = { ...group, ...match, status: 'predicted' };
    if (aromatic && !paired) Object.assign(signal, adjustAromatic(aromatic, match, database.aromatic));
    if (paired) {
      signal.hydrogens = pair.flatMap(g => g.hydrogens).sort((a,b) => a-b);
      const gap = lookup(common, database, solvent, true);
      if (gap?.pairGap > 0) {
        Object.assign(signal, gap, { unordered: true });
        signal.ppm = +(match.ppm + (group.id === pair[0].id ? -1 : 1) * gap.pairGap / 2).toFixed(4);
      } else signal.unresolved = true;
    }
    signal.confidence = confidence(signal, ambiguous);
    signals.push(signal);
  }
  const solventMatches = signals.filter(s => s.solventUsed !== 'all').length;
  if (signals.some(s => s.unordered)) warnings.push('CH₂ pairs show two estimated shifts. Either hydrogen could give the higher shift.');
  signals.sort((a,b) => b.ppm - a.ppm || a.atoms[0] - b.atoms[0]);
  if (deuterated || tritiated) warnings.push('²H and ³H are excluded from the proton count. Isotope shifts are not modeled.');
  if (!protonCount) warnings.push('No ¹H nuclei in this drawing.');
  if (exchangeable.length) warnings.push('Exchangeable hydrogens are counted separately. Their shifts depend on sample conditions.');
  if (unmatched.length) warnings.push('No matching ¹H reference for atom numbers ' +
    [...new Set(unmatched.flatMap(s => s.atoms))].sort((a,b) => a-b).join(', ') + '.');
  if (signals.some(s => s.unresolved)) warnings.push('Separate protons on the same atom could not be resolved. Assignments are listed separately.');
  if (ambiguous) warnings.push('Stereochemistry is unspecified. Some assignments may change when stereobonds are drawn.');
  const method = signals.some(s => s.aromaticCorrection != null) ? 'HOSE+ridge' : 'HOSE';
  return { nucleus: '1H', method, solvent, solventMatches, source: 'nmrshiftdb2', protonCount, signals, unmatched,
    exchangeable, warnings, reference: null, hasFormalCharge: false, deuterated, tritiated, ambiguousStereo: ambiguous };
}
