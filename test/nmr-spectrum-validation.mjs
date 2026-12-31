// Optional archive check. Only the local offline benchmark reads reference tables.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { recordProtons, reportProtons } from './proton-line-report.mjs';
import { readNMR } from '../src/nmr-jcamp.js';
import { pickNMRPeaks, integrateNMR } from '../src/nmr-trace.js';

const [dir, dest] = process.argv.slice(2);
if (!dir || !dest) throw Error('Pass the extracted archive directory and results CSV path.');
const xml = new Map(JSON.parse(readFileSync(join(dir,'index.json'))).map(r => [r.id,r]));
const hash = x => createHash('sha256').update(x).digest('hex');
function vendor(data,nucleus) {
  const tables = data.split(/^##TITLE=/mi).filter(s => /^##PEAK *TABLE=/mi.test(s) &&
    /^##XUNITS=\s*PPM\s*$/mi.test(s) && new RegExp('^##\\.OBSERVE NUCLEUS=\\s*\\^?'+nucleus+'\\s*$','mi').test(s));
  if (tables.length !== 1) return [];
  const lines = tables[0].split(/^##PEAK *TABLE=.*$/mi)[1].split(/^##/m)[0].trim().split(/\r?\n/);
  const values = lines.map(s => Number(s.split(',')[0]));
  return values.every(Number.isFinite) ? [...new Set(values)].sort((a,b) => b-a) : [];
}

// Monotone one-to-one matching. Maximize pairs, then minimize absolute error.
// Missing labels and detections stay in the denominators.
function measure(reference,peaks,tolerance) {
  const prev = Array.from({length:peaks.length+1}, () => [0,0]);
  const better = (a,b) => a[0]>b[0] || (a[0]===b[0] && a[1]<b[1]) ? a : b;
  for (const ref of reference) {
    let diag = prev[0];
    for (let j=1; j<prev.length; j++) {
      const diff = Math.abs(ref-peaks[j-1].ppm);
      const old = prev[j];
      prev[j] = better(old,prev[j-1]);
      if (diff <= tolerance) prev[j] = better(prev[j],[diag[0]+1,diag[1]+diff]);
      diag = old;
    }
  }
  return [reference.length,peaks.length,...prev.at(-1)];
}
// Compare within-spectrum shares. Instrument and decoder may use different
// absolute scales. No integration metadata is passed to readNMR.
const areas = [], areaKeys = new Set();
function checkAreas(data,s,key,id) {
  const records = data.split(/^##\$OBSERVED INTEGRALS=.*$/mi);
  if (records.length!==2 || areaKeys.has(key)) return;
  const ranges = records[1].split(/^##/m)[0].trim().split(/\r?\n/).map(r=>r.replace(/[()]/g,'').split(',').map(Number));
  if (ranges.length<2 || !ranges.every(r=>r.length===3 && r.every(Number.isFinite) && r[2]>0 &&
    r[0]!==r[1] && Math.min(r[0],r[1])>=s.x.at(-1) && Math.max(r[0],r[1])<=s.x[0])) {
    console.log('Invalid or single region set',id);
    return;
  }
  const values = ranges.map(([a,b])=>integrateNMR(s,a,b).area);
  const total = values.reduce((a,b)=>a+b,0);
  const ref = ranges.reduce((a,r)=>a+r[2],0);
  if (!total) throw Error('Zero integral sum for '+id);
  areaKeys.add(key);
  for (const [i,[a,b,v]] of ranges.entries()) areas.push([id,a,b,v,values[i],100*v/ref,100*values[i]/total,100*Math.abs(values[i]/total-v/ref)]);
}

const files = readdirSync(dir).filter(s => /^\d+\.jdx$/.test(s)).sort();
const results = [], failures = [], sets = new Map(), unique = new Set();
for (const file of files) {
  const id = file.split('.')[0], bytes = readFileSync(join(dir,file));
  const data = bytes.toString('utf8'), row = xml.get(id);
  if (row) assert.equal(hash(bytes),row.digest);
  let s;
  try { s = readNMR(data); }
  catch (err) { failures.push([id,err.message]); continue; }
  const {x,y,nucleus,roundedAxis} = s, h = nucleus === '1H';
  const key = [nucleus,hash(x),hash(y)].join('/');
  unique.add(key);
  if (h) checkAreas(data,s,key,id);
  const raw = pickNMRPeaks(s).peaks;
  const groups = h ? pickNMRPeaks(s,{gap:.02}).peaks.filter(p=>!p.weak) : raw;
  if (row && row.nucleus !== nucleus) console.log('Nucleus mismatch excluded from XML',id);
  const lines = vendor(data,nucleus);
  const shifts = row?.nucleus === nucleus ? row.peaks : [];
  const result = [id,nucleus,x.length,Number(roundedAxis),raw.length,groups.length];
  for (const [kind,ref,peaks,tol] of [['table',lines,raw,h ? .01 : .05],['xml',shifts,groups,h ? .04 : .2]]) {
    const label = nucleus+' '+kind;
    if (!sets.has(label)) sets.set(label,{seen:new Set(),totals:[0,0,0,0],duplicates:0});
    const {seen,totals} = sets.get(label);
    if (!ref.length) { result.push('','','',''); continue; }
    const duplicate = seen.has(key);
    const counts = measure(ref,peaks,tol);
    result.push(duplicate?'duplicate':'used', counts[0],counts[2],counts[3]);
    if (duplicate) { sets.get(label).duplicates++; continue; }
    seen.add(key);
    counts.forEach((v,i) => totals[i]+=v);
  }
  if (h) recordProtons({id,data,s,raw,primary:groups,measure,
    fixed:pickNMRPeaks(s,{detection:'fixed'}).peaks,
    wide:pickNMRPeaks(s,{gap:'auto'}).peaks.filter(p=>!p.weak),
    lines:result[6]==='used'?lines:[],shifts:result[10]==='used'?shifts:[]});
  results.push(result);
}
console.log(files.length,'files ·',results.length,'read ·',unique.size,'unique ·',results.filter(r=>r[3]).length,'axis warnings');
for (const n of ['1H','13C']) console.log(n,results.filter(r=>r[1]===n).length,'read', [...unique].filter(k=>k.startsWith(n)).length,'unique');
console.log('Rejected',failures);
for (const [label,{seen,totals:[refs,picks,hits,error],duplicates}] of sets) {
  console.log(label,seen.size,'unique',duplicates,'duplicate', {refs,picks,hits,unpaired:picks-hits,
    recall:(100*hits/refs).toFixed(2),paired:(100*hits/picks).toFixed(2),mae:(error/hits).toFixed(5)});
}
writeFileSync(dest,['spectrum,nucleus,points,axis_warning,detected_lines,detected_groups,table_status,table_lines,paired_lines,sum_abs_error_lines,xml_status,assigned_shifts,paired_groups,sum_abs_error_groups',
  ...results.map(r=>r.join(','))].join('\n')+'\n');
const errs = areas.map(r=>r.at(-1)).sort((a,b)=>a-b);
console.log('1H region shares',areaKeys.size,'spectra',areas.length,'regions','mean absolute difference',
  errs.reduce((a,b)=>a+b,0)/errs.length,'median',(errs[(errs.length-1)>>1]+errs[errs.length>>1])/2,'max',errs.at(-1),'percentage points');
writeFileSync(join(dest,'..','regions.csv'),['spectrum,edge1_ppm,edge2_ppm,recorded_integral,signed_area,recorded_percent,calculated_percent,absolute_difference_pp',
  ...areas.map(r=>r.join(','))].join('\n')+'\n');
const proton = reportProtons(join(dest,'..'));
assert.deepEqual(proton,{tables:54,labels:269,correct:186,baseline:897,baselineLines:1103});
assert.equal(files.length,584);
assert.equal(results.length,580);
assert.equal(unique.size,232);
assert.deepEqual(failures.map(r=>r[0]),['20229185','60003477','60017493','60018570']);
for (const [key,count,ref,picks,paired] of [
  ['1H xml',64,499,657,422],['13C xml',151,1117,2428,1081],
  ['1H table',54,2273,1868,1526],['13C table',123,1410,1953,988]
]) {
  const {seen,totals} = sets.get(key);
  assert.equal(seen.size,count,key);
  assert.deepEqual(totals.slice(0,3),[ref,picks,paired],key);
}
assert.equal(areaKeys.size,32);
assert.equal(errs.length,136);
assert.ok(Math.abs(errs.reduce((a,b)=>a+b,0)/errs.length-.3577030232)<1e-6);
