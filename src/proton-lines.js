// Optional second pass on resolved, evenly sampled proton data. Measured
// positions come only from extrema. No peak tables or fitted components.
const median = values => values.sort((a,b) => a-b)[values.length >> 1];

export function apexPosition(x,y,i) {
  const dx = x[i+1]-x[i], d = y[i-1]-2*y[i]+y[i+1];
  const offset = d && Math.abs(x[i]-x[i-1]-dx)<Math.abs(dx)*1e-5 ? .5*(y[i-1]-y[i+1])/d : 0;
  return x[i]+dx*Math.max(-.5,Math.min(.5,offset));
}

// Require a drop on BOTH sides, within 5 Hz and before a higher neighbour.
// Limit the radius in samples even on very heavily zero-filled spectra.
function prominence(y,i,sign,radius,minimum) {
  const apex = y[i];
  let drop = Infinity;
  for (const direction of [-1,1]) {
    let side = 0;
    for (let k=1; k<=radius; k++) {
      const j = i+direction*k;
      if (j<0 || j>=y.length) break;
      const delta = sign*(apex-y[j]);
      if (delta<0) break;
      side = Math.max(side,delta);
    }
    if (side<minimum) return 0;
    drop = Math.min(drop,side);
  }
  return drop;
}

export function additionalLines(trace,main,{baseline,sigma,noise,threshold,signs}) {
  const {x,y,frequency} = trace;
  const extra = [];
  if (!main.length || !Number.isFinite(frequency) || frequency<=0 || x.length<256 ||
      !sigma || !threshold || noise===0) return extra;
  const step = (x[0]-x[x.length-1])/(x.length-1);
  const hz = step*frequency;
  if (hz>.5 || hz<.005) return extra;

  // Short-lag differences remove a slow baseline from the noise estimate.
  const lag = Math.round(1/hz), differences = [];
  for (let i=1; i<x.length; i++) {
    if (Math.abs(x[i-1]-x[i]-step)>step*1e-4) return extra;
  }
  for (let i=lag; i<y.length; i+=Math.ceil(y.length/8192)) differences.push(Math.abs(y[i]-y[i-lag]));
  const local = median(differences)*1.4826/Math.SQRT2;
  if (!(local>0)) return extra;
  const drift = local<sigma/8;
  // For a Lorentzian, sqrt(8*height/|second derivative|) estimates FWHM.
  // Use this only to flag broadening. It is not a linewidth measurement.
  const widths = main.map(({index:i,height})=>{
    const curvature = Math.abs(2*y[i]-y[i-1]-y[i+1]);
    return curvature ? hz*Math.sqrt(8*Math.abs(height)/curvature) : 0;
  });
  // A percent-of-maximum cutoff is especially brittle if a handful of
  // intense lines dominate the spectrum. For broad signals trust the
  // global noise estimate only if the two scales agree within a factor of 2.
  const mass = main.reduce((sum,p)=>sum+Math.abs(p.height),0);
  const largest = main.reduce((h,p)=>Math.max(h,Math.abs(p.height)),0);
  const dominated = mass<=5*largest;
  const broad = median(widths)>=2 && local>=sigma/2 && local<=2*sigma;
  const sparse = main.length*200 < hz*(x.length-1);
  // In crowded spectra restrict recovery to shoulders above the main cutoff.
  // In sparse, broadened or drifting data also inspect weaker local peaks.
  const recover = sparse && ((drift && dominated) || broad);
  const floor = Math.max(noise*(drift ? local : sigma),threshold*1e-6);
  const cutoff = recover ? floor : Math.max(floor,threshold/8);
  const primary = new Set(main.map(p=>p.index));
  const radius = Math.min(128,Math.ceil(5/hz));
  for (const sign of signs) {
    for (let i=1; i<y.length-1; i++) {
      if (sign*(y[i]-y[i-1])<=0 || sign*(y[i]-y[i+1])<0 || primary.has(i)) continue;
      if (!recover && sign*(y[i]-baseline)<threshold) continue;
      const drop = prominence(y,i,sign,radius,cutoff);
      if (!drop) continue;
      const ppm = apexPosition(x,y,i);
      extra.push({ppm,index:i,height:sign*drop,weak:true,lines:1,from:ppm,to:ppm});
      if (extra.length+main.length>20000) throw new Error('Too many maxima. Increase the noise threshold or use fixed detection.');
    }
  }
  return extra;
}

// First-order apparent patterns only. Spacing alone would turn every run
// of equally spaced lines into a multiplet, even with incompatible heights.
const ratios = {
  d:[1,1], t:[1,2,1], q:[1,3,3,1], quint:[1,4,6,4,1],
  sext:[1,5,10,10,5,1], sept:[1,6,15,20,15,6,1],
};
export const patternNames = {
  s:'Singlet', d:'Doublet', t:'Triplet', q:'Quartet', quint:'Quintet',
  sext:'Sextet', sept:'Septet', dd:'Doublet of doublets', m:'Unresolved or overlapping',
};
function compatible(heights,expected) {
  if (heights.length>=3 && (heights[1]<1.2*heights[0] || heights.at(-2)<1.2*heights.at(-1))) return false;
  const total = heights.reduce((a,b)=>a+b,0);
  const sum = expected.reduce((a,b)=>a+b,0);
  return heights.every((h,i)=>{
    const ratio = h/total*sum/expected[i];
    return ratio>=.45 && ratio<=2.2 && h/heights[heights.length-1-i]<=2.1;
  });
}

export function pattern(members,frequency) {
  const n = members.length;
  const measured = Number.isFinite(frequency) && frequency>0;
  const result = (multiplicity,...spacings) => ({
    multiplicity, couplingsHz:measured ? spacings.map(d=>d*frequency) : [],
  });
  if (n===1) return result('s');
  if (n>7) return result('m');
  const gaps = members.slice(1).map((p,i)=>members[i].ppm-p.ppm);
  const mean = (members[0].ppm-members[n-1].ppm)/(n-1);
  if (gaps.some(d=>!(d>0) || (measured && (d*frequency<.4 || d*frequency>22)))) return result('m');
  const heights = members.map(p=>Math.abs(p.height));
  if (gaps.every(d=>Math.abs(d-mean)<=.14*mean)) {
    const key = Object.keys(ratios).find(k=>ratios[k].length===n);
    if (compatible(heights,ratios[key])) return result(key,mean);
  }
  if (n===4) {
    const small = (gaps[0]+gaps[2])/2, large = small+gaps[1];
    if (Math.abs(gaps[0]-gaps[2])<=.2*small && Math.abs(gaps[1]-small)>.2*small &&
        (!measured || large*frequency<=25) && Math.max(...heights)<=2.1*Math.min(...heights)) {
      return result('dd',large,small);
    }
  }
  return result('m');
}
