// Offline only. Run carbon-prepare.mjs first. No HOSE predictions or held-out
// measurements are used as features or targets in this fit.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';
import { carbonFeatures, carbonGraph, carbonFamilies } from '../src/carbon-ridge.js';
import { snapshot } from './nmr-records.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const input = readFileSync(process.argv[2], 'utf8');
const trainingHash = sha(input);
assert.equal(trainingHash, 'cda3aa773a6582ba181f397a33fe2473173ce5f99cb739a9cab607a7a9d31ecc');
const keys = [];
const sets = new Map(carbonFamilies.map(f => [f, { columns: new Map(), y: [] }]));
let assignments = 0;

for (const line of input.trim().split('\n')) {
  const { key, molfile, shifts } = JSON.parse(line);
  const mol = Molecule.fromMolfile(molfile);
  for (let i = 0; i < mol.getAllAtoms(); i++) {
    assert.equal(mol.getAtomMapNo(i), i+1);
    mol.setAtomMapNo(i, 0);
  }
  const nodes = carbonGraph(mol);
  assert(nodes);
  const groups = new Map();
  for (const [position, ppm] of shifts) {
    assert.equal(nodes[position-1].element, 'C');
    const { family, features } = carbonFeatures(nodes, position - 1);
    const id = features.join('|');
    if (!groups.has(id)) groups.set(id, { family, features, values: [] });
    groups.get(id).values.push(ppm);
    assignments++;
  }
  // One target per distinct descriptor vector in each structure.
  for (const { family, features, values } of groups.values()) {
    const { y, columns } = sets.get(family);
    values.sort((a,b) => a-b);
    const row = y.length;
    y.push((values[(values.length-1)>>1] + values[values.length>>1]) / 2);
    for (const name of features) {
      if (!columns.has(name)) columns.set(name, { name, rows: [], counts: [], beta: 0, support: 0 });
      const col = columns.get(name);
      if (col.last !== key) {
        col.last = key;
        col.support++;
      }
      if (col.rows.at(-1) === row) col.counts[col.counts.length-1]++;
      else {
        col.rows.push(row);
        col.counts.push(1);
      }
    }
  }
  keys.push(key);
}
assert.equal(new Set(keys).size, 12680);
assert.equal(assignments, 128590);

// Robust ridge. Cyclic coordinate descent on weighted least squares with
// an unpenalized intercept, then downweight large residuals (Huber IRLS).
const options = { minStructures: 3, penalty: 2, huber: 3, passes: 4, sweeps: 30 };
function fit({ columns, y }) {
  const active = [...columns.values()].filter(c => c.support >= options.minStructures);
  active.sort((a,b) => b.rows.length - a.rows.length || (a.name < b.name ? -1 : 1));
  const n = y.length;
  const residual = Float64Array.from(y);
  const weights = new Float64Array(n).fill(1);
  let intercept = 0;
  for (let pass = 0; pass < options.passes; pass++) {
    for (const c of active) {
      let norm = 0;
      for (let j = 0; j < c.rows.length; j++) norm += weights[c.rows[j]] * c.counts[j] ** 2;
      c.norm = norm;
    }
    for (let step = 0; step < options.sweeps; step++) {
      let sum = 0, total = 0;
      for (let i = 0; i < n; i++) {
        sum += residual[i] * weights[i];
        total += weights[i];
      }
      const delta = sum / total;
      intercept += delta;
      for (let i = 0; i < n; i++) residual[i] -= delta;
      for (const c of active) {
        const { rows, counts, norm, beta } = c;
        let gradient = -options.penalty * beta;
        for (let j = 0; j < rows.length; j++) gradient += counts[j]*weights[rows[j]]*residual[rows[j]];
        const change = gradient / (norm + options.penalty);
        c.beta += change;
        for (let j = 0; j < rows.length; j++) residual[rows[j]] -= change*counts[j];
      }
    }
    for (let i = 0; i < n; i++) weights[i] = Math.min(1, options.huber / Math.abs(residual[i]));
  }
  return { rows: n, intercept: +intercept.toFixed(6),
    coefficients: Object.fromEntries(active.map(c => [c.name, +c.beta.toFixed(6)])) };
}

const families = {};
for (const [name, data] of sets) {
  const fitData = fit(data);
  families[name] = fitData;
  console.log(name, fitData.rows, 'rows,', Object.keys(fitData.coefficients).length, 'terms');
}
const model = JSON.stringify({ nucleus: '13C', version: 1, snapshot, trainingHash,
  structures: keys.length, assignments, options, families });
const writeGzip = (path, text) => writeFileSync(new URL(path, import.meta.url), gzipSync(text, { level: 9 }));
writeGzip('nmr/13c-ridge.json.gz', model);
writeGzip('../test/carbon-training.json.gz', JSON.stringify({ keys, modelHash: sha(model) }));
console.log('Model SHA-256', sha(model));
