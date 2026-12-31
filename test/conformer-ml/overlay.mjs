// Reuse the locked crystal data and independently measured RDKit distances.
// Example: node test/conformer-ml/overlay.mjs ../output/Chemica-0.10.2/crystals output-dir
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { compareModels } from '../../src/conformer-align.js';
import { read3D } from '../../src/conformer-import.js';

const root=process.argv[2], out=process.argv[3];
mkdirSync(out,{recursive:true});
const json = path=>JSON.parse(readFileSync(path));
const unzip = path=>JSON.parse(gunzipSync(readFileSync(path)));
const pn=json(join(out,'pn-control.json'));
const panel=json(join(root,'panel.json'));
const sdf=readFileSync(join(root,'references.sdf'),'utf8').split(/^\${4}\n/m);
const totals={attempted:0,unavailable:0,compared:0,poses:0,failed:0,errors:0,worst:0,above:0,rdkitAbove:0,rdkitWorst:0,pnChecked:0};
const dest=['cod,index,attempt,js_rmsd,rdkit_rmsd,matched_rule_rmsd,difference,closest,heavy_atoms'];
const errors=[];
const start=Date.now();
for (const [k,{cod}] of panel.entries()) {
  if (process.argv[4] && cod!==process.argv[4]) continue;
  const dir=existsSync(join(root,'post/orders',cod+'.json')) ? join(root,'post') : root;
  const order=json(join(dir,'orders',cod+'.json'));
  totals.attempted++;
  if (order.error) { totals.unavailable++; continue; }
  const scores=join(dir,'rescore/scores',cod+'.json');
  const {rmsds}=json(existsSync(scores)?scores:join(dir,'scores',cod+'.json'));
  const {candidates}=unzip(join(dir,'samples',cod+'.gz'));
  const ids=order.current.energy;
  const poses=ids.map(i=>candidates.find(c=>c.attempt===i));
  const {atoms,bonds}=poses[0];
  const moving={atoms,bonds,conformers:poses};
  assert(sdf[k].includes('\n'+cod+'\n'));
  try {
    const [ref]=read3D(sdf[k]);
    const before=performance.now();
    const comparison=compareModels(moving,ref);
    const ms=performance.now()-before;
    if (ms>300) console.log('Slow',cod,ms.toFixed(1));
    totals.compared++;
    let error=0;
    comparison.fits.forEach(({rmsd,rotation:R,pairs,coordinates},i)=>{
      const expected=rmsds[ids[i]];
      assert(Number.isFinite(expected) && Number.isFinite(rmsd));
      const raw=Math.abs(rmsd-expected);
      if (raw>1e-5) totals.rdkitAbove++;
      totals.rdkitWorst=Math.max(totals.rdkitWorst,raw);
      const control=pn[cod]?.[ids[i]] ?? expected;
      if (pn[cod]) {
        assert(comparison.warnings.some(w=>w.includes('P–N')));
        totals.pnChecked++;
      }
      const diff=Math.abs(rmsd-control);
      totals.worst=Math.max(totals.worst,diff);
      totals.poses++;
      if (diff>1e-5) totals.above++;
      error=Math.max(error,diff);
      assert.equal(new Set(pairs.map(p=>p.reference)).size,comparison.heavyAtoms);
      for (const {moving:u,reference:v} of pairs) assert.equal(atoms[u].element,ref.atoms[v].element);
      const det=R[0].reduce((s,v,j)=>s+v*(R[1][(j+1)%3]*R[2][(j+2)%3]-R[2][(j+1)%3]*R[1][(j+2)%3]),0);
      assert(Math.abs(det-1)<1e-10);
      const dist=(pts,u,v)=>Math.hypot(...pts[u].map((x,k)=>x-pts[v][k]));
      for (const {a,b} of bonds) assert(Math.abs(dist(coordinates,a,b)-dist(poses[i].coordinates,a,b))<1e-9);
      dest.push([cod,i,ids[i],rmsd,expected,control,diff,Number(i===comparison.bestIndex),pairs.length].join(','));
    });
    if (error>1e-5) {
      totals.errors++;
      errors.push([cod,error]);
    }
  } catch (e) {
    totals.failed++;
    errors.push([cod,e.message]);
  }
  if (totals.attempted%500===0) console.log(k+1,Date.now()-start,'ms',totals.failed,totals.errors);
}
console.log(totals,errors.slice(0,8));
writeFileSync(join(out,'overlay.csv'),dest.join('\n')+'\n');
writeFileSync(join(out,'summary.json'),JSON.stringify({totals,errors},null,2)+'\n');
if (!process.argv[4]) {
  assert.equal(totals.attempted,5000);
  assert.equal(totals.compared,4950);
  assert.equal(totals.poses,49106);
  assert.equal(totals.pnChecked,47);
  assert.equal(totals.above,0);
  assert.equal(totals.failed,0);
}
