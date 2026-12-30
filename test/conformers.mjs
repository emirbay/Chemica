import assert from 'node:assert/strict';
import { alignedRmsd } from '../src/conformer-model.js';
import { measure } from '../src/conformer-view.js';
import { exportSdf } from '../src/conformer-panel.js';

const shape = [[0,0,0],[1,0,0],[0,2,0],[0,0,3]];
const rotated = shape.map(([x,y,z]) => [7-y,1+x,9+z]);
const mirrored = shape.map(([x,y,z]) => [x,y,-z]);
assert(alignedRmsd(shape,rotated) < 1e-6);
assert(alignedRmsd(shape,mirrored) > 0.3);
assert.equal(alignedRmsd([[0,1,3]],[[2,0,5]]),0);
assert.equal(measure([[1,0,0],[1,3,4]]),5);
assert.equal(measure([[1,0,0],[0,0,0],[0,2,0]]),90);
assert.equal(measure([[1,0,0],[0,0,0],[-1,0,0]]),180);
const sdf = exportSdf({warnings:['Unspecified stereochemistry'],conformers:[
  { molfile: 'A\nM  END\n', energy: -5, relativeEnergy: 0 },
  { molfile: 'B\nM  END\n', energy: -4, relativeEnergy: 1 },
]});
assert.equal(sdf.split('$$$$\n').length,3);
assert(sdf.includes('<RELATIVE_KCAL_MOL>\n1.000000\n'));
assert(sdf.includes('Unspecified stereochemistry'));
console.log('Proper-rotation alignment, measurements and SDF records passed');

import { readFileSync } from 'node:fs';
import { read3D } from '../src/conformer-import.js';
import { diverseOrder } from '../src/conformer-ranking.js';

const metal = readFileSync(new URL('fixtures/gd-2010799.mol',import.meta.url),'utf8');
const [gd] = read3D(metal);
assert.equal(gd.atoms.length,40);
assert.equal(gd.atoms[0].element,'Gd');
assert.equal(gd.bonds.filter(b => b.type === 9).length,9);
assert.equal(gd.conformers[0].molfile,metal);
assert.equal(gd.conformers[0].energy,null);
assert(!exportSdf(gd).includes('MMFF94'));
// Published metal contacts from COD 2010799, in atom-file order.
const points = gd.conformers[0].coordinates;
const distances = gd.bonds.filter(b => b.type === 9).map(b => measure([points[b.a],points[b.b]]));
[2.496,2.469,2.433,2.482,2.449,2.447,2.475,2.415,2.470].forEach((v,i) => assert(Math.abs(v-distances[i]) < 0.003));
const pair = '\n  Chemica           3D\n\n  2  1  0  0  0  0  0  0  0  0999 V2000\n'
  +'    1.0000   -1.5000    0.0000 Fe  0  0  0  0  0  0  0  0  0  0  0  0\n'
  +'    3.0000   -1.5000    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0\n'
  +'  2  1  9  0  0  0  0\nM  CHG  1   1   2\nM  ISO  1   2  15\nM  END\n';
const data = pair+'>  <Source>\nRetain this field\n\n$$$$\n'+metal+'$$$$\n';
const records = read3D(data.replaceAll('\n','\r\n'));
assert.equal(records.length,2);
assert.equal(records[0].atoms[0].charge,2);
assert.equal(records[0].atoms[1].isotope,15);
assert.equal(records.map(exportSdf).join(''),data);
assert.throws(() => read3D(pair.replace('3D','2D')), /looks 2D/);
assert.throws(() => read3D(pair.replace('3.0000','1.0000')), /identical/);
assert.throws(() => read3D(pair.replace('3.0000','   NaN')), /coordinates/);
assert.throws(() => read3D(pair.replace('  2  1  9','  8  1  9')), /bond/);
assert.throws(() => read3D(metal.replace('40 48','41 48')), /count/);
assert.throws(() => read3D(metal.replace('M  V30 2 N','M  V30 1 N')), /atom number/);
assert.throws(() => read3D('$$$$\n'), /record/i);
assert.throws(() => read3D('x'.repeat(8*1024*1024+1)), /8 MiB/);
assert.throws(() => read3D((pair+'$$$$\n').repeat(501)), /500/);
const structures = [1,1.1,2].map((x,i) => ({relativeEnergy:i*0.25,coordinates:[[0,0,0],[x,0,0]]}));
const original = JSON.stringify(structures);
assert.deepEqual(diverseOrder([{element:'C'},{element:'C'}],structures),[0,2,1]);
assert.equal(JSON.stringify(structures),original);
console.log('File validation, raw SDF fields, nine experimental Gd contacts and alternate ordering passed');

import { automaticLimit } from '../src/conformer-model.js';
import { preference, rankConformers } from '../src/conformer-ml.js';
import { createHash } from 'node:crypto';
import { wedgeChecks, applyWedgeChecks } from '../src/conformer-handedness.js';

assert.deepEqual([0,2,3,4,5,6,7,10].map(n=>automaticLimit(n,24)),[10,10,20,20,32,32,50,50]);
assert.deepEqual([25,30,31,40].map(n=>automaticLimit(8,n)),[32,32,20,20]);
const artifact = file => readFileSync(new URL('../data/conformers/'+file,import.meta.url));
const model = JSON.parse(artifact('ranker.json'));
assert.equal(createHash('sha256').update(artifact('ranker.onnx')).digest('hex'),model.onnxSha256);
assert.equal(createHash('sha256').update(artifact('torsions.json')).digest('hex'),model.torsionSha256);
assert.equal(model.trees.length,36);
assert.throws(()=>preference({}),/Missing/);
for (const {x,score} of JSON.parse(readFileSync(new URL('fixtures/conformer-ranker.json',import.meta.url)))) {
  assert.equal(preference(Object.fromEntries(model.features.map((key,i)=>[key,x[i]]))),score);
}
const atoms = Array.from({length:7},(_,i)=>({element:'C',editorId:i+1}));
const bonds = atoms.slice(1).map((_,i)=>({a:i,b:i+1,order:1}));
const poses = [0,1,2].map(i=>({relativeEnergy:0.2*i,coordinates:atoms.map((_,j)=>[1.2*j,j%2,Math.sin(j+i)])}));
const {mlOrder} = rankConformers(atoms,bonds,poses);
assert.deepEqual([...mlOrder].sort(),[0,1,2]);
const moved = poses.map(p=>({...p,coordinates:p.coordinates.map(([x,y,z])=>[y+3,-x,z-4])}));
assert.deepEqual(rankConformers(atoms,bonds,moved).mlOrder,mlOrder);
assert.equal(rankConformers(atoms,bonds,poses.slice(0,1)).mlOrder,null);
for (const atom of [{isotope:13},{charge:-1}]) {
  assert.equal(rankConformers([{...atoms[0],...atom},...atoms.slice(1)],bonds,poses).mlOrder,null);
}
const mapped = '\n  Chemica           2D\n\n  4  3  0  0  0  0  0  0  0  0999 V2000\n'
  + [[0,0],[1,0],[0,1],[-1,-1]].map(([x,y],i)=>
    [x,y,0].map(v=>v.toFixed(4).padStart(10)).join('')+' C  0  0  0  0  0  0  0  0  0  '+(i+1)+'  0  0\n').join('')
  +'  1  2  1  1\n  1  3  1  0\n  1  4  1  0\nM  END\n';
const checks = wedgeChecks(mapped,new Map([['a0',1]]));
assert.equal(checks.length,1);
const observed = new Map();
for (const z of [1,-1,0]) {
  applyWedgeChecks(checks,observed,atoms,[[0,0,0],[1,0,z],[0,1,0],[-1,-1,0]]);
  assert.equal(observed.get('a0'),z===0 ? 0 : z===1 ? checks[0].parity : 3-checks[0].parity);
}
console.log('Sampling limits, ONNX fixtures, rigid rotations, fallback and wedge handedness passed');
