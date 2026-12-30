import histogram from '../data/conformers/torsions.json' with { type: 'json' };
import { torsionAxes, torsionFeatures } from './conformer-torsions.js';
import { shapeMetrics } from './conformer-ranking.js';

// Every feature depends only on the drawing and its computed candidates.
// Identical code builds the training matrix and runs inside the browser worker.
const mean = xs => xs.reduce((sum,x) => sum+x,0)/xs.length;
const separation = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);

// Dimensionless thickness from the determinant of the gyration tensor.
function thickness(points, radius) {
  const center = [0,1,2].map(k => mean(points.map(p => p[k])));
  let xx=0, xy=0, xz=0, yy=0, yz=0, zz=0;
  for (const p of points) {
    const x=p[0]-center[0], y=p[1]-center[1], z=p[2]-center[2];
    xx+=x*x; xy+=x*y; xz+=x*z; yy+=y*y; yz+=y*z; zz+=z*z;
  }
  const determinant = xx*yy*zz + 2*xy*yz*xz - xx*yz*yz - yy*xz*xz - zz*xy*xy;
  return radius ? Math.sqrt(Math.max(0,determinant)/(points.length*radius**2)**3) : 0;
}

function polarContacts(atoms,bonds) {
  const near = atoms.map(() => new Set());
  for (const {a,b} of bonds) { near[a].add(b); near[b].add(a); }
  const polar = i => ['N','O','S'].includes(atoms[i].element);
  const pairs = [];
  for (let i=0;i<atoms.length;i++) {
    if (atoms[i].element !== 'H') continue;
    const [donor] = near[i];
    if (donor == null || !polar(donor)) continue;
    for (let j=0;j<atoms.length;j++) {
      if (j===donor || !polar(j) || near[donor].has(j)) continue;
      if (![...near[donor]].some(k => near[k].has(j))) pairs.push([i,j]);
    }
  }
  return pairs;
}

export function featureRows(atoms,bonds,rows,metrics = shapeMetrics(atoms,rows)) {
  const { shapes, distance } = metrics;
  const axes = torsionAxes(atoms,bonds);
  const contacts = polarContacts(atoms,bonds);
  const raw = rows.map(({ coordinates,relativeEnergy },i) => {
    const d = distance[i];
    const { pairs, radius, n } = shapes[i];
    const t = torsionFeatures(axes,coordinates,histogram);
    const xyz = coordinates.filter((_,k) => atoms[k].element !== 'H');
    // A geometric contact descriptor only. It does not assign hydrogen bonds.
    const polar = contacts.reduce((s,[a,b]) => s+Math.max(0,3-separation(coordinates[a],coordinates[b])),0);
    return {
      energy: relativeEnergy,
      meanDistance: mean(d),
      localDensity: mean(d.map(x => Math.exp(-4*x*x))),
      nearest: d.length>1 ? Math.min(...d.filter((_,j) => i!==j)) : 0,
      radius, span: Math.max(0,...pairs), thickness: thickness(xyz,radius),
      polar, torsionCost: t.strain, worstCost: t.worst, planar: t.planar, trans: t.trans,
      atoms: n, axes: axes.length, supported: t.supported, count: rows.length,
    };
  });
  // Center features within the ensemble to separate conformer differences
  // from the characteristics of a particular compound.
  for (const key of ['energy','meanDistance','localDensity','radius','span','thickness','polar','torsionCost','worstCost','planar','trans']) {
    const avg = mean(raw.map(x=>x[key]));
    for (const x of raw) x['delta_'+key] = x[key]-avg;
  }
  return raw;
}
