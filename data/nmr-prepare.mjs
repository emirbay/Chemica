// Build a local cache of atom-assigned environments. Keep the raw and
// intermediate data outside the repository. Never read the deployed index here.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { Molecule } from 'openchemlib';
import { split, snapshot } from './nmr-records.mjs';
import { hoseCodes } from '../src/nmr-model.js';
import { carbonEnvironments, rimKey } from '../src/nmr-context.js';

const [path, output] = process.argv.slice(2);
if (!output) throw new Error('Expected a source SD file and an output cache path');
const { train, test } = split(path, { includeCharged: true, expectedHash: snapshot });
// Reserve the previous CDCl3 panel for calibration. Choose the new evaluation
// structures without looking at matches, ppm, or individual prediction errors.
const rank = row => createHash('sha256').update('chemica-082/' + row.key).digest('hex');
const sample = train.filter(r => !r.assisted && !r.charged)
  .map(r => [rank(r), r.key]).sort().slice(0, 5000);
const evaluation = new Set(sample.map(([, key]) => key));
if (evaluation.size !== 5000) throw new Error('Incomplete evaluation sample');
const rows = [];
for (const row of [...test, ...train]) {
  const { molfile, shifts, id, key, charged } = row;
  const group = row.test ? 'calibration' : evaluation.has(key) ? 'evaluation' : 'training';
  const mol = Molecule.fromMolfile(molfile);
  for (let i = 0; i < mol.getAllAtoms(); i++) mol.setAtomMapNo(i, 0);
  mol.ensureHelperArrays(Molecule.cHelperRings);
  const { ids } = carbonEnvironments(mol);
  const sites = new Map();
  for (const [position, ppm] of shifts) {
    const atom = position - 1;
    const dia = ids[atom];
    if (!dia) throw new Error('Missing carbon environment in ' + id);
    if (!sites.has(dia)) {
      const codes = hoseCodes(dia).slice(1);
      const rims = [rimKey(mol, atom, 1), rimKey(mol, atom, 2)];
      sites.set(dia, { codes, rims, positions: [], values: [] });
    }
    const site = sites.get(dia);
    site.positions.push(position);
    site.values.push(ppm);
  }
  rows.push({ id, key, group, charged, molfile, sites: [...sites.values()] });
  if (rows.length % 2000 === 0) console.log('Processed', rows.length);
}
const cache = gzipSync(JSON.stringify({ snapshot, rows }), { level: 3 });
writeFileSync(output, cache);
console.log('Cached', rows.length, 'structures including', rows.filter(r => r.charged).length, 'with formal charges');
