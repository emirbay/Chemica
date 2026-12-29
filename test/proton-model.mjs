import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';
import { protonEnvironments } from '../src/proton-context.js';
import { predictProtons } from '../src/proton-model.js';

const read = path => JSON.parse(gunzipSync(readFileSync(path)));
const database = read('data/nmr/1h.json.gz');
const { training } = read('test/proton-training.json.gz');
assert.equal(database.version, 2);
assert.equal(training.length, 3950);
assert.equal(training.filter(r => r[5] && r[6] > 0).length, 724);
assert.equal(training.filter(r => !r[8]).length, 32);
assert.equal(training.filter(r => r[7] > 0).length, 479);
assert(training.every(r => r[7] === null || Number.isFinite(r[7]) && r[7] > 0));
assert(training.filter(r => !r[8]).every(r => r[9]));
assert(training.slice(692).every(r => r[4] && (r[8] || (r[5] && r[6] > 0))));
assert.equal(Object.keys(database.entries).length, 42410);
assert.equal(Object.keys(database.solvents).length, 6);
for (const table of Object.values(database.solvents)) {
  for (const [key, [,n,,gap,pairs]] of Object.entries(table)) {
    assert(n >= 3 && n <= database.entries[key][1]);
    if (gap != null) assert(gap > 0 && pairs > 0 && pairs <= n);
  }
}
for (const [ppm,n,sd] of Object.values(database.entries)) {
  assert(Number.isFinite(ppm) && Number.isInteger(n) && n > 0);
  assert(n === 1 ? sd === null : Number.isFinite(sd) && sd >= 0);
}
function input(smiles) {
  const mol = Molecule.fromSmiles(smiles);
  for (let i = 0; i < mol.getAllAtoms(); i++) mol.setAtomMapNo(i, i+1);
  return { molfile: mol.toMolfile() };
}
function predict(smiles) {
  const source = input(smiles);
  const { groups } = protonEnvironments(source.molfile);
  const result = predictProtons(source, database);
  for (const g of groups) {
    assert(g.keys.every(k => k.level >= 4 || k.level === 3 && k.refined));
    assert(g.count > 0 && g.atoms.every(i => i > 0));
  }
  const all = [...result.signals, ...result.exchangeable, ...result.unmatched];
  assert.equal(new Set(all.map(g => g.id)).size, groups.length);
  assert.equal(result.protonCount, all.reduce((sum,g) => sum + g.count, 0));
  return result;
}
const profile = s => predict(s).signals.map(g => [g.type,g.count,g.ppm,g.confidence]).sort();
for (const [a,b] of [['CCO','OCC'], ['[1H]OCC','CCO'], ['CC(C)O','OC(C)C'],
  ['C=CCl','ClC=C'], ['C[C@H](O)CCl','ClC[C@@H](O)C'], ['c1ccccc1','C1=CC=CC=C1']]) {
  assert.deepEqual(profile(a), profile(b), a);
}
for (const [s,total] of [['CCO',6],['CC(C)O',8],['C=CCl',3],['C[C@H](O)CCl',7],
  ['[2H]CO',3],['[3H]CO',3],['[2H]C(Cl)(Cl)Cl',0],['CN',5],['CS',4],['CC(=O)O',4],
  ['c1ccccc1',6],['CC(=O)C',6],['OCC(O)CO',8],['CC(C)(C)O',10]]) {
  assert.equal(predict(s).protonCount, total, s);
}
assert.equal(predict('CC(C)O').signals.find(s => s.count === 6).atoms.length, 2);
const vinyl = predict('C=CCl').signals.filter(s => s.type === 'CH2');
assert.equal(vinyl.length, 2);
assert(vinyl.every(s => s.unordered && !s.unresolved && s.pairStructures >= 3 && s.confidence !== 'high'));
assert(Math.abs(vinyl[0].ppm - vinyl[1].ppm - vinyl[0].pairGap) < 1e-6);
const pairInput = input('C=CCl');
const pairKey = protonEnvironments(pairInput.molfile).groups.find(g => g.type === 'CH2').keys.find(k => k.key.startsWith('b3:')).key;
const paired = n => predictProtons(pairInput, { entries: { [pairKey]: [5, 10, .12, .4, n] } }).signals;
assert(paired(2).every(s => s.ppm === 5 && s.unresolved && s.confidence === 'low'));
assert.deepEqual(paired(3).map(s => s.ppm), [5.2, 4.8]);
assert(paired(3).every(s => s.confidence === 'medium'));
assert(!predict('CCO').signals.some(s => s.unordered || s.unresolved));
const ethanol = input('CCO');
const withSolvent = solvent => predictProtons({ ...ethanol, solvent }, database);
assert.throws(() => withSolvent('water'), RangeError);
assert.deepEqual(withSolvent('all'), predictProtons(ethanol, database));
assert.equal(withSolvent('CDCl3').solventMatches, 2);
assert.equal(withSolvent('D2O').solventMatches, 1);
const pooled = withSolvent('all').signals;
for (const s of withSolvent('D2O').signals) {
  if (s.solventUsed === 'all') assert.deepEqual(s, pooled.find(p => p.id === s.id));
  else assert(s.solventUsed === 'D2O' && s.structures >= 3);
}
assert.deepEqual(withSolvent('all').signals, pooled);
const synthetic = { entries: { [pairKey]: [4, 9, .3, .4, 6] },
  solvents: { CDCl3: { [pairKey]: [5, 4, .2, .6, 2] } } };
const mixed = predictProtons({ ...pairInput, solvent: 'CDCl3' }, synthetic);
assert.deepEqual(mixed.signals.map(s => s.ppm), [5.2, 4.8]);
assert(mixed.signals.every(s => s.solventUsed === 'CDCl3' && s.pairSolvent === 'all'));
assert.equal(mixed.solventMatches, 2);
assert.equal(predict('[2H]C(Cl)(Cl)Cl').signals.length, 0);
assert.equal(predict('ClC(Cl)Cl').unmatched.length, 1);
assert.equal(predict('CN').exchangeable[0].count, 2);

// Independent BMRB spectra in D2O. Only unambiguous aliphatic C-H sites,
// grouped by parent. No experimental value is part of the lookup.
const checks = [
  ['000294','CO','OKKJLVBELUTLKV', [[1,3.346]]],
  ['000297','CCO','LFQSCWFLJHTTHZ', [[1,1.175],[2,3.645]]],
  ['000446','CCCO','BDERNNFJNOPAEC', [[1,.882],[2,1.535],[3,3.546]]],
  ['000184','OCC(O)CO','PEDCQBHIVMGVHV', [[2,3.591],[3,3.768]]],
  ['000659','OCCc1ccccc1','WRMNZCZEMHIOCP', [[2,3.831],[3,2.854]]],
];
const errors = [], waterErrors = [];
for (const [id, smiles, key, sites] of checks) {
  assert(!training.some(([k]) => k === key));
  const result = predict(smiles);
  const water = predictProtons({ ...input(smiles), solvent: 'D2O' }, database);
  for (const [parent, measured] of sites) {
    const midpoint = r => {
      const matches = r.signals.filter(s => s.atoms.includes(parent));
      assert(matches.length === 1 || matches.length === 2 && matches.every(s => s.unordered || s.unresolved));
      return matches.reduce((sum,s) => sum+s.ppm,0) / matches.length;
    };
    const ppm = midpoint(result);
    waterErrors.push(Math.abs(midpoint(water) - measured));
    errors.push(Math.abs(ppm - measured));
    console.log('bmse' + id, smiles, 'parent', parent, 'measured', measured, 'predicted', ppm);
  }
}
const mae = errors.reduce((s,v) => s+v,0)/errors.length;
console.log('BMRB', errors.length, 'site comparisons, MAE', mae.toFixed(4));
assert.equal(errors.length, 10);
const waterMae = waterErrors.reduce((s,v) => s+v,0) / errors.length;
console.log('BMRB with D2O requested, MAE', waterMae.toFixed(4));
assert(mae < .25 && waterMae < .25);
