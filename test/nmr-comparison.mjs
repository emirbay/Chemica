import assert from 'node:assert/strict';
import { compareNMR, comparisonCSV, peakLimit } from '../src/nmr-comparison.js';

const prediction = (values, nucleus='1H') => ({ nucleus,
  signals: values.map((ppm,i) => ({ ppm, atoms:[i+1], type:'CH' })) });
const protons = prediction([7.5,4.1,1.3]);
const sample = compareNMR(protons, '\ufeff"Peak", "Chemical shift (ppm)",nucleus\r\n"A, B",4.12,¹H\r\nA,1.28,1h\r\n# ignored\r\nB,7.45,1H');
assert.deepEqual(sample.rows.map(r => r.peakIndex), [2,0,1]);
assert.equal(sample.matched,3);
assert.equal(sample.ambiguous,0);
assert(Math.abs(sample.mae - .03) < 1e-10);
assert(Math.abs(sample.rmse - Math.sqrt(.0033/3)) < 1e-10);
assert(Math.abs(sample.rows[1].delta + .02) < 1e-10);
for (const list of ['−1.25; 7.5; 4.1','-1.25 7.5 4.1','-1.25,7.5,4.1', '-1.25\n7.5\n4.1',
  'ppm\n-1.25\n7.5\n4.1','ppm\tarea\n-1.25\t6\n7.5\t4\n4.1\t2', 'measured_ppm;label\n-1.25;a\n7.5;b\n4.1;c']) {
  const c = compareNMR(protons,list);
  assert.deepEqual(c.measured,[-1.25,7.5,4.1]);
  assert.equal(c.missing,1);
  assert.deepEqual(c.extra,[0]);
}
for (const bad of [NaN, {}, [], [-Infinity], ['2'], [null], [1001], 'ppm', '', '2.01 ppm', 'NaN', 'ppm\n1\nbad',
  'ppm,nucleus\n1,13C','ppm,shift\n2,1','ppm,area\n1','4.1,100\n1.0,80','2,','1.23,4junk','"1.2','1,,4',
  '<svg onload=alert(1)>','1'.repeat(131073),Array(peakLimit+1).fill(5)]) assert.throws(() => compareNMR(protons,bad));
for (const bad of [null, -1, '1', NaN, Infinity, 1001]) assert.throws(() => compareNMR(protons,[1], { tolerance:bad }));
for (const overrides of [{0:0,1:0},{1:2},{'-1':null},{3:0},{1:-1},{1:'0'},{0:false}]) {
  assert.throws(() => compareNMR(protons,[1,2],{ overrides }));
}
assert.throws(() => compareNMR(prediction([5],'19F'),[5]));
assert.throws(() => compareNMR(prediction([null]),[5]));
const empty = compareNMR(prediction([]),[1]);
assert.equal(empty.mae,null);
assert.equal(empty.rmse,null);
assert.deepEqual(empty.extra,[0]);

// A nearest-first implementation takes 1.25 for 1.1 and strands 1.50.
const crossed = compareNMR(prediction([1.1,1.5]),[1.25,.8], { tolerance:.31 });
assert.deepEqual(crossed.rows.map(r => r.peakIndex), [1,0]);
assert.equal(crossed.ambiguous,2);
const tied = compareNMR(prediction([3,3]),[3]);
assert.equal(tied.matched,1);
assert.equal(tied.ambiguous,1);
assert(tied.rows.every(r => r.ambiguous));
const dup = compareNMR(prediction([1,1]),[1,1],{ tolerance:0 });
assert.equal(new Set(dup.rows.map(r => r.peakIndex)).size,2);
assert.equal(dup.ambiguous,2);
assert.equal(compareNMR(prediction([1.1]),[1],{ tolerance:.1 }).matched,1);

const carbon = prediction([181.4,23.1],'13C');
carbon.unmatched = [{atoms:[3]}];
carbon.signals[1].atoms.push(4);
const original = JSON.stringify(carbon);
const locked = compareNMR(carbon,[27,182,200],{ overrides:{0:2,1:null} });
assert.equal(locked.tolerance,5);
assert(locked.rows[0].manual && locked.rows[0].outside);
assert.equal(locked.matched,1);
assert.equal(locked.omitted,1);
assert.equal(locked.missing,1);
assert.deepEqual(locked.extra,[0,1]);
assert(Math.abs(locked.mae-18.6)<1e-10);
const csv = comparisonCSV(locked).trim().split('\n').map(r => r.split(','));
assert.equal(csv.length,5);
assert(csv.every(row => row.length === csv[0].length));
assert.equal(csv[2][3],'2 4');
assert.deepEqual(csv.slice(1).map(r => r[8]),['manual','excluded','extra','extra']);
locked.rows[1].atoms.push(55);
assert.equal(JSON.stringify(carbon),original);
const manual = compareNMR(carbon,[23,181],{ overrides:{0:0} });
assert.equal(manual.rows[1].peakIndex,null);
assert.deepEqual(manual.extra,[1]);

// Exhaustively enumerate assignments on small random lists, independently
// of the implementation's sorting and non-crossing assumption.
let seed = 1776;
function rand(n) {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  return Math.floor(n * seed / 2**32);
}
for (let step=0;step<1000;step++) {
  const values = () => Array.from({ length:rand(5)+1 },() => rand(18)-4);
  const predicted = values(), observed = values(), tolerance = rand(9);
  const a = compareNMR(prediction(predicted),observed,{ tolerance });
  let best = -1, cost = Infinity;
  function search(i, used, count, total) {
    if (i === predicted.length) {
      if (count>best || (count===best && total<cost)) { best=count; cost=total; }
      return;
    }
    search(i+1,used,count,total);
    observed.forEach((v,k) => {
      const d = Math.abs(v-predicted[i]);
      if (d<=tolerance && !(used & 1<<k)) search(i+1,used | 1<<k,count+1,total+d);
    });
  }
  search(0,0,0,0);
  assert.equal(a.matched,best);
  assert.equal(a.mae,best ? cost/best : null);
  assert.equal(a.extra.length,observed.length-best);
}
console.log('Peak import, matching, duplicate shifts, overrides, CSV and 1,000 exhaustive comparisons passed');

assert.throws(() => compareNMR(protons,[1],{ matching:'unsupported' }), /adaptive/);
// The carbon matcher can cross two peaks to preserve an exact assignment.
const cluster = prediction([137.3,134.29],'13C');
for (const row of cluster.signals) row.level = 5;
const input = [137.5,137.3];
const originalPairs = compareNMR(cluster,input,{ matching:'distance' });
const revised = compareNMR(cluster,input);
assert.deepEqual(originalPairs.rows.map(r => r.peakIndex), [0,1]);
assert.deepEqual(revised.rows.map(r => r.peakIndex), [1,0]);
assert.deepEqual(revised.rows.map(r => r.distancePeakIndex), [0,1]);
assert.equal(revised.reassigned,2);
assert.equal(revised.matching,'adaptive');
assert.equal(compareNMR(cluster,input,{ overrides:{0:0} }).reassigned,0);
assert.equal(compareNMR(cluster,input,{ overrides:{0:null} }).matched,1);
assert.equal(compareNMR(cluster,[137.3,137.3]).reassigned,0);
assert.equal(compareNMR(cluster,input,{ tolerance:0 }).matched,1);
assert.equal(compareNMR(cluster,input,{ tolerance:3.1 }).reassigned,0);
assert.deepEqual(compareNMR(cluster,[...input].reverse()).rows.map(r=>r.observed), [137.3,137.5]);
assert.deepEqual(comparisonCSV(revised).trim().split('\n')[1].split(',').slice(-4),
  ['adaptive','true','1','137.5']);

// Measured aromatic groups from nmrshiftdb2 20170614.
const closeProtons = { nucleus:'1H', signals:[
  { ppm:7.482, referencePpm:7.13, atoms:[4,6], type:'CH', structures:1, level:4, std:null, confidence:'low' },
  { ppm:7.426, referencePpm:7.41, atoms:[8,10], type:'CH', structures:4, level:5, std:.065, confidence:'high' },
] };
const measured = [7.04,7.32];
const pair = compareNMR(closeProtons,measured);
assert.deepEqual(pair.rows.map(r=>r.observed),measured);
assert.equal(pair.reassigned,2);
assert(pair.rows.every(r=>r.ambiguous && !r.outside));
assert.equal(compareNMR(closeProtons,measured,{ matching:'distance' }).reassigned,0);
assert.equal(compareNMR(closeProtons,measured,{ overrides:{0:1} }).reassigned,0);
assert.equal(compareNMR(closeProtons,measured,{ tolerance:.4 }).reassigned,0);
for (const patch of [{atoms:[8,10]},{ppm:7.426},{unresolved:true},{structures:null}]) {
  const copy = structuredClone(closeProtons);
  Object.assign(copy.signals[0],patch);
  assert.equal(compareNMR(copy,measured).reassigned,0);
}

// Against independent enumeration, check both objectives of the carbon
// matcher, including unequal list lengths, duplicates and extra peaks.
const sigma = { 2:2.84, 3:2.18, 4:1.29, 5:.4 };
for (let trial=0; trial<1000; trial++) {
  const values = () => Array.from({ length:rand(5)+1 }, () => rand(22)/2);
  const p = prediction(values(),'13C'), peaks = values(), tolerance = rand(11)/2;
  for (const signal of p.signals) signal.level = 2 + rand(4);
  const weight = (s,y) => Math.log((s.ppm-y)**2 + sigma[s.level]**2) - Math.log(sigma[s.level]);
  let max = -1, min = Infinity;
  function enumerate(i, taken, n, sum) {
    if (i === p.signals.length) {
      if (n > max || (n === max && sum < min)) { max = n; min = sum; }
      return;
    }
    enumerate(i+1,taken,n,sum);
    const s = p.signals[i];
    peaks.forEach((v,k) => {
      if (Math.abs(s.ppm-v) <= tolerance && !(taken & (1<<k))) {
        enumerate(i+1,taken | (1<<k),n+1,sum+weight(s,v));
      }
    });
  }
  enumerate(0,0,0,0);
  const c = compareNMR(p,peaks,{ tolerance });
  const matched = c.rows.filter(r=>r.observed !== null);
  assert.equal(c.matched,max);
  assert.equal(new Set(matched.map(r=>r.peakIndex)).size,max);
  assert(matched.every(r=>!r.outside));
  assert(Math.abs(matched.reduce((sum,r)=>sum+weight(p.signals[r.signalIndex],r.observed),0)-min) < 1e-8);
}
console.log('Adaptive swaps, both nuclei, manual locks and 1,000 exhaustive carbon comparisons passed');
