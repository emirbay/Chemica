// Use the production site detector and descriptors during calibration.
import { readFileSync } from 'node:fs';
import { molecule } from '../src/properties.js';
import { markAromatic } from '../src/aromatic.js';
import { detect } from '../src/ionization.js';
import { pkaFeatures } from '../src/pka-features.js';

const result = JSON.parse(readFileSync(0, 'utf8')).map(({ id, atoms, bonds, type }) => {
  const parent = molecule({
    atoms: new Map(atoms.map(([label, charge, implicitH], i) => [i, { label, charge, implicitH, pp: { x: i, y: 0 } }])),
    bonds: new Map(bonds.map(([begin, end, type], i) => [i, { begin, end, type }])),
  });
  markAromatic(parent);
  const sites = detect(parent);
  if (sites.length !== 1 || sites[0].type !== type) throw Error('Unexpected training site ' + id);
  return { id, prior: sites[0].pKa, ...pkaFeatures(parent, sites[0]) };
});
console.log(JSON.stringify(result));
