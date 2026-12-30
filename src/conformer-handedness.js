// Relative parity in a symmetric ring system can stay identical when every
// center is reflected. For explicitly wedged pseudo-centers compare signed
// volumes using original atom identities instead of normalized parity labels.
function handedness(points) {
  const origin = points[3];
  const [a,b,c] = points.slice(0,3).map(p => p.map((x,i) => x-origin[i]));
  const volume = a[0]*(b[1]*c[2]-b[2]*c[1]) - a[1]*(b[0]*c[2]-b[2]*c[0]) + a[2]*(b[0]*c[1]-b[1]*c[0]);
  return Math.abs(volume) < 1e-8 ? 0 : volume > 0 ? 1 : 2;
}

// Read the temporary mapped V2000 block before any stereo normalization.
// With three drawn neighbors the central position stands for implicit H.
export function wedgeChecks(molfile, centers) {
  const checks = [];
  if (!centers.size) return checks;
  const lines = molfile.split(/\r?\n/);
  const n = Number(lines[3].slice(0,3)), m = Number(lines[3].slice(3,6));
  const points = lines.slice(4,4+n).map(line => [Number(line.slice(0,10)),Number(line.slice(10,20)),0]);
  const ids = lines.slice(4,4+n).map(line => Number(line.slice(60,63)));
  for (const [key,editorId] of centers) {
    const center = ids.indexOf(editorId);
    if (center < 0 || lines[4+center].slice(31,34).trim() !== 'C') continue;
    const neighbours = [], wedges = [];
    for (const line of lines.slice(4+n,4+n+m)) {
      const a = Number(line.slice(0,3))-1, b = Number(line.slice(3,6))-1;
      if (a !== center && b !== center) continue;
      if (Number(line.slice(6,9)) !== 1) { neighbours.length=0; break; }
      const code = Number(line.slice(9,12));
      if (a === center && (code === 1 || code === 6)) wedges.push([b,code===1?1:-1]);
      neighbours.push(a === center ? b : a);
    }
    if (!wedges.length || ![3,4].includes(neighbours.length)) continue;
    if (neighbours.length===3) neighbours.push(center);
    const signs = wedges.map(([id,z]) => handedness(neighbours.map(i => i===id ? [points[i][0],points[i][1],z] : points[i])));
    if (signs.some(x => !x || x!==signs[0])) throw new Error('Ambiguous stereo wedges. Reposition the bonds at atom '+editorId+'.');
    checks.push({key, ids:neighbours.map(i=>ids[i]), parity:signs[0]});
  }
  return checks;
}

export function applyWedgeChecks(checks, observed, atoms, coordinates) {
  if (!checks.length) return;
  const points = new Map(atoms.map((a,i) => [a.editorId,coordinates[i]]));
  for (const {key,ids} of checks) observed.set(key,handedness(ids.map(i=>points.get(i))));
}
