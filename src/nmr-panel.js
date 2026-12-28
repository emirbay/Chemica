import { style } from './nmr-panel-style.js';

const types = {
  C: ['C', '#255bcd'], CH: ['CH', '#007c73'], CH2: ['CH₂', '#804cb1'], CH3: ['CH₃', '#c05222'], CH4: ['CH₄', '#8b3c70'],
};
const unit = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const template = `
<style>${style}</style>
<div id="status" role="status"><span id="message"></span><button id="retry" hidden>Try again</button></div>
<div id="results" hidden>
  <section>
    <div class="spread">
      <div class="heading"><h2>¹³C NMR</h2><span class="tag" id="badge">Predicted</span></div>
      <button id="save" title="Download carbon assignments">↓ CSV</button>
    </div>
    <p id="summary" class="sub"></p>
    <div id="spectrum">
      <div class="spread" id="tools">
        <span>Chemical shift δ (ppm)</span>
        <div class="tools">
          <button id="out" aria-label="Zoom out">−</button><button id="in" aria-label="Zoom in">+</button>
          <button id="full">Full range</button>
        </div>
      </div>
      <svg id="plot" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Predicted carbon spectrum with decreasing ppm from left to right"></svg>
      <div id="legend"></div>
      <p id="tip">Choose a peak or row to select its atoms. Drag across the spectrum to zoom.</p>
    </div>
    <div id="notice" role="status" hidden></div>
    <div id="reference" hidden>
      <div class="spread"><strong>Experimental comparison</strong><a id="source" target="_blank" rel="noopener noreferrer"></a></div>
      <p id="sample"></p>
    </div>
  </section>
  <section class="assignments">
    <div class="spread"><h3>Carbon assignments</h3><button id="reset" hidden>Clear selection</button></div>
    <div class="grid head">
      <span>δ (ppm)</span><span>Type</span><span>Atoms</span><span title="HOSE match level, 2 to 5">Level</span>
      <span>Confidence</span>
      <span class="stats"><span title="Number of matched shifts">Refs</span><span title="Standard deviation of reference shifts in ppm">SD</span></span>
    </div>
    <div id="rows"></div>
    <p id="support" class="sub">Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.</p>
  </section>
  <div class="foot">
    <details><summary>How to read these estimates</summary>
      <p>Each row groups equivalent carbons. Different groups can share a predicted shift. All sticks have equal height. Peak intensities and splitting are outside this model.</p>
      <p>HOSE codes describe each carbon’s bonded surroundings. Chemica shows the median shift from the most specific matching environment. Refs counts observations. SD is their spread in ppm, available for two or more observations. It does not measure prediction accuracy.</p>
      <p><b>Level</b> ranges from 2 to 5. Level 1 is the carbon itself. Level 2 includes its immediate neighbors, and level 5 extends four bonds. “Whole molecule” means the matched fragment contains every heavy atom in this drawing. It does not identify which compounds supplied the observations.</p>
      <p>At levels 2 and 3 Chemica can refine partial matches by checking hydrogen counts, bonding, charge and ring size at the edge of the fragment. This requires at least three distinct reference structures.</p>
      <p><b>Low</b> includes all matches with SD above 5 ppm and partial level 2 matches. Partial level 3 matches are Low unless at least 10 observations have SD up to 2 ppm.</p>
      <p><b>High</b> requires SD up to 2 ppm and at least 3 observations at level 5 or 10 at level 4. For whole molecules it requires support from at least three structures, estimated from equivalent carbons if needed. Charged drawings and ambiguous relative stereochemistry are capped at Medium.</p>
      <p>Other matches are <b>Medium</b>. Small reference sets can have unknown spread. These ratings describe average performance across groups of matches.</p>
      <p>The reference data combine solvents and conditions. Predictions use the structure as drawn, independently of the pH slider.</p>
      <p><a id="data" download>Download the reference index</a> · JSON, gzip</p>
    </details>
    <p>Contains data from <a href="https://nmrshiftdb.nmr.uni-koeln.de/portal" target="_blank" rel="noopener noreferrer">nmrshiftdb2</a> under the <a id="license" target="_blank" rel="noopener noreferrer">nmrshiftdb2 Database License</a>.</p>
  </div>
</div>`;

function tableCell(text, tag = 'span') {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

function typeKey(type) {
  const [name, tint] = types[type];
  const key = tableCell(name);
  key.className = 'type';
  key.style.setProperty('--tint', tint);
  key.prepend(document.createElement('i'));
  return key;
}

function confidenceLabel(value) {
  return value ? value[0].toUpperCase() + value.slice(1) : 'No match';
}

function save(rows, license, result) {
  const lines = [['atom_ids', 'carbon_type', 'predicted_ppm', 'hose_level', 'whole_molecule', 'observations', 'reference_sd_ppm', 'source', 'license', 'confidence', 'formal_charges_present', 'deuterium_as_hydrogen', 'refined', 'reference_structures', 'experimental_ppm', 'experimental_source']];
  for (const row of rows) {
    lines.push([row.atoms.join(' '), row.type, row.ppm, row.level, row.saturated ?? '', row.observations, row.std, 'nmrshiftdb2', license, row.confidence, result.hasFormalCharge, result.deuterated,
      row.refined ?? '', row.structures, row.experimentalPpm, row.experimentalPpm == null ? '' : result.reference.url]);
  }
  const a = document.createElement('a');
  a.download = 'chemica-13c.csv';
  a.href = URL.createObjectURL(new Blob([lines.map((row) => row.join(',')).join('\n') + '\n'], { type: 'text/csv' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const margin = 19;
function plot(svg, signals, selected, lo, hi) {
  const width = Math.max(180, svg.clientWidth);
  const span = hi - lo;
  const x = (ppm) => margin + (width - 2 * margin) * (hi - ppm) / span;
  const step = [0.1,0.2,0.5,1,2,5,10,20,25,50,100,200,500].find((v) => v * (width - 2 * margin) / span >= 35) || 1000;
  const visible = signals.filter((s) => s.ppm >= lo && s.ppm <= hi);
  svg.setAttribute('viewBox', `0 0 ${width} 187`);
  let markup = '';
  for (let i = Math.ceil(lo/step); i <= Math.floor(hi/step); i++) {
    const ppm = +(i * step).toFixed(1), pos = x(ppm);
    markup += `<path d="M${pos} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${pos}" y="174" fill="#526978" text-anchor="middle">${ppm}</text>`;
  }
  markup += `<path d="M${margin} 155H${width - margin}" stroke="#8297a4"/>`;
  // Label as many sticks as fit, reserving the first row for selected peaks.
  const labels = [[], []];
  const active = (s) => s.atoms.some((a) => selected.has(a));
  for (const s of visible.sort((a,b) => Number(active(b)) - Number(active(a)))) {
    const pos = x(s.ppm);
    const tint = types[s.type][1];
    const row = labels.findIndex((line) => line.every((p) => Math.abs(p - pos) > 36));
    if (row >= 0) {
      labels[row].push(pos);
      markup += `<text x="${pos}" y="${row ? 31 : 15}" fill="${tint}" text-anchor="middle">${s.ppm.toFixed(1)}</text>`;
    }
    if (active(s)) markup += `<rect x="${pos-5}" y="37" width="10" height="118" fill="${tint}" opacity=".13"/>`;
    markup += `<path class="line" d="M${pos} 43V155" stroke="${tint}" stroke-width="${active(s) ? 3.5 : 2}" stroke-linecap="round"><title>${s.ppm.toFixed(2)} ppm · HOSE level ${s.level}${s.saturated ? ' (whole molecule)' : ''} · ${confidenceLabel(s.confidence)} confidence · ${s.atoms.join(', ')}</title></path>`;
  }
  // Only internal colors, confidence labels and numeric data enter the SVG.
  svg.innerHTML = markup + '<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>';
}

/** A live panel for an existing editor. Subscribe only while mounted. */
export function mountNMR(host, editor, libraryBase) {
  const box = document.createElement('div');
  const root = box.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  host.append(box);
  const get = (id) => root.getElementById(id);
  const svg = get('plot');
  const base = editor.iframe?.src || libraryBase || document.baseURI;
  get('license').href = new URL('nmr/LICENSE-nmrshiftdb2.txt', base);
  get('data').href = new URL('nmr/13c.json.gz', base);

  let timer, revision = 0, dead = false, rows = [], signals = [], selected = new Set();
  let low, high, lo, hi, drag;
  const chosen = (s) => s.atoms.some((a) => selected.has(a));
  function redraw() {
    if (!signals.length || !svg.clientWidth) return;
    get('full').disabled = get('out').disabled = lo === low && hi === high;
    get('in').disabled = hi - lo <= 1;
    plot(svg, signals, selected, lo, hi);
  }
  function zoom(center, width) {
    width = Math.min(high - low, Math.max(1, width));
    lo = Math.max(low, Math.min(high - width, center - width / 2));
    hi = lo + width;
    redraw();
  }
  function around(factor) {
    const peak = signals.find((s) => chosen(s) && s.ppm >= lo && s.ppm <= hi);
    zoom(peak?.ppm ?? (lo + hi) / 2, (hi - lo) * factor);
  }
  get('in').onclick = () => around(0.5);
  get('out').onclick = () => around(2);
  get('full').onclick = () => zoom((low + high) / 2, high - low);
  const pointer = (e) => Math.min(svg.clientWidth - margin, Math.max(margin, e.clientX - svg.getBoundingClientRect().left));
  const ppm = (x) => hi - (x - margin) / (svg.clientWidth - 2 * margin) * (hi - lo);
  svg.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);
    drag = pointer(e);
  };
  svg.onpointermove = (e) => {
    if (drag == null || !e.isPrimary) return;
    const x = pointer(e);
    get('brush').setAttribute('x', Math.min(drag, x));
    get('brush').setAttribute('width', Math.abs(drag - x));
  };
  svg.onpointercancel = () => { drag = null; redraw(); };
  svg.onpointerup = (e) => {
    if (drag == null || !e.isPrimary) return;
    const start = drag, end = pointer(e);
    drag = null;
    if (Math.abs(start - end) > 6) return zoom((ppm(start)+ppm(end))/2, Math.abs(ppm(start)-ppm(end)));
    redraw();
    const nearest = signals.filter((s) => s.ppm >= lo && s.ppm <= hi)
      .sort((a,b) => Math.abs(a.ppm-ppm(end)) - Math.abs(b.ppm-ppm(end)))[0];
    if (nearest && Math.abs(nearest.ppm - ppm(end)) <= Math.abs(ppm(14) - ppm(0))) {
      select(signals.filter((s) => s.ppm === nearest.ppm).flatMap((s) => s.atoms));
    }
  };

  async function selection() {
    if (dead) return;
    const current = revision;
    const sel = await editor.getSelection();
    if (dead || current !== revision) return;
    selected = new Set(String(sel?.atoms || '').split(',').filter(Boolean).map(Number));
    Array.from(get('rows').children).forEach((button,i) => button.setAttribute('aria-pressed', String(chosen(rows[i]))));
    get('reset').hidden = !rows.some(chosen);
    const focus = signals.find(chosen);
    if (focus && (focus.ppm < lo || focus.ppm > hi)) zoom(focus.ppm, hi-lo);
    else redraw();
  }
  async function select(atoms) {
    await editor.setSelection({ atoms });
    if (!dead) await selection();
  }
  get('reset').onclick = () => select([]);

  function pending(text, retry = false) {
    drag = null;
    rows = signals = [];
    get('rows').replaceChildren();
    get('message').textContent = text;
    get('retry').hidden = !retry;
    get('results').hidden = true;
    get('status').hidden = false;
  }
  function show(result) {
    if (!result) return pending('Draw or import a molecule to predict its ¹³C spectrum.');
    signals = result.signals;
    rows = [...signals, ...result.unmatched];
    const missing = result.unmatched.reduce((n, s) => n + s.atoms.length, 0);
    const { warnings, reference } = result;
    get('save').onclick = () => save(rows, 'https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt', result);
    get('status').hidden = true;
    get('results').hidden = false;
    get('spectrum').hidden = !signals.length;
    const coverage = missing ? (result.carbonCount - missing) + ' of ' + unit(result.carbonCount, 'carbon') + ' matched'
      : unit(result.carbonCount, 'carbon');
    get('summary').textContent = coverage + ' · ' + unit(signals.length, 'assignment') + ' · HOSE';
    get('badge').hidden = !signals.length;
    get('notice').hidden = !warnings.length;
    get('notice').replaceChildren(...warnings.map((text) => tableCell(text, 'p')));
    get('reference').hidden = !reference;
    if (reference) {
      const assignments = rows.filter(s => s.experimentalPpm != null).sort((a,b) => b.experimentalPpm - a.experimentalPpm);
      const values = assignments.map(s => (s.atoms.length === 1 ? 'Atom ' : 'Atoms ') + s.atoms.join(', ') + ' · ' + s.experimentalPpm + ' ppm');
      get('sample').textContent = [reference.sample + ' in ' + reference.solvent, ...values].join('\n');
      get('source').href = reference.url;
      get('source').textContent = reference.citation + ' ↗';
    }
    get('support').hidden = !signals.length;
    get('legend').replaceChildren(...Object.keys(types).filter((k) => signals.some((s) => s.type === k)).map(typeKey));
    get('rows').replaceChildren(...rows.map((s) => {
      const button = document.createElement('button');
      button.className = 'grid';
      button.title = s.level
        ? 'HOSE level ' + s.level + (s.saturated ? ', covering the whole molecule' : '')
          + (s.refined ? ', refined using ' + s.structures + ' structures' : '') + ' · Select ' + unit(s.atoms.length, 'atom')
        : 'No matching environment';
      const rating = tableCell(confidenceLabel(s.confidence));
      rating.className = 'rating ' + (s.confidence || 'missing');
      const stats = document.createElement('span');
      stats.className = 'stats';
      const count = tableCell(s.observations ?? '—');
      const spread = tableCell(s.std?.toFixed(2) ?? '—');
      count.prepend(tableCell('Refs '));
      spread.prepend(tableCell('SD '));
      stats.append(count, spread);
      const level = tableCell(s.level ?? '—');
      level.className = 'level';
      button.append(tableCell(s.ppm?.toFixed(2) ?? '—', 'strong'), typeKey(s.type),
        tableCell(s.atoms.join(', ')), level, rating, stats);
      button.onclick = () => select(s.atoms);
      return button;
    }));
    high = hi = Math.max(220, Math.ceil((signals[0]?.ppm || 0) / 10) * 10);
    low = lo = Math.min(0, Math.floor((signals.at(-1)?.ppm || 0) / 10) * 10);
    redraw();
    return selection();
  }
  function refresh() {
    if (dead) return;
    const current = ++revision;
    clearTimeout(timer);
    pending('Preparing ¹³C prediction…');
    timer = setTimeout(async () => {
      try {
        const data = await editor.predictNMR({ nucleus: '13C' });
        if (!dead && current === revision) await show(data);
      } catch (err) {
        if (!dead && current === revision) pending(err.message, true);
      }
    }, 160);
  }
  get('retry').onclick = refresh;
  const observer = new ResizeObserver(redraw);
  observer.observe(svg);
  editor.on('selectionchange', selection);
  editor.on('molchange', refresh);
  refresh();
  return {
    refresh,
    destroy() {
      dead = true;
      clearTimeout(timer);
      editor.off('molchange', refresh);
      editor.off('selectionchange', selection);
      observer.disconnect();
      box.remove();
    },
  };
}
