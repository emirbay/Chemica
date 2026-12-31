import { compareStyles, compareTemplate, layersTemplate, createComparison } from './conformer-compare-panel.js';
import { read3D, fileLimit } from './conformer-import.js';
import { createView, measure } from './conformer-view.js';

const template = `<style>
:host{display:block;color:#142f40;background:white;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums;--blue:#1754bb;--low:#526978;--line:#dae4ed;container-type:inline-size}
*{box-sizing:border-box}[hidden]{display:none!important}
h2,p{margin:0}h2{font-size:17px;font-weight:640;letter-spacing:-.35px}
button,select,input{font:inherit;accent-color:var(--blue)}
button,select{cursor:pointer;background:white;color:#183749;border:1px solid #cad9e5;border-radius:7px;padding:6px 9px;font-size:13px;font-weight:550;min-height:32px;max-width:100%}
button:hover,select:hover{color:var(--blue);background:#f1f7ff}
button:disabled{cursor:default;opacity:.45}
:focus-visible{outline:3px solid #91b8e9;outline-offset:1px}
.row,label{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.row{justify-content:space-between}
label{font-size:13px;cursor:pointer;gap:4px}
#source{padding:10px 14px;border-bottom:1px solid var(--line);font-size:13px;color:var(--low)}
#source button{color:var(--blue);font-size:12px;padding:4px 8px;min-height:29px}
#source button#back{border:none;padding-inline:0}
#source b{color:#163b55;font-weight:600}
#fileError{padding:9px 14px;font-size:13px;background:#fff5e8;color:#8a3d11;overflow-wrap:anywhere}
#parts{padding:9px 14px 0;display:flex;gap:7px}
#parts select{flex:1;min-width:0}
#origin{overflow-wrap:anywhere;max-width:100%}
#rank{padding:4px 7px;min-height:29px;font-size:12px}
#rankNote,#scale{font-size:12px;color:var(--low)}
#rankNote{line-height:1.45}
#scale{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
#list button{cursor:pointer}
#list button[data-first=true] b{color:var(--blue)}
#pending{padding:32px 18px;text-align:center;color:var(--low)}
#pending button{margin:14px auto 0}
#scene{position:relative;background:radial-gradient(ellipse at 50% 43%,#fff 20%,#eef5fa 100%);border-bottom:1px solid var(--line)}
#toolbar{padding:12px 14px 0}
#toolbar select{background:#ffffffd9}
#controls{position:absolute;top:64px;right:12px;display:grid;gap:5px}
#controls button{display:grid;place-items:center;padding:4px;width:31px;height:31px;background:#ffffffdb;color:#365467}
#controls button:hover{background:#e1effd}
svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
canvas{display:block;width:100%;height:clamp(235px,59cqw,361px);cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}canvas:focus-visible{outline-offset:-4px}
#hint{color:var(--low);text-align:center;font-size:12px;padding:0 10px 10px;min-height:28px}
#measurements{display:flex;flex-direction:column;gap:9px;border-bottom:1px solid var(--line);padding:12px 15px}
#mode{display:flex;background:#edf3f8;border-radius:8px;padding:3px}
#mode button{background:transparent;color:#425e70;border:none;min-height:27px;padding:4px 11px;border-radius:6px}
#mode button[aria-pressed=true]{background:#fff;box-shadow:0 1px 4px #38567926;color:var(--blue)}
#clear{border:none;color:var(--blue);padding:2px 0}
#target{width:105px;padding:3px;min-height:28px;font-size:12px}
#reading{font-size:13px;color:var(--low);overflow-wrap:anywhere;flex:1}
#reading[data-value]{font-weight:620;color:var(--blue)}
#body{padding:15px;display:grid;gap:10px}
#calc{font-size:12px;color:var(--low);overflow-wrap:anywhere}#body>*{min-width:0}
#list{border:1px solid var(--line);border-radius:9px;overflow:auto;max-height:160px}
#list button{width:100%;display:grid;grid-template-columns:26px 1fr 103px;align-items:center;gap:9px;padding:8px 10px;border:none;border-radius:0;border-top:1px solid var(--line);text-align:right;font-weight:500}
#list button:first-child{border-top:none}
#list button[aria-pressed=true]{color:var(--blue);background:#eef5ff;box-shadow:inset 3px 0 var(--blue);font-weight:650}
#list b{font-size:12px;text-align:center}
#list i{display:block;height:6px;background:#dfe9f0;border-radius:4px}
#list i i{background:#72a3df;min-width:5px}
#list [aria-pressed=true] i i{background:var(--blue)}
#actions{gap:8px}
#actions button{flex:1;color:var(--blue)}
#actions svg{vertical-align:middle;width:14px;margin-right:4px}
#warning{font-size:13px;color:#88420c;background:#fff7e8;border-radius:7px;padding:9px 11px;overflow-wrap:anywhere}
details{font-size:12px;color:var(--low)}
details p{margin:7px 0 0}
summary{cursor:pointer;color:var(--blue);font-size:13px}
@container(max-width:370px){#toolbar{padding:9px 9px 0}#mode button{padding:4px 7px}#body,#measurements{padding:11px}#actions button{font-size:12px;padding:5px}#controls{right:6px}#list button{grid-template-columns:22px 1fr 90px;gap:4px}}
${compareStyles}
#layers{padding:9px 14px 0}
#layers:not([hidden])~#controls{top:86px}
</style>
<div class="row" id="source">
  <b id="origin">From drawing</b>
  <button id="back" hidden>Back to drawing</button>
  <button id="open" title="View existing 3D coordinates from a MOL or SDF file">Open 3D file</button>
  <input id="file" type="file" accept=".mol,.sdf,.sd" hidden>
</div>
<p id="fileError" hidden role="alert"></p>
<div id="pending" role="status"><p id="message"></p><button id="retry" hidden>Try again</button> <button id="smaller" hidden>Try 5 candidates</button></div>
<div id="content" hidden>
  <div id="parts" hidden><select id="part" aria-label="Fragment or file record"></select></div>
  ${compareTemplate}
  <div id="scene">
    <div class="row" id="toolbar">
      <select id="style" aria-label="Display style"><option value="ball">Ball and stick</option><option value="space">Space filling</option></select>
      <label><input type="checkbox" id="hydrogens" checked>Hydrogens</label>
    </div>
    ${layersTemplate}
    <canvas tabindex="0" role="img" aria-label="3D molecule. Arrow keys rotate, plus and minus zoom, Home resets the view."></canvas>
    <div id="controls">
      <button id="in" title="Zoom in" aria-label="Zoom in"><svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v16"/></svg></button>
      <button id="out" title="Zoom out" aria-label="Zoom out"><svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg></button>
      <button id="reset" title="Reset view" aria-label="Reset view"><svg viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="3"/></svg></button>
    </div>
    <p id="hint"></p>
  </div>
  <div id="measurements">
    <div class="row"><div id="mode" role="group" aria-label="Measurement">
      <button aria-pressed="true">Select</button><button aria-pressed="false">Distance</button><button aria-pressed="false">Angle</button>
    </div><button id="clear" disabled>Clear</button></div>
    <div class="row"><p id="reading" aria-live="polite"></p><select id="target" aria-label="Pick an atom"></select></div>
  </div>
  <div id="body">
    <div class="row"><h2 id="heading">Conformers</h2>
      <label id="sample">Sample up to <select id="limit" aria-label="Maximum candidates"></select></label></div>
    <div class="row" id="calc"><span id="count"></span><select id="rank" aria-label="Conformer order" aria-describedby="rankNote"><option value="ml">ML + diversity</option><option value="diverse">Diverse first</option><option value="energy">Lowest energy first</option><option value="rmsd" hidden disabled>Closest to reference</option></select></div>
    <p id="rankNote"></p>
    <div id="list" role="group" aria-label="Conformers with relative energies"></div>
    <p id="scale"><span>Number · Energy rank</span><span>Bars · Relative MMFF94 energy</span></p>
    <p id="warning" hidden></p>
    <div class="row" id="actions"><button id="mol">Current MOL</button><button id="sdf">All as SDF</button></div>
    <div class="row" id="comparisonFiles" hidden><button id="csv">RMSD CSV</button><button id="overlaySdf">Overlay SDF</button></div>
    <details><summary>How to read the 3D model</summary>
    <p id="fitHelp" hidden>RMSD measures the average separation of corresponding heavy atoms after the best rigid fit, using the root mean square. No reflection or stretching is allowed. The reference can be experimental or computed. Offsets connect matched atoms. Hydrogens are hidden during comparison. The closest shape uses the reference, while the prediction was made without it. Current MOL and All as SDF keep the original coordinates. Overlay SDF saves the fitted prediction followed by the reference.</p>
    <p id="method">Each row is an optimized shape of the same molecule. Zero marks the lowest energy found in this sample. Longer bars mean higher energy. Sampling can miss other shapes. The energies do not predict populations in solution.</p>
    <p>Distances use ångströms. Pick the vertex second for an angle. Added hydrogens are numbered within the 3D model only. Hiding them does not change exports.</p>
    <p id="how">OpenChemLib generates coordinates from the drawing with explicit hydrogens and optimizes them locally with MMFF94. Structures closer than 0.30 Å after heavy-atom alignment share one row. Auto samples up to 10, 20, 32 or 50 candidates depending on flexibility and size. ML + diversity uses XGBoost trained on organic crystal structures to suggest a first shape and then show different alternatives. The ranking is a guide. The first shape may differ from a measured crystal or a shape in solution. Diverse first uses energy and shape alone. You can also sort by energy.</p></details>
  </div>
</div>`;

export function exportSdf(result) {
  if (result.source === 'file') return result.sdf;
  return result.conformers.map((row,i) => {
    const field = (key, value) => '>  <' + key + '>\n' + value + '\n\n';
    const fields = row.energy == null ? field('CHEMICA_LAYOUT',result.source) :
      field('CONFORMER',i+1) + field('MMFF94_KCAL_MOL',row.energy.toFixed(6))
      + field('RELATIVE_KCAL_MOL',row.relativeEnergy.toFixed(6))
      + (result.mlOrder ? field('ML_DIVERSITY_RANK',result.mlOrder.indexOf(i)+1) : '')
      + (result.diverseOrder ? field('DIVERSE_RANK',result.diverseOrder.indexOf(i)+1) : '');
    return row.molfile + fields
      + (result.warnings.length ? field('CHEMICA_WARNINGS',result.warnings.join(' ')) : '') + '$$$$\n';
  }).join('');
}

function download(data, extension, name = 'chemica-3d') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type: extension === 'csv' ? 'text/csv' : 'chemical/x-mdl-' + (extension === 'mol' ? 'molfile' : 'sdfile') }));
  link.download = name+'.'+extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function mount3D(host, editor, options = {}, align) {
  const box = document.createElement('div');
  const root = box.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  host.append(box);
  const get = id => root.getElementById(id);
  let result, index = 0, chosen = [], mode = 1;
  let revision = 0, dead = false, running = false, timer, selectionVersion = 0;
  let limit = options.maxConformers;
  let preferredOrder = 'ml';
  let records, overview, fileVersion = 0;
  const canvas = root.querySelector('canvas');
  const view = createView(canvas, pick, hover);
  const { referenceExample, base, ...generationOptions } = options;
  const overlay = createComparison(get,align,{referenceExample,base},i=>display(result,i),choose,
    (moving,reference,lines)=>view.layers(moving,reference,lines),download);
  const showH = () => !overlay.result && get('hydrogens').checked;
  const visible = i => showH() || result.atoms[i].element !== 'H';
  const modes = Array.from(get('mode').children);
  const atomLabel = i => {
    const { element, editorId, fileId, isotope, charge, massDifference } = result.atoms[i];
    return (isotope || '') + element + (!isotope && massDifference ? ' (mass '+(massDifference > 0 ? '+' : '')+massDifference+')' : '') + (charge ? (charge > 0 ? '+' : '−') + (Math.abs(charge) === 1 ? '' : Math.abs(charge)) : '')
      + (fileId ? ' · file '+fileId : editorId ? ' ' + editorId : ' · added ' + (i+1));
  };
  function matchedLabel(i) {
    const pair=overlay.result?.fits[index].pairs.find(p=>p.moving===i);
    if (!pair) return atomLabel(i);
    return atomLabel(i)+' ↔ Reference '+overlay.reference.atoms[pair.reference].fileId+' · '+pair.distance.toFixed(3)+' Å apart';
  }
  function hover(i) {
    let hint='Drag to rotate · Scroll or pinch to zoom';
    if (overlay.result && result) {
      const pairs=overlay.result.fits[index].pairs;
      const max=pairs.reduce((best,p)=>p.distance>best.distance ? p : best);
      hint='Largest offset · '+matchedLabel(max.moving);
    }
    get('hint').textContent=result?.atoms[i] ? matchedLabel(i) : hint;
  }
  function mark() {
    if (!result) return;
    view.mark(chosen,mode);
    get('clear').disabled = !chosen.length;
    const reading = get('reading');
    reading.removeAttribute('data-value');
    const text = chosen.length===1 && mode===1 ? matchedLabel(chosen[0]) : chosen.map(atomLabel).join(' – ');
    if (mode > 1 && new Set(chosen.map(i => result.atoms[i].fragment)).size > 1) {
      reading.textContent = 'Choose atoms in one fragment. Their relative placement across fragments is arbitrary.';
    } else if (mode > 1 && chosen.length === mode) {
      const value = measure(chosen.map(i => result.conformers[index].coordinates[i]));
      reading.textContent = text + ' · ' + (mode === 2 ? value.toFixed(3) + ' Å' : value.toFixed(1) + '°');
      if (overlay.result) {
        const {pairs}=overlay.result.fits[index];
        const ref=measure(chosen.map(i=>overlay.reference.conformers[0].coordinates[pairs.find(p=>p.moving===i).reference]));
        const fmt=v=>mode===2 ? v.toFixed(3)+' Å' : v.toFixed(1)+'°';
        reading.textContent=(result.source==='file'?'Model ':'Prediction ')+fmt(value)+' · Reference '+fmt(ref);
      }
      reading.dataset.value = value;
    } else {
      const next = mode === 1 ? 'Select an atom' : mode === 2 ? ['Pick two atoms','Pick a second atom'][chosen.length]
        : ['Pick three atoms','Pick the vertex','Pick the last atom'][chosen.length];
      reading.textContent = text && mode === 1 ? text : [text, next].filter(Boolean).join(' · ');
    }
  }
  const editorAtoms = () => chosen.map(i => result.atoms[i].editorId).filter(Boolean);
  async function selection() {
    if (dead || !result || records) return;
    const turn = ++selectionVersion;
    const sel = await editor.getSelection();
    if (turn !== selectionVersion || dead || !result) return;
    const ids = String(sel?.atoms || '').split(',').filter(Boolean).map(Number);
    const current = editorAtoms();
    if (ids.length === current.length && ids.every(id => current.includes(id))) return;
    chosen = ids.map(id => result.atoms.findIndex(a => a.editorId === id)).filter(i => i >= 0 && visible(i));
    if (mode > 1) chosen = chosen.slice(0,mode);
    mark();
  }
  function pick(i) {
    if (!result || dead) return;
    selectionVersion++;
    if (i < 0) chosen = [];
    else if (mode === 1 || chosen.length >= mode) chosen = [i];
    else if (!chosen.includes(i)) chosen.push(i);
    mark();
    if (!records) editor.setSelection({ atoms: editorAtoms() });
  }
  function style() {
    const target = get('target');
    target.replaceChildren(new Option('Pick atom…',''));
    result.atoms.forEach((a,i) => { if (visible(i)) target.add(new Option(atomLabel(i),i)); });
    view.style(get('style').value === 'space',showH());
    if (chosen.some(i => !visible(i))) pick(-1);
  }
  function choose(i) {
    if (!result?.conformers[i]) return;
    index = i;
    for (const el of get('list').children) el.setAttribute('aria-pressed', String(Number(el.dataset.index) === i));
    overlay.update(i);
    view.show(result,i,overlay.result,overlay.reference);
    hover(-1);
    mark();
  }
  function display(data,initial) {
    if (result!==data) overlay.reset(data);
    const comparison=overlay.result;
    selectionVersion++;
    result = data;
    chosen = [];
    get('pending').hidden = true;
    get('content').hidden = false;
    get('warning').textContent = result.warnings.join(' ');
    get('warning').hidden = !result.warnings.length;
    const rows = result.conformers;
    const energy = rows[0].energy != null;
    const file = Boolean(records);
    get('heading').textContent = file ? 'File coordinates' : overview === result ? 'Separate fragments' :
      energy ? 'Conformers' : result.source === 'water' ? 'Water' : 'Isolated ion';
    get('origin').textContent = file ? 'Imported 3D' : 'From drawing';
    get('back').hidden = !file;
    get('sample').hidden = file || !energy;
    get('parts').hidden = !(records?.length > 1 || overview);
    for (const id of ['list','rank','rankNote','method','how','scale']) get(id).hidden = !energy;
    get('count').textContent = energy ? rows.length + ' kept of ' + result.attempted :
      file ? (result.title ? result.title.slice(0,80)+' · ' : '')+result.atoms.length+' atoms · Original coordinates, no optimization' :
        result.atoms.length+' atoms · Illustrative positions';
    const max = rows.at(-1).relativeEnergy;
    const rank = get('rank');
    rank.options[3].disabled = rank.options[3].hidden = !comparison;
    if (!comparison && preferredOrder==='rmsd') preferredOrder='ml';
    rank.options[0].disabled = !result.mlOrder;
    rank.value = preferredOrder === 'ml' && !result.mlOrder ? 'diverse' : preferredOrder;
    rank.disabled = rows.length < 2;
    const order = !energy ? [] : rank.value === 'rmsd' ? comparison.byRmsd : rank.value === 'ml' ? result.mlOrder :
      rank.value === 'diverse' && result.diverseOrder ? result.diverseOrder : [...rows.keys()];
    get('limit').options[0].textContent = energy && !limit && result.maxConformers ? 'Auto · '+result.maxConformers : 'Auto';
    get('rankNote').textContent = rows.length < 2 ? 'Only one shape was retained.' :
      rank.value === 'rmsd' ? 'Sorted by heavy-atom RMSD to the loaded reference.' :
      rank.value === 'ml' ? 'XGBoost uses energy, shape and crystal torsion data to suggest a first shape.' :
      rank.value === 'energy' ? 'Lowest to highest energy in this sample.' :
      result.rankingReason || 'The first shape balances energy and geometry. Later rows show distinct alternatives.';
    get('list').toggleAttribute('data-fit',Boolean(comparison));
    get('scale').lastElementChild.textContent=comparison ? 'Energy · RMSD (Å)' : 'Bars · Relative MMFF94 energy';
    get('list').replaceChildren(...order.map(i => {
      const { relativeEnergy } = rows[i];
      const button = document.createElement('button');
      button.dataset.index = i;
      button.dataset.first = i === order[0];
      const number = document.createElement('b');
      number.textContent = String(i+1).padStart(2,'0');
      const track = document.createElement('i');
      const bar = document.createElement('i');
      bar.style.width = (max ? 100*relativeEnergy/max : 0) + '%';
      track.append(bar);
      const text = relativeEnergy.toFixed(2) + ' kcal/mol';
      button.setAttribute('aria-label','Conformer ' + (i+1) + ', ' + text);
      button.title = 'MMFF94 energy ' + rows[i].energy.toFixed(4) + ' kcal/mol';
      button.append(number,track,text);
      if (comparison) {
        const score=document.createElement('span');
        score.className='score'+(comparison.bestIndex===i?' closest':'');
        score.textContent=comparison.fits[i].rmsd.toFixed(3)+' Å';
        button.setAttribute('aria-label',button.getAttribute('aria-label')+', RMSD '+score.textContent);
        button.append(score);
      }
      button.onclick = () => choose(i);
      return button;
    }));
    get('list').scrollTop = 0;
    style();
    choose(initial ?? order[0] ?? 0);
    if (!file) selection();
  }
  function showDrawing(data) {
    overview = data.fragments ? data : null;
    const part = get('part');
    part.replaceChildren();
    if (overview) {
      part.add(new Option('All '+data.fragments.length+' fragments · separate', ''));
      data.fragments.forEach((f,i) => {
        const name = f.atoms.length === 1 ? f.atoms[0].element : f.atoms.length+' atoms';
        part.add(new Option('Fragment '+(i+1)+' · '+name, i));
      });
    }
    display(data);
  }
  function load3D(text) {
    if (dead) return;
    const parsed = read3D(text);
    fileVersion++;
    revision++;
    clearTimeout(timer);
    records = parsed;
    overview = null;
    get('fileError').hidden = true;
    get('part').replaceChildren(...parsed.map((r,i) => new Option((i+1)+' / '+parsed.length+' · '+(r.title || 'Untitled'),i)));
    display(parsed[0]);
    return parsed.length;
  }
  get('part').onchange = e => {
    const id = e.target.value;
    display(records ? records[id] : id === '' ? overview : overview.fragments[id]);
  };
  get('rank').onchange = () => { preferredOrder = get('rank').value; display(result); };
  get('open').onclick = () => get('file').click();
  get('file').onchange = async e => {
    const [file] = e.target.files;
    if (!file) return;
    const turn = ++fileVersion;
    e.target.value = '';
    try {
      if (file.size > fileLimit) throw new Error('Choose a MOL or SDF file up to 8 MiB.');
      const text = await file.text();
      if (!dead && turn === fileVersion) load3D(text);
    } catch (err) {
      if (dead || turn !== fileVersion) return;
      get('fileError').textContent = err.message;
      get('fileError').hidden = false;
    }
  };
  get('back').onclick = refresh;
  function pending(text, retry = false) {
    overlay.reset(null);
    result = null;
    chosen = [];
    get('message').textContent = text;
    get('retry').hidden = !retry;
    get('smaller').hidden = !retry || !text.includes('timed out') || (limit != null && limit <= 5);
    get('pending').hidden = false;
    get('content').hidden = true;
  }
  async function load() {
    if (running || dead || records) return;
    const turn = revision;
    running = true;
    try {
      const data = await editor.generateConformers({ ...generationOptions, maxConformers: limit });
      if (dead || turn !== revision) return;
      if (data) showDrawing(data);
      else pending('Draw or import a molecule to see its 3D structure.');
    } catch (err) {
      if (!dead && turn === revision) pending(err.message, true);
    } finally {
      running = false;
      if (!dead && !records && turn !== revision) schedule();
    }
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(load,250);
  }
  function refresh() {
    if (dead) return;
    revision++;
    fileVersion++;
    records = overview = null;
    get('back').hidden = get('fileError').hidden = true;
    get('origin').textContent = 'From drawing';
    pending('Generating and optimizing conformers…');
    schedule();
  }
  modes.forEach((el,i) => el.onclick = () => {
    mode = i+1;
    modes.forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    pick(-1);
  });
  get('target').onchange = e => {
    if (e.target.value !== '') pick(Number(e.target.value));
    e.target.value = '';
  };
  get('limit').add(new Option('Auto','',false,limit == null));
  for (const value of [...new Set([1,5,10,20,32,50,limit].filter(Boolean))].sort((a,b) => a-b)) get('limit').add(new Option(value,value,false,value === limit));
  get('limit').onchange = () => { limit = Number(get('limit').value) || undefined; refresh(); };
  get('clear').onclick = () => pick(-1);
  get('retry').onclick = refresh;
  get('smaller').onclick = () => { limit = 5; get('limit').value = '5'; refresh(); };
  get('hydrogens').onchange = get('style').onchange = style;
  get('in').onclick = () => view.magnify(1.2);
  get('out').onclick = () => view.magnify(1/1.2);
  get('reset').onclick = view.reset;
  for (const id of ['mol','sdf']) {
    get(id).insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>');
    get(id).onclick = () => download(id === 'mol' ? result.conformers[index].molfile : records ? records.map(exportSdf).join('') : exportSdf(result),id);
  }
  function changed() { if (!records) refresh(); }
  editor.on('molchange',changed);
  editor.on('selectionchange',selection);
  refresh();
  return {
    refresh, load3D, compare3D:overlay.load, clearComparison:overlay.remove,
    getComparison:()=>overlay.result, getIndex: () => result ? index : null, setIndex: choose,
    destroy() {
      if (dead) return;
      dead = true;
      clearTimeout(timer);
      editor.off('molchange',changed);
      editor.off('selectionchange',selection);
      overlay.reset(null);
      view.destroy();
      records = overview = result = null;
      box.remove();
    },
  };
}
