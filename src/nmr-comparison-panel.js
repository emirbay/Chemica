import { compareNMR, comparisonCSV, listLimit } from './nmr-comparison.js';

export const comparisonInput = `
<details id="peak-entry">
  <summary id="peak-title">Compare experimental shifts</summary>
  <div class="entry-body">
    <label for="peak-list" id="peak-prompt"></label>
    <textarea id="peak-list" spellcheck="false" rows="3"></textarea>
    <p class="sub">Enter one centre per signal, separated by commas or new lines. For tables, label the shift column “ppm”. Use decimal points.</p>
    <div class="spread actions">
      <input type="file" id="peak-file" accept=".txt,.csv,.tsv,text/plain,text/csv" hidden>
      <button id="peak-browse">Open CSV / TXT</button>
      <button id="peak-apply">Compare</button>
    </div>
    <div id="peak-example" class="spread" hidden>
      <button id="peak-try"></button>
      <a target="_blank" rel="noopener noreferrer" id="peak-source">Published shifts ↗</a>
    </div>
    <p id="peak-error" role="alert" hidden></p>
  </div>
</details>
<div id="peak-key" class="spread" hidden>
  <span>↑ Predicted &nbsp; <b>↓ Measured</b></span>
  <button id="peak-clear">Clear comparison</button>
</div>
<p class="sub" id="peak-info" role="status"></p>`;

export const comparisonReport = `
<section id="comparison" hidden>
  <div class="spread"><h3>Peak assignments</h3><button id="peak-csv">↓ Comparison CSV</button></div>
  <div id="peak-metrics" role="status"></div>
  <p id="peak-summary"></p>
  <div class="spread controls">
    <label>Matching <select id="peak-method"><option value="adaptive">Adaptive</option><option value="distance">Distance only</option></select></label>
    <label>Tolerance ± <input type="number" min="0" max="1000" step="any" id="peak-window"> ppm</label>
    <button id="peak-reset">Reset assignments</button>
  </div>
  <p id="peak-method-note" class="sub" role="status"></p>
  <div class="peak-row peak-header"><span>Atoms</span><span>Pred.</span><span>Measured</span><span>Δ ppm</span></div>
  <div id="peak-rows"></div>
  <p id="peak-extra" hidden></p>
  <p class="sub">Δ = predicted − measured. Errors use matched pairs only. Automatic pairing can make errors look smaller. Review indicates competing matches. Choose a measured value to lock a pair.</p>
</section>`;

export const comparisonStyle = `
#peak-entry{margin-top:12px;border-radius:8px;background:#f2f6fc;border:1px solid #dbe6f6}
#peak-entry summary{padding:9px 11px;font-size:13px}
.entry-body{padding:0 11px 11px;font-size:12px}
#peak-list,#comparison select,#peak-window{font:inherit;border:1px solid #bccedb;border-radius:5px;color:#142f40;background:white;padding:5px}
#peak-list{resize:vertical;display:block;width:100%;margin-top:5px;min-height:60px}
#peak-entry .actions,#peak-example{margin-top:9px}
#peak-entry button,#peak-key button,#comparison button{font-size:12px}
#peak-apply{background:var(--blue);color:#fff;border-color:var(--blue);padding-inline:15px}
#peak-apply:hover{background:#10489d}
#peak-error{color:#a42d1e;margin-top:8px}
#peak-key{font-size:12px;font-weight:600;margin-top:9px}
#peak-key b{color:#a13e0d}
#peak-clear,#peak-reset{padding:3px 0;border:0}
#comparison{border-top:1px solid var(--line);font-size:12.5px}
#peak-metrics{display:flex;gap:12px;flex-wrap:wrap;background:#eff5fc;border-radius:7px;padding:9px 12px;margin:10px 0 6px}
#peak-metrics span{display:grid;gap:1px;color:var(--low);font-size:11px;flex:1}
#peak-metrics strong{font-size:16px;color:#123a63;font-weight:600;white-space:nowrap}
#peak-summary,#peak-extra{overflow-wrap:anywhere;color:#784312}
#peak-extra{background:#fff5e7;border-radius:5px;padding:6px 8px;margin:8px 0}
#peak-info:empty{display:none}
#comparison .controls{margin:8px 0}
#peak-window{width:62px}
#comparison #peak-method{width:auto;padding:4px}
#peak-method-note{margin:2px 0 9px}
.peak-row[data-adjusted=true] .review-note{color:#234f99;font-weight:550;overflow-wrap:anywhere}
.peak-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(49px,.83fr) minmax(92px,1.45fr) minmax(50px,.8fr);align-items:center;gap:6px;padding:6px;border-bottom:1px solid #e7edf3}
.peak-header{font-weight:550;font-size:11.5px;color:var(--low);background:#f5f8fb}
.peak-row>:nth-child(4){text-align:right}
#peak-rows{max-height:300px;overflow:auto;margin-bottom:8px}
.peak-row[data-selected=true]{background:#edf5ff;box-shadow:inset 3px 0 var(--blue)}
#comparison .peak-row button{padding:4px 0;border:none;text-align:left;background:none;overflow-wrap:anywhere}
#comparison select{width:100%;min-width:0;padding:4px 1px;cursor:pointer}
.peak-row small{display:block;font-size:11px;color:#526978}
.peak-row .review-note{grid-column:3/-1;color:#854706;margin-top:-6px}
.peak-row .attention{color:#924407;font-weight:550}
@container (max-width:350px){
 .peak-row{padding:5px 2px;gap:3px;font-size:11.5px;grid-template-columns:minmax(0,1fr) 46px minmax(79px,1.65fr) minmax(45px,1fr)}
 #peak-metrics{gap:6px;padding:7px}
 #peak-metrics strong{font-size:14px}
 .peak-row small{font-size:10px}
}`;

const text = (tag, value) => {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
};

export function mountComparison(get, select, chosen, updatePlot, example, changed) {
  let result, current, revision = 0;
  const lists = new Map();
  const entry = get('peak-entry'), input = get('peak-list'), file = get('peak-file');
  const windowInput = get('peak-window'), table = get('peak-rows'), error = get('peak-error');
  const state = () => lists.get(result.nucleus);
  function selection() {
    if (!current) return;
    Array.from(table.children).forEach((line,i) => {
      const active = chosen(result.signals[i]);
      line.dataset.selected = active;
      line.firstChild.setAttribute('aria-pressed', String(active));
    });
  }
  function render(resetRange = false) {
    const c = current;
    error.hidden = true;
    get('peak-info').textContent = '';
    get('comparison').hidden = get('peak-key').hidden = !c;
    get('peak-title').textContent = c ? 'Edit measured shifts (' + c.measured.length + ')' : 'Compare experimental shifts';
    updatePlot(c, resetRange);
    if (!c) { table.replaceChildren(); return; }
    windowInput.value = c.tolerance;
    get('peak-method').value = c.matching;
    get('peak-method-note').textContent = c.matching === 'distance'
      ? 'Distance only minimizes the total ppm difference among the most complete pairings.'
      : c.reassigned
        ? (c.nucleus === '1H' ? 'Proton swap model' : 'Carbon error weighting') + ' changed ' + c.reassigned
          + (c.reassigned === 1 ? ' row.' : ' rows.') + ' Review the original values below.'
        : 'Adaptive and distance matching agree for these peaks.';
    const fmt = v => v == null ? '—' : v.toFixed(c.nucleus === '1H' ? 3 : 2);
    const metric = (name, value) => {
      const field = text('span',name);
      field.append(text('strong',value));
      return field;
    };
    get('peak-metrics').replaceChildren(metric('Matched', c.matched + ' / ' + c.rows.length),
      metric('MAE (ppm)',fmt(c.mae)), metric('RMSE (ppm)',fmt(c.rmse)));
    get('peak-summary').textContent = [c.ambiguous + ' to review', c.missing + ' missing', c.extra.length + ' extra',
      c.omitted && c.omitted + ' without predicted shifts'].filter(Boolean).join(' · ');
    get('peak-extra').hidden = !c.extra.length;
    get('peak-extra').textContent = 'Extra measured peaks (ppm)  ' + c.extra.map(i => c.measured[i]).join(', ');
    get('peak-reset').disabled = !c.rows.some(r => r.manual);
    const manual = new Map(c.rows.filter(r => r.manual && r.peakIndex !== null).map(r => [r.peakIndex,r.signalIndex]));
    const indices = c.measured.map((_,i) => i);
    const scroll = table.scrollTop;
    table.replaceChildren(...c.rows.map((r,i) => {
      const line = document.createElement('div');
      line.className = 'peak-row';
      line.dataset.adjusted = String(r.reassigned);
      const atoms = text('button',r.atoms.join(', '));
      atoms.title = 'Select ' + r.type + ' atoms';
      atoms.onclick = () => select(r.atoms);
      const prediction = text('span',fmt(r.predicted));
      if (r.unordered || r.unresolved) prediction.append(text('small',r.unresolved ? 'Tied' : 'Pair'));
      const picker = document.createElement('select');
      picker.setAttribute('aria-label','Measured peak for prediction ' + (i+1) + ', atoms ' + atoms.textContent);
      picker.add(new Option(r.manual ? 'Auto' : 'Auto ' + (r.observed ?? '—'), 'auto'));
      picker.add(new Option('Unassigned','none'));
      const distance = k => Math.abs(c.measured[k] - r.predicted);
      for (const k of [...indices].sort((a,b) => distance(a)-distance(b))) {
        const locked = manual.has(k) && manual.get(k) !== i;
        const note = locked ? ' · Locked' : distance(k) > c.tolerance + 1e-12 ? ' · Outside' : '';
        const option = new Option(c.measured[k] + '  ·  #' + (k+1) + note, k);
        option.disabled = locked;
        picker.add(option);
      }
      picker.value = r.manual ? r.peakIndex ?? 'none' : 'auto';
      picker.onchange = () => {
        const overrides = { ...state().overrides };
        if (picker.value === 'auto') delete overrides[i];
        else overrides[i] = picker.value === 'none' ? null : Number(picker.value);
        recalculate(c.tolerance, overrides);
        table.children[i].querySelector('select').focus({ preventScroll: true });
      };
      const delta = text('span', (r.delta > 0 ? '+' : '') + fmt(r.delta));
      const label = text('small', r.outside ? 'Outside' : r.manual ? 'Locked' : r.observed == null ? 'Missing' : r.ambiguous ? 'Review' : 'Auto');
      if (r.outside || (!r.manual && (r.ambiguous || r.observed == null))) label.className = 'attention';
      if (r.ambiguous && (r.observed !== null || r.reassigned)) {
        const review = r.candidates.length > 1 ? r.candidates.length + ' choices' : 'Shared peak';
        label.title = review + ' in the tolerance window';
        picker.setAttribute('aria-description', label.title);
        const original = r.distancePeakIndex === null ? 'unassigned' : c.measured[r.distancePeakIndex] + ' ppm';
        const reason = text('small', r.reassigned ? review + ' · Distance only ' + original : review);
        reason.className = 'review-note';
        line.append(atoms, prediction, picker, delta, reason);
      } else line.append(atoms, prediction, picker, delta);
      delta.append(label);
      return line;
    }));
    table.scrollTop = resetRange ? 0 : scroll;
    selection();
  }
  function recalculate(tolerance, overrides, matching = current.matching) {
    current = compareNMR(result,current.measured,{ tolerance,overrides,matching });
    Object.assign(state(), { tolerance, overrides, matching });
    render();
  }
  function loadExperimental(peaks, options = {}, source = "list") {
    if (!result?.signals.length) throw new Error('Wait for a prediction with at least one shift.');
    const c = compareNMR(result,peaks,options);
    revision++;
    input.value = typeof peaks === 'string' ? peaks : c.measured.join('\n');
    Object.assign(state(), { measured:c.measured, matching:c.matching, tolerance:c.tolerance, overrides:{ ...options.overrides }, draft:input.value });
    current = c;
    entry.open = false;
    render(true);
    changed(source);
    return structuredClone(current);
  }
  function clearExperimental() {
    if (!result) return;
    revision++;
    input.value = '';
    lists.set(result.nucleus,{});
    current = null;
    entry.open = false;
    render(true);
    changed(null);
  }
  function fail(err) {
    error.textContent = err.message + (current ? ' The previous comparison is still shown.' : '');
    error.hidden = false;
    entry.open = true;
  }
  function apply() {
    revision++;
    try { loadExperimental(input.value, { tolerance:current?.tolerance, matching:current?.matching }); }
    catch (err) { fail(err); }
  }
  async function read(files) {
    const mine = ++revision;
    try {
      if (files.length !== 1 || files[0].size > listLimit) throw new Error('Choose one CSV or TXT file up to 128 KiB.');
      const data = await files[0].text();
      if (mine !== revision || !result) return;
      input.value = data;
      apply();
    } catch (err) { if (mine === revision) fail(err); }
  }
  input.oninput = () => { revision++; error.hidden = true; };
  entry.ondragover = e => e.preventDefault();
  entry.ondrop = e => { e.preventDefault(); read(e.dataTransfer.files); };
  get('peak-apply').onclick = apply;
  get('peak-browse').onclick = () => file.click();
  file.onchange = () => { if (file.files.length) read(file.files); file.value = ''; };
  get('peak-clear').onclick = clearExperimental;
  get('peak-reset').onclick = () => recalculate(current.tolerance,{});
  get('peak-method').onchange = e => recalculate(current.tolerance, state().overrides, e.target.value);
  windowInput.onchange = () => {
    if (!Number.isFinite(windowInput.valueAsNumber) || !windowInput.checkValidity()) {
      windowInput.value = current.tolerance;
      get('peak-info').textContent = 'Tolerance must be between 0 and 1000 ppm.';
    } else recalculate(windowInput.valueAsNumber, state().overrides);
  };
  get('peak-csv').onclick = () => {
    const a = document.createElement('a');
    a.download = 'chemica-' + current.nucleus.toLowerCase() + '-comparison.csv';
    a.href = URL.createObjectURL(new Blob([comparisonCSV(current)], { type:'text/csv' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),2000);
  };
  function pause(clear = false) {
    revision++;
    if (result) Object.assign(state(),{ draft: input.value, open: entry.open });
    if (clear) {
      lists.clear();
      input.value = '';
      table.replaceChildren();
    }
    result = current = null;
    get('peak-try').onclick = null;
  }
  function show(prediction) {
    result = prediction;
    const { nucleus, signals } = result;
    if (!lists.has(nucleus)) lists.set(nucleus,{});
    const saved = state();
    entry.hidden = !signals.length;
    entry.open = !!saved.open;
    input.value = saved.draft || '';
    input.placeholder = nucleus === '1H' ? '4.12, 2.05, 1.26' : '171.36, 60.49, 21.04, 14.19';
    get('peak-prompt').textContent = 'Measured ' + (nucleus === '1H' ? '¹H' : '¹³C') + ' shifts (ppm)';
    get('peak-example').hidden = true;
    if (example && signals.length) {
      const mine = revision;
      Promise.resolve().then(() => example(nucleus)).then(sample => {
        if (!sample || mine !== revision) return;
        get('peak-example').hidden = false;
        get('peak-try').textContent = sample.label;
        get('peak-source').textContent = (sample.source || 'Published shifts') + ' ↗';
        get('peak-source').href = sample.url;
        get('peak-try').onclick = () => { input.value = sample.peaks.join(', '); apply(); };
      }).catch(() => {}); // The optional demo sample must never block personal data.
    }
    const order = JSON.stringify(signals.map(s => [s.id, s.atoms, s.ppm]));
    const reset = saved.order !== order && Object.keys(saved.overrides || {}).length;
    if (reset) saved.overrides = {};
    saved.order = order;
    current = saved.measured && signals.length ? compareNMR(result, saved.measured, saved) : null;
    render(true);
    if (reset) get('peak-info').textContent = 'Predictions changed. Review the new automatic assignments.';
  }
  return { pause, show, selection, loadExperimental, clearExperimental,
    forget(nucleus) {
      if (result?.nucleus === nucleus) clearExperimental();
      else lists.delete(nucleus);
    },
    getComparison: () => current && structuredClone(current),
    hasExperimental: () => [...lists.values()].some(s => s.measured || s.draft) || !!input.value };
}
