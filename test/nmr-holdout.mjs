// Usage: node test/nmr-holdout.mjs /path/to/nmrshiftdb2withsignals.sd[.gz] [results.csv]
// The shipped index has no compound IDs. Rebuild a temporary reference index
// from a disjoint set of structures before scoring the experimental spectra.
import assert from 'node:assert/strict';
import { carbonEnvironments } from '../src/nmr-context.js';
import { split } from '../data/nmr-records.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';
import { confidence, hoseCodes, predict } from '../src/nmr-model.js';

const round = x => Number(x.toFixed(2));
const mean = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length;
function median(xs) {
  const a = xs.slice().sort((x, y) => x - y);
  return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2;
}

function buildIndex(train) {
  const levels = [null, ...Array.from({ length: 4 }, () => Object.create(null))];
  let processed = 0;
  for (const { molfile, shifts } of train) {
    if (++processed % 5000 === 0) console.log('Building reference index', processed, '/', train.length);
    const mol = Molecule.fromMolfile(molfile);
    for (let i = 0; i < mol.getAllAtoms(); i++) mol.setAtomMapNo(i, 0);
    mol.ensureHelperArrays(Molecule.cHelperNeighbours);
    const { ids } = carbonEnvironments(mol);
    for (const [pos, ppm] of shifts) {
      const codes = hoseCodes(ids[pos - 1]);
      for (let i = 1; i < codes.length; i++) (levels[i][codes[i]] ??= []).push(ppm);
    }
  }
  for (const level of levels.slice(1)) {
    for (const [code, values] of Object.entries(level)) {
      const n = values.length, avg = mean(values);
      const sd = n === 1 ? null : round(Math.sqrt(values.reduce((sum, x) => sum + (x - avg) ** 2, 0) / (n - 1)));
      level[code] = [round(median(values)), n, sd];
    }
  }
  console.log('Reference codes by level', levels.slice(1).map(x => Object.keys(x).length));
  return levels;
}

function evaluate(test, levels, csvPath) {
  const rows = [];
  const csv = ['nmrshiftdb2_id,connectivity,atoms,observed_ppm,predicted_ppm,mean_absolute_error_ppm,level,observations,sd,whole,previous_rating,rating'];
  let total = 0, matched = 0, unmatched = 0, complete = 0;
  for (const { molfile, shifts, id, key, assisted } of test) {
    const input = { molfile, carbonAtoms: [...shifts.keys()], hasFormalCharge: false, deuterated: false };
    const result = predict(input, levels);
    const mol = Molecule.fromMolfile(molfile);
    mol.ensureHelperArrays(Molecule.cHelperNeighbours);
    const groups = [...result.signals, ...result.unmatched];
    assert.deepEqual(groups.flatMap(g => g.atoms).sort((a,b) => a-b), [...shifts.keys()].sort((a,b) => a-b), id);
    total += shifts.size;
    unmatched += result.unmatched.length;
    if (!result.unmatched.length) complete++;
    for (const s of groups) {
      const measured = s.atoms.map(i => shifts.get(i));
      const columns = [id, key, s.atoms.join(' '), measured.join(' ')];
      if (!s.level) {
        if (csvPath) csv.push(columns.concat(Array(8).fill('')).join(','));
        continue;
      }
      matched += s.atoms.length;
      const root = s.atoms[0] - 1;
      const radius = Math.max(...Array.from({length: mol.getAtoms()}, (_, i) => mol.getPathLength(root, i)));
      assert.equal(s.saturated, radius < s.level, id);
      const old = confidence(s.level, s.observations, s.std, radius <= s.level, s.atoms.length, s.structures);
      // Every experimental assignment contributes, with equal weight per group.
      const error = mean(measured.map(ppm => Math.abs(s.ppm - ppm)));
      rows.push({ old, rating: s.confidence, saturated: s.saturated, assisted, error });
      if (csvPath) csv.push([...columns, s.ppm, error.toFixed(6), s.level, s.observations,
        s.std, s.saturated, old, s.confidence].join(','));
    }
  }
  assert(rows.length, 'No measured carbons matched');
  if (csvPath) writeFileSync(csvPath, csv.join('\n') + '\n');
  console.log({ total, matched, signals: rows.length, unmatched, complete });
  function stats(label, subset) {
    if (!subset.length) return console.log(label, 'n=0');
    const errors = subset.map(r => r.error).sort((a,b) => a-b);
    const n = errors.length;
    console.log(label, { n, mae: round(mean(errors)), median: round(median(errors)),
      p90: round(errors[Math.ceil(n * 0.9) - 1]), within2: round(100 * errors.filter(e => e <= 2 + 1e-9).length / n) });
  }
  stats('All matched', rows);
  for (const label of ['high', 'medium', 'low']) {
    stats('Old radius, same thresholds ' + label, rows.filter(r => r.old === label));
    stats('Current ' + label, rows.filter(r => r.rating === label));
  }
  stats('Changed rating', rows.filter(r => r.old !== r.rating));
  stats('Whole query', rows.filter(r => r.saturated));
  stats('Excluding records mentioning prediction or calculation', rows.filter(r => !r.assisted));
}

if (!process.argv[2]) throw new Error('Supply nmrshiftdb2withsignals.sd as the first argument');
const { train, test } = split(process.argv[2]);
console.log('Shipped index, overlap unknown');
evaluate(test, JSON.parse(gunzipSync(readFileSync(new URL('../data/nmr/13c.json.gz', import.meta.url)))));
console.log('Disjoint plain HOSE index, historical CDCl3 calibration panel');
evaluate(test, buildIndex(train), process.argv[3]);
