import { additionalLines, apexPosition, pattern } from './proton-lines.js';

// Numerical operations use descending ppm coordinates throughout.
export function checkTrace(s) {
  if (!s || !['1H','13C'].includes(s.nucleus) || !s.x || !s.y ||
      s.x.length !== s.y.length || s.x.length < 2 || s.x.length > 1048576) {
    throw new Error('Provide a processed 1D spectrum.');
  }
  for (let i=0; i<s.x.length; i++) {
    if (!Number.isFinite(s.x[i]) || !Number.isFinite(s.y[i]) || Math.abs(s.x[i]) > 1000 ||
        Math.abs(s.y[i]) > 1e100 || (i && s.x[i-1] <= s.x[i])) throw new Error('Invalid spectrum or ppm axis.');
  }
}

export function indexAt(x, ppm) {
  let a = 0, b = x.length;
  while (a < b) {
    const i = (a+b) >>> 1;
    if (x[i] > ppm) a = i+1;
    else b = i;
  }
  return a;
}

function sample(x,y,v) {
  const i = indexAt(x,v);
  if (i === 0) return y[0];
  if (i === x.length) return y[i-1];
  return y[i-1] + (y[i]-y[i-1])*(v-x[i-1])/(x[i]-x[i-1]);
}

// Include fractional edge intervals. Integrate original, unsmoothed samples.
export function integrateNMR(trace, from, to, { baseline = 'linear' } = {}) {
  checkTrace(trace);
  const {x,y} = trace;
  const hi = Math.max(from,to), lo = Math.min(from,to);
  if (![from,to].every(Number.isFinite) || !(hi > lo) || hi > x[0] || lo < x.at(-1)) {
    throw new RangeError('Select two different positions inside the measured range.');
  }
  if (!['linear','zero'].includes(baseline)) throw new RangeError('Choose a linear or zero baseline.');
  const start = sample(x,y,hi), end = sample(x,y,lo);
  let area = 0, a = hi, v = start;
  for (let i=indexAt(x,hi); i<x.length && x[i]>lo; i++) {
    area += (a-x[i])*(v+y[i])/2;
    a = x[i];
    v = y[i];
  }
  area += (a-lo)*(v+end)/2;
  if (baseline === 'linear') area -= (hi-lo)*(start+end)/2;
  return { from:hi, to:lo, area, baseline };
}

function median(v) {
  v.sort((a,b) => a-b);
  return v[Math.floor(v.length/2)];
}

export function pickNMRPeaks(trace, { noise = 6, minPercent = 1, gap = 0, polarity = 'positive',
  detection = trace?.nucleus==='1H' ? 'adaptive' : 'fixed' } = {}) {
  checkTrace(trace);
  const proton = trace.nucleus==='1H';
  if (detection!=='fixed' && !(proton && detection==='adaptive')) throw new RangeError('Adaptive line detection requires a proton spectrum.');
  const automatic = proton && gap==='auto';
  if (automatic) gap=.02;
  if (![noise,minPercent,gap].every(Number.isFinite) || noise < 0 || noise > 100 || minPercent < 0 ||
      minPercent > 100 || gap < 0 || gap > 10 || !['positive','negative','both'].includes(polarity)) {
    throw new RangeError('Invalid NMR peak filter settings.');
  }
  const { x,y } = trace;
  const stride = Math.max(1,Math.floor(y.length/8192));
  const sampleY = [];
  for (let i=0; i<y.length; i+=stride) sampleY.push(y[i]);
  const baseline = median(sampleY);
  const sigma = 1.4826 * median(sampleY.map(v => Math.abs(v-baseline)));
  let max = 0;
  const signs = polarity === 'both' ? [1,-1] : [polarity === 'positive' ? 1 : -1];
  for (const sign of signs) for (let i=0; i<y.length; i++) max = Math.max(max,sign*(y[i]-baseline));
  const threshold = Math.max(noise*sigma, max*minPercent/100);
  const peaks = [];
  // Track peaks separated by a sufficient fall and rise. Interpolate the apex
  // on the local parabola only for evenly spaced, non-flat neighbours.
  for (const sign of signs) {
    let apex = 0, valley = sign*(y[0]-baseline), rising = false;
    const prominence = Math.max(threshold/2,max*1e-10);
    for (let i=1; i<y.length; i++) {
      const v = sign*(y[i]-baseline);
      if (!rising) {
        valley = Math.min(v,valley);
        if (v-valley > prominence) { rising = true; apex = i; }
        continue;
      }
      if (v > sign*(y[apex]-baseline)) apex = i;
      const height = sign*(y[apex]-baseline);
      if (height-v < prominence) continue;
      if (height >= threshold && apex > 0 && apex < y.length-1) {
        const ppm = apexPosition(x,y,apex);
        peaks.push({ ppm, height:y[apex]-baseline, index:apex, lines:1, from:ppm, to:ppm });
        if (peaks.length > 20000) throw new Error('Too many maxima. Increase the noise threshold.');
      }
      rising = false;
      valley = v;
    }
  }
  const weak = detection==='adaptive' ? additionalLines(trace,peaks,{baseline,sigma,noise,threshold,signs}) : [];
  // Review-only candidates never shift, merge or split a primary centre.
  const primary = groupLines(peaks,gap);
  const main = automatic ? wideDoublets(primary,trace.frequency) : primary;
  const groups = [...main,...groupLines(weak,gap)].sort((a,b)=>b.ppm-a.ppm);
  if (proton && gap) {
    for (const group of main) Object.assign(group,pattern(group.members,trace.frequency));
  }
  return { peaks:groups, baseline, sigma, threshold, detection,
    lineCount:peaks.length+weak.length, reviewLines:weak.length };
}

function groupLines(peaks,gap) {
  peaks.sort((a,b) => b.ppm-a.ppm);
  const groups = [];
  for (const peak of peaks) {
    const last = groups.at(-1);
    if (gap && last && last.to-peak.ppm <= gap && Math.sign(last.height) === Math.sign(peak.height)) {
      last.to = peak.ppm;
      last.ppm = (last.from + last.to)/2;
      last.lines++;
      last.members.push(peak);
      if (Math.abs(peak.height) > Math.abs(last.height)) {
        last.height = peak.height;
        last.index = peak.index;
      }
    } else groups.push({ ...peak, members:[peak] });
  }
  return groups;
}

// Wider doublets are plausible when isolated and nearly symmetric. Never
// override an explicit numeric gap, merge opposite signs or reuse a line.
function wideDoublets(groups,frequency) {
  if (!Number.isFinite(frequency) || frequency<=0) return groups;
  const result = [];
  for (let i=0; i<groups.length; i++) {
    const a = groups[i], b = groups[i+1];
    const gap = b ? a.ppm-b.ppm : Infinity;
    if (a.lines===1 && b?.lines===1 && gap*frequency<=18 && gap*frequency>=.4 &&
        a.height/b.height>=.8 && a.height/b.height<=1.25 &&
        (!groups[i-1] || groups[i-1].to-a.ppm>1.5*gap) &&
        (!groups[i+2] || b.ppm-groups[i+2].from>1.5*gap)) {
      const merged = groupLines([...a.members,...b.members],gap)[0];
      merged.wide = true;
      result.push(merged);
      i++;
    } else result.push(a);
  }
  return result;
}
