// The fitting script and browser use identical heavy-atom torsion definitions.
// Exclude cyclic and terminal bonds. Count substituent pairs across each axis.
export function torsionAxes(atoms, bonds) {
  const near = atoms.map(() => []);
  const pi = atoms.map(() => false);
  for (const {a,b,order} of bonds) {
    if (atoms[a].element === 'H' || atoms[b].element === 'H') continue;
    near[a].push(b);
    near[b].push(a);
    if (order > 1) pi[a] = pi[b] = true;
  }
  const type = i => atoms[i].element + (pi[i] ? '=' : '-') + near[i].length;
  const types = atoms.map((_,i) => type(i));
  const axes = [];
  for (const {a,b,order} of bonds) {
    if (order !== 1 || near[a].length < 2 || near[b].length < 2) continue;
    if (!near[a].includes(b)) continue;
    const seen = new Set([a]);
    for (const i of seen) {
      for (const j of near[i]) if (i !== a || j !== b) seen.add(j);
    }
    if (seen.has(b)) continue;
    const group = [types[a],types[b]].sort().join('/');
    const pairs = [];
    for (const i of near[a]) for (const j of near[b]) {
      if (i === b || j === a) continue;
      const key = [types[i]+':'+types[a],types[j]+':'+types[b]].sort().join('/');
      pairs.push({i,a,b,j,group,key});
    }
    axes.push(pairs);
  }
  return axes;
}

const sub = (a,b) => a.map((v,k) => v-b[k]);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

// Fold signs to make mirror images and reverse atom order equivalent.
export function torsionBin(points, {i,a,b,j}) {
  const axis = sub(points[b],points[a]);
  const project = v => {
    const parallel = dot(axis,v)/dot(axis,axis);
    return v.map((x,k) => x-parallel*axis[k]);
  };
  const u = project(sub(points[i],points[a])), v = project(sub(points[j],points[b]));
  const length = Math.sqrt(dot(u,u)*dot(v,v));
  if (!(length > 1e-6)) return -1;
  return Math.round(Math.acos(Math.max(-1,Math.min(1,dot(u,v)/length)))*12/Math.PI);
}

// Use the more specific environment only if it has sufficient observations.
// Each axis contributes equally, even when several substituent pairs occur.
export function torsionFeatures(axes, points, histogram) {
  let total = 0, worst = 0, supported = 0, planar = 0, trans = 0;
  for (const pairs of axes) {
    let penalty = 0, count = 0;
    for (const p of pairs) {
      const bin = torsionBin(points,p);
      if (bin < 0) continue;
      if (bin === 0 || bin === 12) planar += 1/pairs.length;
      if (bin === 12) trans += 1/pairs.length;
      const costs = histogram[p.key] || histogram[p.group];
      if (!costs) continue;
      penalty += costs[bin];
      count++;
    }
    if (count) {
      total += penalty/count;
      worst = Math.max(worst,penalty/count);
      supported++;
    }
  }
  return { strain: total, worst, supported, planar, trans };
}
