// Identify every input that could exercise the added pseudo-parity guard.
// Replay this subset only. No scores or reference structures are consulted.
import { Molecule } from 'openchemlib';
import { mkdirSync, readFileSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2], dest = join(dir,'post');
mkdirSync(dest,{recursive:true});
for (const file of ['panel.json','references.sdf']) copyFileSync(join(dir,file),join(dest,file));
const rows = readFileSync(join(dir,'input.jsonl'),'utf8').trim().split('\n').filter(row => {
  const {molfile} = JSON.parse(row);
  const m = Molecule.fromMolfile(molfile);
  m.ensureHelperArrays(Molecule.cHelperCIP);
  for (let i=0;i<m.getAtoms();i++) if (m.isAtomParityPseudo(i)) return true;
  return false;
});
writeFileSync(join(dest,'input.jsonl'),rows.join('\n')+'\n');
console.log(rows.length,'drawings with a possible pseudo-parity flag');
