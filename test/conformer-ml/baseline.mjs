// Confirm that the prefix comparison reproduces a saved 0.10.1 checkout.
// The caller supplies the path to that checkout as the second argument.
import { build } from 'esbuild';
import { Resources } from 'openchemlib';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { isDeepStrictEqual as equal } from 'node:util';
import assert from 'node:assert/strict';
const root = process.argv[2], prev = process.argv[3];
assert.equal(JSON.parse(readFileSync(join(prev,'package.json'))).version,'0.10.1');
const shared=process.argv.includes('--shared');
const src=resolve(prev,'src');
const old=readFileSync(join(src,'conformer-model.js'),'utf8');
// Keep the original alignment, pruning and ordering functions intact.
// Supply recorded poses at the boundary just before the energy sort.
const tail=old.indexOf('  candidates.sort(');
assert(tail>old.indexOf('export function generate'));
const code=shared ? old.slice(0,old.indexOf('export function generate'))+
  'export function generate({candidates,maxConformers,attempted,rejected,uncertain}) {\n'+old.slice(tail) : old;
const es = await build({stdin:{contents:code,resolveDir:src},bundle:true,
  format:'esm',platform:'node',write:false,external:['openchemlib']});
const source=es.outputFiles[0].text.replaceAll('"openchemlib"',JSON.stringify(import.meta.resolve('openchemlib')));
const legacy=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
Resources.registerFromNodejs();
const rows=readFileSync(join(root,'input.jsonl'),'utf8').trim().split('\n').map(r=>JSON.parse(r));
let total=0,exact=0;
const grouped=new Map([10,20,32,50].map(k=>[k,0]));
for (const input of rows) {
  if (!shared && total===40) break;
  const stream=JSON.parse(gunzipSync(readFileSync(join(root,'samples',input.cod+'.gz'))));
  const limit=stream.maxConformers;
  if (stream.error || (!shared && grouped.get(limit)>=10)) continue;
  grouped.set(limit,grouped.get(limit)+1);
  const order=JSON.parse(readFileSync(join(root,'orders',input.cod+'.json'))).prior;
  if (order.error) continue;
  const candidates=stream.candidates.filter(r=>r.attempt<=order.limit);
  const result=legacy.generate(shared ? {candidates,maxConformers:order.limit,
    attempted:Math.min(stream.attempted,order.limit),rejected:order.attempted-candidates.length,uncertain:stream.uncertain} : input);
  const xyz=order.energy.map(id=>stream.candidates.find(c=>c.attempt===id).coordinates);
  const same=result.attempted===order.attempted && equal(xyz,result.conformers.map(c=>c.coordinates))
    && equal(result.diverseOrder.map(i=>order.energy[i]),order.diverse);
  if (same) exact++;
  total++;
  if (!shared || !same) console.log(input.cod,limit,result.conformers.length,same?'exact':'different');
}
console.log('Exact prior replay',exact,'of',total);
if (shared) assert.equal(exact,total);
else assert.equal(total,40);
// A second, independent generation can differ even with the same seed.
// Use --shared to test the legacy selection code on identical candidates.
