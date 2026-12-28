import { atPH } from './ion-equilibrium.js';
import { panelStyle } from './ion-panel-style.js';

const colors = ['#00796d','#215ccc','#ba5224','#7246b8','#9d3e72','#577814','#504da2'];
const color = (q) => colors[q === 0 ? 0 : q < 0 ? 2 * -q - 1 : 2 * q] || 'hsl(' + ((q * 137) % 360) + ' 65% 38%)';
const charge = (n) => n > 0 ? '+' + n : String(n).replace('-', '−');
const percent = (n) => n > 0 && n < 0.0001 ? '<0.01%' : n > 0.9999 && n < 1 ? '>99.99%' : +(100 * n).toFixed(2) + '%';
const fixed = (n) => n == null ? '—' : (Math.abs(n) < 0.005 ? 0 : n).toFixed(2).replace('-', '−');
const label = (q) => q === 0 ? 'Net 0' : 'Net ' + charge(q);
const panel = `
<style>${panelStyle}</style>
<div id="empty" role="status" class="blank">Reading the drawing…</div>
<div id="view" hidden>
  <section>
    <div class="spread"><h2 id="title"></h2><span id="badge" class="badge"></span></div>
    <div id="sites" class="sites"></div>
    <div id="confidence" hidden></div>
    <p id="estimate" class="msg" hidden></p>
  </section>
  <section>
    <div class="spread">
      <label class="field">pH <input id="value" type="number" min="0" max="14" step="0.001"></label>
      <div class="tools"><button class="preset" data-value="2">2.0</button><button class="preset" data-value="7.4">7.4</button><button class="preset" data-value="12">12.0</button></div>
    </div>
    <input id="ph" type="range" min="0" max="14" step="0.001" aria-label="Solution pH">
    <div class="scale"><span>0</span><span>2</span><span>4</span><span>6</span><span>8</span><span>10</span><span>12</span><span>14</span></div>
    <dl class="metrics" aria-live="polite">
      <div><dt>Mean charge</dt><dd id="mean"></dd></div>
      <div><dt>Predicted logD</dt><dd id="dist"></dd></div>
      <div><dt>Neutral logP</dt><dd id="part"></dd></div>
    </dl>
    <p id="why" class="msg" hidden></p>
  </section>
  <section>
    <div class="spread">
      <div class="tabs" role="group" aria-label="Graph"><button id="charges">Charge distribution</button><button id="logd">logD</button></div>
      <button id="save" class="csv" title="Download all 141 pH points">↓ CSV</button>
    </div>
    <svg id="plot" xmlns="http://www.w3.org/2000/svg" role="img"></svg>
    <div id="legend" class="legend"></div>
  </section>
  <section>
    <div class="spread"><h3>Protonation states</h3><span id="status"></span></div>
    <div id="forms"></div>
    <p id="steps" class="msg" hidden></p>
  </section>
  <div class="footer">
    <details><summary>Method and references</summary>
      <p>pKa values are aqueous. For bases they describe the protonated form. The reference match uses the whole neutral parent graph and ignores stereochemistry.</p>
      <p>Reference pKa values describe successive charge levels. For estimates, Chemica uses functional groups and, where supported, a regression fitted to aqueous measurements. Successive losses from the same phosphorus center are ordered. Other estimated sites are independent. Confidence compares one-site estimates with experimental measurements withheld during fitting. The rate describes a group of estimates. pH changes affect the preview only.</p>
      <p>Estimated logD = neutral Wildman–Crippen logP + log₁₀(unionized fraction). The model ignores ionic partitioning, solvent effects and ion pairing. Values can be especially uncertain at high ionization.</p>
      <a id="citation" target="_blank" rel="noopener noreferrer"></a>
    </details>
  </div>
</div>`;

function node(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
function note(el, message) {
  el.hidden = !message;
  el.textContent = message || '';
}
function dot(q) {
  const el = node('i', 'dot');
  el.style.setProperty('--color', color(q));
  return el;
}

function plot(svg, model, now, isLogD, charges) {
  const w = Math.max(245, svg.clientWidth);
  const h = svg.clientHeight || 178;
  const left = 39, right = w - 13, bottom = h - 31, top = 13;
  const x = (p) => left + p / 14 * (right - left);
  const values = model.curve.map((s) => s.logD);
  const lo = isLogD ? Math.floor(Math.min(...values)) : 0;
  const hi = isLogD ? Math.max(lo + 1, Math.ceil(Math.max(...values))) : 1;
  const y = (v) => bottom - (v - lo) / (hi - lo) * (bottom - top);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('aria-label', (isLogD ? 'Predicted logD' : 'Fraction at each net charge') + ' from pH 0 to 14');
  let html = '<g font-size="11" fill="#526776">';
  for (let i=0;i<=4;i++) {
    const v = lo + i * (hi-lo)/4;
    html += `<path d="M${left} ${y(v)} H${right}" stroke="#e2e9ed"/><text x="${left-6}" y="${y(v)+4}" text-anchor="end">${isLogD ? +v.toFixed(2) : Math.round(v*100)+'%'}</text>`;
  }
  for (let j=0;j<=14;j+=2) html += `<text x="${x(j)}" y="${bottom+15}" text-anchor="middle">${j}</text>`;
  html += `<text x="${x(7)}" y="${h-1}" text-anchor="middle">pH</text></g>`;
  for (const { pKa } of model.sites) if (pKa >= 0 && pKa <= 14) {
    html += `<path d="M${x(pKa)} ${top}V${bottom}" stroke="#a6b4be" stroke-dasharray="3 3"/>`;
  }
  html += `<path d="M${x(now.pH)} ${top}V${bottom}" stroke="#4c5c6c" stroke-width="1.3"/>`;
  for (const q of isLogD ? [0] : charges) {
    const read = (s) => isLogD ? s.logD : s.chargeFractions[q];
    const c = isLogD ? '#6442b8' : color(q);
    const pts = model.curve.map((s) => x(s.pH).toFixed(2)+','+y(read(s)).toFixed(2)).join(' ');
    html += `<polyline fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" points="${pts}"/>
    <circle cx="${x(now.pH)}" cy="${y(read(now))}" r="4.5" fill="${c}" stroke="white" stroke-width="1.7"/>`;
  }
  // Only numbers and the internal color palette go into this SVG.
  svg.innerHTML = html;
}

function saveCSV(model, charges) {
  const rows = [['pH', 'mean_charge', 'predicted_logD', ...charges.map((q) => 'fraction_charge_' + q)]];
  for (const s of model.curve) rows.push([s.pH, s.meanCharge, s.logD ?? '', ...charges.map((q) => s.chargeFractions[q])]);
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')+'\n'], { type:'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'chemica-ionization.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Can be mounted beside a host editor, or inside the editor's own dialog.
export function mountIonization(host, editor, { pH = 7.4 } = {}) {
  if (!Number.isFinite(pH) || pH < 0 || pH > 14) throw new RangeError('pH must be between 0 and 14.');
  pH = +pH.toFixed(3);
  const box = document.createElement('div');
  const shadow = box.attachShadow({ mode: 'open' });
  shadow.innerHTML = panel;
  host.append(box);
  const get = (id) => shadow.getElementById(id);
  let model, charges, timer, log = false, version = 0, dead = false;
  const empty = (message) => {
    model = null;
    get('view').hidden = true;
    note(get('empty'), message);
  };
  const choose = (value) => {
    if (!Number.isFinite(value)) return;
    pH = Math.max(0, Math.min(14, +value.toFixed(3)));
    redraw();
  };
  const redraw = () => {
    if (!model) return;
    const now = atPH(model, pH);
    get('ph').value = String(pH);
    if (shadow.activeElement !== get('value')) get('value').value = Number.isInteger(pH*100) ? pH.toFixed(2) : +pH.toFixed(3);
    get('mean').textContent = fixed(now.meanCharge);
    get('dist').textContent = fixed(now.logD);
    note(get('why'), now.logDWarning || model.issues.find((s) => s.includes('logD')));
    get('part').textContent = fixed(model.logP);
    get('logd').disabled = model.logP === null;
    get('logd').setAttribute('aria-pressed', String(log));
    get('charges').setAttribute('aria-pressed', String(!log));
    plot(get('plot'), model, now, log, charges);
    get('legend').replaceChildren(...(log ? [node('span', '', 'Predicted logD at pH '+pH+' = '+fixed(now.logD))] :
      charges.map((q) => {
        const item = node('span', '');
        item.append(dot(q), label(q), node('strong','',percent(now.chargeFractions[q])));
        return item;
      })));
    // Different protonation states can share one net charge.
    const peak = Math.max(...Object.values(now.chargeFractions));
    const leaders = charges.filter((q) => peak - now.chargeFractions[q] < 1e-10);
    get('status').textContent = leaders.length > 1 ? 'Equal leading fractions' : 'Dominant · ' + label(leaders[0]);
    for (const item of get('forms').children) {
      const i = +item.dataset.index;
      const f = now.fractions[i];
      item.classList.toggle('top', Math.abs(f - now.fractions[now.dominant]) < 1e-10);
      item.querySelector('strong').textContent = percent(f);
      item.querySelector('.bar i').style.width = 100*f+'%';
    }
  };
  const show = (data) => {
    if (!data) return empty('Draw or import a molecule to see its pH profile.');
    if (!data.current) return empty(data.issues.join(' '));
    model = data;
    const { sites, issues, reference, forms } = data;
    if (data.logP === null) log = false;
    charges = Object.keys(data.current.chargeFractions).map(Number).sort((a,b) => b-a);
    get('title').textContent = reference?.name || 'Drawn molecule';
    get('badge').textContent = reference ? 'Reference pKa' : 'Estimated pKa';
    get('badge').classList.toggle('estimate', !reference);
    const confidence = sites[0].confidence;
    const quality = get('confidence');
    quality.hidden = !!reference;
    quality.replaceChildren();
    if (confidence) {
      const { level, withinOne, total } = confidence;
      const name = level[0].toUpperCase() + level.slice(1);
      quality.append(node('strong', level, name + ' confidence'),
        node('span', '', `${withinOne} of ${total} calibration estimates in this band were within 1 pKa unit.`));
    } else if (!reference) {
      quality.append(node('strong', '', 'Confidence unavailable'),
        node('span', '', 'This group or combination of sites has no calibrated rating.'));
    }
    note(get('estimate'), !reference && issues[0]);
    note(get('steps'), issues.filter((s) => s.startsWith('Stepwise') || s.startsWith('Only')).join(' '));
    get('citation').hidden = !reference;
    if (!reference) {
      get('citation').removeAttribute('href');
      get('citation').textContent = '';
    } else {
      get('citation').href = reference.url;
      get('citation').textContent = reference.citation + ' ↗';
    }
    get('sites').replaceChildren(...sites.map((site,i) => {
      const row = node('div','site');
      const focus = node('button','focus',site.group);
      focus.append(node('span','atom',(site.type === 'acid' ? 'Acid' : 'Base')+' · atom '+site.atom));
      focus.title = 'Select atom ' + site.atom + ' on the drawing';
      focus.onclick = () => editor.setSelection({ atoms: [site.atom] });
      const number = node('button','pka', ((reference || data.method === 'stepwise') && sites.length > 1 ? 'pKa '+(i+1)+'  ·  ' : 'pKa ') +
        (reference ? '' : '≈ ') + (reference ? String(site.pKa) : site.pKa.toFixed(1)));
      number.disabled = site.pKa < 0 || site.pKa > 14;
      number.title = number.disabled ? 'Outside the pH range' : 'Move the pH slider to this pKa';
      number.onclick = () => choose(site.pKa);
      row.append(focus,number);
      return row;
    }));
    get('forms').replaceChildren(...forms.map((state, i) => {
      const item = node('div','form');
      item.dataset.index = i;
      item.style.setProperty('--color', color(state.charge));
      const head = node('div','spread');
      const key = node('span','row');
      key.append(dot(state.charge),label(state.charge));
      head.append(key,node('strong',''));
      item.append(head);
      if (state.image) {
        const img = node('img','');
        img.alt = 'Representative structure at charge '+state.charge;
        img.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(state.image);
        item.append(img);
      }
      const track = node('div','bar');
      track.append(node('i',''));
      item.append(node('span','pair', state.labels.join(' · ')),track);
      return item;
    }));
    get('empty').hidden = true;
    get('view').hidden = false;
    redraw();
  };
  function refresh() {
    const turn = ++version;
    clearTimeout(timer);
    empty('Reading the drawing…');
    timer = setTimeout(async () => {
      try {
        const data = await editor.getIonization({ pH, images:true });
        if (turn === version && !dead) show(data);
      } catch (err) {
        if (turn === version && !dead) empty(err.message);
      }
    }, 110);
  }
  get('ph').oninput = (e) => choose(e.target.valueAsNumber);
  get('value').oninput = (e) => { if (e.target.validity.valid) choose(e.target.valueAsNumber); };
  get('value').onblur = (e) => {
    choose(e.target.valueAsNumber);
    e.target.value = +pH.toFixed(3);
  };
  get('value').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
  for (const b of shadow.querySelectorAll('.preset')) b.onclick = () => choose(+b.dataset.value);
  get('plot').onclick = (e) => {
    const r = get('plot').getBoundingClientRect();
    choose(Math.round(1400 * (e.clientX-r.left-39)/(r.width-52))/100);
  };
  get('logd').onclick = () => { log = true; redraw(); };
  get('charges').onclick = () => { log = false; redraw(); };
  get('save').onclick = () => saveCSV(model, charges);
  const resize = new ResizeObserver(redraw);
  resize.observe(get('plot'));
  editor.on('molchange', refresh);
  refresh();
  return {
    setPH: choose,
    getPH: () => pH,
    refresh,
    destroy() {
      dead = true;
      clearTimeout(timer);
      editor.off('molchange', refresh);
      resize.disconnect();
      box.remove();
    },
  };
}
