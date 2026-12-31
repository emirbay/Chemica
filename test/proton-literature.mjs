// External check only. Parent indices follow the supplied SMILES in order.
// Gottlieb, Kotlyar and Nudelman, J. Org. Chem. 1997, Table 1.
// https://doi.org/10.1021/jo971176v
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Molecule } from 'openchemlib';
import { compareNMR } from '../src/nmr-comparison.js';
import { predictProtons } from '../src/proton-model.js';

const load = path => JSON.parse(gunzipSync(readFileSync(path)));
const db = load('data/nmr/1h.json.gz');
const excluded = new Set(load('test/proton-training.json.gz').training.map(r => r[0]));
for (const part of ['calibration','test','fresh']) {
  for (const row of load('test/proton-' + part + '.json.gz')) excluded.add(row.key);
}

// SMILES, connectivity key, [parent, delta in CDCl3, delta in DMSO-d6].
// One representative per equivalent group. Only the methyl site of toluene
// is used to avoid pooling its partially overlapping aromatic resonances.
const examples = [
  ['CC(C)=O', 'CSCPPACGZOOCGX', [[1, 2.17, 2.09]]],
  ['CC(=O)CC', 'ZWEHNKRNPOVVGH', [[1, 2.14, 2.07], [4, 2.46, 2.43], [5, 1.06, .91]]],
  ['CCOC(=O)C', 'XEKOWRVHYACXOJ', [[1, 1.26, 1.17], [2, 4.12, 4.03], [6, 2.05, 1.99]]],
  ['CC(C)O', 'KFZMGEQAYNKOFK', [[1, 1.22, 1.04], [2, 4.04, 3.78]]],
  ['CC(C)(C)O', 'DKGAVHZHDRPRBM', [[1, 1.28, 1.11]]],
  ['OCCO', 'LYCAIKOWRPUZTN', [[2, 3.76, 3.34]]],
  ['CS(C)=O', 'IAZDPXIOMUYVGZ', [[1, 2.62, 2.54]]],
  ['CCOCC', 'RTZKZFJDLAIYFH', [[1, 1.21, 1.09], [2, 3.48, 3.38]]],
  ['O1CCOCC1', 'RYHBNJHYFVUHQT', [[2, 3.71, 3.57]]],
  ['C1CCOC1', 'WYURNTSHIVDZCO', [[1, 1.85, 1.76], [3, 3.76, 3.60]]],
  ['C1CCCCC1', 'XDTMQSROBMDMFD', [[1, 1.43, 1.40]]],
  ['c1ccccc1', 'UHOVQNZJYSORNB', [[1, 7.36, 7.37]]],
  ['Cc1ccccc1', 'YXFVVABEGXRONW', [[1, 2.36, 2.30]]],
  ['ClCCl', 'YMWUJEATGCHHMB', [[2, 5.30, 5.76]]],
  ['ClC(Cl)Cl', 'HEDRZPFGACZZDS', [[2, 7.26, 8.32]]],
];
const mean = xs => xs.reduce((sum,x) => sum+x,0) / xs.length;
const rows = [];
for (const [smiles, key, sites] of examples) {
  assert(!excluded.has(key), 'Literature structure overlaps the archive partitions ' + smiles);
  const molecule = Molecule.fromSmiles(smiles);
  for (let i=0; i<molecule.getAllAtoms(); i++) molecule.setAtomMapNo(i, i+1);
  const molfile = molecule.toMolfile();
  const predict = solvent => predictProtons({ molfile, solvent }, db).signals;
  const pooled = predict('all');
  for (const [index, solvent] of ['CDCl3', 'DMSO-d6'].entries()) {
    const specific = predict(solvent);
    const measuredList = sites.map(site => site[index+1]).sort((a,b) => b-a);
    const automatic = compareNMR({ nucleus:'1H', signals:specific, solvent }, measuredList);
    for (const [parent, ...values] of sites) {
      const measured = values[index];
      const atSite = signals => signals.filter(s => s.atoms.includes(parent));
      const matches = atSite(specific);
      assert.equal(matches.length, atSite(pooled).length);
      const estimate = signals => matches.length ? mean(atSite(signals).map(s => s.ppm)) : null;
      const baseline = estimate(pooled), prediction = estimate(specific);
      const error = ppm => ppm == null ? null : +Math.abs(measured - ppm).toFixed(5);
      const suggestion = automatic.rows.find(r => r.atoms.includes(parent) && r.observed !== null);
      rows.push({ smiles, key, parent, solvent, measured, baseline, prediction,
        used: matches[0]?.solventUsed, pooledError: error(baseline), error: error(prediction),
        automatic_ppm:suggestion?.observed, compatible:suggestion?.observed === measured, review:suggestion?.ambiguous });
    }
  }
}
assert.equal(rows.length, 44);
for (const solvent of ['CDCl3', 'DMSO-d6', 'both']) {
  const targets = rows.filter(r => solvent === 'both' || r.solvent === solvent);
  const matched = targets.filter(r => r.error != null);
  const paired = targets.filter(r => r.automatic_ppm != null);
  console.log(solvent, 'automatic', paired.length, 'compatible', paired.filter(r => r.compatible).length,
    'review', paired.filter(r => r.review).length);
  assert.equal(paired.length, solvent === 'both' ? 40 : 20);
  assert(paired.every(r => r.compatible), 'Published proton peak assignments changed');
  const mae = field => mean(matched.map(r => r[field]));
  assert(matched.length >= .9 * targets.length && mae('error') < .25 && mae('pooledError') < .25);
  console.log(solvent, matched.length + '/' + targets.length,
    'specific', matched.filter(r => r.used === r.solvent).length,
    'pooled MAE', mae('pooledError').toFixed(4), 'requested MAE', mae('error').toFixed(4),
    'missing', targets.filter(r => r.error == null).map(r => r.smiles).join(' '));
}
if (process.argv.includes('--csv')) {
  const file = process.argv[process.argv.indexOf('--csv')+1];
  writeFileSync(file, [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n') + '\n');
}
