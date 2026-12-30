import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { read3D } from '../../src/conformer-import.js';
import { torsionAxes, torsionBin } from '../../src/conformer-torsions.js';

const root = process.argv[2];
const read = name => readFileSync(join(root,name),'utf8');
const records = JSON.parse(read('torsions.json'));
const blocks = read('torsions.sdf').trimEnd().split(/^\${4}[ \t]*(?:\n|$)/m);
const bins = new Map();
let axes = 0, pairs = 0;
for (const [k,meta] of records.entries()) {
  if (!blocks[k].includes('\n'+meta.cod+'\n')) throw Error('Unexpected record for '+meta.cod);
  const [{atoms,bonds,conformers}] = read3D(blocks[k]);
  for (const axis of torsionAxes(atoms,bonds)) {
    axes++;
    for (const p of axis) {
      const bin = torsionBin(conformers[0].coordinates,p);
      if (bin < 0) continue;
      pairs++;
      for (const key of [p.group,p.key]) {
        if (!bins.has(key)) bins.set(key,Array(13).fill(0));
        bins.get(key)[bin]++;
      }
    }
  }
}
const output = {};
for (const [key,counts] of [...bins].sort()) {
  const n = counts.reduce((a,b) => a+b);
  if (n < 24) continue;
  // Circular kernel on a folded distribution, with a pseudocount per bin.
  const freq = counts.map((c,i) => 1+c+(counts[i-1]??counts[1])*0.25+(counts[i+1]??counts[11])*0.25);
  output[key] = freq.map(v => +Math.log(Math.max(...freq)/v).toFixed(5));
}
writeFileSync('data/conformers/torsions.json',JSON.stringify(output)+'\n');
console.log(records.length,'crystals',axes,'axes',pairs,'torsion measurements',Object.keys(output).length,'histograms');
