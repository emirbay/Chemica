// Recover the original carbon split from the pinned SD file. Only export the
// uncharged fitting rows and a separate calibration panel. Keep both outside Git.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { split, snapshot } from './nmr-records.mjs';

const [source, dir] = process.argv.slice(2);
if (!dir) throw new Error('Pass the SD or SD.gz file and an existing output directory');
const { train, test } = split(source, { includeCharged: true, expectedHash: snapshot });
const fixture = JSON.parse(gunzipSync(readFileSync(new URL('../test/nmr-5000.json.gz', import.meta.url))));
const digest = s => createHash('sha256').update(s).digest('hex');
const panel = fixture.cases.map(({id,key}) => id + '\t' + key + '\n').join('');
assert.equal(digest(panel), '2c179b708ab2862a8143224d83425e8952c1392218091b80c1588a85dfae6fc5');
const heldOut = new Set(fixture.cases.map(r => r.key));
const evaluation = train.filter(r => heldOut.has(r.key));
assert.equal(evaluation.map(({id,key}) => id + '\t' + key + '\n').join(''), panel);
assert.equal(heldOut.size, 5000);
const training = train.filter(r => !heldOut.has(r.key) && !r.charged);
assert.equal(training.length, 12680);
assert.equal(test.length, 615);
const excluded = new Set([...evaluation,...test].flatMap(r => [r.key, r.graph]));
assert(training.every(r => !excluded.has(r.key) && !excluded.has(r.graph)));
for (const [name, rows] of [['training', training], ['calibration', test]]) {
  const text = rows.map(({id,key,molfile,shifts}) =>
    JSON.stringify({ id, key, molfile, shifts: [...shifts] }) + '\n').join('');
  writeFileSync(dir + '/' + name + '.jsonl', text);
  console.log(name, rows.length, 'structures,', rows.reduce((n,r) => n+r.shifts.size,0), 'assigned carbons', digest(text));
}
