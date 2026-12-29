import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';
import { protonEnvironments } from '../src/proton-context.js';
import { adjustAromatic } from '../src/proton-aromatic.js';
import { predictProtons } from '../src/proton-model.js';

const read = path => JSON.parse(gunzipSync(readFileSync(path)));
const database = read('data/nmr/1h.json.gz');
const { training } = read('test/proton-training.json.gz');
assert.equal(database.version, 3);
assert.equal(database.aromatic.rows, 7992);
assert.equal(Object.keys(database.aromatic.coefficients).length, 2204);
assert(!Object.keys(database.aromatic.coefficients).some(key => key.includes('undefined')));
assert(Object.values(database.aromatic.coefficients).every(Number.isFinite));
assert.equal(training.length, 3950);
assert.equal(training.filter(r => r[5] && r[6] > 0).length, 724);
assert.equal(training.filter(r => !r[8]).length, 32);
assert.equal(training.filter(r => r[7] > 0).length, 479);
assert(training.every(r => r[7] === null || Number.isFinite(r[7]) && r[7] > 0));
assert(training.filter(r => !r[8]).every(r => r[9]));
assert(training.slice(692).every(r => r[4] && (r[8] || (r[5] && r[6] > 0))));
assert.equal(Object.keys(database.entries).length, 42995);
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
  ['C=CCl','ClC=C'], ['C[C@H](O)CCl','ClC[C@@H](O)C'], ['c1ccccc1','C1=CC=CC=C1'],
  ['n1ccccc1', 'C1=CC=NC=C1'], ['Oc1ccccc1','c1ccc(cc1)O'], ['CCOC', 'COCC']]) {
  assert.deepEqual(profile(a), profile(b), a);
}
for (const [s,total] of [['CCO',6],['CC(C)O',8],['C=CCl',3],['C[C@H](O)CCl',7],
  ['[2H]CO',3],['[3H]CO',3],['[2H]C(Cl)(Cl)Cl',0],['CN',5],['CS',4],['CC(=O)O',4],
  ['c1ccccc1',6],['CC(=O)C',6],['OCC(O)CO',8],['CC(C)(C)O',10]]) {
  assert.equal(predict(s).protonCount, total, s);
}
assert.equal(predict('CC(C)O').signals.find(s => s.count === 6).atoms.length, 2);
// Keep exchangeable protons on equivalent donors together, including
// both NH2 protons, and preserve non-equivalent and isotopically distinct sites.
for (const [smiles, type, count, atoms] of [
  ['OCCO', 'OH', 2, [1,4]], ['O=C(O)CCC(=O)O', 'OH', 2, [3,8]],
  ['Oc1cc(O)ccc1', 'OH', 2, [1,5]], ['NCCN', 'NH2', 4, [1,4]], ['SCCS', 'SH', 2, [1,4]],
]) {
  const rows = predict(smiles).exchangeable;
  assert.deepEqual(rows.map(s => [s.type, s.count, s.atoms]), [[type, count, atoms]]);
  assert(!('ppm' in rows[0]));
}
assert.deepEqual(predict('OCC(O)C').exchangeable.map(s => s.count), [1,1]);
assert.deepEqual(predict('OCC(O)CO').exchangeable.map(s => s.count).sort(), [1,2]);
assert.deepEqual(predict('[2H]OCCO').exchangeable.map(s => s.count), [1]);
assert.deepEqual(predict('NCCO').exchangeable.map(s => s.type).sort(), ['NH2','OH']);
const oxygen = (smiles, type) => predict(smiles).signals.find(s => s.type === type);
const alcohol = oxygen('CCO', 'CH2');
assert.equal(alcohol.oxygenEnvironment, 'OH');
assert.equal(alcohol.structures, 209);
assert.equal(alcohol.ppm, 3.685);
assert.equal(predictProtons({ ...input('CCO'), solvent: 'CDCl3' }, database).signals[0].ppm, 3.765);
assert.equal(oxygen('CC(C)O', 'CH').ppm, 3.92);
assert.equal(oxygen('CCOC', 'CH2').oxygenEnvironment, 'ether');
assert.equal(oxygen('COOC', 'CH3').oxygenEnvironment, 'other');
// Force the fallback in isolation. A single oxygen-specific observation
// cannot displace the broader median.
const byOxygen = { entries: {
  'ox:2.0.0/6.0.0/8.0.0/OH': [3.6, 3, .1],
  'ox:2.0.0/6.0.0/8.0.0/ether': [3.4, 4, .1],
  'ox:2.0.0/6.0.0/8.0.0/acyl': [4.2, 5, .1],
  'n:2.0.0/6.0.0/8.0.0': [4, 50, .5],
} };
for (const [s, expected] of [['CCO',3.6],['CCOC',3.4],['CCOC(=O)C',4.2]]) {
  assert.equal(predictProtons(input(s), byOxygen).signals[0].ppm, expected);
}
byOxygen.entries['ox:2.0.0/6.0.0/8.0.0/OH'] = [2.9,1,null];
assert.equal(predictProtons(input('CCO'), byOxygen).signals[0].ppm, 4);
const pyridine = predict('n1ccccc1');
assert.equal(pyridine.method, 'HOSE+ridge');
const reference = predictProtons(input('n1ccccc1'), { entries: database.entries });
assert.deepEqual(pyridine.signals.map(s => s.referencePpm).sort(), reference.signals.map(s => s.ppm).sort());
assert(pyridine.signals.every(s => Number.isFinite(s.referencePpm) &&
  Math.abs(s.aromaticCorrection) <= 1.5 && Math.abs(s.ppm-s.referencePpm-s.aromaticCorrection) < 1e-6));
assert.equal(predict('CCO').method, 'HOSE');
assert(!('aromaticCorrection' in alcohol) && !('aromatic' in alcohol));
const fake = { intercept: 10, coefficients: { known: 0 } };
assert.equal(adjustAromatic(['known','new'], { ppm: 6, level: 4 }, fake), null);
assert.equal(adjustAromatic(['known'], { ppm: 6, level: 4 }, fake).aromaticCorrection, 1.5);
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
