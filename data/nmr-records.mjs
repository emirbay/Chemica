// Shared assignment checks for the historical CDCl3 split and the release benchmark.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';

export const snapshot = '0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe';

// Spectrum 0 only. SD assignments use zero-based atom numbers. Require
// one explicit assignment per carbon, without guessing or ordering peaks.
export function readRecord(block, includeCharged = false) {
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
  // Some exported single bonds carry the crossed-double-bond stereo flag 3.
  // OpenChemLib otherwise changes their order. Preserve the explicit order
  // and leave stereochemistry unspecified on those single bonds.
  const bonds = Number(lines[3].slice(3, 6));
  for (let i = 4 + n; i < 4 + n + bonds; i++) {
    const line = lines[i];
    if (line.slice(6, 12) === '  1  3') lines[i] = line.slice(0, 9) + '  0' + line.slice(12);
  }
  const molfile = lines.join('\n') + '\n';
  const mol = Molecule.fromMolfile(molfile);
  mol.ensureHelperArrays(Molecule.cHelperNeighbours);
  if (mol.getAllAtoms() !== n || mol.getFragmentNumbers(new Array(n), false, false) !== 1) return;
  let charged = false;
  for (let i = 0; i < n; i++) {
    if (mol.getAtomCharge(i)) charged = true;
    if (mol.getAtomMapNo(i) !== i + 1 || mol.getAtomLabel(i) !== labels[i]
        || (charged && !includeCharged) || mol.getAtomMass(i) || mol.getAtomRadical(i)) return;
    mol.setAtomMapNo(i, 0);
  }
  for (let i = 0; i < bonds; i++) {
    const line = lines[4 + n + i];
    const bond = mol.getBond(+line.slice(0, 3) - 1, +line.slice(3, 6) - 1);
    assert(bond >= 0 && mol.getBondOrder(bond) === +line.slice(6, 9), 'Changed bond order in ' + id);
  }
  mol.stripStereoInformation();
  const graph = mol.getIDCode();
  const field = Number(fields['Field Strength [MHz]']?.match(/^0:(\S+)/)?.[1]);
  const test = !charged && field > 0 && /^0:Chloroform-D1 \(CDCl3\)(?:$| \d+:)/.test(fields.Solvent);
  const assisted = /predict|calculat|simulat/i.test(fields['Assignment Method'] ?? '');
  return { key, graph, id, shifts, molfile, test, assisted, charged };
}

export function split(path, { includeCharged = false, expectedHash } = {}) {
  const bytes = readFileSync(path);
  const data = path.endsWith('.gz') ? gunzipSync(bytes) : bytes;
  const digest = createHash('sha256').update(data).digest('hex');
  if (expectedHash) assert.equal(digest, expectedHash, 'Unexpected nmrshiftdb2 export');
  console.log('SD SHA-256', digest);
  const records = data.toString('latin1').split(/\$\$\$\$\r?\n/)
    .map(block => readRecord(block.replaceAll('\r', ''), includeCharged)).filter(Boolean);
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
