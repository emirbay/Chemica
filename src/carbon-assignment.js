// Minimum-cost rectangular assignment. Each signal can take a unique peak or
// one of the spare columns. A spare costs more than all real pairs combined,
// so the optimizer maximizes the number of in-window matches first.
function solve(cost, width, spare) {
  const n = cost.length;
  const m = width + n;
  const owner = new Int32Array(m+1), from = new Int32Array(m+1);
  const u = new Float64Array(n+1), v = new Float64Array(m+1);
  const seen = new Uint8Array(m+1), best = new Float64Array(m+1);
  // Hungarian shortest augmenting paths. Column 0 starts a new path.
  for (let i = 1; i <= n; i++) {
    owner[0] = i;
    let col = 0;
    seen.fill(0);
    best.fill(Infinity);
    do {
      seen[col] = 1;
      const row = owner[col];
      const weights = cost[row-1];
      let delta = Infinity, next = 0;
      for (let j = 1; j <= m; j++) {
        if (seen[j]) continue;
        const left = (j <= width ? weights[j-1] : spare) - u[row] - v[j];
        if (left < best[j]) {
          best[j] = left;
          from[j] = col;
        }
        if (best[j] < delta) {
          delta = best[j];
          next = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (seen[j]) { u[owner[j]] += delta; v[j] -= delta; }
        else best[j] -= delta;
      }
      col = next;
    } while (owner[col]);
    do {
      const prev = from[col];
      owner[col] = owner[prev];
      col = prev;
    } while (col);
  }
  return owner;
}

// Median absolute errors (ppm) by HOSE level on the separate 615-molecule
// calibration panel. A reference bucket's SD is not its prediction error.
const scales = { 2:2.84, 3:2.18, 4:1.29, 5:.40 };

export function assignCarbons(rows, signals, measured, used) {
  const free = rows.filter(r => !r.manual && r.ambiguous).sort((a,b) => a.predicted-b.predicted);
  if (!free.length || !free.every(r => scales[signals[r.signalIndex].level])) return;
  const indices = [...new Set(free.flatMap(r => r.candidates))].sort((i,j) => measured[i]-measured[j]);
  let max = 0;
  const cost = free.map(r => {
    const scale = scales[signals[r.signalIndex].level];
    const allowed = new Set(r.candidates);
    const weights = new Float64Array(indices.length);
    for (let j = 0; j < indices.length; j++) {
      const k = indices[j];
      if (!allowed.has(k)) {
        weights[j] = Infinity;
        continue;
      }
      const z = (measured[k]-r.predicted) / scale;
      // Heavy-tailed loss tolerates larger misses on less specific fragments.
      // On a numerical tie keep the distance assignment.
      weights[j] = Math.log1p(z*z) + Math.log(scale/scales[5]) + (r.peakIndex === k ? 0 : 1e-10);
      max = Math.max(max, weights[j]);
    }
    return weights;
  });
  const owner = solve(cost, indices.length, (max+1)*(free.length+1));
  for (const r of free) {
    if (r.peakIndex !== null) used.delete(r.peakIndex);
    r.peakIndex = null;
  }
  for (let j = 1; j <= indices.length; j++) {
    if (!owner[j]) continue;
    const row = free[owner[j]-1];
    row.peakIndex = indices[j-1];
    used.add(row.peakIndex);
  }
}
