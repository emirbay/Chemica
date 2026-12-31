import { indexAt } from './nmr-trace.js';

export const traceMarkup = `
<div id="trace-host" data-view="predicted">
  <div id="trace-views" role="group" aria-label="Spectrum view">
    <button id="view-predicted">Predicted</button>
    <button id="view-experimental">Experimental</button>
    <button id="view-comparison">Comparison</button>
  </div>
  <section id="trace-body" hidden>
    <div id="trace-drop">
      <div class="spread">
        <h3 id="trace-title">Processed 1D spectrum</h3>
        <div class="tools">
          <input type="file" id="trace-file" accept=".jdx,.dx,.jcamp,.jcm,.txt" hidden>
          <button id="trace-browse">Open JCAMP-DX</button>
          <button id="trace-clear" hidden>Remove</button>
        </div>
      </div>
      <p class="sub" id="trace-metadata"></p>
      <div id="trace-example" hidden class="spread"><button id="trace-try">Load measured spectrum</button><a id="trace-credit" target="_blank" rel="noopener noreferrer"></a></div>
    </div>
    <p id="trace-error" role="alert" hidden></p>
    <div id="trace-loaded" hidden>
      <div class="spread" id="trace-tools">
        <div class="tools"><button id="trace-zoom">Zoom</button><button id="trace-integrate">Integrate</button></div>
        <div class="tools"><button id="trace-minus" aria-label="Zoom trace out">−</button><button id="trace-plus" aria-label="Zoom trace in">+</button><button id="trace-full">Full range</button></div>
      </div>
      <div class="spread sub"><span><b id="stick-key">Predicted sticks · </b><b id="trace-key">Measured</b></span><span id="trace-coordinate">δ (ppm)</span></div>
      <svg id="trace-plot" role="img" aria-label="Measured spectrum, decreasing ppm from left to right"></svg>
      <p class="sub" id="trace-tip"></p>
      <details id="region-panel">
        <summary>Integrals <span id="region-count"></span></summary>
        <div class="trace-fields">
          <label>From (ppm)<input type="number" id="region-from" step="any"></label>
          <label>To (ppm)<input type="number" id="region-to" step="any"></label>
          <button id="region-add">Add area</button>
        </div>
        <div id="regions"></div>
        <div class="spread" id="region-actions"><label>First area = <input type="number" id="region-scale" value="1" step="any" min="0"></label><button id="region-save">↓ Areas CSV</button></div>
        <p id="region-note" class="sub"></p>
      </details>
      <details id="detection">
        <summary id="trace-count">Detected peaks</summary>
        <div class="trace-fields">
          <label id="trace-method">Detection<select id="trace-detection"><option value="adaptive">Adaptive</option><option value="fixed">Fixed</option></select></label>
          <label>Min height %<input id="trace-min" type="number" min="0" max="100" step="any"></label>
          <label>Noise × σ<input id="trace-noise" type="number" min="0" max="100" step="any"></label>
          <label>Join ≤ ppm<input id="trace-gap" type="number" min="0" max="10" step="any"></label>
          <label>Polarity<select id="trace-polarity"><option value="positive">Positive</option><option value="negative">Negative</option><option value="both">Both</option></select></label>
          <button id="trace-pick">Detect</button>
        </div>
        <label id="trace-wide-label"><input id="trace-wide" type="checkbox"> Try wider doublets up to 18 Hz</label>
        <p class="sub" id="trace-stats"></p>
        <p class="sub" id="trace-help">Nearby lines form a single centre. Set Join to 0 for individual lines. Uncheck solvent or unwanted peaks before comparing.</p>
        <div class="spread" id="trace-actions"><button id="trace-all"></button><div class="tools"><button id="line-save">↓ Lines CSV</button><button id="trace-save">↓ Peaks CSV</button></div></div>
        <div id="trace-list"></div>
        <div id="pattern-info" role="status" hidden></div>
        <p class="sub" id="pattern-help" hidden></p>
      </details>
      <div class="spread" id="trace-submit"><span id="trace-selected"></span><button id="trace-compare">Compare selected</button></div>
      <p id="trace-hint" class="sub"></p>
    </div>
  </section>
</div>`;

export const traceStyle = `
#trace-views{display:flex;margin:9px 18px 0;border-bottom:1px solid var(--line)}
#trace-views button{flex:1;border:0;border-bottom:2px solid transparent;border-radius:0;padding:8px 2px;color:var(--low);font-size:13px}
#trace-views button[aria-pressed=true]{border-color:var(--blue);color:var(--blue)}
#trace-host[data-view=experimental]~#status,#trace-host[data-view=experimental]~#results,
#trace-host[data-view=predicted]~#results :is(#comparison,#peak-key,#peak-info),
#trace-host[data-overlay=true]~#results :is(#spectrum,#peak-key span){display:none!important}
#trace-body{font-size:13px;padding-bottom:8px}
#trace-drop{padding:11px 12px;border:1px dashed #b7cadc;border-radius:9px;background:#f7fafe;overflow-wrap:anywhere}
#trace-title{font-size:13px}
#trace-example{margin-top:8px;font-size:12px}
#trace-error{color:#9e3417;background:#fff2e7;padding:7px 9px;margin-top:8px;border-radius:6px}
#trace-tools,#trace-actions,#trace-submit,#region-actions{margin-top:10px}
#trace-tools button[aria-pressed=true],#trace-compare:enabled{color:white;background:var(--blue);border-color:var(--blue)}
#trace-tools+.spread{margin-top:10px}
#trace-key{color:#ad4817}
#stick-key{color:var(--blue)}
#trace-plot{display:block;width:100%;height:202px;touch-action:pan-y;user-select:none;cursor:crosshair}
#trace-plot text{font-size:11px}
#trace-loaded details{margin-top:10px;padding:9px 10px;border:1px solid var(--line);border-radius:8px}
#trace-loaded summary{font-weight:600}
.trace-fields{display:flex;align-items:end;flex-wrap:wrap;gap:7px;margin:9px 0}
#trace-loaded label{font-size:12px;color:var(--low)}
.trace-fields label{flex:1;min-width:78px}
#trace-loaded input[type=number],#trace-loaded select{display:block;background:white;border:1px solid #cbd9e3;color:#142f40;border-radius:5px;font:inherit;font-size:13px;padding:5px;width:100%;margin-top:2px;height:30px}
#trace-loaded #region-scale{display:inline;width:66px}
#trace-list,#regions{max-height:180px;overflow:auto;margin-top:6px}
#trace-list>div,#regions>div{display:grid;align-items:center;grid-template-columns:22px 1fr 1fr .8fr;gap:4px;text-align:right;font-size:12px;padding:3px;border-top:1px solid var(--line)}
#regions>div{grid-template-columns:1.5fr 1fr 1fr 26px}
#trace-list button,#regions button{padding:3px;border:0;background:#f2f6fc;font-size:12px}
#trace-list>div:first-child,#regions>div:first-child{color:var(--low);background:white;position:sticky;top:0}
#trace-submit{font-weight:550}
#trace-wide-label{display:flex;align-items:center;gap:4px}
#trace-list.patterns{max-height:250px}
#trace-list.patterns>div{grid-template-columns:20px 1fr .9fr .55fr 1.25fr 1fr}
#trace-list.patterns>div>span:nth-child(5){font-weight:550;color:#245182}
#trace-list>div[data-review=true]{background:#fff8ee}
#trace-list>div[data-review=true] button{background:#fff1dd;color:#8c4305}
#trace-list>div[data-focus=true]{box-shadow:inset 3px 0 #1754bb;background:#edf5ff}
#pattern-info{margin:7px 0;padding:8px 10px;border-radius:6px;background:#f0f6ff;color:#234977;font-size:12px;overflow-wrap:anywhere}
#trace-list button{overflow-wrap:anywhere}
#trace-actions .tools{flex-wrap:wrap}
@container(max-width:435px){
 #trace-list.patterns>div{grid-template-columns:18px minmax(54px,1fr) minmax(26px,.65fr) minmax(25px,.55fr) minmax(31px,.65fr) minmax(40px,.82fr);font-size:11px;gap:2px;padding:3px 0}
 #trace-list.patterns>div>span:nth-child(5){font-size:0}
 #trace-list.patterns>div>span:nth-child(5)::after{content:attr(data-code);font-size:11px}
 #trace-list.patterns button{font-size:11px}
}
@container(max-width:400px){
 #trace-views{margin:6px 9px 0}
 #trace-views button{font-size:12px}
 #trace-body{padding:10px}
 #trace-drop,#trace-loaded details{padding:8px}
 #trace-submit{font-size:12px}
 #trace-list>div,#regions>div{font-size:11px;overflow-wrap:anywhere}
}`;

export const margin = 23;
export function drawTrace(svg,s,signals,comparison,chosen) {
  const {trace:{x,y},lo,hi,areas,picked,excluded} = s;
  const width = svg.clientWidth, w = width-2*margin;
  if (w < 30) return;
  const pos = v => margin+w*(hi-v)/(hi-lo);
  const a = Math.max(0,indexAt(x,hi)-1), b = Math.min(x.length,indexAt(x,lo)+1);
  const top = comparison ? 62 : 26;
  let min = picked.baseline, max = min;
  for (let i=a; i<b; i++) { min=Math.min(min,y[i]); max=Math.max(max,y[i]); }
  const ordinate = v => top+(max-v)*(173-top)/(max-min || 1);
  const step = 10**Math.floor(Math.log10((hi-lo)*52/w));
  const tick = step*([1,2,5,10].find(v => v*step*w/(hi-lo)>=52) || 10);
  let html = '';
  for (let i=Math.ceil(lo/tick); i<=Math.floor(hi/tick); i++) {
    const p = pos(i*tick);
    html += `<path d="M${p} 16V176" stroke="#dee7ee" stroke-dasharray="3 4"/><text x="${p}" y="193" fill="#526978" text-anchor="middle">${+(i*tick).toFixed(8)}</text>`;
  }
  for (const area of areas) {
    const left = pos(Math.min(hi,area.from)), right = pos(Math.max(lo,area.to));
    if (right>left) html+=`<rect x="${left}" width="${right-left}" y="${top-5}" height="${180-top}" fill="#128473" opacity=".13"/>`;
  }
  // Keep both extrema in sample order per pixel so narrow lines survive zooming out.
  let path = '';
  function point(i) {
    const px = Math.max(margin,Math.min(width-margin,pos(x[i])));
    path += (path?'L':'M')+px.toFixed(2)+' '+ordinate(y[i]).toFixed(2);
  }
  for (let i=a; i<b;) {
    const column = Math.floor(pos(x[i]));
    let l=i,h=i;
    do {
      if (y[i]<y[l]) l=i;
      if (y[i]>y[h]) h=i;
    } while (++i<b && Math.floor(pos(x[i]))===column);
    point(Math.min(h,l));
    if (h!==l) point(Math.max(h,l));
  }
  html += `<path d="M${margin} ${ordinate(picked.baseline)}h${w}" stroke="#adbdcb"/><path id="trace-line" d="${path}" stroke="#ac430c" fill="none" stroke-width="1.3" stroke-linejoin="round"/>`;
  if (s.focus && s.focus.members.length<64) {
    for (const p of s.focus.members) {
      if (p.ppm<lo || p.ppm>hi) continue;
      const px = pos(p.ppm);
      html += '<path class="member-tick" d="M'+px+' '+(top-4)+'v8" stroke="#117c70" stroke-width="2"/>';
    }
  }
  const linked = new Set();
  if (comparison) {
    for (const row of comparison.rows) {
      if (row.observed != null && chosen(signals[row.signalIndex])) linked.add(+row.observed.toFixed(5));
    }
    for (const signal of signals) {
      if (signal.ppm<lo || signal.ppm>hi) continue;
      const p = pos(signal.ppm);
      if (chosen(signal)) html += `<rect x="${p-4}" y="12" width="8" height="162" fill="#1754bb" opacity=".14"/>`;
      html += `<path class="trace-stick" d="M${p} 10V36" stroke="#1754bb" stroke-width="${chosen(signal)?4:2}"><title>${signal.ppm} ppm</title></path>`;
    }
  }
  let last = -Infinity;
  for (const [i,peak] of picked.peaks.entries()) {
    if (peak.ppm<lo || peak.ppm>hi || excluded.has(i)) continue;
    const p = pos(peak.ppm), active = linked.has(+peak.ppm.toFixed(5));
    if (active) html += `<rect x="${p-4}" width="8" y="${top-6}" height="${180-top}" fill="#ac430c" opacity=".2"/>`;
    if (p-last>42) {
      html += `<text text-anchor="middle" fill="#9e390a" font-weight="${active?700:500}" y="${top-8}" x="${p}">${peak.ppm.toFixed(2)}</text>`;
      last = p;
    }
  }
  svg.setAttribute('viewBox',`0 0 ${width} 202`);
  svg.innerHTML = html+'<rect id="trace-brush" y="9" height="169" width="0" fill="#1754bb" opacity=".13"/>';
}
