// Reproduce the assignment coefficients from the 0.9.2 training files.
// Usage: node data/proton-swaps.mjs DIRECTORY [--check]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { protonEnvironments } from '../src/proton-context.js';
import { predictProtons } from '../src/proton-model.js';
import { compareNMR } from '../src/nmr-comparison.js';
import { pairVector, coefficients } from '../src/proton-swaps.js';
import { fitAromatic } from './proton-aromatic-fit.mjs';
import { contribute, stats } from './proton-reference.mjs';

const hash = b => createHash('sha256').update(b).digest('hex');
const dir = process.argv[2];
const { training, manifest } = JSON.parse(gunzipSync(readFileSync('test/proton-training.json.gz')));
const records = ['train','additional'].flatMap(part => {
  const raw = readFileSync(join(dir, part + '.jsonl'));
  assert.equal(hash(raw), manifest.splits[part].sha256);
  return raw.toString().trim().split('\n').map(s => JSON.parse(s));
});
assert.deepEqual(records.map(r => r.key), training.map(([k]) => k));
assert.equal(new Set(records.map(r => r.graph)).size, 3950);
for (const record of records) {
  record.fold = parseInt(hash(record.key).slice(0,2), 16) % 5;
  record.groups = protonEnvironments(record.molfile).groups;
}

function trainFold(fold) {
  const buckets = new Map(), aromatics = [];
  for (const row of records) if (row.fold !== fold) contribute(row, row.groups, buckets, aromatics);
  const entries = Object.fromEntries([...buckets].map(([key,rows]) => [key, stats(rows)]));
  return { entries, solvents:{}, aromatic:fitAromatic(aromatics) };
}

// Use complete spectra for labels. For each possible exchange compare the
// number of compatible groups before and after. Equal outcomes have no label.
// Two corrected groups carry twice the weight of one corrected group.
const examples = [];
for (let fold = 0; fold < 5; fold++) {
  const model = trainFold(fold);
  for (const { molfile, sites, complete, fold: k } of records) {
    if (k !== fold || complete === false) continue;
    const pred = predictProtons({ molfile },model);
    const peaks = [...new Set(Object.values(sites).flat())].sort((a,b) => b-a);
    const { rows } = compareNMR(pred, peaks, { matching:'distance' });
    for (const r of rows) {
      if (!r.ambiguous || r.observed === null) continue;
      for (const q of rows) {
        if (q.signalIndex <= r.signalIndex || q.observed === null || !q.ambiguous || r.atoms.join() === q.atoms.join()) continue;
        if (!r.candidates.includes(q.peakIndex) || !q.candidates.includes(r.peakIndex)) continue;
        const a = r.atoms.flatMap(i => sites[i] || []), b = q.atoms.flatMap(i => sites[i] || []);
        const gain = Number(a.includes(q.observed)) + Number(b.includes(r.observed))
          - Number(a.includes(r.observed)) - Number(b.includes(q.observed));
        const x = pairVector(pred.signals[r.signalIndex],pred.signals[q.signalIndex],r.observed,q.observed);
        for (let i = 0; i < Math.abs(gain); i++) examples.push({ x, target:Number(gain > 0) });
      }
    }
  }
  console.log('Fold',fold+1,'cumulative weighted examples',examples.length);
}

function logisticFit(rows) {
  const dims = rows[0].x.length;
  const beta = new Float64Array(dims), logits = new Float64Array(rows.length);
  const data = Array.from({ length:dims },(_,j) => Float64Array.from(rows,r => r.x[j]));
  for (let pass=0; pass<35; pass++) {
    for (let j=0; j<dims; j++) {
      const col = data[j];
      let grad = -5*beta[j], hess = 5;
      for (let i=0; i<rows.length; i++) {
        if (!col[i]) continue;
        const p = 1/(1+Math.exp(-logits[i]));
        grad += col[i]*(rows[i].target-p);
        hess += p*(1-p)*col[i]**2;
      }
      const change = grad/hess;
      beta[j] += change;
      for (let i=0; i<rows.length; i++) logits[i] += change*col[i];
    }
  }
  return Array.from(beta,v => +v.toFixed(6));
}
const fitted = logisticFit(examples);
console.log(JSON.stringify(fitted));
if (process.argv.includes('--check')) {
  assert.equal(examples.length,22185);
  assert.deepEqual(fitted,coefficients);
  console.log('All 50 proton swap coefficients reproduced');
}
