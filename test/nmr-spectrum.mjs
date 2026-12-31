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
  const peaks = pickNMRPeaks(t,{gap:nucleus==='1H' ? .02 : 0}).peaks;
  assert.deepEqual(peaks.map(p=>+p.ppm.toFixed(5)),centres);
  assert(!text.includes('##$') && !text.includes('##PEAK'));
}
console.log('Measured 1-bromobutane · both spectra and all 14 default centres passed');
