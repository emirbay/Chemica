import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { read3D } from '../../src/conformer-import.js';
import { diverseOrder, shapeMetrics } from '../../src/conformer-ranking.js';
import { featureRows } from '../../src/conformer-features.js';
const root = process.argv[2];
const records = gunzipSync(readFileSync(join(root,'training.jsonl.gz'))).toString().trim().split('\n');
const training = [];
for (const line of records) {
  const {cod,doi,rows} = JSON.parse(line);
  const parsed = read3D(rows.map(r=>r.molfile+'$$$$\n').join(''));
  const {atoms,bonds}=parsed[0];
  for (const [i,row] of rows.entries()) {
    row.relativeEnergy = row.energy-rows[0].energy;
    row.coordinates = parsed[i].conformers[0].coordinates;
    if (JSON.stringify(parsed[i].atoms)!==JSON.stringify(atoms)) throw Error('Atom order '+cod);
  }
  const metrics=shapeMetrics(atoms,rows);
  const order = diverseOrder(atoms,rows,metrics);
  featureRows(atoms,bonds,rows).forEach((features,i)=>{
    if (!Object.values(features).every(Number.isFinite)) throw Error('Non-finite feature '+cod);
    training.push({cod,doi,distance:metrics.distance[i],rank:i+1,diverse:order.indexOf(i)+1,rmsd:rows[i].rmsd,features});
  });
}
writeFileSync(join(root,'training.json'),JSON.stringify(training)+'\n');
console.log(training.length,'rows',Object.keys(training[0].features).length,'descriptors');
