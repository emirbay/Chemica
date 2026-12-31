import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { readNMR, spectrumBytes } from '../src/nmr-jcamp.js';
import { pickNMRPeaks, integrateNMR } from '../src/nmr-trace.js';

const record = `##TITLE=<img src=x onerror=alert(1)>
##JCAMP-DX=5.01
##DATA TYPE=NMR SPECTRUM
##.OBSERVE NUCLEUS=^1H
##XUNITS=PPM
##NPOINTS=5
##FIRSTX=0
##LASTX=4
##XYDATA=(X++(Y..Y))
0 1 2 3 4 5
##END=`;
const sample = line => record.replace('0 1 2 3 4 5',()=>line);
const values = text => [...readNMR(text).y];
const expected = [5,4,3,2,1];
assert.deepEqual(values(record),expected);
assert.deepEqual(values(sample('0+1+2+3+4+5')),expected);
assert.deepEqual(values(sample('0 1.0e0 2.0 0.3E+1 4 5 $$ comment')),expected);
assert.deepEqual(values(sample('0ABCDE')),expected);
assert.deepEqual(values(sample('0AJV')),expected);
assert.deepEqual(values(sample('0AJT\r\n2CJT\n4E')),expected);
assert.deepEqual(values(sample('0AjT\n2ajT')),[-3,-2,-1,0,1]);
assert.deepEqual(values(sample('0@V\n4E8')),[58,0,0,0,0]);
assert.deepEqual(values(sample('0@AaBd')) ,[-4,2,-1,1,0]);
assert.deepEqual(values(record.replace('##XYDATA','##YFACTOR=0.5\n##XYDATA')),[2.5,2,1.5,1,.5]);
const hz = record.replace('PPM','HZ\n##.OBSERVE FREQUENCY=400\n##.SHIFT REFERENCE=INTERNAL, TMS, 2, 0')
  .replace('LASTX=4','LASTX=1600');
assert.deepEqual([...readNMR(hz).x],[3,2,1,0,-1]);
assert.deepEqual([...readNMR(record.replace('LASTX=4','DELTAX=1')).x],[4,3,2,1,0]);
const points = record.split('##FIRSTX')[0]+`##XFACTOR=0.1
##XYPOINTS=(XY..XY)
40,5 30,4
20,3 10,2 0,1
##END=`;
assert.deepEqual([...readNMR(points).x],[4,3,2,1,0]);
assert.deepEqual(values(points),expected);
const tuple = record.split('##XUNITS')[0]+`##DATA CLASS=NTUPLES
##NTUPLES=NMR SPECTRUM
##SYMBOL=X, R, I
##VAR_DIM=5,5,5
##UNITS=PPM, ARBITRARY, ARBITRARY
##FACTOR=1,0.1,0.1
##FIRST=4,50,0
##LAST=0,10,0
##DATA TABLE=(X++(R..R)), PROFILE
4 50 40 30 20 10
##DATA TABLE=(X++(I..I)), PROFILE
4 1 2 3 4 5
##END NTUPLES=
##END=`;
assert.deepEqual(values(tuple),expected);
const link = '##TITLE=two\n##DATA TYPE=LINK\n'+record+'\n'+record.replace('^1H','<13C>')+'\n##END=';
assert.equal(readNMR(link,{nucleus:'13C'}).nucleus,'13C');
assert.throws(()=>readNMR(link),/single/);
assert.throws(()=>readNMR(record,{nucleus:'13C'}),/nucleus/);
assert.equal(readNMR(record.replace('^1H',''),{nucleus:'1H'}).assumedNucleus,true);
assert.throws(()=>readNMR(' '.repeat(spectrumBytes+1)));
for (const invalid of [null,'',record.replace('^1H','19F'),record.replace('NMR SPECTRUM','NMR FID'),
  record.replace('##NPOINTS','##NUMDIM=2\n##NPOINTS'),record.replace('NPOINTS=5','NPOINTS=1048577'),
  record.replace('##END=',''),record.replace('PPM','SECONDS'),record.replace('PPM','HZ'),
  record.replace('##XYDATA','##PEAK TABLE'),record.replace('LASTX=4','LASTX=0'),
  sample('0AJT\n2DJT'),sample('0JJR'),sample('0AJs999999999'),sample('0 1 2 3 4'),
  sample('0 1 2 3 4 5 6'),sample('0 1 NaN 3 4 5'),sample('400ABCDE'),hz.replace(' 2, 0',' 0, 0'),
  points.replace('20,3','30,3'),points.replace('10,2','10'),tuple.replace('5,5,5','5,3,5')]) {
  assert.throws(()=>readNMR(invalid));
}
console.log('JCAMP numeric, packed, squeezed, differential, repeat, axis, reference, explicit pairs, real NTUPLES, LINK and invalid input checks passed');

const trace = y => ({nucleus:'1H',x:y.map((_,i)=>y.length-1-i),y});
const ramp = trace([0,1,4,3,4]);
assert.equal(integrateNMR(ramp,0,4).area,2);
assert.equal(integrateNMR(ramp,4,0,{baseline:'zero'}).area,10);
assert.equal(integrateNMR(ramp,1.5,2.5).area,.5);
assert.throws(()=>integrateNMR(ramp,0,0));
assert.throws(()=>integrateNMR(ramp,5,0));
assert.throws(()=>integrateNMR(ramp,2,0,{baseline:'curved'}));
assert.throws(()=>pickNMRPeaks({...ramp,x:[0,1,2,3,4]}));
assert.throws(()=>pickNMRPeaks(ramp,{noise:-1}));
assert.throws(()=>pickNMRPeaks(ramp,{gap:NaN}));
const signed = trace([0,0,10,0,5,0,-8,0,0]);
assert.equal(pickNMRPeaks(signed).lineCount,2);
assert.deepEqual(pickNMRPeaks(signed,{polarity:'negative'}).peaks.map(p=>p.height),[-8]);
assert.deepEqual(pickNMRPeaks(signed,{polarity:'both',gap:2}).peaks.map(p=>[p.ppm,p.height,p.lines]),[[5,10,2],[2,-8,1]]);
assert.equal(pickNMRPeaks(signed,{minPercent:60}).peaks.length,1);
assert.equal(pickNMRPeaks(trace([0,0,0,0])).peaks.length,0);
assert.equal(pickNMRPeaks(trace([1,0,-1,0,2,-1,1,0,-1])).peaks.length,0);
console.log('Signed peak detection, height, grouping, noise, trapezoid, sloped baseline and fractional boundaries passed');

for (const [nucleus,count,centres] of [
  ['1H',131072,[7.26013,3.41896,1.84064,1.54686,1.46407,.93165]],
  ['13C',65536,[77.22,77.00832,76.79679,34.75549,34.72981,33.76197,21.30967,13.19783]]
]) {
  const text = readFileSync(new URL('../demo/spectra/bromobutane-'+nucleus.toLowerCase()+'.jdx',import.meta.url),'utf8');
  const t = readNMR(text,{nucleus});
  assert.equal(t.x.length,count);
  assert.equal(t.units,'HZ');
  assert.equal(t.assumedNucleus,false);
  const gap = nucleus==='1H' ? .02 : 0;
  const peaks = pickNMRPeaks(t,{gap,detection:'fixed'}).peaks;
  const detected = pickNMRPeaks(t,{gap});
  assert.deepEqual(detected.peaks.filter(p=>!p.weak),peaks);
  assert.equal(detected.peaks.reduce((n,p)=>n+p.members.length,0),detected.lineCount);
  if (nucleus==='1H') {
    assert.equal(detected.lineCount,20);
    assert.equal(detected.reviewLines,1);
    assert.equal(detected.peaks.find(p=>p.weak).multiplicity,undefined);
    assert.deepEqual(peaks.map(p=>p.multiplicity),['s','t','quint','s','sext','t']);
    assert.deepEqual(peaks.flatMap(p=>p.couplingsHz.map(v=>+v.toFixed(2))),[6.84,7.14,7.42,7.41]);
    const raw=pickNMRPeaks(t).peaks;
    assert.equal(raw.length,20);
    assert.equal(new Set(raw.map(p=>p.index)).size,20);
    assert.equal(raw.filter(p=>p.multiplicity).length,0);
    const reversed={...t,y:t.y.map(v=>-v)};
    assert.deepEqual(pickNMRPeaks(reversed,{gap,polarity:'negative'}).peaks.map(p=>p.ppm),detected.peaks.map(p=>p.ppm));
    const noHz=pickNMRPeaks({...t,frequency:null},{gap});
    assert(noHz.peaks.every(p=>p.couplingsHz.length===0));
    assert.equal(noHz.reviewLines,0);
    assert.equal(noHz.peaks[1].multiplicity,'t');
  } else {
    assert.deepEqual(detected.peaks,peaks);
    assert.throws(()=>pickNMRPeaks(t,{detection:'adaptive'}));
    assert.throws(()=>pickNMRPeaks(t,{gap:'auto'}));
  }
  assert.deepEqual(peaks.map(p=>+p.ppm.toFixed(5)),centres);
  assert(!text.includes('##$') && !text.includes('##PEAK'));
}
console.log('Measured 1-bromobutane · both spectra and all 14 primary centres passed');

// Known isolated extrema on an exactly sampled 400 MHz grid, 0.1 Hz per step.
function resolved(gaps,heights,options={gap:.02}) {
  const y = Array(1000).fill(0), x = y.map((_,i)=>5-i/4000);
  let k = 100;
  for (const [i,h] of heights.entries()) {
    if (i) k+=Math.round(10*gaps[i-1]);
    y[k]=h;
    y[k-1]=y[k+1]=h/3;
  }
  return pickNMRPeaks({nucleus:'1H',x,y,frequency:400},options).peaks;
}
for (const [key,weights] of Object.entries({
  s:[1],d:[1,1],t:[1,2,1],q:[1,3,3,1],quint:[1,4,6,4,1],
  sext:[1,5,10,10,5,1],sept:[1,6,15,20,15,6,1],
})) {
  const peaks = resolved(Array(weights.length-1).fill(7),weights);
  assert.equal(peaks.length,1);
  const [p]=peaks;
  assert.equal(p.multiplicity,key);
  assert.equal(p.members.length,weights.length);
  assert.deepEqual(p.couplingsHz.map(v=>+v.toFixed(3)),key==='s'?[]:[7]);
}
const [dd]=resolved([2,5,2],[1,1,1,1]);
assert.equal(dd.multiplicity,'dd');
assert.deepEqual(dd.couplingsHz.map(v=>+v.toFixed(3)),[7,2]);
for (const [gaps,heights] of [[[4,4],[1,1,1]],[[3,6],[1,2,1]],[[6],[1,5]],[[2,5,4],[1,1,1,1]],[[2,2,2],[1,1,1,1]]]) {
  const [p] = resolved(gaps,heights);
  assert.equal(p.multiplicity,'m');
  assert.deepEqual(p.couplingsHz,[]);
}
assert.equal(resolved([16],[1,1]).length,2);
const [wide] = resolved([16],[1,1],{gap:'auto'});
assert.equal(wide.multiplicity,'d');
assert.equal(wide.wide,true);
assert.equal(resolved([16],[1,2],{gap:'auto'}).length,2);
assert.equal(resolved([16,16],[1,1,1],{gap:'auto'}).length,3);
assert.equal(resolved([16],[1,-1],{gap:'auto',polarity:'both'}).length,2);
assert.equal(resolved([22],[1,1],{gap:'auto'}).length,2);
assert.throws(()=>pickNMRPeaks(signed,{detection:'unknown'}));
console.log('Isolated singlets through septets, dd, unresolved shapes, Hz and wider pairs passed');
