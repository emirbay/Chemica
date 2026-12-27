// Check coverage against the actual OpenChemLib fragments. Only the test
// decodes IDCodes, so the production worker can keep its bounded graph walk.
import assert from 'node:assert/strict';
import { Molecule } from 'openchemlib';
import { confidence, hoseCodes, predict } from '../src/nmr-model.js';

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
      assert.equal(signal.confidence, whole ? 'medium' : 'low');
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
assert.equal(confidence(5, 9, 2, false), 'medium');
console.log('HOSE fragment coverage and confidence boundaries passed');
