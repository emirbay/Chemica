// Use only the supplied training aggregates. Loading the shipped index here
// would contaminate the evaluation with lookup results for known molecules.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { snapshot } from '../data/nmr-records.mjs';
import { predict } from '../src/nmr-model.js';

const [path, csvPath] = process.argv.slice(2);
const fixture = path || new URL('./nmr-5000.json.gz', import.meta.url);
const raw = gunzipSync(readFileSync(fixture));
const digest = createHash('sha256').update(raw).digest('hex');

const { mode, training, levels, cases, snapshot: source } = JSON.parse(raw);
assert.equal(source, snapshot);
const ions = mode === 'ions';
if (mode === 'evaluation') assert.equal(digest, '122a24118979970e62d170b8bdb8d4353c0da20acafda1b0c01274a148875ef2');
if (ions) assert.equal(digest, 'dabdff8b0ab9cf6cc61358cb125ba3b842996020602494ff98189459b818d1f8');
assert.equal(training, ions ? 14230 : 14451);
assert(['calibration', 'evaluation', 'ions'].includes(mode));
assert.equal(cases.length, { calibration: 615, evaluation: 5000, ions: 221 }[mode]);
assert.equal(new Set(cases.map(c => c.key)).size, cases.length);
if (mode === 'evaluation') {
  const ids = cases.map(c => c.id + '\t' + c.key + '\n').join('');
  assert.equal(createHash('sha256').update(ids).digest('hex'),
    '2c179b708ab2862a8143224d83425e8952c1392218091b80c1588a85dfae6fc5');
}
console.log(mode, cases.length, 'structures, training', training, 'fixture', digest);

// Same reference structures and group assignments for both methods.
// The baseline uses unconditioned HOSE medians, including shallow matches.
const plain = levels.map(level => level &&
  Object.fromEntries(Object.entries(level).filter(([code]) => !code.includes('\t'))));
const csv = ['nmrshiftdb2_id,connectivity,atoms,observed_ppm,predicted_ppm,mean_absolute_error_ppm,level,refined,observations,structures,sd,confidence,plain_ppm,plain_error_ppm'];
const results = [];
let carbons = 0, unmatched = 0, missingAtoms = 0, complete = 0;
const mean = xs => xs.reduce((sum,x) => sum+x, 0) / xs.length;
for (const { id, key, molfile, shifts } of cases) {
  const measured = new Map(shifts);
  assert.equal(measured.size, shifts.length, id);
  const input = { molfile, carbonAtoms: [...measured.keys()], hasFormalCharge: ions, deuterated: false };
  const { signals, unmatched: missing } = predict(input, levels);
  const baseline = new Map(predict(input, plain).signals.map(s => [s.atoms.join(' '), s.ppm]));
  const groups = [...signals, ...missing];
  const atoms = groups.flatMap(s => s.atoms).sort((a,b) => a-b);
  assert.deepEqual(atoms, input.carbonAtoms.sort((a,b) => a-b), id);
  assert.equal(baseline.size, signals.length, id);
  carbons += atoms.length;
  unmatched += missing.length;
  missingAtoms += missing.flatMap(s => s.atoms).length;
  if (!missing.length) complete++;
  for (const s of groups) {
    const observed = s.atoms.map(atom => measured.get(atom));
    const ids = s.atoms.join(' ');
    const row = [id, key, ids, observed.join(' ')];
    if (s.level) {
      const old = baseline.get(ids);
      const error = mean(observed.map(v => Math.abs(v - s.ppm)));
      const previous = mean(observed.map(v => Math.abs(v - old)));
      assert(Number.isFinite(error) && Number.isFinite(previous), id);
      results.push({ error, previous, confidence: s.confidence, level: s.level, refined: s.refined });
      row.push(s.ppm, error.toFixed(6), s.level, s.refined, s.observations, s.structures, s.std,
        s.confidence, old, previous.toFixed(6));
    }
    if (csvPath) {
      row.length = 14;
      csv.push(row.join(','));
    }
  }
}
if (csvPath) writeFileSync(csvPath, csv.join('\n') + '\n');
console.log({carbons, missingAtoms, unmatched, complete});
function describe(label, rows, field = 'error') {
  const errors = rows.map(r => r[field]).sort((a,b) => a-b);
  const n = errors.length;
  assert(n, 'No matches in ' + label);
  const stats = { n, mae: mean(errors), median: (errors[(n-1)>>1] + errors[n>>1])/2,
    p90: errors[Math.ceil(0.9*n)-1], within2: errors.filter(e => e <= 2 + 1e-9).length * 100/n,
    above10: errors.filter(e => e > 10 + 1e-9).length };
  console.log(label, JSON.stringify(stats, (_,v) => typeof v === 'number' ? +v.toFixed(3) : v));
  return stats;
}
const before = describe('Plain HOSE', results, 'previous');
const after = describe('Refined HOSE', results);
for (const level of [2,3,4,5]) describe('Level ' + level, results.filter(r => r.level === level));
const refined = results.filter(r => r.refined);
describe('Refined subset before', refined, 'previous');
describe('Refined subset after', refined);
const labels = ions ? ['medium', 'low'] : ['high', 'medium', 'low'];
const bands = labels.map(label => describe(label, results.filter(r => r.confidence === label)));
assert.equal(bands.reduce((sum, band) => sum + band.n, 0), results.length);
for (let i = 1; i < bands.length; i++) {
  assert(bands[i-1].mae < bands[i].mae && bands[i-1].within2 > bands[i].within2, 'Confidence ordering regressed');
}
assert(carbons - missingAtoms >= (ions ? 0.90 : 0.98) * carbons, 'Matched atom coverage regressed');
assert(after.mae < before.mae && after.above10 < before.above10, 'Refinement must improve both metrics');
// Regression limits on the fixed snapshots. Never tune the predictor on these cases.
if (mode === 'evaluation') {
  assert.equal(carbons, 50567);
  assert(missingAtoms <= 72 && after.mae < 2.71 && after.above10 <= 2160);
  assert(bands[0].within2 > 90 && bands[1].within2 > 70);
}
if (ions) {
  assert.equal(carbons, 1931);
  assert(missingAtoms <= 188 && after.mae < 5.07 && after.above10 <= 226);
}
