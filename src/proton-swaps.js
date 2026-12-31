// Fitted by data/proton-swaps.mjs using out-of-fold predictions only.
// This scores a proposed exchange, never the shift or a peak in isolation.
export const coefficients = [
  -0.900487, -0.215923, -0.16067, 0.013043, 0.290179, 0.536478, -0.369976, -0.262898, 0.183293, 0.252696,
  -0.011152, 0.202658, 0.064249, 0.127036, 0.607011, -0.161472, 0.107073, 0.117485, -0.474507, -0.064277,
  0.192492, -0.273419, -1.153707, 0.287663, 0.843748, -0.401815, -0.384924, 0.504142, 0.494534, -0.261205,
  0.109536, 0.107901, 0.522396, 0.152695, -0.042329, 0.063306, -0.207041, -0.044895, -0.013222, -0.103656,
  0.020656, 0.11062, -0.059366, -0.144948, -0.122406, 0.017048, 0.229507, -0.009833, -0.047782, 0.210829,
];

const near = d => 1 / (1 + (d / .1)**2);
const distance = d => Math.abs(d) / .2;

function context(s) {
  return [Math.min(s.std ?? .25, 1), s.level - 4, Number(s.type === 'CH3'),
    Number(!!(s.unordered || s.unresolved)), Math.min(s.ppm, 12) / 8,
    Math.min(1, Math.log(1 + s.structures) / 6),
    s.referencePpm == null ? 0 : s.referencePpm - s.ppm, Number(s.confidence === 'high')];
}

// Keep the downfield prediction first. u,v describe the original deviations
// and x,y the proposed ones. Inputs come only from the prediction and peaks.
export function pairVector(s, t, a, b) {
  const u = s.ppm-a, v = t.ppm-b, x = s.ppm-b, y = t.ppm-a;
  const step = distance(s.ppm-t.ppm), gap = distance(a-b);
  const ds = distance(x)-distance(u), dt = distance(y)-distance(v);
  const ns = near(x)-near(u), nt = near(y)-near(v);
  const ls = near(s.ppm-t.ppm), lm = near(a-b);
  const l = context(s), r = context(t);
  return [1, step, gap, step*gap, ls, lm, ls*lm, ds+dt, ns+nt,
    distance(u)+distance(v), distance(u+v), distance(u-v), near(u)+near(v), near(x)+near(y),
    ...l.map((z,i) => z*ds+r[i]*dt), ...l.map((z,i) => z*ns+r[i]*nt),
    ...l.map((z,i) => z-r[i]), ...l.map((z,i) => z+r[i]),
    Number((s.ppm+t.ppm)/2 > 6), Number(s.type === t.type), Number(s.level === t.level),
    Number(s.type === 'CH3' && t.type === 'CH3')];
}

export function swapProtons(rows, signals, measured) {
  const free = rows.filter(r => r.ambiguous && !r.manual && r.peakIndex !== null)
    .sort((a,b) => b.predicted - a.predicted);
  const moves = [];
  for (let i = 0; i < free.length; i++) {
    const r = free[i], s = signals[r.signalIndex];
    const eligible = new Set(r.candidates);
    for (let j = i+1; j < free.length; j++) {
      const q = free[j], t = signals[q.signalIndex];
      if (!eligible.has(q.peakIndex) || !q.candidates.includes(r.peakIndex)) continue;
      if (s.atoms.join() === t.atoms.join() || s.ppm === t.ppm || s.unresolved || t.unresolved) continue;
      const a = measured[r.peakIndex], b = measured[q.peakIndex];
      if (a === b || !s.level || !t.level || !s.structures || !t.structures) continue;
      const x = pairVector(s,t,a,b);
      const logit = coefficients.reduce((total,w,k) => total + w*x[k], 0);
      // A decision threshold on the fitted score, not a probability of correctness.
      if (logit >= Math.log(.6/.4)) moves.push({ r, q, logit });
    }
  }
  // A second swap on either row would invalidate the first score.
  const taken = new Set();
  for (const {r,q} of moves.sort((a,b) => b.logit-a.logit)) {
    if (taken.has(r) || taken.has(q)) continue;
    [r.peakIndex,q.peakIndex] = [q.peakIndex,r.peakIndex];
    taken.add(r);
    taken.add(q);
  }
}
