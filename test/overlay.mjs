import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareModels } from '../src/conformer-align.js';
import { read3D } from '../src/conformer-import.js';
import { transform } from '../src/conformer-fit.js';
import { overlaySdf } from '../src/conformer-compare-panel.js';

const file=readFileSync(new URL('../demo/aspirin-1515581.sdf',import.meta.url),'utf8');
const [aspirin]=read3D(file);
const {coordinates}=aspirin.conformers[0];
function model(elements,bonds,xyz) {
  return {atoms:elements.split(' ').map(element=>({element,charge:0,isotope:0})),
    bonds:bonds.map(([a,b,order=1])=>({a,b,order})),conformers:[{coordinates:xyz}]};
}
function reorder(m,order) {
  const atom=i=>order.indexOf(i);
  return {atoms:order.map(i=>m.atoms[i]),bonds:m.bonds.map(b=>({...b,a:atom(b.a),b:atom(b.b)})),
    conformers:m.conformers.map(({coordinates})=>({coordinates:order.map(i=>coordinates[i])}))};
}
const moved=p=>p.map(([x,y,z])=>[y-32,z+5,x+132]);
const mirrored=p=>p.map(([x,y,z])=>[x,y,-z]);
const reverse=m=>reorder(m,m.atoms.map((_,i)=>i).reverse());
const probe=reverse(aspirin);
probe.conformers[0].coordinates=moved(probe.conformers[0].coordinates);
const before=JSON.stringify([probe,aspirin]);
const result=compareModels(probe,aspirin);
assert.equal(result.heavyAtoms,13);
assert(result.fits[0].rmsd<1e-10);
assert.equal(JSON.stringify([probe,aspirin]),before);
for (const p of result.fits[0].pairs) {
  assert.equal(p.moving+p.reference,12);
  assert(p.distance<1e-10);
  const xyz=transform(probe.conformers[0].coordinates[p.moving],result.fits[0]);
  assert(Math.hypot(...xyz.map((v,k)=>v-coordinates[p.reference][k]))<1e-10);
}
const arom=structuredClone(aspirin);
const ring=arom.atoms.map((a,i)=>i).filter(i=>arom.atoms[i].element==='C' &&
  arom.bonds.filter(b=>[b.a,b.b].includes(i)).every(b=>b.order===1||arom.atoms[b.a+b.b-i].element==='C'));
const cycle=arom.bonds.filter(b=>ring.includes(b.a)&&ring.includes(b.b));
assert.equal(cycle.length,6);
for (const b of cycle) b.type=b.order=3-b.order;
assert(compareModels(arom,aspirin).fits[0].rmsd<1e-10);
for (const b of cycle) b.type=4;
assert(compareModels(arom,aspirin).fits[0].rmsd<1e-10);

const chiral=model('C F Cl Br H',[[0,1],[0,2],[0,3],[0,4]],[[0,0,0],[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]]);
const heavy=model('C F Cl Br',[[0,1],[0,2],[0,3]],moved(chiral.conformers[0].coordinates.slice(0,4)));
const fitted=compareModels(chiral,reverse(heavy)).fits[0];
assert.equal(fitted.pairs.length,4);
assert.equal(fitted.coordinates.length,5);
assert(fitted.rmsd<1e-10);
const mirror=structuredClone(heavy);
mirror.conformers[0].coordinates=mirrored(mirror.conformers[0].coordinates);
assert.throws(()=>compareModels(chiral,mirror),/stereochemistry/);
const alkene=model('F C C Cl',[[0,1],[1,2,2],[2,3]],[[0,1,0],[1,0,0],[2,0,0],[3,-1,0]]);
const cis=structuredClone(alkene);
cis.conformers[0].coordinates[3][1]=1;
assert.throws(()=>compareModels(cis,alkene),/stereochemistry/);
const chain=model('C C C C',[[0,1],[1,2],[2,3]],[[0,1,0],[1,0,0],[2,0,0],[3,-1,1]]);
const flipped=reverse(chain);
const flex=structuredClone(chain);
flex.conformers.push(...flipped.conformers);
const both=compareModels(flex,chain);
assert(both.fits.every(f=>f.rmsd<1e-10));
assert.notDeepEqual(both.fits[0].pairs,both.fits[1].pairs);
const reflected=structuredClone(chain);
reflected.conformers[0].coordinates=mirrored(chain.conformers[0].coordinates);
assert(compareModels(reflected,chain).fits[0].rmsd>0.1);
for (const edit of [m=>m.atoms[1].charge=1,m=>m.atoms[3].isotope=13,m=>m.bonds[1].order=2,m=>m.atoms[1].element='O']) {
  const wrong=structuredClone(chain);
  edit(wrong);
  assert.throws(()=>compareModels(wrong,chain),/structures differ/);
}
const split=structuredClone(chain);
split.bonds.splice(1,1);
assert.throws(()=>compareModels(split,chain),/single connected/);
assert.throws(()=>compareModels({...chain,fragments:[chain]},chain),/fragment/);
assert.throws(()=>compareModels({...chain,conformers:[{coordinates:[]}]},chain),/positions/);
assert.throws(()=>compareModels(chain,flex),/one reference/);
const [gd]=read3D(readFileSync(new URL('fixtures/gd-2010799.mol',import.meta.url),'utf8'));
assert.throws(()=>compareModels(gd,gd),/metal complexes/);
const output=overlaySdf(aspirin,compareModels(aspirin,aspirin),0,aspirin);
assert.equal(read3D(output).length,2);
assert(output.endsWith(aspirin.sdf));
console.log('Rigid fit, identity, permutation, independent symmetry, aromaticity, stereo, invalid inputs and overlay exports passed');
