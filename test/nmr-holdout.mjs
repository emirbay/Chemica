// Usage: node test/nmr-holdout.mjs /path/to/nmrshiftdb2withsignals.sd[.gz] [results.csv]
// The shipped index has no compound IDs. Rebuild a temporary reference index
// from a disjoint set of structures before scoring the experimental spectra.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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

// Spectrum 0 only. SD assignments use zero-based atom numbers. Require
// one explicit assignment per carbon, without guessing or ordering peaks.
function readRecord(block) {
  if (!block.includes('> <Spectrum 13C 0>') || /<[^>]*Program>/i.test(block)) return;
  const fields = Object.fromEntries([...block.matchAll(/^> <([^>\n]+)>\n([^\n]*)/gm)].map(m => [m[1], m[2].trim()]));
  const key = fields['INChI key']?.split('-')[0];
  const id = fields['nmrshiftdb2 ID'];
  if (!/^[A-Z]{14}$/.test(key ?? '') || !/^\d+$/.test(id ?? '')) return;
  const lines = block.slice(0, block.indexOf('M  END') + 6).split('\n');
  if (!lines[3]?.endsWith('V2000')) return;
  const n = Number(lines[3].slice(0, 3));
  if (!(n >= 2 && n <= 40)) return;
  const labels = lines.slice(4, 4 + n).map(line => line.slice(31, 34).trim());
  if (!labels.every(a => /^(C|N|O|F|P|S|Cl|Br|I|Si)$/.test(a))) return;
  const shifts = new Map();
  for (const entry of fields['Spectrum 13C 0'].split('|').filter(Boolean)) {
    const [ppm, , pos] = entry.split(';');
    if (!/^\d+$/.test(pos) || !ppm.trim() || !(+ppm >= -50 && +ppm <= 300)
        || labels[+pos] !== 'C' || shifts.has(+pos + 1)) return;
    shifts.set(+pos + 1, +ppm);
  }
  if (!shifts.size || shifts.size !== labels.filter(a => a === 'C').length) return;
  // The molfile atom map preserves the original experimental assignment.
  for (let i = 0; i < n; i++) {
    const line = lines[i + 4];
    lines[i + 4] = line.slice(0, 60) + String(i + 1).padStart(3) + line.slice(63);
  }
  const molfile = lines.join('\n') + '\n';
  const mol = Molecule.fromMolfile(molfile);
  mol.ensureHelperArrays(Molecule.cHelperNeighbours);
  if (mol.getAllAtoms() !== n || mol.getFragmentNumbers(new Array(n), false, false) !== 1) return;
  for (let i = 0; i < n; i++) {
    if (mol.getAtomMapNo(i) !== i + 1 || mol.getAtomLabel(i) !== labels[i]
        || mol.getAtomCharge(i) || mol.getAtomMass(i) || mol.getAtomRadical(i)) return;
    mol.setAtomMapNo(i, 0);
  }
  mol.stripStereoInformation();
  const graph = mol.getIDCode();
  const field = Number(fields['Field Strength [MHz]']?.match(/^0:(\S+)/)?.[1]);
  const test = field > 0 && /^0:Chloroform-D1 \(CDCl3\)(?:$| \d+:)/.test(fields.Solvent);
  const assisted = /predict|calculat|simulat/i.test(fields['Assignment Method'] ?? '');
  return { key, graph, id, shifts, molfile, test, assisted };
}

function split(path) {
  const bytes = readFileSync(path);
  const data = path.endsWith('.gz') ? gunzipSync(bytes) : bytes;
  console.log('SD SHA-256', createHash('sha256').update(data).digest('hex'));
  const records = data.toString('latin1').split(/\$\$\$\$\r?\n/)
    .map(block => readRecord(block.replaceAll('\r', ''))).filter(Boolean);
  // Give measured CDCl3 records priority. Exclude any reference sharing
  // either the connectivity block of the InChIKey or a stereo-stripped graph.
  const keys = new Set(), graphs = new Set();
  const train = [], test = [];
  for (const heldOut of [true, false]) {
    for (const row of records) {
      if (row.test !== heldOut || keys.has(row.key) || graphs.has(row.graph)) continue;
      keys.add(row.key);
      graphs.add(row.graph);
      (heldOut ? test : train).push(row);
    }
  }
  assert(train.length && test.length, 'No eligible reference or test structures');
  assert.equal(keys.size, train.length + test.length);
  assert.equal(graphs.size, train.length + test.length);
  console.log({ eligible: records.length, train: train.length, test: test.length, assisted: test.filter(x => x.assisted).length });
  return { train, test };
}

function buildIndex(train) {
  const levels = [null, ...Array.from({ length: 4 }, () => Object.create(null))];
  let processed = 0;
  for (const { molfile, shifts } of train) {
    if (++processed % 5000 === 0) console.log('Building reference index', processed, '/', train.length);
    const mol = Molecule.fromMolfile(molfile);
    for (let i = 0; i < mol.getAllAtoms(); i++) mol.setAtomMapNo(i, 0);
    mol.ensureHelperArrays(Molecule.cHelperNeighbours);
    const ids = mol.getDiastereotopicAtomIDs();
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
      const old = confidence(s.level, s.observations, s.std, radius <= s.level);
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
    stats('Previous ' + label, rows.filter(r => r.old === label));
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
console.log('Disjoint index, held-out measurements');
evaluate(test, buildIndex(train), process.argv[3]);
