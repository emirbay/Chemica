// Validate all labels and the independent test split before interpreting results.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { preference } from '../../src/conformer-ml.js';
import assert from 'node:assert/strict';

const root=process.argv[2];
const load=file=>JSON.parse(readFileSync(join(root,file+'.json')));
const rows=load('training'), expected=load('onnx-scores');
assert.equal(rows.length,4695);
assert.equal(rows.length,expected.length);
assert.equal(new Set(rows.map(r=>r.cod)).size,650);
const max=Math.max(...rows.map(({features},i)=>Math.abs(preference(features)-expected[i])));
assert.equal(max,0);
const prior=load('previous'), torsions=load('torsions'), panel=load('panel'), audit=load('audit/panel');
assert.deepEqual([prior.length,torsions.length,panel.length,audit.length],[650,1974,5000,100]);
assert.deepEqual(new Set(rows.map(r=>r.cod)),new Set(prior.map(r=>r.cod)));
for (const key of ['cod','doi','key']) {
  const seen=new Set();
  for (const sample of [prior,torsions,panel,audit]) {
    const ids=new Set(sample.map(r=>r[key].toLowerCase()));
    if (key!=='doi' || sample!==prior) assert.equal(ids.size,sample.length);
    for (const id of ids) {
      assert(!seen.has(id),'Repeated '+key+' across sets: '+id);
      seen.add(id);
    }
  }
}
console.log('XGBoost / ONNX / browser parity on',rows.length,'examples, maximum difference',max);
console.log('Separate COD IDs, connectivity keys and publication DOIs across all four sets');
