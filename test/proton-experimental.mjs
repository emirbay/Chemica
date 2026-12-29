// One measured target per distinct assignment. Equivalent parents with
// identical measured shifts share a target. Geminal pairs are unordered.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { Molecule } from 'openchemlib';
import { predictProtons } from '../src/proton-model.js';

import { solventFor } from '../src/proton-solvents.js';

const load = name => JSON.parse(gunzipSync(readFileSync(name)));
const db = load('data/nmr/1h.json.gz');
const { training, manifest } = load('test/proton-training.json.gz');
// Pin each evaluated panel independently of the generated manifest.
const fingerprints = {
  calibration: '587d4223d98e412c8c602634da72fa07e7409839b8cf85dd185c4cf59c3670df',
  test: 'b0740cbc3087a19383ec3933222ddaa9d7045686fb217540c90bdb7dde4934b7',
  fresh: 'ded5eab62d2d8492abaeac92ea921020b1ac911abae8036a4aade83876040e3e',
};
const seen = new Set();
function unique(key, graph) {
  assert(!seen.has(key) && !seen.has(graph), 'Leakage across partitions');
  seen.add(key);
  seen.add(graph);
}
training.forEach(([key, graph]) => unique(key, graph));
assert.equal(training.length, manifest.splits.train.count + manifest.splits.additional.count);
assert.equal(createHash('sha256').update(JSON.stringify(db)).digest('hex'), manifest.index);
const useSolvent = process.argv.includes('--solvents');
const set = process.argv.includes('--fresh') ? 'fresh' : process.argv.includes('--calibration') ? 'calibration' : 'test';
const input = load('test/proton-' + set + '.json.gz');
for (const split of ['calibration', 'test', 'fresh']) {
  const rows = split === set ? input : load('test/proton-' + split + '.json.gz');
  assert.equal(rows.length, manifest.splits[split].count);
  assert.equal(manifest.splits[split].fixture, fingerprints[split]);
  const hash = createHash('sha256');
  for (const row of rows) {
    unique(row.key, row.graph);
    if (split === 'fresh') assert(row.sid && row.complete && !row.solvent);
    else assert(row.evidence && row.field > 0 && row.solvent);
  }
  assert.equal(hash.update(JSON.stringify(rows)).digest('hex'), manifest.splits[split].fixture);
}
const mean = a => a.reduce((s,v) => s+v, 0) / a.length;
function evaluate(model) {
  const results = [];
  for (const { id, spectrum, molfile, sites, solvent, field } of input) {
    const requested = useSolvent ? solventFor(solvent) : 'all';
    const mol = Molecule.fromMolfile(molfile);
    mol.ensureHelperArrays(Molecule.cHelperRings);
    const aromatic = new Set();
    for (let i = 0; i < mol.getAtoms(); i++) if (mol.isAromaticAtom(i)) aromatic.add(mol.getAtomMapNo(i));
    const { signals, unmatched } = predictProtons({ molfile, solvent: requested }, model);
    const groups = [...signals,...unmatched];
    const scored = new Set();
    for (const [parent, observed] of Object.entries(sites)) {
      const relevant = groups.filter(s => s.atoms.includes(+parent));
      const key = relevant.map(s => s.id).sort().join(',') + '/' + observed.join(',');
      if (relevant.length && scored.has(key)) continue;
      scored.add(key);
      const candidates = relevant.filter(s => s.ppm != null).sort((a,b) => a.ppm - b.ppm);
      const measuredGap = observed.length === 2 ? +(observed[1] - observed[0]).toFixed(5) : null;
      const predictedGap = candidates.length === 2 ? +(candidates[1].ppm - candidates[0].ppm).toFixed(5) : null;
      // One recorded shift cannot determine whether two distinct H coincide.
      // Compare their mean, never select the one closest to the measurement.
      if (observed.length === 1 && candidates.length === 2) {
        candidates.splice(0, 2, { ppm: +mean(candidates.map(c => c.ppm)).toFixed(5), confidence: 'pooled',
          solventUsed: candidates[0].solventUsed, pairSolvent: candidates[0].pairSolvent });
      }
      if (observed.length === 2 && candidates.length === 1 &&
          Math.abs(candidates[0].ppm - observed[1]) < Math.abs(candidates[0].ppm - observed[0])) {
        candidates.unshift(null);
      }
      observed.forEach((ppm, i) => {
        const hit = candidates[i];
        results.push({ id, spectrum, parent, solvent, field, split: observed.length === 2,
          requested, used: hit?.solventUsed, measuredGap, predictedGap, gapSolvent: hit?.pairSolvent,
          aromatic: aromatic.has(+parent), correction: hit?.aromaticCorrection,
          oxygenEnvironment: relevant[0]?.oxygenEnvironment,
          measured: ppm, prediction: hit?.ppm, level: hit?.level, confidence: hit?.confidence,
          unresolved: hit?.unresolved, error: hit ? +Math.abs(ppm - hit.ppm).toFixed(5) : null });
      });
    }
  }
  return results;
}

function report(label, rows) {
  const errors = rows.filter(r => r.error != null).map(x => x.error).sort((a,b) => a-b);
  const mae = mean(errors);
  console.log(label, errors.length + '/' + rows.length, (100*errors.length/rows.length).toFixed(2)+'%',
    'MAE', mae.toFixed(4), 'median', errors[Math.floor(errors.length/2)], 'p90', errors[Math.ceil(errors.length*.9)-1]);
  return { mae, coverage: errors.length / rows.length };
}
console.log(set, input.length, 'structures');
const rows = evaluate(db);
const { mae, coverage } = report(useSolvent ? 'Requested solvent' : 'All solvents', rows);
console.log('Within 0.5 ppm', rows.filter(r => r.error != null && r.error <= .5).length,
  'over 1 ppm', rows.filter(r => r.error > 1).length, 'largest', Math.max(...rows.map(r => r.error ?? 0)));
const downfield = rows.filter(r => r.measured > 8.5);
const rings = rows.filter(r => r.aromatic);
const downfieldRings = downfield.filter(r => r.aromatic);
report('Aromatic C–H', rings);
const tail = report('Above 8.5 ppm', downfield);
const tailRings = report('Aromatic above 8.5 ppm', downfieldRings);
if (set === 'fresh') {
  assert.equal(downfield.length, 63);
  assert.equal(downfieldRings.length, 42);
  assert(tail.coverage === 1 && tail.mae < .36, 'Downfield ¹H regression');
  assert(tailRings.coverage === 1 && tailRings.mae < .34, 'Downfield aromatic regression');
  assert(mae < .205, 'Regression on additional 300 molecules');
  const outlier = rows.find(r => r.id === '20177809' && r.parent === '15');
  assert(outlier && outlier.measured === 6.48 && !outlier.aromatic && outlier.confidence === 'low');
}
console.log('Downfield mean measured minus predicted', mean(downfield.filter(r => r.error != null)
  .map(r => r.measured - r.prediction)).toFixed(4));
if (set === 'test') {
  // Keep the fluorinated ether in all scores pending independent verification.
  const outlier = rows.find(r => r.id === '60009027' && r.parent === '12');
  assert(outlier && outlier.measured === 9.99 && !outlier.aromatic && outlier.confidence === 'low');
}
if (useSolvent) {
  const specific = rows.filter(r => r.used && r.used !== 'all');
  if (specific.length) report('Solvent-specific midpoints or shifts', specific);
  console.log('Eligible targets', rows.filter(r => r.requested !== 'all').length, 'pooled fallback',
    rows.filter(r => r.requested !== 'all' && r.used === 'all').length);
}
for (const field of ['confidence', 'level', 'split']) {
  for (const value of new Set(rows.map(r => r[field]))) {
    if (value != null) report(field + ' ' + value, rows.filter(r => r[field] === value));
  }
}
for (const solvent of new Set(rows.map(r => r.solvent))) {
  report(solvent || 'Unknown solvent', rows.filter(r => r.solvent === solvent));
}
const byMolecule = input.map(r => rows.filter(x => x.id === r.id));
const moleculeErrors = byMolecule.map(a => a.filter(r => r.error !== null).map(r => r.error)).filter(a => a.length);
console.log('Molecule MAE',mean(moleculeErrors.map(mean)).toFixed(4), 'on', moleculeErrors.length,
  'complete', byMolecule.filter(a => a.every(r => r.error !== null)).length, 'of', byMolecule.length,
  'unresolved predictions', rows.filter(r => r.unresolved).length);
if (process.argv.includes('--csv')) {
  const file = process.argv[process.argv.indexOf('--csv')+1];
  const line = fields => fields.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',');
  writeFileSync(file, [line(Object.keys(rows[0])), ...rows.map(r => line(Object.values(r)))].join('\n') + '\n');
}
// Coverage of numerical estimates and resolution of distinct peaks differ.
const splitRows = rows.filter(r => r.split);
const unresolvedPairs = new Set(splitRows.filter(r => r.unresolved).map(r => r.id + '/' + r.parent));
console.log('Split pairs with coincident estimates', unresolvedPairs.size, 'of', splitRows.length / 2);
console.log('Targets after counting each tied pair once', rows.filter(r => r.error != null).length - unresolvedPairs.size, 'of', rows.length);
const pairs = splitRows.filter((_,i) => i%2 === 0);
const comparable = pairs.filter(r => r.predictedGap != null);
console.log('Pairs with distinct estimates', comparable.filter(r => r.predictedGap > 0).length, 'of', pairs.length,
  'gap MAE', mean(comparable.map(r => Math.abs(r.measuredGap-r.predictedGap))).toFixed(4),
  'zero-gap baseline', mean(comparable.map(r => r.measuredGap)).toFixed(4));
console.log('Single recorded shifts with two distinct estimates', rows.filter(r => !r.split && r.predictedGap > 0).length);
assert.equal(input.length, set === 'fresh' ? 300 : 86);
assert.equal(rows.length, { calibration: 577, test: 574, fresh: 1985 }[set]);
assert(coverage >= .99 && mae < .28, 'Regression in coverage or mean absolute shift error');
assert(comparable.filter(r => r.predictedGap > 0).length >= pairs.length * .8);
assert(mean(comparable.map(r => Math.abs(r.measuredGap-r.predictedGap))) < .22);
if (useSolvent && set === 'test') assert(rows.filter(r => r.used && r.used !== 'all').length >= 100);
