// Reuse the frozen prediction panels. The automatic run sees unique ppm
// positions only. The independent reference run uses known atom assignments.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { predict } from '../src/nmr-model.js';
import { predictProtons } from '../src/proton-model.js';
import { compareNMR } from '../src/nmr-comparison.js';

const output = process.argv[2];
// Pin coverage and compatibility as well as errors. Matching fewer difficult
// peaks could otherwise improve a reported MAE while harming assignments.
const baseline = {
  '1h-test': [574,537,609,498,291,417,214,523,.24944,.43899],
  '1h-fresh': [1985,1848,2153,1745,1180,1433,880,1773,.18359,.32200],
  '13c': [43243,42682,43068,40042,30819,25256,16191,42956,1.85861,3.23703],
};
const revised = {
  '1h-test':[294,12,4,1,3,1],
  '1h-fresh':[1181,20,7,6,5,5],
  '13c':[31142,4368,1728,1405,740,583],
};
function load(path, digest) {
  const bytes = gunzipSync(readFileSync(path + '.json.gz'));
  if (digest) assert.equal(createHash('sha256').update(bytes).digest('hex'), digest);
  return JSON.parse(bytes);
}
const training = load('test/proton-training');
const db = load('data/nmr/1h');
const sha = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
assert.equal(sha(db), training.manifest.index);
const keys = new Set(training.training.flat());
const ridge = load('data/nmr/13c-ridge', 'eec4c2d1db8f88d76a1c84f1a19e99ae00ae94520fc303ccd441748e9c54a174');
const carbonKeys = new Set(load('test/carbon-training','75a8e8eebcdd411807a646e02df3eba96c003ba5e386bc6d5932cf642ef7e3a7').keys);
const mean = xs => xs.reduce((sum,x) => sum+x,0)/xs.length;
const errors = xs => ({ mae: mean(xs.map(Math.abs)), rmse: Math.sqrt(mean(xs.map(x => x*x))) });
const sorted = values => [...values].sort((a,b) => b-a);

// Resample whole molecules, keeping all competing peaks together. The two
// methods pair exactly the same number of peaks within each molecule.
function pairedInterval(pairs) {
  let state = 111;
  const reps = [];
  for (let k=0; k<10000; k++) {
    let total = 0, gain = 0;
    for (let i=0; i<pairs.length; i++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const pair = pairs[Math.floor((state >>> 0) / 4294967296 * pairs.length)];
      total += pair.n;
      gain += pair.delta;
    }
    if (total) reps.push(100 * gain / total);
  }
  reps.sort((a,b) => a-b);
  return [.025,.975].map(q => +reps[Math.floor(q*reps.length)].toFixed(3));
}

function run(panel, cases, predictCase) {
  const csv = ['id,spectrum,signal,atoms,predicted_ppm,known_group_ppm,automatic_ppm,automatic_delta_ppm,compatible,ambiguous,known_pair_ppm,known_delta_ppm,distance_ppm,distance_compatible,reassigned'];
  const molecules = ['id,spectrum,predicted,distinct_measured,matched,compatible,ambiguous,missing,extra,auto_mae,auto_rmse,known_pairs,known_mae,known_rmse,distance_compatible,changed_rows,gained,lost'];
  const all = [], verified = [], pairs = [];
  let oldCorrect = 0, oldReview = 0, oldFlaggedCorrect = 0, changed = 0;
  let gained = 0, lost = 0, better = 0, worse = 0, oldExact = 0;
  let example = null;
  let predictions = 0, distinct = 0, targets = 0, omitted = 0, exact = 0, correct = 0, ambiguous = 0, flaggedCorrect = 0;
  for (const record of cases) {
    const { id, spectrum } = record;
    const result = predictCase(record);
    const { signals, unmatched } = result;
    const byAtom = record.sites || Object.fromEntries(record.shifts.map(([atom,v]) => [atom,[v]]));
    const groups = new Map();
    for (const [i,s] of [...signals,...unmatched].entries()) {
      const label = s.atoms.join(' ');
      if (!groups.has(label)) groups.set(label, { indices: [], observed: [] });
      const g = groups.get(label);
      if (i < signals.length) g.indices.push(i);
      // Equivalent atoms share a target only for identical reported values.
      const unique = new Map(s.atoms.filter(a => byAtom[a]).map(a => [byAtom[a].join(','), byAtom[a]]));
      g.observed = sorted([...unique.values()].flat());
    }
    for (const atom of Object.keys(byAtom)) assert([...signals,...unmatched].some(s => s.atoms.includes(+atom)), id);
    const known = [], overrides = {};
    for (const { indices, observed } of groups.values()) {
      // Unordered proton pairs are sorted only within their actual parent.
      // A different number of targets and predictions has no unique mapping.
      indices.forEach((i,k) => { overrides[i] = indices.length === observed.length ? known.length + k : null; });
      known.push(...observed);
    }
    const blind = sorted(new Set(known));
    const auto = compareNMR(result, 'ppm\n' + blind.join('\n'));
    const distance = compareNMR(result, blind, { matching:'distance' });
    assert.equal(auto.matched, distance.matched, 'Coverage changed on ' + id);
    assert.equal(auto.ambiguous, distance.ambiguous, 'Review count changed on ' + id);
    assert.equal(new Set(auto.rows.filter(r => r.peakIndex !== null).map(r => r.peakIndex)).size,auto.matched);
    oldReview += distance.ambiguous;
    const reference = compareNMR(result, known, { overrides });
    const actual = [];
    let hits = 0, previous = 0, up = 0, down = 0;
    for (const r of auto.rows) {
      const i = r.signalIndex, label = r.atoms.join(' ');
      const truth = groups.get(label).observed;
      const paired = reference.rows[i];
      const compatible = r.observed === null ? null : truth.includes(r.observed);
      const before = distance.rows[i];
      const oldHit = before.observed === null ? null : truth.includes(before.observed);
      assert.equal(r.distancePeakIndex,before.peakIndex);
      assert.equal(r.reassigned,before.peakIndex !== r.peakIndex);
      if (r.reassigned) assert(r.ambiguous && !r.manual && (r.peakIndex === null || r.candidates.includes(r.peakIndex)));
      if (oldHit) previous++;
      if (oldHit && before.ambiguous) oldFlaggedCorrect++;
      if (compatible && !oldHit) up++;
      if (!compatible && oldHit) down++;
      if (r.observed !== null) {
        all.push(r.delta);
        if (compatible) hits++;
        if (r.ambiguous && compatible) flaggedCorrect++;
      }
      if (paired.observed !== null) {
        assert.equal(paired.observed, truth[groups.get(label).indices.indexOf(i)]);
        actual.push(signals[i].ppm - paired.observed);
      }
      csv.push([id,spectrum,i+1,label,r.predicted,truth.join(' '),r.observed,r.delta,compatible,r.ambiguous,paired.observed,paired.delta,before.observed,oldHit,r.reassigned].join(','));
    }
    if (actual.length) {
      const { mae, rmse } = errors(actual);
      assert(Math.abs(mae-reference.mae) < 1e-10 && Math.abs(rmse-reference.rmse) < 1e-10);
    } else assert.equal(reference.mae, null);
    if (up > down && !example) example = { id, peaks:blind,
      rows:auto.rows.filter(r => r.reassigned).map(r => [r.atoms, r.predicted, blind[r.distancePeakIndex],r.observed]) };
    if (previous === signals.length && previous === blind.length) oldExact++;
    if (hits > previous) better++;
    if (hits < previous) worse++;
    oldCorrect += previous;
    gained += up;
    lost += down;
    changed += auto.reassigned;
    pairs.push({ n:auto.matched, delta:hits-previous });
    verified.push(...actual);
    correct += hits;
    predictions += signals.length;
    targets += known.length;
    distinct += blind.length;
    omitted += unmatched.length;
    ambiguous += auto.ambiguous;
    if (hits === signals.length && hits === blind.length) exact++;
    molecules.push([id,spectrum,signals.length,blind.length,auto.matched,hits,auto.ambiguous,auto.missing,
      auto.extra.length,auto.mae,auto.rmse,reference.matched,reference.mae,reference.rmse,previous,auto.reassigned,up,down].join(','));
  }
  const stats = { panel, molecules: cases.length, targets, distinct, predictions, omitted, matched: all.length, correct,
    ambiguous, flaggedCorrect, exact, oldCorrect, oldFlaggedCorrect, oldExact, changed, gained, lost, better, worse, intervalPP:pairedInterval(pairs), example, automatic: errors(all), verified: verified.length, assigned: errors(verified) };
  console.log(JSON.stringify(stats));
  assert.deepEqual([targets,distinct,predictions,all.length,oldCorrect,oldReview,oldFlaggedCorrect,verified.length,
    +stats.assigned.mae.toFixed(5),+stats.assigned.rmse.toFixed(5)], baseline[panel]);
  assert.deepEqual([correct,changed,gained,lost,better,worse],revised[panel]);
  assert.equal(oldCorrect + gained - lost, correct);
  assert.equal(correct - flaggedCorrect, oldCorrect - oldFlaggedCorrect);
  assert(correct > oldCorrect, 'Automatic assignment regression on ' + panel);
  if (output) {
    writeFileSync(join(output, panel + '-assignments.csv'), csv.join('\n') + '\n');
    writeFileSync(join(output, panel + '-molecules.csv'), molecules.join('\n') + '\n');
  }
  return stats;
}
for (const [set, hash] of [['test','b0740cbc3087a19383ec3933222ddaa9d7045686fb217540c90bdb7dde4934b7'],
  ['fresh','ded5eab62d2d8492abaeac92ea921020b1ac911abae8036a4aade83876040e3e']]) {
  const records = load('test/proton-' + set);
  assert.equal(sha(records), hash);
  for (const { key, graph } of records) {
    assert(!keys.has(key) && !keys.has(graph));
    keys.add(key);
    keys.add(graph);
  }
  run('1h-' + set, records, ({ molfile }) => predictProtons({ molfile, solvent: 'all' }, db));
}
const carbon = load('test/nmr-5000','122a24118979970e62d170b8bdb8d4353c0da20acafda1b0c01274a148875ef2');
assert.equal(carbon.cases.length,5000);
assert(carbon.cases.every(c => !carbonKeys.has(c.key)));
run('13c', carbon.cases, ({ molfile, shifts }) => predict({
  molfile, carbonAtoms: shifts.map(([a]) => a), hasFormalCharge: false, deuterated: false,
}, carbon.levels, ridge));
