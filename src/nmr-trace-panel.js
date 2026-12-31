import { patternNames } from './proton-lines.js';
import { readNMR, spectrumBytes } from './nmr-jcamp.js';
import { pickNMRPeaks, integrateNMR } from './nmr-trace.js';
import { peakLimit } from './nmr-comparison.js';
import { drawTrace, margin } from './nmr-trace-view.js';

const views = ['predicted','experimental','comparison'];
const fmt = n => +n.toPrecision(4);
function row(...values) {
  const div = document.createElement('div');
  for (const value of values) {
    if (value instanceof Node) div.append(value);
    else {
      const cell = document.createElement('span');
      cell.textContent = value;
      div.append(cell);
    }
  }
  return div;
}

export function mountTrace(get,{signals,comparison,compare,clear,select,chosen,redraw,download,example}) {
  const host = get('trace-host'), svg = get('trace-plot'), file = get('trace-file');
  const states = new Map(), modes = new Map();
  let nucleus, s, drag, revision=0, request=0, dead=false, waiting=false;
  const view = () => host.dataset.view;
  const overlay = () => s?.linked && view()==='comparison' && comparison();
  const selected = () => s.picked.peaks.filter((_,i) => !s.excluded.has(i));
  const ppm = p => +p.ppm.toFixed(5);
  const error = msg => {
    get('trace-error').textContent = msg;
    get('trace-error').hidden = !msg;
  };
  function plot() {
    if (!s || get('trace-body').hidden) return;
    get('trace-minus').disabled = get('trace-full').disabled = s.lo===s.trace.x.at(-1) && s.hi===s.trace.x[0];
    get('trace-plus').disabled = s.hi-s.lo <= .001001;
    drawTrace(svg,s,signals(),overlay(),chosen);
  }
  const observer = new ResizeObserver(plot);
  observer.observe(svg);
  function status() {
    const linked = !!overlay();
    host.dataset.overlay = linked;
    get('trace-body').hidden = view()==='predicted' || (view()==='comparison' && !!comparison() && !linked);
    get('stick-key').hidden = !linked;
    if (!s) return;
    const n = s.picked.peaks.length-s.excluded.size;
    get('trace-all').textContent = n ? 'Deselect all' : 'Select all';
    get('trace-selected').textContent = n+' selected';
    if (linked) {
      const c = comparison();
      get('trace-selected').textContent = c.matched+' / '+c.rows.length+' matched · '+c.extra.length+' extra';
    }
    get('trace-save').disabled = !n;
    get('trace-compare').disabled = !n || n>peakLimit || !signals().length;
    get('trace-compare').textContent = linked ? 'Review pairs' : s.linked ? 'Show comparison' : comparison() ? 'Replace comparison' : 'Compare selected';
    get('trace-hint').textContent = !signals().length ? 'A structure with predicted shifts is required for comparison.'
      : n>peakLimit ? 'Choose up to 512 centres. Increase the height or noise filter to narrow the list.'
      : !n ? 'Check at least one peak or lower the detection threshold.'
      : linked ? 'Select a stick or measured centre to find its atoms. Review the assignments below.'
      : comparison() && !s.linked ? 'Replacing the current peak list will reset manual assignments.'
      : 'Review solvent peaks and split signals before comparing. Changing the selection resets linked assignments.';
  }
  function show(mode) {
    drag=null;
    modes.set(nucleus,mode);
    host.dataset.view = mode;
    for (const key of views) get('view-'+key).setAttribute('aria-pressed',String(mode===key));
    status();
    redraw();
  }
  function setView(mode) {
    if (!views.includes(mode)) throw new RangeError('Choose predicted, experimental or comparison.');
    waiting=false;
    if (mode==='comparison' && !comparison()) {
      waiting=!!s && !signals().length;
      if (s && !get('trace-compare').disabled) return submit();
      if (!s) get('peak-entry').open = true;
    }
    show(mode);
  }
  for (const mode of views) get('view-'+mode).onclick = () => setView(mode);
  function submit() {
    if (overlay()) return get('comparison').scrollIntoView({block:'start'});
    if (s.linked && comparison()) return show('comparison');
    try { compare(selected().map(ppm)); }
    catch (e) { error(e.message); }
  }
  get('trace-compare').onclick = submit;
  function unlink() {
    if (!s?.linked) return;
    s.linked=false;
    clear(nucleus);
  }
  function comparisonChanged(source) {
    if (s) s.linked = source==='trace';
    if (source) show('comparison');
    else show(s?'experimental':'predicted');
  }
  function zoom(center,span) {
    const max = s.trace.x[0], min = s.trace.x.at(-1);
    const width = Math.max(.001,span);
    if (width >= max-min) { s.lo=min; s.hi=max; }
    else {
      s.lo = Math.max(min,Math.min(center-width/2,max-width));
      s.hi = Math.min(max,s.lo+width);
    }
    plot();
  }
  get('trace-plus').onclick = () => zoom((s.hi+s.lo)/2,(s.hi-s.lo)/2);
  get('trace-minus').onclick = () => zoom((s.hi+s.lo)/2,2*(s.hi-s.lo));
  get('trace-full').onclick = () => zoom(0,Infinity);
  function tool(integrate) {
    s.integrate=integrate;
    get('trace-zoom').setAttribute('aria-pressed',String(!integrate));
    get('trace-integrate').setAttribute('aria-pressed',String(integrate));
    get('trace-tip').textContent = integrate ? 'Drag between two baseline points to measure an area.' : 'Drag across the trace to zoom. Select a centre below to enlarge it.';
    get('region-panel').open=integrate;
  }
  get('trace-zoom').onclick = () => tool(false);
  get('trace-integrate').onclick = () => tool(true);
  function relative(area) {
    const ratio = area/s.areas[0].area*s.scale;
    return Number.isFinite(ratio) ? ratio : null;
  }
  function regions() {
    const list = get('regions');
    list.replaceChildren();
    list.hidden = get('region-actions').hidden = !s.areas.length;
    get('region-count').textContent = '('+s.areas.length+')';
    get('region-scale').value = s.scale;
    if (s.areas.length) list.append(row('Range (ppm)','Area','Ratio',''));
    s.areas.forEach(({from,to,area},i) => {
      const button=document.createElement('button');
      button.textContent='×';
      button.setAttribute('aria-label','Remove integral '+(i+1));
      button.onclick=() => { s.areas.splice(i,1); regions(); plot(); };
      const ratio = relative(area);
      list.append(row(from.toFixed(3)+' – '+to.toFixed(3),fmt(area),ratio==null?'—':ratio.toFixed(2),button));
    });
  }
  function integrate(from,to) {
    try {
      if (s.areas.length>=128) throw Error('Remove a region before adding more than 128 integrals.');
      s.areas.push(integrateNMR(s.trace,from,to));
      error('');
      get('region-panel').open=true;
      get('region-from').value=get('region-to').value='';
      regions();
    } catch (e) { error(e.message); }
    plot();
  }
  get('region-add').onclick = () => integrate(get('region-from').valueAsNumber,get('region-to').valueAsNumber);
  get('region-scale').onchange = e => {
    const n = e.target.valueAsNumber;
    if (n>0 && n<=1e6) { s.scale=n; error(''); }
    else error('Use a positive reference area up to 1,000,000.');
    regions();
  };
  get('region-save').onclick = () => download([['nucleus','from_ppm','to_ppm','baseline','signed_area','first_scale','ratio'],
    ...s.areas.map(a=>[nucleus,a.from,a.to,a.baseline,a.area,s.scale,relative(a.area)])],'chemica-'+nucleus.toLowerCase()+'-areas.csv');
  get('trace-save').onclick = () => {
    const proton = nucleus==='1H';
    const fields = ['nucleus','ppm','height','lines','from_ppm','to_ppm'];
    if (proton) fields.push('pattern','j_hz','review_only_candidate','height_basis','wide_pair');
    download([fields,...selected().map(p=>{
      const values = [nucleus,ppm(p),p.height,p.lines,p.from,p.to];
      if (proton) values.push(p.multiplicity||'',p.couplingsHz?.join(' ')||'',!!p.weak,p.weak?'prominence':'median',!!p.wide);
      return values;
    })],'chemica-'+nucleus.toLowerCase()+'-peaks.csv');
  };
  get('line-save').onclick = () => {
    const rows = [['nucleus','ppm','height','height_basis','group_ppm','selected','pattern','j_hz']];
    s.picked.peaks.forEach((p,i)=>{
      for (const member of p.members) rows.push([nucleus,member.ppm,member.height,
        p.weak?'prominence':'median',ppm(p),!s.excluded.has(i),p.multiplicity||'',p.couplingsHz?.join(' ')||'']);
    });
    download(rows,'chemica-1h-lines.csv');
  };

  const jText = p => p.couplingsHz?.map(v=>v.toFixed(2)).join(' / ') || '—';
  function inspect(p) {
    s.focus=p;
    const info = get('pattern-info');
    info.hidden = nucleus!=='1H';
    const name = patternNames[p.multiplicity] || (p.lines===1?'Individual line':'Unassigned group');
    const values = p.members.slice(0,12).map(v=>v.ppm.toFixed(4)).join(', ');
    info.textContent = [p.weak && 'Review candidate',name,p.wide && 'Wide pair',
      p.couplingsHz?.length && 'J ≈ '+jText(p)+' Hz',
      values+(p.lines>12?' …':'')+' ppm'].filter(Boolean).join(' · ');
    zoom(p.ppm,Math.max(nucleus==='1H' ? .12 : 5,2*(p.from-p.to)));
  }
  function listPeaks() {
    const {peaks,lineCount,reviewLines,threshold,sigma,detection} = s.picked;
    const list=get('trace-list');
    const proton=nucleus==='1H', grouped=proton && !!s.filters.gap;
    const review=peaks.filter(p=>p.weak).length;
    get('trace-count').textContent='Detected peaks · '+lineCount+' lines → '+peaks.length+' centres';
    get('trace-stats').textContent='Noise σ '+fmt(sigma)+' · Main threshold '+fmt(threshold)+
      (reviewLines?' · '+reviewLines+' extra '+(reviewLines===1?'line':'lines')+' in '+review+' amber '+
        (review===1?'row':'rows')+', unchecked by default.':'')+
      (peaks.length>peakLimit?' · Showing the first 512 centres, main peaks first. Raise the filter or choose fixed detection.':'');
    get('trace-help').textContent=proton
      ? 'Select a centre to inspect its lines. Join 0 keeps lines separate. '+
        (detection==='adaptive'?'Adaptive adds local peaks for review. Fixed uses the original threshold.':'Fixed uses the original threshold.')
      : 'Nearby lines form a single centre. Set Join to 0 for individual lines. Uncheck unwanted peaks before comparing.';
    get('pattern-help').hidden=!grouped;
    get('pattern-help').textContent='Apparent splitting only. Overlap or missing lines can change the pattern. m means unresolved. '+
      (s.trace.frequency?'J estimates use line spacing and the observe frequency.':'J needs the observe frequency in MHz.');
    get('pattern-info').hidden=true;
    get('line-save').hidden=!proton;
    get('line-save').disabled=!lineCount;
    list.classList.toggle('patterns',grouped);
    const header=row('','δ (ppm)','Height','Lines',...(grouped?['Pattern','J (Hz)']:[]));
    if (grouped) header.children[4].dataset.code='Type';
    list.replaceChildren(header);
    // Keep the list in ppm order on normal spectra. Never let a long list
    // of review candidates push the selected peaks off the screen.
    const entries = [...peaks.entries()];
    if (entries.length>peakLimit) entries.sort((a,b)=>Number(!!a[1].weak)-Number(!!b[1].weak));
    entries.slice(0,peakLimit).forEach(([i,p]) => {
      const box=document.createElement('input');
      box.type='checkbox';
      box.checked=!s.excluded.has(i);
      box.setAttribute('aria-label','Include '+ppm(p)+' ppm'+(p.weak?' review candidate':''));
      box.onchange = () => {
        unlink();
        if (box.checked) s.excluded.delete(i);
        else s.excluded.add(i);
        status();
        plot();
      };
      const button=document.createElement('button');
      button.textContent=p.ppm.toFixed(4);
      button.title='Zoom to '+ppm(p)+' ppm'+(p.weak?' · Review local peak':'');
      const line=row(box,button,fmt(p.height),p.lines,...(grouped?[p.weak?'Review':p.multiplicity==='m'?'m':patternNames[p.multiplicity],jText(p)]:[]));
      line.dataset.review=!!p.weak;
      line.dataset.focus=s.focus===p;
      if (grouped) {
        line.children[4].dataset.code=p.multiplicity||'?';
        line.children[4].title=patternNames[p.multiplicity]||'Inspect before including';
      }
      line.children[2].title=p.weak?'Signed local prominence':'Height from median baseline';
      button.onclick=()=>{
        for (const el of list.children) el.dataset.focus=el===line;
        inspect(p);
      };
      list.append(line);
    });
    status();
  }
  const initialExclusions = picked => new Set(picked.peaks.flatMap((p,i)=>p.weak?[i]:[]));

  get('trace-all').onclick = () => {
    unlink();
    if (selected().length) s.excluded=new Set(s.picked.peaks.keys());
    else s.excluded.clear();
    listPeaks();
    plot();
  };
  get('trace-wide').onchange = () => { get('trace-gap').disabled=get('trace-wide').checked; };
  get('trace-pick').onclick = () => {
    try {
      const filters={minPercent:get('trace-min').valueAsNumber,noise:get('trace-noise').valueAsNumber,
        gap:get('trace-wide').checked?'auto':get('trace-gap').valueAsNumber,
        detection:get('trace-detection').value,polarity:get('trace-polarity').value};
      const picked=pickNMRPeaks(s.trace,filters);
      unlink();
      Object.assign(s,{filters,picked,excluded:initialExclusions(picked),focus:null});
      listPeaks();
      error('');
      plot();
    } catch (e) { error(e.message); }
  };

  function render() {
    error('');
    get('trace-loaded').hidden=get('trace-clear').hidden=!s;
    get('trace-coordinate').textContent='δ (ppm)';
    get('trace-title').textContent=s ? s.trace.title || 'Measured spectrum' : 'Processed 1D spectrum';
    get('trace-browse').textContent=s?'Replace':'Open JCAMP-DX';
    get('trace-example').hidden=!!s || !get('trace-try').onclick;
    get('detection').open=false;
    get('region-from').value=get('region-to').value='';
    const info=get('trace-metadata');
    if (!s) {
      info.textContent='Drop a JCAMP-DX file here · ¹H or ¹³C · up to 16 MiB. Choose the matching nucleus above.';
      svg.replaceChildren();
      get('trace-list').replaceChildren();
      get('regions').replaceChildren();
      return;
    }
    s.focus=null;
    const {trace:t,filters:f}=s;
    info.textContent=[t.x.length.toLocaleString('en-US')+' points',t.frequency && t.frequency.toFixed(2)+' MHz',
      t.x[0].toFixed(2)+' to '+t.x.at(-1).toFixed(2)+' ppm',t.assumedNucleus && 'Nucleus assumed from tab',
      t.roundedAxis && 'Rounded axis checkpoints. Verify referencing.'].filter(Boolean).join(' · ');
    get('trace-min').value=f.minPercent;
    get('trace-noise').value=f.noise;
    get('trace-method').hidden=nucleus!=='1H';
    get('trace-detection').value=f.detection;
    get('trace-wide-label').hidden=nucleus!=='1H'||!t.frequency;
    get('trace-wide').checked=get('trace-gap').disabled=f.gap==='auto';
    get('trace-gap').value=f.gap==='auto' ? .02 : f.gap;
    get('trace-polarity').value=f.polarity;
    get('region-note').textContent='Signed area above a straight line between endpoints. Ratios use the first region. '+
      (nucleus==='1H'?'Check overlap and baseline before estimating proton counts.':'Routine ¹³C areas do not measure carbon counts.');
    tool(s.integrate);
    regions();
    listPeaks();
  }
  function loadSpectrum(text) {
    if (dead) throw Error('The NMR panel has been closed.');
    const trace=readNMR(text,{nucleus});
    const filters={noise:6,minPercent:1,detection:nucleus==='1H'?'adaptive':'fixed',gap:nucleus==='1H' ? .02 : 0,polarity:'positive'};
    const picked=pickNMRPeaks(trace,filters);
    revision++;
    unlink();
    s={trace,filters,picked,lo:trace.x.at(-1),hi:trace.x[0],areas:[],scale:1,integrate:false,linked:false,excluded:initialExclusions(picked)};
    states.set(nucleus,s);
    render();
    show('experimental');
  }
  async function read(load) {
    const mine=++revision;
    try {
      const data=await load();
      if (mine===revision) loadSpectrum(data);
    } catch (e) { if (mine===revision) error(e.message); }
  }
  function files(list) {
    read(() => {
      if (list.length!==1 || list[0].size>spectrumBytes) throw Error('Choose one JCAMP-DX file up to 16 MiB.');
      return list[0].text();
    });
  }
  get('trace-browse').onclick=()=>file.click();
  file.onchange=()=>{ if (file.files.length) files(file.files); file.value=''; };
  get('trace-drop').ondragover=e=>e.preventDefault();
  get('trace-drop').ondrop=e=>{ e.preventDefault(); files(e.dataTransfer.files); };
  function clearSpectrum() {
    revision++;
    unlink();
    states.delete(nucleus);
    s=null;
    render();
    show('experimental');
  }
  get('trace-clear').onclick=clearSpectrum;
  function ready() {
    status();
    if (waiting && view()==='comparison' && s && !get('trace-compare').disabled && !comparison()) submit();
    waiting=false;
    plot();
    if (!example) return;
    const mine=++request;
    Promise.resolve().then(()=>example(nucleus)).then(sample=>{
      if (!sample || request!==mine) return;
      get('trace-credit').textContent=sample.source+' ↗';
      get('trace-credit').href=sample.url;
      get('trace-try').onclick=()=>read(sample.load);
      get('trace-example').hidden=!!s;
    }).catch(()=>{}); // An unavailable demo does not affect local files.
  }
  function switchTo(value) {
    revision++;
    request++;
    waiting=false;
    nucleus=value;
    s=states.get(nucleus);
    get('trace-try').onclick=null;
    render();
    show(modes.get(nucleus) || (view()==='experimental'?'experimental':'predicted'));
  }
  function reset() {
    states.clear();
    modes.clear();
    host.dataset.view='predicted';
    switchTo(nucleus);
  }

  function location(e) {
    const dx=Math.max(0,Math.min(1,(e.clientX-svg.getBoundingClientRect().left-margin)/(svg.clientWidth-2*margin)));
    return {px:margin+dx*(svg.clientWidth-2*margin),value:dx===1?s.lo:s.hi-dx*(s.hi-s.lo)};
  }
  svg.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0 || !s) return;
    svg.setPointerCapture(e.pointerId);
    drag=location(e);
  };
  svg.onpointermove=e=>{
    if (!s || !e.isPrimary) return;
    const {px,value}=location(e);
    get('trace-coordinate').textContent=value.toFixed(4)+' ppm';
    if (!drag) return;
    get('trace-brush').setAttribute('x',Math.min(px,drag.px));
    get('trace-brush').setAttribute('width',Math.abs(px-drag.px));
  };
  svg.onpointercancel=()=>{ drag=null; plot(); };
  svg.onpointerup=e=>{
    if (!drag || !s || !e.isPrimary) return;
    const start=drag, {px,value}=location(e);
    drag=null;
    if (Math.abs(px-start.px)>5) {
      if (s.integrate) integrate(start.value,value);
      else zoom((start.value+value)/2,Math.abs(start.value-value));
      return;
    }
    plot();
    const c=overlay();
    const predicted=c && e.clientY-svg.getBoundingClientRect().top<40;
    const items=predicted?signals():selected();
    let near, distance=13*(s.hi-s.lo)/(svg.clientWidth-2*margin);
    for (const p of items) {
      if (p.ppm<s.lo || p.ppm>s.hi || Math.abs(p.ppm-value)>distance) continue;
      near=p;
      distance=Math.abs(p.ppm-value);
    }
    if (!near) return;
    get('trace-coordinate').textContent=near.ppm.toFixed(4)+' ppm';
    if (!c) return;
    const rows=predicted?items.filter(p=>p.ppm===near.ppm):c.rows.filter(r=>r.observed===ppm(near));
    select([...new Set(rows.flatMap(r=>r.atoms))]);
  };
  return {ready,plot,status,view,switchTo,reset,comparisonChanged,
    has:()=>states.size>0,
    api:{loadSpectrum,clearSpectrum,getSpectrum:()=>s?structuredClone(s.trace):null,
      getSpectrumPeaks:()=>s?s.picked.peaks.map((p,i)=>({...structuredClone(p),selected:!s.excluded.has(i)})):[],
      getIntegrals:()=>s?structuredClone(s.areas):[],getSpectrumView:view,setSpectrumView:setView},
    destroy(){ dead=true; revision++; request++; states.clear(); s=null; observer.disconnect(); }
  };
}
