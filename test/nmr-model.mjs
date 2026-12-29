// Check coverage against the actual OpenChemLib fragments and test that
// arbitrary atom layout does not decide unspecified relative stereochemistry.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { carbonGraph, carbonFeatures, correctCarbon, validCarbonModel } from '../src/carbon-ridge.js';
import { Molecule } from 'openchemlib';
import { readRecord } from '../data/nmr-records.mjs';
import { carbonEnvironments } from '../src/nmr-context.js';
import { confidence, hoseCodes, predict } from '../src/nmr-model.js';

// Exercise the ambiguous stereo field found in six source records.
// Normalize only malformed single bonds, preserving real double bonds.
for (const [smiles, order] of [['CC', 1], ['C=C', 2]]) {
  const lines = Molecule.fromSmiles(smiles).toMolfile().split('\n');
  lines[6] = lines[6].slice(0, 9) + '  3' + lines[6].slice(12);
  const block = lines.join('\n') + '\n> <INChI key>\nABCDEFGHIJKLMN\n> <nmrshiftdb2 ID>\n1\n> <Spectrum 13C 0>\n10;0;0|10;0;1|\n';
  const record = readRecord(block);
  assert.equal(Molecule.fromMolfile(record.molfile).getBondOrder(0), order);
  assert.equal(readRecord(block.replace('10;0;1', '10;0;0')), undefined);
}

const depths = new Set();
for (const smiles of ['ClC(Cl)Cl', 'CC(=O)[O-]', 'CC(=O)C', 'c1ccccc1', 'CC(=O)Oc1ccccc1C(=O)O', 'CCCCCCCCCCCC']) {
  const mol = Molecule.fromSmiles(smiles);
  const ids = mol.getDiastereotopicAtomIDs();
  const carbonAtoms = [];
  for (let i = 0; i < mol.getAtoms(); i++) {
    if (mol.getAtomicNo(i) === 6) carbonAtoms.push(i + 1);
    mol.setAtomMapNo(i, i + 1);
  }
  const molfile = mol.toMolfile();
  // Force matches at every available depth, including shallow fallbacks.
  for (const atom of carbonAtoms) {
    const codes = hoseCodes(ids[atom - 1]);
    for (let i = 1; i < codes.length; i++) {
      const levels = [null, {}, {}, {}, {}];
      levels[i][codes[i]] = [20, 1, null];
      const result = predict({ molfile, carbonAtoms }, levels);
      const signal = result.signals.find(s => s.atoms.includes(atom));
      const whole = Molecule.fromIDCode(codes[i]).getAtoms() === mol.getAtoms();
      assert.equal(signal.level, i + 1);
      assert.equal(signal.saturated, whole, `${smiles} atom ${atom} level ${i + 1}`);
      assert.equal(signal.confidence, whole || i >= 3 ? 'medium' : 'low');
      depths.add(signal.level);
    }
  }
}
assert.deepEqual(depths, new Set([2, 3, 4, 5]));
assert.equal(confidence(2, 3, 2, true), 'high');
assert.equal(confidence(2, 3, 2, false), 'low');
assert.equal(confidence(3, 2, 0, true), 'medium');
assert.equal(confidence(3, 3, 5, true), 'medium');
assert.equal(confidence(4, 10, 5.01, true), 'low');
assert.equal(confidence(4, 10, 2, false), 'high');
assert.equal(confidence(5, 3, 2, false), 'high');
assert.equal(confidence(5, 2, 2, false), 'medium');
assert.equal(confidence(4, 9, 2, false), 'medium');
assert.equal(confidence(3, 9, 2, false), 'low');
assert.equal(confidence(3, 10, 2, false), 'medium');
assert.equal(confidence(3, 4, 0, true, 4), 'medium');
assert.equal(confidence(3, 4, 0, true, 1, 1), 'medium');
assert.equal(confidence(3, 12, 0, true, 4, 3), 'high');

const diol = Molecule.fromSmiles('CC(O)C(O)C');
const before = carbonEnvironments(diol);
assert(before.ambiguous);
const [x, y] = [diol.getAtomX(4), diol.getAtomY(4)];
diol.setAtomX(4, diol.getAtomX(5));
diol.setAtomY(4, diol.getAtomY(5));
diol.setAtomX(5, x);
diol.setAtomY(5, y);
assert.deepEqual(carbonEnvironments(diol), before);
assert(!carbonEnvironments(Molecule.fromSmiles('C[C@H](O)[C@H](O)C')).ambiguous);
const canonicalSites = smiles => carbonEnvironments(Molecule.fromSmiles(smiles)).ids.sort();
assert.deepEqual(canonicalSites('CC1(C)OC2OC(C(O)CO)C(O)C2O1'),
  canonicalSites('C1(O)C(C(CO)O)OC2C1OC(C)(C)O2'));
console.log('HOSE fragment coverage and confidence boundaries passed');

const model = JSON.parse(gunzipSync(readFileSync(new URL('../data/nmr/13c-ridge.json.gz', import.meta.url))));
assert(validCarbonModel(model));
assert(!validCarbonModel({ ...model, version: 0 }));
assert(!validCarbonModel({ ...model, families: {} }));
const graph = smiles => carbonGraph(Molecule.fromSmiles(smiles));
const describe = smiles => {
  const nodes = graph(smiles);
  return nodes.flatMap((a, i) => a.element === 'C' ? [JSON.stringify(carbonFeatures(nodes, i))] : []).sort();
};
assert.deepEqual(describe('CCOc1ccc(Cl)c(O)c1'), describe('OC1=C(Cl)C=CC(OCC)=C1'));
assert.deepEqual(describe('CCOC(=O)C=CBr'), describe('BrC=CC(OCC)=O'));
for (const [smiles, family] of [
  ['c1ccccc1','aromatic'], ['C(=O)OC','carbonyl'], ['C#N','unsaturated'],
  ['C(F)(O)C','halogen'], ['CN','heteroatom'], ['CCO','aliphatic'],
]) assert.equal(carbonFeatures(graph(smiles), 0).family, family);
assert.equal(graph('C[NH3+]'), null);
assert.equal(graph('[NH3+]CC(=O)[O-]'), null);
const nodes = graph('CCC(C)C');
const match = { level: 2, saturated: false, confidence: 'low', ppm: 100, std: 8 };
const adjusted = correctCarbon(match, model, nodes, 0);
assert.equal(adjusted.referencePpm, 100);
assert.equal(adjusted.ridgeCorrection, -30);
assert.equal(adjusted.ppm, 70);
assert.equal(adjusted.confidence, 'low');
for (const props of [{ level: 5 }, { saturated: true }, { confidence: 'high', level: 4 }]) {
  const protectedMatch = { ...match, ...props };
  assert.equal(correctCarbon(protectedMatch, model, nodes, 0), protectedMatch);
}
const { family, core } = carbonFeatures(nodes, 0);
const sparse = { families: { [family]: { intercept: 15, coefficients: { [core]: 1 } } } };
assert.equal(correctCarbon(match, sparse, nodes, 0), match);
assert.equal(correctCarbon(match, model, null, 0), match);
console.log('Carbon ridge families, atom order, support thresholds and limits passed');
