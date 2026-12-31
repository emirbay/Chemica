// Offline annotations only. The detector never receives any of these fields.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const scored = [], labels = [], seen = new Set();
let predictions=0;
const normal = s => ({quin:'quint',hept:'sept'})[s] || s;
const supported = new Set(['s','d','t','q','quint','sext','sept','dd']);

// Order-preserving pairs, maximizing count then minimizing distance. Choose
// pairs using only positions. Look up the recorded pattern after matching.
function pairs(ref,groups) {
  const cols = groups.length+1;
  const score = new Float64Array((ref.length+1)*cols);
  const trace = new Uint8Array(score.length);
  const reward = 1+.04*ref.length;
  for (let i=1;i<=ref.length;i++) for (let j=1;j<cols;j++) {
    const k = i*cols+j;
    const diff = Math.abs(ref[i-1].ppm-groups[j-1].ppm);
    score[k] = Math.max(score[k-cols],score[k-1]);
    trace[k] = score[k]===score[k-cols]?1:2;
    if (diff<=.04 && score[k-cols-1]+reward-diff>score[k]) {
      score[k] = score[k-cols-1]+reward-diff;
      trace[k]=3;
    }
  }
  const result = new Map();
  let i=ref.length,j=groups.length;
  while (i && j) {
    const dir = trace[i*cols+j];
    if (dir===3) result.set(i-1,groups[j-1]);
    if (dir!==2) i--;
    if (dir!==1) j--;
  }
  return result;
}

function jError(label,ref,pred) {
  if (!ref.length || !pred?.length || !ref.every(v=>Number.isFinite(v)&&v>0)) return '';
  const actual = label==='dd' ? [...ref].sort((a,b)=>b-a) : [ref.reduce((a,b)=>a+b)/ref.length];
  if (actual.length!==pred.length) return '';
  return actual.reduce((sum,v,i)=>sum+Math.abs(v-pred[i]),0)/actual.length;
}

export function recordProtons({id,data,s,lines,shifts,raw,primary,wide,fixed,measure}) {
  const key = createHash('sha256').update(s.x).update(s.y).digest('hex');
  const split = parseInt(key.slice(0,2),16)%3===0 ? 'check' : 'development';
  if (lines.length) {
    const [,before,oldHits] = measure(lines,fixed,.01);
    const [,after,hits] = measure(lines,raw,.01);
    const near = measure(lines,raw,.001)[2];
    const oldNear = measure(lines,fixed,.001)[2];
    scored.push({id,split,listed:lines.length,before,oldHits,after,hits,oldNear,near});
  }
  if (shifts.length) {
    const [,count,hits] = measure(shifts,wide,.04);
    wideStats[0]+=count;
    wideStats[1]+=hits;
  }
  const blocks = data.split(/^##\$OBSERVED MULTIPLETS=.*$/mi);
  if (blocks.length!==2 || seen.has(key)) return;
  const ref = blocks[1].split(/^##/m)[0].trim().split(/\r?\n/).map(line=>{
    const fields = line.replace(/[()]/g,'').split(',').map(x=>x.trim());
    const ppm = Number(fields[3]), label = fields[6];
    if (!Number.isFinite(ppm)) { console.log('No numerical multiplet centre',id,fields[0]); return null; }
    if (!/^[a-z ]+$/.test(label)) throw Error('Invalid multiplet record '+id);
    return {ppm,label,js:fields[8]?.split(/\s+/).map(Number)||[]};
  }).filter(Boolean).sort((a,b)=>b.ppm-a.ppm);
  seen.add(key);
  predictions+=primary.length;
  const matched = pairs(ref,primary), expanded = pairs(ref,wide);
  ref.forEach(({label,ppm,js},i)=>{
    const pred = matched.get(i), expected = normal(label);
    const exact = expected===pred?.multiplicity;
    labels.push({id,split,ppm,label,expected,centre:pred?.ppm??'',pattern:pred?.multiplicity??'',
      exact:+exact,widePattern:expanded.get(i)?.multiplicity??'',recordedHz:js.join(' '),
      estimatedHz:pred?.couplingsHz.join(' ')||'',errorHz:exact?jError(expected,js,pred.couplingsHz):''});
  });
}
const wideStats = [0,0];
const pct = (a,b) => (100*a/b).toFixed(2);
function csv(dir,name,rows) {
  writeFileSync(join(dir,name+'.csv'),[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).join(','))].join('\n')+'\n');
}
export function reportProtons(dir) {
  csv(dir,'proton-lines',scored);
  csv(dir,'multiplets',labels);
  console.log('Optional wide groups, XML centres and hits',wideStats);
  for (const split of ['development','check','all']) {
    const keep = row=>split==='all'||row.split===split;
    const rows = scored.filter(keep);
    const sum = k=>rows.reduce((t,r)=>t+r[k],0);
    const refs = sum('listed');
    console.log(split,rows.length,'line tables and',refs,'lines');
    for (const [mode,n,h,near] of [['fixed',sum('before'),sum('oldHits'),sum('oldNear')],['adaptive',sum('after'),sum('hits'),sum('near')]]) {
      console.log(mode,'detections',n,'paired',h,'extra',n-h,'recall',pct(h,refs),'paired %',pct(h,n),'F1',pct(2*h,n+refs),'within .001',near);
    }
    console.log('More hits',rows.filter(r=>r.hits>r.oldHits).length,'fewer hits',rows.filter(r=>r.hits<r.oldHits).length,
      'macro recall',...['oldHits','hits'].map(k=>pct(rows.reduce((a,r)=>a+r[k]/r.listed,0),rows.length)));
    const subset = labels.filter(keep);
    const typed = subset.filter(r=>supported.has(r.expected));
    const errors = subset.map(r=>r.errorHz).filter(e=>e!=='');
    console.log(new Set(subset.map(r=>r.id)).size,'labelled traces',subset.length,'labels',subset.filter(r=>r.pattern).length,'paired',
      subset.filter(r=>r.exact).length,'exact',subset.filter(r=>r.widePattern===r.expected).length,'wide exact',
      typed.filter(r=>r.exact).length,'of',typed.length,'supported exact',
      'J MAE',errors.reduce((a,b)=>a+b,0)/errors.length,'Hz, n',errors.length);
    if (split==='all') {
      for (const k of [...supported,'m','other']) {
        const sub = subset.filter(r=>k==='other'?!supported.has(r.expected)&&r.expected!=='m':r.expected===k);
        console.log(k,'correct',sub.filter(r=>r.exact).length,'of',sub.length);
      }
    }
  }
  console.log('Primary groups on labelled traces',predictions,'unpaired',predictions-labels.filter(r=>r.pattern).length);
  return {tables:scored.length,labels:labels.length,correct:labels.filter(r=>r.exact).length,
    baseline:scored.reduce((n,r)=>n+r.oldHits,0),baselineLines:scored.reduce((n,r)=>n+r.before,0)};
}
