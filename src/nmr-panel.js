import { solvents, validateSolvent } from './proton-solvents.js';
import { comparisonInput, comparisonReport, comparisonStyle, mountComparison } from './nmr-comparison-panel.js';
import { traceMarkup, traceStyle } from './nmr-trace-view.js';
import { mountTrace } from './nmr-trace-panel.js';
import { style } from './nmr-panel-style.js';

const types = {
  C: ['C', '#255bcd'], CH: ['CH', '#007c73'], CH2: ['CH₂', '#804cb1'], CH3: ['CH₃', '#c05222'], CH4: ['CH₄', '#8b3c70'],
};
const unit = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const solventLabel = id => id === 'all' ? 'Pooled' : solvents.find(([key]) => key === id)[1];
const template = `
<style>${style}${comparisonStyle}${traceStyle}</style>
<div id="nucleus" role="radiogroup" aria-label="NMR nucleus">
  <label><input id="nucleus-13c" name="nucleus" type="radio" value="13C"><span>¹³C Carbon</span></label>
  <label><input id="nucleus-1h" name="nucleus" type="radio" value="1H"><span>¹H Proton</span></label>
</div>
<label id="conditions" class="spread" hidden>Solvent<select id="solvent"></select></label>
${traceMarkup}
<div id="status" role="status"><span id="message"></span><button id="retry" hidden>Try again</button></div>
<div id="results" hidden>
  <section>
    <div class="spread">
      <div class="heading"><h2 id="heading">¹³C NMR</h2><span class="tag" id="badge">Predicted</span></div>
      <button id="save" title="Download carbon assignments">↓ CSV</button>
    </div>
    <p id="summary" class="sub"></p>
    <p id="solvent-summary" class="sub" hidden></p>
    ${comparisonInput}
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
      <div class="spread"><strong>Published reference</strong><a id="source" target="_blank" rel="noopener noreferrer"></a></div>
      <p id="sample"></p>
    </div>
  </section>
  ${comparisonReport}
  <section class="assignments">
    <div class="spread"><h3 id="assignment-title">Carbon assignments</h3><button id="reset" hidden>Clear selection</button></div>
    <div class="grid head">
      <span>δ (ppm)</span><span>Type</span><span>Atoms</span><span class="count" hidden>Count</span><span id="level-title" title="HOSE match level, 2 to 5">Level</span>
      <span>Confidence</span>
      <span class="stats"><span title="Number of matched shifts">Refs</span><span title="Standard deviation of reference shifts in ppm">SD</span></span>
    </div>
    <div id="rows"></div>
    <p id="support" class="sub">Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.</p>
  </section>
  <div class="foot">
    <details><summary>How to read these estimates</summary>
      <div id="proton-help" hidden>
        <p>Count gives the number of ¹H nuclei in the drawing for this row. It includes equivalent atoms. Equivalent OH, NH and SH sites share a row. The sticks mark predicted shifts. They do not simulate measured areas, line shapes or splitting.</p>
        <p>Protons on the same carbon can be distinct. Rows with the same predicted shift share a stick. OH, NH and SH positions can exchange in solution and have no assigned shift here.</p>
        <p>A pair shows two shift estimates with no assignment to a specific hydrogen. Tied rows share a shift when fewer than three structures support a separation.</p>
        <p>Selecting a solvent uses its median when at least three structures match the same environment. Pooled estimates combine all available data, including unknown solvents. For a pair, the midpoint and separation are checked independently.</p>
        <p>Levels 5 and 4 use HOSE codes and local bond patterns. Level 3 uses the parent carbon and neighboring atoms. Refs counts distinct training structures. SD is the spread of their shifts in ppm.</p>
        <p>Aromatic C–H rows can include a correction from a regression fitted to ring and substituent patterns across solvents. Refs and SD describe the reference shift before correction. CSV includes both values.</p>
        <p>High needs a level 5 match with at least three structures, SD up to 0.25 ppm and specified stereochemistry. Unordered pairs reach at most Medium. Level 3, a single structure, unresolved shifts or SD above 0.45 ppm give Low. Other matches are Medium.</p>
      </div>
      <div id="carbon-help">
      <p>Each row groups equivalent carbons. Different groups can share a predicted shift. All sticks have equal height. Peak intensities and splitting are outside this model.</p>
      <p>HOSE codes describe each carbon’s bonded surroundings. Chemica starts with the median shift from the most specific matching environment. Refs counts observations. SD is their spread in ppm, available for two or more observations. It does not measure prediction accuracy.</p>
      <p><b>Level</b> ranges from 2 to 5. Level 1 is the carbon itself. Level 2 includes its immediate neighbors, and level 5 extends four bonds. “Whole molecule” means the matched fragment contains every heavy atom in this drawing. It does not identify which compounds supplied the observations.</p>
      <p>At levels 2 and 3 Chemica can refine partial matches by checking hydrogen counts, bonding, charge and ring size at the edge of the fragment. This requires at least three distinct reference structures.</p>
      <p><b>Ridge correction</b> shows how much a regression model changed the reference median using the surrounding bonds and rings. It applies to some partial matches at levels 2–4 on uncharged structures. Level, Refs, SD and confidence describe the HOSE match.</p>
      <p><b>Low</b> includes all matches with SD above 5 ppm and partial level 2 matches. Partial level 3 matches are Low unless at least 10 observations have SD up to 2 ppm.</p>
      <p><b>High</b> requires SD up to 2 ppm and at least 3 observations at level 5 or 10 at level 4. For whole molecules it requires support from at least three structures, estimated from equivalent carbons if needed. Charged drawings and ambiguous relative stereochemistry are capped at Medium.</p>
      <p>Other matches are <b>Medium</b>. Small reference sets can have unknown spread. These ratings describe average performance across groups of matches.</p>
      </div>
      <p><b>Limited reference data</b> means only one observation supports the shift. There is no measured spread. Confidence rules differ between ¹H and ¹³C.</p>
      <p>Predictions use the structure as drawn, independently of the pH slider.</p>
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
  const [name, tint] = types[type] || [type.replace(/[2-4]/g, n => '₀₁₂₃₄'[n]), '#607485'];
  const key = tableCell(name);
  key.className = 'type';
  key.style.setProperty('--tint', tint);
  key.prepend(document.createElement('i'));
  return key;
}

function confidenceLabel(value) {
  return value ? value[0].toUpperCase() + value.slice(1) : 'No match';
}

function saveProtons(rows, license, result) {
  const lines = [['group_id', 'parent_atom_ids', 'hydrogen_atom_ids', 'group_type', 'expected_h', 'status',
    'exchangeable', 'unresolved', 'predicted_ppm', 'hose_level', 'observations', 'reference_structures',
    'reference_sd_ppm', 'refined', 'confidence', 'deuterium_present', 'tritium_present', 'ambiguous_stereo', 'source', 'license',
    'requested_solvent', 'solvent_used', 'unordered_pair', 'pair_gap_ppm', 'pair_structures', 'pair_level', 'pair_solvent',
    'aromatic_reference_ppm', 'aromatic_correction_ppm', 'oxygen_environment', 'limited_reference']];
  for (const row of rows) {
    lines.push([row.id, row.atoms.join(' '), row.hydrogens.join(' '), row.type, row.count, row.status,
      row.exchangeable, row.unresolved, row.ppm, row.level, row.observations, row.structures,
      row.std, row.refined, row.confidence, result.deuterated, result.tritiated, result.ambiguousStereo, result.source, license,
      result.solvent, row.solventUsed, !!row.unordered, row.pairGap, row.pairStructures, row.pairLevel, row.pairSolvent,
      row.referencePpm, row.aromaticCorrection, row.oxygenEnvironment, row.observations == null ? '' : row.observations === 1]);
  }
  download(lines, 'chemica-1h.csv');
}

function save(rows, license, result) {
  if (result.nucleus === '1H') return saveProtons(rows, license, result);
  const lines = [['atom_ids', 'carbon_type', 'predicted_ppm', 'hose_level', 'whole_molecule', 'observations', 'reference_sd_ppm', 'source', 'license', 'confidence', 'formal_charges_present', 'deuterium_as_hydrogen', 'refined', 'reference_structures', 'experimental_ppm', 'experimental_source', 'limited_reference',
    'reference_ppm', 'ridge_correction_ppm', 'ridge_family']];
  for (const row of rows) {
    lines.push([row.atoms.join(' '), row.type, row.ppm, row.level, row.saturated ?? '', row.observations, row.std, 'nmrshiftdb2', license, row.confidence, result.hasFormalCharge, result.deuterated,
      row.refined ?? '', row.structures, row.experimentalPpm, row.experimentalPpm == null ? '' : result.reference.url, row.observations == null ? '' : row.observations === 1,
      row.referencePpm ?? row.ppm, row.ridgeCorrection, row.ridgeFamily]);
  }
  download(lines, 'chemica-13c.csv');
}

function download(lines, name) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(new Blob([lines.map((row) => row.join(',')).join('\n') + '\n'], { type: 'text/csv' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const margin = 19;
const midline = 95;
function plot(svg, signals, active, lo, hi, proton, comparison) {
  const baseline = comparison ? midline : 155;
  const width = Math.max(180, svg.clientWidth);
  const span = hi - lo;
  const x = (ppm) => margin + (width - 2 * margin) * (hi - ppm) / span;
  const step = [0.01,0.02,0.05,0.1,0.2,0.5,1,2,5,10,20,25,50,100,200,500].find((v) => v * (width - 2 * margin) / span >= 35) || 1000;
  const visible = signals.filter((s) => s.ppm >= lo && s.ppm <= hi);
  svg.setAttribute('viewBox', `0 0 ${width} 187`);
  let markup = '';
  for (let i = Math.ceil(lo/step); i <= Math.floor(hi/step); i++) {
    const ppm = +(i * step).toFixed(2), pos = x(ppm);
    markup += `<path d="M${pos} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${pos}" y="174" fill="#526978" text-anchor="middle">${ppm}</text>`;
  }
  markup += `<path d="M${margin} ${baseline}H${width - margin}" stroke="#8297a4"/>`;
  // Label as many sticks as fit, reserving the first row for selected peaks.
  const labels = [[], []];
  const drawn = new Set();
  for (const s of visible.sort((a,b) => Number(active(b)) - Number(active(a)))) {
    if (proton && drawn.has(s.ppm)) continue;
    drawn.add(s.ppm);
    const pos = x(s.ppm);
    const tint = types[s.type]?.[1] || '#607485';
    const integral = proton ? signals.filter(other => other.ppm === s.ppm).reduce((n,other) => n+other.count, 0) : 0;
    const row = labels.findIndex((line) => line.every((p) => Math.abs(p - pos) > 36));
    if (row >= 0) {
      labels[row].push(pos);
      markup += `<text x="${pos}" y="${row ? 31 : 15}" fill="${tint}" text-anchor="middle">${s.ppm.toFixed(proton ? 2 : 1)}</text>`;
    }
    if (active(s)) markup += `<rect x="${pos-5}" y="37" width="10" height="${baseline-37}" fill="${tint}" opacity=".13"/>`;
    markup += `<path class="line" d="M${pos} 43V${baseline}" stroke="${tint}" stroke-width="${active(s) ? 3.5 : 2}" stroke-linecap="round"><title>${s.ppm.toFixed(2)} ppm · ${proton ? integral + "H · " : ""}${proton ? 'Environment' : 'HOSE'} level ${s.level}${s.saturated ? ' (whole molecule)' : ''} · ${confidenceLabel(s.confidence)} confidence · ${s.atoms.join(', ')}</title></path>`;
  }
  if (comparison) {
    const byPeak = new Map(comparison.rows.filter(r => r.observed !== null).map(r => [r.peakIndex, r]));
    const marked = new Set();
    const items = comparison.measured.map((ppm,k) => ({ ppm, row:byPeak.get(k) }))
      .filter(p => p.ppm >= lo && p.ppm <= hi);
    const selected = p => !!p.row && active(signals[p.row.signalIndex]);
    const shown = [];
    for (const p of items.sort((a,b) => Number(selected(b)) - Number(selected(a)))) {
      const { ppm, row } = p;
      if (marked.has(ppm)) continue;
      marked.add(ppm);
      const pos = x(ppm), tint = '#ac430c';
      if (selected(p)) {
        markup += `<rect x="${pos-5}" y="95" width="10" height="43" fill="${tint}" opacity=".16"/>`;
        markup += `<path d="M${x(row.predicted)} 80L${pos} 110" stroke="#637587" stroke-dasharray="3 2"/>`;
      }
      markup += `<path class="measured" d="M${pos} 95V133" stroke="${tint}" stroke-width="${selected(p) ? 4 : 2}" stroke-linecap="round"><title>${ppm} ppm · ${row ? 'Atoms ' + row.atoms.join(', ') : 'Extra peak'}</title></path>`;
      if (shown.every(v => Math.abs(v-pos) > 37)) {
        markup += `<text x="${pos}" y="150" fill="${tint}" text-anchor="middle">${ppm.toFixed(proton ? 2 : 1)}</text>`;
        shown.push(pos);
      }
    }
  }
  // Only internal colors, confidence labels and numeric data enter the SVG.
  svg.innerHTML = markup + '<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>';
}

/** A live panel for an existing editor. Subscribe only while mounted. */
export function mountNMR(host, editor, libraryBase, { nucleus: initial = '13C', solvent: initialSolvent = 'all', experimentalExample, spectrumExample } = {}) {
  if (initial !== '13C' && initial !== '1H') throw new RangeError('Choose ¹³C or ¹H for NMR prediction.');
  let nucleus, proton, solvent = validateSolvent(initialSolvent);
  const box = document.createElement('div');
  const root = box.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  host.append(box);
  const get = (id) => root.getElementById(id);
  const svg = get('plot');
  const base = editor.iframe?.src || libraryBase || document.baseURI;
  get('license').href = new URL('nmr/LICENSE-nmrshiftdb2.txt', base);
  for (const [id, label] of solvents) get('solvent').add(new Option(label, id));
  get('solvent').value = solvent;
  function setSolvent(value) {
    if (dead || value === solvent) return;
    solvent = validateSolvent(value);
    get('solvent').value = solvent;
    if (proton) refresh();
  }
  get('solvent').onchange = e => setSolvent(e.target.value);
  function setNucleus(value) {
    if (value !== '13C' && value !== '1H') throw new RangeError('Choose ¹³C or ¹H for NMR prediction.');
    if (dead || nucleus === value) return;
    nucleus = value;
    proton = value === '1H';
    const label = proton ? 'Proton' : 'Carbon';
    get(proton ? 'nucleus-1h' : 'nucleus-13c').checked = true;
    get('heading').textContent = proton ? '¹H NMR' : '¹³C NMR';
    get('save').title = 'Download ' + label.toLowerCase() + ' assignments';
    get('assignment-title').textContent = label + ' assignments';
    get('results').classList.toggle('proton', proton);
    root.querySelector('.head .count').hidden = !proton;
    get('level-title').title = proton ? 'Environment match level, 3 to 5' : 'HOSE match level, 2 to 5';
    get('conditions').hidden = !proton;
    get('proton-help').hidden = !proton;
    get('carbon-help').hidden = proton;
    get('data').href = new URL(proton ? 'nmr/1h.json.gz' : 'nmr/13c.json.gz', base);
    get('tip').textContent = proton ? 'Select a stick or row to locate its atoms. Drag to zoom. Counts come from the drawing.'
      : 'Choose a peak or row to select its atoms. Drag across the spectrum to zoom.';
    get('support').textContent = proton ? 'Expected ¹H counts include equivalent sites. Confidence reflects reference support. Splitting is not simulated.'
      : 'Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.';
    comparison = null;
    signals = [];
    traces.switchTo(nucleus);
    refresh();
  }
  get('nucleus').onchange = e => setNucleus(e.target.value);

  let timer, revision = 0, dead = false, rows = [], signals = [], selected = new Set();
  let low, high, lo, hi, drag, comparison;
  const chosen = s => s.atoms.some(a => selected.has(a)) || !!s.hydrogens?.some(a => selected.has(a));
  const traces = mountTrace(get, {
    signals: () => signals, comparison: () => comparison, chosen, select, redraw, download, example:spectrumExample,
    compare: peaks => experimental.loadExperimental(peaks,{},'trace'), clear: key => experimental.forget(key),
  });
  const experimental = mountComparison(get, select, chosen, (c, reset) => {
    comparison = c;
    traces.status();
    if (reset) {
      const values = [...signals.map(s => s.ppm), ...(c?.measured || [])];
      const max = Math.max(0,...values), min = values.length ? Math.min(...values) : 0;
      high = hi = proton ? Math.max(12, Math.ceil(max + 0.5)) : Math.max(220, Math.ceil(max / 10) * 10);
      low = lo = proton ? Math.min(0, Math.floor(min - 0.2)) : Math.min(0,Math.floor(min / 10) * 10);
    }
    redraw();
  }, experimentalExample, traces.comparisonChanged);
  function redraw() {
    const visible = traces.view()==='comparison' && comparison;
    get('badge').textContent = visible ? 'Comparison' : 'Predicted';
    svg.setAttribute('aria-label', (proton ? '¹H' : '¹³C') + (visible ? ' predictions above measured shifts' : ' predictions') + ', decreasing ppm from left to right');
    traces.plot();
    if (!signals.length || !svg.clientWidth) return;
    get('full').disabled = get('out').disabled = lo === low && hi === high;
    get('in').disabled = hi - lo <= (proton ? 0.100001 : 1);
    plot(svg, signals, chosen, lo, hi, proton, visible);
  }
  function zoom(center, width) {
    width = Math.min(high - low, Math.max(proton ? 0.1 : 1, width));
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
    if (comparison && traces.view()==='comparison' && e.clientY - svg.getBoundingClientRect().top > midline) {
      const value = comparison.measured.filter(v => v >= lo && v <= hi)
        .sort((a,b) => Math.abs(a-ppm(end)) - Math.abs(b-ppm(end)))[0];
      if (value != null && Math.abs(value - ppm(end)) <= Math.abs(ppm(14) - ppm(0))) {
        const atoms = [...new Set(comparison.rows.filter(r => r.observed === value).flatMap(r => r.atoms))];
        get('peak-info').textContent = value + ' ppm · ' + (atoms.length ? 'Atoms ' + atoms.join(', ') : 'Extra measured peak');
        select(atoms);
      }
      return;
    }
    const nearest = signals.filter((s) => s.ppm >= lo && s.ppm <= hi)
      .sort((a,b) => Math.abs(a.ppm-ppm(end)) - Math.abs(b.ppm-ppm(end)))[0];
    if (nearest && Math.abs(nearest.ppm - ppm(end)) <= Math.abs(ppm(14) - ppm(0))) {
      select([...new Set(signals.filter(s => s.ppm === nearest.ppm).flatMap(s => s.atoms))]);
    }
  };

  async function selection() {
    if (dead) return;
    const current = revision;
    const sel = await editor.getSelection();
    if (dead || current !== revision) return;
    selected = new Set(String(sel?.atoms || '').split(',').filter(Boolean).map(Number));
    Array.from(get('rows').children).forEach((button,i) => button.setAttribute('aria-pressed', String(chosen(rows[i]))));
    experimental.selection();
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
    experimental.pause();
    comparison = null;
    rows = signals = [];
    traces.status();
    traces.plot();
    get('rows').replaceChildren();
    svg.replaceChildren();
    get('save').onclick = null;
    get('message').textContent = text;
    get('retry').hidden = !retry;
    get('results').hidden = true;
    get('status').hidden = false;
  }
  function show(result) {
    if (!result) return pending('Draw or import a molecule to predict its ' + (proton ? '¹H' : '¹³C') + ' spectrum.');
    signals = result.signals;
    rows = [...signals, ...result.unmatched, ...(result.exchangeable || [])];
    const missing = result.unmatched.reduce((n, s) => n + s.atoms.length, 0);
    const { warnings, reference } = result;
    get('save').onclick = () => save(rows, 'https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt', result);
    get('status').hidden = true;
    get('results').hidden = false;
    get('spectrum').hidden = !signals.length;
    const coverage = proton ? null : missing ? (result.carbonCount - missing) + ' of ' + unit(result.carbonCount, 'carbon') + ' matched'
      : unit(result.carbonCount, 'carbon');
    const exchanges = result.exchangeable?.reduce((sum, s) => sum + s.count, 0);
    get('summary').textContent = proton
      ? [unit(result.protonCount, 'proton'), unit(signals.length, 'assignment'),
        exchanges && exchanges + ' exchangeable', missing && unit(result.unmatched.length, 'unmatched group')].filter(Boolean).join(' · ')
      : coverage + ' · ' + unit(signals.length, 'assignment') + (result.method === 'HOSE+ridge' ? ' · HOSE + ridge' : ' · HOSE');
    const showSolvent = proton && solvent !== 'all' && signals.length > 0;
    get('solvent-summary').hidden = !showSolvent;
    if (showSolvent) {
      get('solvent-summary').textContent = result.solventMatches + ' of ' + signals.length +
        ' shifts use ' + solventLabel(solvent) + ' references · ' + (signals.length - result.solventMatches) + ' pooled' +
        (signals.some(s => s.unordered) ? '. For pairs this counts the midpoint. Each row lists the gap source.' : '');
    }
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
    const legend = [...new Set([...Object.keys(types), ...signals.map(s => s.type)])];
    get('legend').replaceChildren(...legend.filter(k => signals.some(s => s.type === k)).map(typeKey));
    get('rows').replaceChildren(...rows.map((s) => {
      const button = document.createElement('button');
      button.className = 'grid';
      button.title = s.level
        ? (proton ? 'Environment level ' : 'HOSE level ') + s.level + (s.saturated ? ', covering the whole molecule' : '')
          + (s.refined ? ', refined using ' + s.structures + ' structures' : '') + ' · Select ' + unit(s.atoms.length, 'atom')
        : 'No matching environment';
      if (proton) {
        button.dataset.group = s.id;
        button.dataset.status = s.status;
        if (s.unordered) button.title += ' · Unordered pair, separation ' + s.pairGap + ' ppm from ' + s.pairStructures + ' structures';
        if (s.exchangeable) button.title = 'Exchangeable proton. Shift omitted.';
        if (s.unresolved) button.title += ' · Coincident proton estimates';
      }
      const rating = tableCell(s.exchangeable ? 'Exchange' : confidenceLabel(s.confidence));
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
        tableCell(s.atoms.join(', ')));
      if (proton) {
        const integral = tableCell(s.count + 'H');
        integral.className = 'count';
        button.append(integral);
      }
      button.append(level, rating, stats);
      if (s.unresolved || s.unordered) {
        const flag = tableCell(s.unresolved ? 'Tied' : 'Pair');
        flag.className = s.unresolved ? 'unresolved' : 'pair';
        button.firstChild.append(flag);
      }
      if (showSolvent && s.solventUsed) {
        const caption = s.unordered
          ? 'Midpoint · ' + solventLabel(s.solventUsed) + '   /   Gap · ' + solventLabel(s.pairSolvent)
          : solventLabel(s.solventUsed);
        const source = tableCell(caption);
        source.className = 'solvent-used';
        button.append(source);
      }
      const correction = s.ridgeCorrection ?? s.aromaticCorrection;
      if (correction != null) {
        const sign = correction < 0 ? '−' : '+';
        const name = proton ? 'Aromatic' : 'Ridge';
        const detail = tableCell(name + ' correction ' + sign + Math.abs(correction).toFixed(proton ? 3 : 2) + ' ppm');
        detail.className = 'correction';
        button.append(detail);
        button.title += ' · Reference median ' + s.referencePpm + ' ppm before ' + name.toLowerCase() + ' correction';
      }
      if (s.observations === 1) {
        const note = tableCell('Limited reference data · 1 observation');
        note.className = 'limited';
        button.append(note);
        button.title += ' · Single observation. Spread unavailable.';
      }
      button.onclick = () => select(s.atoms);
      return button;
    }));
    experimental.show(result);
    traces.ready();
    return selection();
  }
  function refresh() {
    if (dead) return;
    const current = ++revision;
    clearTimeout(timer);
    pending(proton ? 'Preparing ¹H prediction…' : 'Preparing ¹³C prediction…');
    timer = setTimeout(async () => {
      try {
        const data = await editor.predictNMR(proton ? { nucleus, solvent } : { nucleus });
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
  function moleculeChanged() {
    experimental.pause(true);
    traces.reset();
    refresh();
  }
  editor.on('molchange', moleculeChanged);
  setNucleus(initial);
  return {
    ...traces.api,
    loadExperimental: (peaks, options) => experimental.loadExperimental(peaks, options),
    getComparison: experimental.getComparison,
    clearExperimental: experimental.clearExperimental,
    hasExperimental: () => experimental.hasExperimental() || traces.has(),
    getNucleus: () => nucleus,
    setNucleus,
    getSolvent: () => solvent,
    setSolvent,
    refresh,
    destroy() {
      dead = true;
      clearTimeout(timer);
      editor.off('molchange', moleculeChanged);
      experimental.pause(true);
      editor.off('selectionchange', selection);
      traces.destroy();
      observer.disconnect();
      box.remove();
    },
  };
}
