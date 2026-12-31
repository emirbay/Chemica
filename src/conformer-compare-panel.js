import { fileLimit, read3D } from './conformer-import.js';

export const compareStyles=`
#compare{padding:9px 14px;border-bottom:1px solid var(--line);color:var(--low);font-size:12px}
#compare button,#match button{font-size:12px;color:var(--blue);padding:4px 8px;min-height:28px}
#compare #removeRef{border:none;padding:4px}
#compareName{min-width:0;flex:1;font-weight:600;color:#183a53;overflow-wrap:anywhere}
#refSelect{margin-top:7px;width:100%}
#refError{margin-top:6px;color:#903e10;overflow-wrap:anywhere}
#match{padding:11px 14px;background:#f4f8fd;border-bottom:1px solid var(--line);color:var(--low);font-size:12px}
#rmsd{font-size:21px;font-weight:650;letter-spacing:-.5px;color:#173e60;margin-left:5px}
#match .row+div{margin-top:6px;line-height:1.4}
#jump{margin-left:auto}
#layers{gap:10px}#layers label{font-size:12px;font-weight:600}
#layers input{margin:0}#layers label:first-child{color:#1754bb}
#layers label:nth-child(2){color:#9a4b0d}#refOn{accent-color:#c55e09}
#offsetsRow{font-weight:400!important;color:#435d72}
#list[data-fit] button{grid-template-columns:24px minmax(12px,1fr) 100px 78px;gap:5px}
#list .score{font-size:12px;color:#14486c}
#list .closest{color:#07573e;font-weight:650}
#comparisonFiles button{color:var(--blue);flex:1;font-size:12px}
#fitNote{color:#805014;margin-top:5px}
@container(max-width:370px){
  #compare,#match{padding:9px 10px}
  #list[data-fit] button{grid-template-columns:22px minmax(6px,1fr) 86px 70px;font-size:12px;padding:8px 5px}
  #layers{gap:6px}
}`;

export const compareTemplate=`
  <div id="compare" hidden>
    <div class="row">
      <span id="compareName">Compare with</span>
      <button id="exampleRef" hidden></button>
      <button id="refOpen" title="Fit the current molecule to a reference MOL or SDF">Reference file</button>
      <button id="removeRef" hidden>Remove</button>
      <input id="refFile" type="file" accept=".mol,.sdf,.sd" hidden>
    </div>
    <select id="refSelect" aria-label="Reference record" hidden></select>
    <p role="alert" id="refError" hidden></p>
  </div>
  <div id="match" hidden>
    <div class="row">
      <div role="status">RMSD <span id="rmsd"></span></div>
      <button id="jump"></button>
    </div>
    <div id="fitDetail"></div>
    <p id="fitNote" hidden></p>
  </div>`;

export const layersTemplate=`<div id="layers" class="row" hidden>
  <label><input type="checkbox" id="movingOn" checked><span id="movingName">Prediction</span></label>
  <label><input type="checkbox" id="refOn" checked>Reference</label>
  <label id="offsetsRow"><input type="checkbox" id="offsets">Offsets</label>
</div>`;

function csv(model,comparison,record) {
  const rows=['model_number,reference_record,heavy_atoms,rmsd_angstrom,rmsd_rank,suggested,relative_kcal_mol'];
  comparison.fits.forEach(({rmsd},i)=>{
    rows.push([i+1,record+1,comparison.heavyAtoms,rmsd.toFixed(8),comparison.byRmsd.indexOf(i)+1,
      model.source==='generated' ? Number(i===comparison.suggestedIndex) : '',model.conformers[i].relativeEnergy??''].join(','));
  });
  return rows.join('\r\n')+'\r\n';
}

// A generated conformer is always V2000. Write the transformed copy next to
// the original reference record without altering either input or its metadata.
export function overlaySdf(model,comparison,index,reference) {
  const {rmsd,coordinates}=comparison.fits[index];
  const lines=model.conformers[index].molfile.trimEnd().split('\n');
  lines[0]='Chemica aligned conformer '+(index+1);
  coordinates.forEach((p,i)=>{
    const xyz=p.map(x=>x.toFixed(4).padStart(10)).join('');
    if (xyz.length!==30) throw new Error('Aligned coordinates exceed the V2000 range. Use the comparison CSV instead.');
    lines[4+i]=xyz+lines[4+i].slice(30);
  });
  return lines.join('\n')+'\n>  <HEAVY_ATOM_RMSD_ANGSTROM>\n'+rmsd.toFixed(8)+'\n\n$$$$\n'+reference.sdf;
}

export function createComparison(get,align,options,redraw,choose,styleLayers,download) {
  let model, comparison, reference, records, record=0, index=0, pending;
  const error=get('refError'), select=get('refSelect'), example=get('exampleRef');
  const sample=options.referenceExample;
  function clear() {
    pending?.abort();
    pending=comparison=reference=records=null;
    select.replaceChildren();
    select.hidden=get('removeRef').hidden=error.hidden=get('match').hidden=true;
    get('compareName').textContent='Compare with';
    get('refOpen').textContent='Reference file';
    example.hidden=!sample || !model || !sample.applies(model);
  }
  function reset(source) {
    clear();
    model=source;
    const available=model && (model.source==='generated' || model.source==='file');
    get('compare').hidden=!available;
    example.hidden=!available || !sample || !sample.applies(model);
  }
  function remove() {
    clear();
    if (model) redraw(index);
  }
  function fail(err) {
    error.hidden=false;
    error.textContent=err.message || 'Could not compare this record.';
  }
  async function load(input,at=0) {
    if (!model || get('compare').hidden) throw new Error('Wait for a molecule or select one fragment to compare.');
    pending?.abort();
    const job=new AbortController();
    pending=job;
    const previous=comparison;
    comparison=reference=null;
    error.hidden=example.hidden=true;
    get('removeRef').hidden=false;
    get('compareName').textContent='Aligning…';
    get('refOpen').textContent='Change';
    if (previous) redraw(index);
    if (input!==records || !records) {
      records=null;
      select.hidden=true;
      select.replaceChildren();
    }
    try {
      if (input!==records || !records) {
        const text=typeof input==='function' ? await input() : input;
        job.signal.throwIfAborted();
        records=read3D(text);
        if (records.length>1) {
          select.replaceChildren(...records.map((r,i)=>new Option((i+1)+' / '+records.length+' · '+(r.title||'Untitled').slice(0,80),i)));
          select.hidden=false;
        }
      }
      if (!Number.isInteger(at) || !records?.[at]) throw new Error('Select a reference record from the file.');
      record=at;
      select.value=String(at);
      const target=records[at];
      const result=await align(model,target,{signal:job.signal,base:options.base});
      job.signal.throwIfAborted();
      comparison=result;
      reference=target;
      get('compareName').textContent=(target.title || 'Reference '+(at+1)).slice(0,85);
      get('movingOn').checked=get('refOn').checked=true;
      get('offsets').checked=true;
      layers();
      redraw(index);
      return result;
    } catch (err) {
      if (!job.signal.aborted) {
        get('compareName').textContent='No match';
        fail(err);
      }
      throw err;
    } finally {
      if (pending===job) pending=null;
    }
  }
  function layers(e) {
    const moving=get('movingOn'), ref=get('refOn'), lines=get('offsets');
    if (!moving.checked && !ref.checked) (e?.target===moving ? ref : moving).checked=true;
    lines.disabled=!ref.checked || !moving.checked;
    styleLayers(moving.checked,ref.checked,lines.checked);
  }
  for (const id of ['movingOn','refOn','offsets']) get(id).onchange=layers;
  // load displays errors in the panel. API callers also receive a rejection.
  const request=(input,at)=>load(input,at).catch(()=>{});
  select.onchange=()=>request(records,Number(select.value));
  get('removeRef').onclick=remove;
  if (sample) {
    example.textContent=sample.label;
    example.onclick=()=>request(sample.load);
  }
  get('refOpen').onclick=()=>get('refFile').click();
  get('refFile').onchange=e=>{
    const [file]=e.target.files;
    e.target.value='';
    if (file) request(()=>{
      if (file.size>fileLimit) throw new Error('Choose a reference file up to 8 MiB.');
      return file.text();
    });
  };
  get('csv').onclick=()=>download(csv(model,comparison,record),'csv');
  get('overlaySdf').onclick=()=>{
    try { download(overlaySdf(model,comparison,index,reference),'sdf','chemica-overlay'); }
    catch (err) { fail(err); }
  };
  get('jump').onclick=()=>{
    const target=index===comparison.bestIndex ? comparison.suggestedIndex : comparison.bestIndex;
    choose(target);
    const list=get('list'), button=list.querySelector('[aria-pressed=true]');
    if (button) list.scrollTop+=button.getBoundingClientRect().top-list.getBoundingClientRect().top-1;
  };
  function update(i) {
    index=i;
    for (const id of ['layers','match','comparisonFiles','fitHelp']) get(id).hidden=!comparison;
    get('hydrogens').parentElement.hidden=Boolean(comparison);
    if (!comparison) {
      get('rmsd').textContent='';
      delete get('rmsd').dataset.value;
      return;
    }
    const {bestIndex,suggestedIndex,fits,heavyAtoms}=comparison;
    const generated=model.source==='generated';
    get('movingName').textContent=generated?'Prediction':'Model';
    get('overlaySdf').hidden=!generated;
    get('rmsd').textContent=fits[i].rmsd.toFixed(3)+' Å';
    get('rmsd').dataset.value=fits[i].rmsd;
    const best=i===bestIndex, jump=get('jump');
    const next=best ? suggestedIndex : bestIndex;
    jump.hidden=next===i;
    jump.textContent=(best?'Suggested':'Closest')+' · '+fits[next].rmsd.toFixed(3)+' Å';
    get('fitDetail').textContent=heavyAtoms+' heavy atoms'+(generated?' · Shape '+(i+1)+
      (best?' · Closest match':i===suggestedIndex?' · Suggested':''):'')+' · Lower is closer';
    get('fitNote').hidden=!comparison.warnings.length;
    get('fitNote').textContent=comparison.warnings.join(' ');
  }
  return {reset,load,remove,update,get result(){return comparison;},get reference(){return reference;}};
}
