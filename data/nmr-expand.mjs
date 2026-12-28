// Build the release data or an independent evaluation fixture from nmr-prepare.
// Usage: node data/nmr-expand.mjs CACHE release|calibration|evaluation|ions OUTPUT
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';
import { snapshot } from './nmr-records.mjs';

const [cache, mode, output] = process.argv.slice(2);
if (!output || !['release', 'calibration', 'evaluation', 'ions'].includes(mode)) {
  throw new Error('Expected a prepared cache, a mode and an output path');
}
const data = JSON.parse(gunzipSync(readFileSync(cache)));
assert.equal(data.snapshot, snapshot);
const rows = data.rows;
assert.equal(rows.length, 20066);
assert.equal(new Set(rows.map(row => row.key)).size, rows.length);
const release = mode === 'release';
if (mode === 'ions') {
  // Exclude every net ion, including monoatomic counterions if ever added.
  for (const row of rows) {
    if (!row.charged || row.group !== 'training') continue;
    const mol = Molecule.fromMolfile(row.molfile);
    let charge = 0;
    for (let i = 0; i < mol.getAllAtoms(); i++) charge += mol.getAtomCharge(i);
    if (charge !== 0) row.group = 'ions';
  }
}
const training = release ? rows : rows.filter(r => r.group === 'training');
const queries = release ? [] : rows.filter(r => r.group === mode);
if (mode === 'ions') {
  assert.equal(queries.length, 221);
  assert.equal(training.length, 14230);
} else if (!release) {
  assert.equal(queries.length, mode === 'evaluation' ? 5000 : 615);
  assert.equal(training.length, 14451);
  assert(queries.every(r => !r.charged));
}

function emptyIndex() {
  return [null, ...Array.from({length: 4}, () => Object.create(null))];
}

// Legacy medians and counts are preserved and never pooled with the new
// observations. Four-column records are rebuildable from this snapshot.
function legacyIndex() {
  const input = new URL('./nmr/13c.json.gz', import.meta.url);
  const levels = JSON.parse(gunzipSync(readFileSync(input)));
  for (const level of levels.slice(1)) {
    for (const key in level) if (level[key].length === 4) delete level[key];
  }
  assert.equal(createHash('sha256').update(JSON.stringify(levels)).digest('hex'),
    'd18430bb456d549187f4e6ee60d5c659db902f90d3d26e82ef2fe13bf23a9a62');
  return levels;
}

function eachCode(site, add) {
  site.codes.forEach((code, i) => {
    add(i + 1, code);
    if (i < 2) add(i + 1, code + '\t' + site.rims[i]);
  });
}

const levels = release ? legacyIndex() : emptyIndex();
const needed = emptyIndex();
for (const row of queries) {
  for (const site of row.sites) eachCode(site, (i, key) => { needed[i][key] = true; });
}
const buckets = emptyIndex();
for (const row of training) {
  for (const site of row.sites) eachCode(site, (i, key) => {
    if (release ? Object.hasOwn(levels[i], key) : !needed[i][key]) return;
    const bucket = buckets[i][key] ??= { values: [], structures: 0 };
    if (bucket.last !== row.key) {
      bucket.last = row.key;
      bucket.structures++;
    }
    bucket.values.push(...site.values);
  });
}

const round = n => Number(n.toFixed(2));
let added = 0, refined = 0;
for (let i = 1; i < levels.length; i++) {
  for (const [key, { values, structures }] of Object.entries(buckets[i])) {
    if (key.includes('\t')) {
      if (structures < 3) continue;
      refined++;
    } else added++;
    const n = values.length;
    values.sort((a,b) => a-b);
    const median = (values[(n-1) >> 1] + values[n >> 1]) / 2;
    const mean = values.reduce((a,b) => a + b) / n;
    const sd = n === 1 ? null : round(Math.sqrt(values.reduce((a,b) => a + (b - mean) ** 2, 0) / (n-1)));
    levels[i][key] = [round(median), n, sd, structures];
  }
  buckets[i] = null;
}
const cases = queries.map(({id, key, molfile, sites}) => {
  const shifts = sites.flatMap(s => s.positions.map((pos, i) => [pos, s.values[i]]));
  return { id, key, molfile, shifts };
});
const result = release ? levels : { snapshot, mode, training: training.length, levels, cases };
const json = JSON.stringify(result);
const bytes = gzipSync(json, { level: 9 });
writeFileSync(output, bytes);
console.log({ mode, training: training.length, cases: cases.length, added, refined, bytes: bytes.length,
  digest: createHash('sha256').update(json).digest('hex') });
