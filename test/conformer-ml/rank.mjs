// Recompute pruning separately within each budget. The legacy order uses
// the first 10/20 attempts, exactly as before. Later attempts cannot displace
// a pose in the baseline. No crystal data or labels enter this step.
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { setTimeout as delay } from 'node:timers/promises';
import { finish } from '../../src/conformer-model.js';
import { createHash } from 'node:crypto';

const root = process.argv[2], folder = join(root,'orders');
const inputs = readFileSync(join(root,'input.jsonl'),'utf8').trim().split('\n').map(row => JSON.parse(row).cod);
mkdirSync(folder,{recursive:true});
const stamp = createHash('sha256');
for (const file of ['src/conformer-model.js','src/conformer-handedness.js','src/conformer-ml.js','src/conformer-ranking.js',
  'src/conformer-features.js','src/conformer-torsions.js','data/conformers/ranker.json','data/conformers/torsions.json']) {
  stamp.update(readFileSync(file));
}
const digest = stamp.digest('hex');
const version = join(folder,'method.sha256');
if (existsSync(version) && readFileSync(version,'utf8') !== digest) throw Error('Ranking code changed. Use a new output folder.');
writeFileSync(version,digest);
function summarize(stream,limit) {
  const candidates = stream.candidates.filter(r=>r.attempt<=limit);
  if (!candidates.length) return {error:'No usable candidate at this budget'};
  const attempted = Math.min(limit,stream.attempted);
  const result = finish({...stream,candidates,maxConformers:limit,attempted,rejected:attempted-candidates.length});
  const ids = result.conformers.map(p=>candidates.find(c=>c.coordinates===p.coordinates).attempt);
  const byId = i => ids[i];
  return {limit,attempted,kept:ids.length,energy:ids,diverse:result.diverseOrder.map(byId),
    ml:result.mlOrder?.map(byId) ?? null};
}
let lastCount=-1,stale=0;
do {
  let remaining=0;
  for (const cod of inputs) {
    const dest=join(folder,cod+'.json');
    if (existsSync(dest)) continue;
    const file=join(root,'samples',cod+'.gz');
    if (!existsSync(file)) { remaining++; continue; }
    const stream=JSON.parse(gunzipSync(readFileSync(file)));
    let record;
    if (stream.error) record={cod,error:stream.error};
    else {
      const limit = stream.rotors>=3 ? 20 : 10;
      const current = summarize(stream,stream.maxConformers);
      record={cod,rotors:stream.rotors,rejected:stream.rejected,current,
        prior:limit===stream.maxConformers ? current : summarize(stream,limit)};
    }
    writeFileSync(dest+'.tmp',JSON.stringify(record));
    renameSync(dest+'.tmp',dest);
  }
  if (remaining!==lastCount) console.log('ranked',inputs.length-remaining,'/',inputs.length);
  if (!remaining || !process.argv.includes('--watch')) break;
  stale=remaining===lastCount ? stale+1 : 0;
  if (stale>60) throw Error('No new samples for 5 minutes.');
  lastCount=remaining;
  await delay(5000);
} while(true);
