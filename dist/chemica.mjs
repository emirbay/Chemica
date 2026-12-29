var X=[["all","All solvents"],["CDCl3","CDCl\u2083","Chloroform-D1 (CDCl3)"],["DMSO-d6","DMSO-d\u2086","Dimethylsulphoxide-D6 (DMSO-D6, C2D6SO)"],["D2O","D\u2082O","Deuteriumoxide (D2O)"],["CD3OD","CD\u2083OD","Methanol-D4 (CD3OD)"],["acetone-d6","Acetone-d\u2086","Acetone-D6 ((CD3)2CO)"],["CCl4","CCl\u2084","TETRACHLORO-METHANE (CCl4)"]];function re(e){if(!X.some(([n])=>n===e))throw new RangeError("Unsupported \xB9H solvent. Choose a listed solvent or all.");return e}var me=`
:host{display:block;color:#142f40;background:#fff;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums;--blue:#1754bb;--low:#526978;--line:#dce5eb;container-type:inline-size}
*{box-sizing:border-box}
[hidden]{display:none!important}
h2,h3,p{margin:0}
h2{font-size:21px;letter-spacing:-.45px;line-height:1.3}
h3{font-size:14px;font-weight:620}
a,button,summary{color:var(--blue);cursor:pointer}
button{font:inherit;font-weight:550;background:white;padding:5px 9px;border:1px solid var(--line);border-radius:6px}
button:hover{background:#eff6ff}
button:disabled{cursor:default;color:#8899a4;background:#fff}
:focus-visible{outline:3px solid #8abbff;outline-offset:-2px}
section,.foot,#status{padding:16px 18px}
#nucleus{display:flex;gap:3px;margin:14px 18px 0;padding:3px;background:#eff3f8;border-radius:9px}
#nucleus label{flex:1;position:relative;cursor:pointer;text-align:center}
#nucleus input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
#nucleus span{display:block;padding:6px 5px;border-radius:7px;font-size:14px;font-weight:600;color:var(--low)}
#nucleus input:checked+span{color:var(--blue);background:#fff;box-shadow:0 1px 4px #18385426}
#nucleus input:focus-visible+span{outline:2px solid var(--blue)}
#conditions{margin:12px 18px 0;font-size:13px;font-weight:550}
#solvent{font:inherit;font-weight:500;border:1px solid #cddae4;border-radius:6px;color:inherit;background:white;padding:6px 9px;min-width:140px;cursor:pointer}
#solvent-summary{color:#28598f}
.solvent-used,.correction,.limited{grid-column:1/-1;font-size:11.5px;color:var(--low);text-align:left}
.limited{font-weight:500;color:#8d530c}
#status{min-height:180px;color:var(--low);line-height:1.6}
#retry{display:block;margin-top:12px}
.spread,.tools,.heading,.key,.type{display:flex;align-items:center;gap:7px}
.heading,.spread{flex-wrap:wrap}
.spread{justify-content:space-between}
.heading{gap:10px}
.tag{padding:3px 8px;font-size:11.5px;border-radius:5px;color:#006452;background:#e4f6ef;font-weight:600}
.sub,#tip,.foot{font-size:12.5px;color:var(--low)}
.sub{margin-top:4px}
#save{font-size:12px}
#tools{margin:16px 0 0;font-size:12px;color:var(--low)}
.tools{gap:4px}
.tools button{min-width:27px;height:27px;padding:0 7px}
#in,#out{font-size:17px;font-weight:400}
#plot{display:block;width:100%;height:187px;touch-action:pan-y;user-select:none;cursor:crosshair}
#plot text{font:11px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
#plot .line{cursor:pointer}
#plot .line:hover{stroke-width:3px}
#legend{display:flex;gap:10px 18px;align-items:center;justify-content:center;font-size:12px;margin:3px 0 10px}
i{display:inline-block;height:9px;width:9px;border-radius:50%;background:var(--tint);flex-shrink:0}
#tip{margin-top:10px}
#notice,#reference{font-size:12.5px;margin-top:11px;background:#fff7e8;padding:9px 11px;border-radius:7px;color:#804608}
#reference{background:#eff5fb;color:#223f53}
#notice p+p,#sample{margin-top:4px}
#sample{white-space:pre-line}
#support{padding:8px 18px 7px;font-size:12px}
.assignments,.foot{border-top:1px solid var(--line)}
.assignments{padding:13px 0 4px}
.assignments>.spread{padding:0 18px 10px}
#reset{border:0;padding:3px 5px;font-size:12px}
.grid{display:grid;grid-template-columns:1fr .87fr minmax(0,1.15fr) .72fr 78px .86fr .80fr;align-items:center;gap:6px;width:100%;text-align:left;border:0;border-radius:0;font-size:13px;font-weight:400;color:inherit;padding:8px 18px}
.head{font-size:11.5px;color:var(--low);background:#f4f7fa;font-weight:550}
.grid>:nth-child(4),.grid>:nth-child(5){text-align:center}
.stats{display:contents}
.stats>span{text-align:right}
.stats>span>span{display:none}
.level{font-weight:550}
.rating{justify-self:center;font-size:11.5px;font-weight:600;border-radius:5px;line-height:1.55;padding:1px 7px}
.rating.high{background:#dcf6ec;color:#005d48}
.rating.medium{background:#e7efff;color:#164a9c}
.rating.low{background:#fff0d7;color:#804608}
.rating.missing{background:#eff2f5;color:#4e6470;padding-inline:4px}
.grid>:nth-child(3){overflow-wrap:anywhere}
#rows{max-height:352px;overflow-y:auto}
#rows .grid{border-bottom:1px solid #eef2f6;min-height:35px}
#rows .grid:last-child{border-bottom:0}
#rows .grid[aria-pressed=true]{background:#e8f2ff;box-shadow:inset 3px 0 var(--blue)}
#rows .grid:hover{background:#eef6ff}
#rows strong{color:var(--blue);font-weight:620}
.foot{padding-top:12px;padding-bottom:13px;font-size:12px;line-height:1.5}
summary{font-weight:550;font-size:13px}
.foot p{margin-top:7px}
.foot a{text-decoration:underline;text-underline-offset:2px}
.proton .grid{grid-template-columns:1fr .88fr minmax(0,1fr) .81fr .75fr 78px .72fr .78fr;gap:5px}
.proton .count{text-align:center;font-weight:600}
.proton #legend{flex-wrap:wrap}
.proton .pair{display:block;font-size:10px;color:#694396;font-weight:550}
.proton .unresolved{display:block;font-size:10px;color:#8d530c;font-weight:500}
.proton #rows button[data-status="exchangeable"] .rating{background:#f1eef9;color:#60468a}
@container (max-width:535px){
  .proton .grid{grid-template-columns:.98fr .93fr minmax(0,1fr) .82fr .76fr 74px}
  .proton .head .stats{display:none}
  .proton .stats{grid-column:1/-1;display:flex;gap:14px;color:var(--low);font-size:11.5px}
  .proton .stats>span>span{display:inline}
  .proton .rating.missing+.stats{display:none}
}
@container (max-width:440px){
  .grid{grid-template-columns:1fr .82fr minmax(0,1.2fr) .76fr 72px;gap:4px}
  .head .stats{display:none}
  .stats{grid-column:1/-1;display:flex;gap:14px;color:var(--low);font-size:11.5px}
  .stats>span>span{display:inline}
  .rating.missing+.stats{display:none}
}
@container (max-width:390px){
  #support{padding-inline:11px}
  #conditions{margin:10px 11px 0}
  #nucleus{margin:10px 11px 0}
  .proton .grid{grid-template-columns:1fr 1fr minmax(0,.95fr) 36px 32px 65px;gap:3px;font-size:11.5px}
  .proton .rating{font-size:10.5px;padding-inline:4px}
  .proton .grid .type i{display:none}
  .proton .head{font-size:10.5px}
  section,.foot,#status{padding:13px 11px}
  h2{font-size:19px}
  .grid{font-size:12px;gap:5px;padding:8px 11px}
  .head{font-size:11px}
  .assignments{padding:12px 0 3px}
  .assignments>.spread{padding:0 11px 9px}
  .type{gap:4px}
  #plot text{font-size:10px}
}
`;var ae={C:["C","#255bcd"],CH:["CH","#007c73"],CH2:["CH\u2082","#804cb1"],CH3:["CH\u2083","#c05222"],CH4:["CH\u2084","#8b3c70"]},B=(e,n)=>e+" "+n+(e===1?"":"s"),Z=e=>e==="all"?"Pooled":X.find(([n])=>n===e)[1],Le=`
<style>${me}</style>
<div id="nucleus" role="radiogroup" aria-label="NMR nucleus">
  <label><input id="nucleus-13c" name="nucleus" type="radio" value="13C"><span>\xB9\xB3C Carbon</span></label>
  <label><input id="nucleus-1h" name="nucleus" type="radio" value="1H"><span>\xB9H Proton</span></label>
</div>
<label id="conditions" class="spread" hidden>Solvent<select id="solvent"></select></label>
<div id="status" role="status"><span id="message"></span><button id="retry" hidden>Try again</button></div>
<div id="results" hidden>
  <section>
    <div class="spread">
      <div class="heading"><h2 id="heading">\xB9\xB3C NMR</h2><span class="tag" id="badge">Predicted</span></div>
      <button id="save" title="Download carbon assignments">\u2193 CSV</button>
    </div>
    <p id="summary" class="sub"></p>
    <p id="solvent-summary" class="sub" hidden></p>
    <div id="spectrum">
      <div class="spread" id="tools">
        <span>Chemical shift \u03B4 (ppm)</span>
        <div class="tools">
          <button id="out" aria-label="Zoom out">\u2212</button><button id="in" aria-label="Zoom in">+</button>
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
    <div class="spread"><h3 id="assignment-title">Carbon assignments</h3><button id="reset" hidden>Clear selection</button></div>
    <div class="grid head">
      <span>\u03B4 (ppm)</span><span>Type</span><span>Atoms</span><span class="count" hidden>Count</span><span id="level-title" title="HOSE match level, 2 to 5">Level</span>
      <span>Confidence</span>
      <span class="stats"><span title="Number of matched shifts">Refs</span><span title="Standard deviation of reference shifts in ppm">SD</span></span>
    </div>
    <div id="rows"></div>
    <p id="support" class="sub">Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.</p>
  </section>
  <div class="foot">
    <details><summary>How to read these estimates</summary>
      <div id="proton-help" hidden>
        <p>Count gives the number of \xB9H nuclei in the drawing for this row. It includes equivalent atoms. Equivalent OH, NH and SH sites share a row. The sticks mark predicted shifts. They do not simulate measured areas, line shapes or splitting.</p>
        <p>Protons on the same carbon can be distinct. Rows with the same predicted shift share a stick. OH, NH and SH positions can exchange in solution and have no assigned shift here.</p>
        <p>A pair shows two shift estimates with no assignment to a specific hydrogen. Tied rows share a shift when fewer than three structures support a separation.</p>
        <p>Selecting a solvent uses its median when at least three structures match the same environment. Pooled estimates combine all available data, including unknown solvents. For a pair, the midpoint and separation are checked independently.</p>
        <p>Levels 5 and 4 use HOSE codes and local bond patterns. Level 3 uses the parent carbon and neighboring atoms. Refs counts distinct training structures. SD is the spread of their shifts in ppm.</p>
        <p>Aromatic C\u2013H rows can include a correction from a regression fitted to ring and substituent patterns across solvents. Refs and SD describe the reference shift before correction. CSV includes both values.</p>
        <p>High needs a level 5 match with at least three structures, SD up to 0.25 ppm and specified stereochemistry. Unordered pairs reach at most Medium. Level 3, a single structure, unresolved shifts or SD above 0.45 ppm give Low. Other matches are Medium.</p>
      </div>
      <div id="carbon-help">
      <p>Each row groups equivalent carbons. Different groups can share a predicted shift. All sticks have equal height. Peak intensities and splitting are outside this model.</p>
      <p>HOSE codes describe each carbon\u2019s bonded surroundings. Chemica starts with the median shift from the most specific matching environment. Refs counts observations. SD is their spread in ppm, available for two or more observations. It does not measure prediction accuracy.</p>
      <p><b>Level</b> ranges from 2 to 5. Level 1 is the carbon itself. Level 2 includes its immediate neighbors, and level 5 extends four bonds. \u201CWhole molecule\u201D means the matched fragment contains every heavy atom in this drawing. It does not identify which compounds supplied the observations.</p>
      <p>At levels 2 and 3 Chemica can refine partial matches by checking hydrogen counts, bonding, charge and ring size at the edge of the fragment. This requires at least three distinct reference structures.</p>
      <p><b>Ridge correction</b> shows how much a regression model changed the reference median using the surrounding bonds and rings. It applies to some partial matches at levels 2\u20134 on uncharged structures. Level, Refs, SD and confidence describe the HOSE match.</p>
      <p><b>Low</b> includes all matches with SD above 5 ppm and partial level 2 matches. Partial level 3 matches are Low unless at least 10 observations have SD up to 2 ppm.</p>
      <p><b>High</b> requires SD up to 2 ppm and at least 3 observations at level 5 or 10 at level 4. For whole molecules it requires support from at least three structures, estimated from equivalent carbons if needed. Charged drawings and ambiguous relative stereochemistry are capped at Medium.</p>
      <p>Other matches are <b>Medium</b>. Small reference sets can have unknown spread. These ratings describe average performance across groups of matches.</p>
      </div>
      <p><b>Limited reference data</b> means only one observation supports the shift. There is no measured spread. Confidence rules differ between \xB9H and \xB9\xB3C.</p>
      <p>Predictions use the structure as drawn, independently of the pH slider.</p>
      <p><a id="data" download>Download the reference index</a> \xB7 JSON, gzip</p>
    </details>
    <p>Contains data from <a href="https://nmrshiftdb.nmr.uni-koeln.de/portal" target="_blank" rel="noopener noreferrer">nmrshiftdb2</a> under the <a id="license" target="_blank" rel="noopener noreferrer">nmrshiftdb2 Database License</a>.</p>
  </div>
</div>`;function _(e,n="span"){let a=document.createElement(n);return a.textContent=e,a}function ge(e){let[n,a]=ae[e]||[e.replace(/[2-4]/g,i=>"\u2080\u2081\u2082\u2083\u2084"[i]),"#607485"],p=_(n);return p.className="type",p.style.setProperty("--tint",a),p.prepend(document.createElement("i")),p}function xe(e){return e?e[0].toUpperCase()+e.slice(1):"No match"}function Fe(e,n,a){let p=[["group_id","parent_atom_ids","hydrogen_atom_ids","group_type","expected_h","status","exchangeable","unresolved","predicted_ppm","hose_level","observations","reference_structures","reference_sd_ppm","refined","confidence","deuterium_present","tritium_present","ambiguous_stereo","source","license","requested_solvent","solvent_used","unordered_pair","pair_gap_ppm","pair_structures","pair_level","pair_solvent","aromatic_reference_ppm","aromatic_correction_ppm","oxygen_environment","limited_reference"]];for(let i of e)p.push([i.id,i.atoms.join(" "),i.hydrogens.join(" "),i.type,i.count,i.status,i.exchangeable,i.unresolved,i.ppm,i.level,i.observations,i.structures,i.std,i.refined,i.confidence,a.deuterated,a.tritiated,a.ambiguousStereo,a.source,n,a.solvent,i.solventUsed,!!i.unordered,i.pairGap,i.pairStructures,i.pairLevel,i.pairSolvent,i.referencePpm,i.aromaticCorrection,i.oxygenEnvironment,i.observations==null?"":i.observations===1]);be(p,"chemica-1h.csv")}function Ae(e,n,a){if(a.nucleus==="1H")return Fe(e,n,a);let p=[["atom_ids","carbon_type","predicted_ppm","hose_level","whole_molecule","observations","reference_sd_ppm","source","license","confidence","formal_charges_present","deuterium_as_hydrogen","refined","reference_structures","experimental_ppm","experimental_source","limited_reference","reference_ppm","ridge_correction_ppm","ridge_family"]];for(let i of e)p.push([i.atoms.join(" "),i.type,i.ppm,i.level,i.saturated??"",i.observations,i.std,"nmrshiftdb2",n,i.confidence,a.hasFormalCharge,a.deuterated,i.refined??"",i.structures,i.experimentalPpm,i.experimentalPpm==null?"":a.reference.url,i.observations==null?"":i.observations===1,i.referencePpm??i.ppm,i.ridgeCorrection,i.ridgeFamily]);be(p,"chemica-13c.csv")}function be(e,n){let a=document.createElement("a");a.download=n,a.href=URL.createObjectURL(new Blob([e.map(p=>p.join(",")).join(`
`)+`
`],{type:"text/csv"})),a.click(),setTimeout(()=>URL.revokeObjectURL(a.href),2e3)}var I=19;function je(e,n,a,p,i,o){let s=Math.max(180,e.clientWidth),y=i-p,M=m=>I+(s-2*I)*(i-m)/y,S=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,25,50,100,200,500].find(m=>m*(s-2*I)/y>=35)||1e3,r=n.filter(m=>m.ppm>=p&&m.ppm<=i);e.setAttribute("viewBox",`0 0 ${s} 187`);let f="";for(let m=Math.ceil(p/S);m<=Math.floor(i/S);m++){let k=+(m*S).toFixed(2),C=M(k);f+=`<path d="M${C} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${C}" y="174" fill="#526978" text-anchor="middle">${k}</text>`}f+=`<path d="M${I} 155H${s-I}" stroke="#8297a4"/>`;let x=[[],[]],b=new Set;for(let m of r.sort((k,C)=>Number(a(C))-Number(a(k)))){if(o&&b.has(m.ppm))continue;b.add(m.ppm);let k=M(m.ppm),C=ae[m.type]?.[1]||"#607485",c=o?n.filter(l=>l.ppm===m.ppm).reduce((l,h)=>l+h.count,0):0,t=x.findIndex(l=>l.every(h=>Math.abs(h-k)>36));t>=0&&(x[t].push(k),f+=`<text x="${k}" y="${t?31:15}" fill="${C}" text-anchor="middle">${m.ppm.toFixed(o?2:1)}</text>`),a(m)&&(f+=`<rect x="${k-5}" y="37" width="10" height="118" fill="${C}" opacity=".13"/>`),f+=`<path class="line" d="M${k} 43V155" stroke="${C}" stroke-width="${a(m)?3.5:2}" stroke-linecap="round"><title>${m.ppm.toFixed(2)} ppm \xB7 ${o?c+"H \xB7 ":""}${o?"Environment":"HOSE"} level ${m.level}${m.saturated?" (whole molecule)":""} \xB7 ${xe(m.confidence)} confidence \xB7 ${m.atoms.join(", ")}</title></path>`}e.innerHTML=f+'<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>'}function ve(e,n,a,{nucleus:p="13C",solvent:i="all"}={}){if(p!=="13C"&&p!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");let o,s,y=re(i),M=document.createElement("div"),S=M.attachShadow({mode:"open"});S.innerHTML=Le,e.append(M);let r=d=>S.getElementById(d),f=r("plot"),x=n.iframe?.src||a||document.baseURI;r("license").href=new URL("nmr/LICENSE-nmrshiftdb2.txt",x);for(let[d,w]of X)r("solvent").add(new Option(w,d));r("solvent").value=y;function b(d){c||d===y||(y=re(d),r("solvent").value=y,s&&q())}r("solvent").onchange=d=>b(d.target.value);function m(d){if(d!=="13C"&&d!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");if(c||o===d)return;o=d,s=d==="1H";let w=s?"Proton":"Carbon";r(s?"nucleus-1h":"nucleus-13c").checked=!0,r("heading").textContent=s?"\xB9H NMR":"\xB9\xB3C NMR",r("save").title="Download "+w.toLowerCase()+" assignments",r("assignment-title").textContent=w+" assignments",r("results").classList.toggle("proton",s),S.querySelector(".head .count").hidden=!s,r("level-title").title=s?"Environment match level, 3 to 5":"HOSE match level, 2 to 5",r("conditions").hidden=!s,r("proton-help").hidden=!s,r("carbon-help").hidden=s,r("data").href=new URL(s?"nmr/1h.json.gz":"nmr/13c.json.gz",x),f.setAttribute("aria-label","Predicted "+w.toLowerCase()+" spectrum with decreasing ppm from left to right"),r("tip").textContent=s?"Select a stick or row to locate its atoms. Drag to zoom. Counts come from the drawing.":"Choose a peak or row to select its atoms. Drag across the spectrum to zoom.",r("support").textContent=s?"Expected \xB9H counts include equivalent sites. Confidence reflects reference support. Splitting is not simulated.":"Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.",q()}r("nucleus").onchange=d=>m(d.target.value);let k,C=0,c=!1,t=[],l=[],h=new Set,g,R,z,H,v,N=d=>d.atoms.some(w=>h.has(w))||!!d.hydrogens?.some(w=>h.has(w));function $(){!l.length||!f.clientWidth||(r("full").disabled=r("out").disabled=z===g&&H===R,r("in").disabled=H-z<=(s?.100001:1),je(f,l,N,z,H,s))}function O(d,w){w=Math.min(R-g,Math.max(s?.1:1,w)),z=Math.max(g,Math.min(R-w,d-w/2)),H=z+w,$()}function T(d){let w=l.find(P=>N(P)&&P.ppm>=z&&P.ppm<=H);O(w?.ppm??(z+H)/2,(H-z)*d)}r("in").onclick=()=>T(.5),r("out").onclick=()=>T(2),r("full").onclick=()=>O((g+R)/2,R-g);let W=d=>Math.min(f.clientWidth-I,Math.max(I,d.clientX-f.getBoundingClientRect().left)),L=d=>H-(d-I)/(f.clientWidth-2*I)*(H-z);f.onpointerdown=d=>{!d.isPrimary||d.button!==0||(f.setPointerCapture(d.pointerId),v=W(d))},f.onpointermove=d=>{if(v==null||!d.isPrimary)return;let w=W(d);r("brush").setAttribute("x",Math.min(v,w)),r("brush").setAttribute("width",Math.abs(v-w))},f.onpointercancel=()=>{v=null,$()},f.onpointerup=d=>{if(v==null||!d.isPrimary)return;let w=v,P=W(d);if(v=null,Math.abs(w-P)>6)return O((L(w)+L(P))/2,Math.abs(L(w)-L(P)));$();let F=l.filter(A=>A.ppm>=z&&A.ppm<=H).sort((A,J)=>Math.abs(A.ppm-L(P))-Math.abs(J.ppm-L(P)))[0];F&&Math.abs(F.ppm-L(P))<=Math.abs(L(14)-L(0))&&te([...new Set(l.filter(A=>A.ppm===F.ppm).flatMap(A=>A.atoms))])};async function G(){if(c)return;let d=C,w=await n.getSelection();if(c||d!==C)return;h=new Set(String(w?.atoms||"").split(",").filter(Boolean).map(Number)),Array.from(r("rows").children).forEach((F,A)=>F.setAttribute("aria-pressed",String(N(t[A])))),r("reset").hidden=!t.some(N);let P=l.find(N);P&&(P.ppm<z||P.ppm>H)?O(P.ppm,H-z):$()}async function te(d){await n.setSelection({atoms:d}),c||await G()}r("reset").onclick=()=>te([]);function ne(d,w=!1){v=null,t=l=[],r("rows").replaceChildren(),f.replaceChildren(),r("save").onclick=null,r("message").textContent=d,r("retry").hidden=!w,r("results").hidden=!0,r("status").hidden=!1}function Oe(d){if(!d)return ne("Draw or import a molecule to predict its "+(s?"\xB9H":"\xB9\xB3C")+" spectrum.");l=d.signals,t=[...l,...d.unmatched,...d.exchangeable||[]];let w=d.unmatched.reduce((u,E)=>u+E.atoms.length,0),{warnings:P,reference:F}=d;r("save").onclick=()=>Ae(t,"https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt",d),r("status").hidden=!0,r("results").hidden=!1,r("spectrum").hidden=!l.length;let A=s?null:w?d.carbonCount-w+" of "+B(d.carbonCount,"carbon")+" matched":B(d.carbonCount,"carbon"),J=d.exchangeable?.reduce((u,E)=>u+E.count,0);r("summary").textContent=s?[B(d.protonCount,"proton"),B(l.length,"assignment"),J&&J+" exchangeable",w&&B(d.unmatched.length,"unmatched group")].filter(Boolean).join(" \xB7 "):A+" \xB7 "+B(l.length,"assignment")+(d.method==="HOSE+ridge"?" \xB7 HOSE + ridge":" \xB7 HOSE");let oe=s&&y!=="all"&&l.length>0;if(r("solvent-summary").hidden=!oe,oe&&(r("solvent-summary").textContent=d.solventMatches+" of "+l.length+" shifts use "+Z(y)+" references \xB7 "+(l.length-d.solventMatches)+" pooled"+(l.some(u=>u.unordered)?". For pairs this counts the midpoint. Each row lists the gap source.":"")),r("badge").hidden=!l.length,r("notice").hidden=!P.length,r("notice").replaceChildren(...P.map(u=>_(u,"p"))),r("reference").hidden=!F,F){let E=t.filter(U=>U.experimentalPpm!=null).sort((U,K)=>K.experimentalPpm-U.experimentalPpm).map(U=>(U.atoms.length===1?"Atom ":"Atoms ")+U.atoms.join(", ")+" \xB7 "+U.experimentalPpm+" ppm");r("sample").textContent=[F.sample+" in "+F.solvent,...E].join(`
`),r("source").href=F.url,r("source").textContent=F.citation+" \u2197"}r("support").hidden=!l.length;let Ne=[...new Set([...Object.keys(ae),...l.map(u=>u.type)])];return r("legend").replaceChildren(...Ne.filter(u=>l.some(E=>E.type===u)).map(ge)),r("rows").replaceChildren(...t.map(u=>{let E=document.createElement("button");E.className="grid",E.title=u.level?(s?"Environment level ":"HOSE level ")+u.level+(u.saturated?", covering the whole molecule":"")+(u.refined?", refined using "+u.structures+" structures":"")+" \xB7 Select "+B(u.atoms.length,"atom"):"No matching environment",s&&(E.dataset.group=u.id,E.dataset.status=u.status,u.unordered&&(E.title+=" \xB7 Unordered pair, separation "+u.pairGap+" ppm from "+u.pairStructures+" structures"),u.exchangeable&&(E.title="Exchangeable proton. Shift omitted."),u.unresolved&&(E.title+=" \xB7 Coincident proton estimates"));let U=_(u.exchangeable?"Exchange":xe(u.confidence));U.className="rating "+(u.confidence||"missing");let K=document.createElement("span");K.className="stats";let pe=_(u.observations??"\u2014"),ue=_(u.std?.toFixed(2)??"\u2014");pe.prepend(_("Refs ")),ue.prepend(_("SD ")),K.append(pe,ue);let he=_(u.level??"\u2014");if(he.className="level",E.append(_(u.ppm?.toFixed(2)??"\u2014","strong"),ge(u.type),_(u.atoms.join(", "))),s){let j=_(u.count+"H");j.className="count",E.append(j)}if(E.append(he,U,K),u.unresolved||u.unordered){let j=_(u.unresolved?"Tied":"Pair");j.className=u.unresolved?"unresolved":"pair",E.firstChild.append(j)}if(oe&&u.solventUsed){let j=u.unordered?"Midpoint \xB7 "+Z(u.solventUsed)+"   /   Gap \xB7 "+Z(u.pairSolvent):Z(u.solventUsed),V=_(j);V.className="solvent-used",E.append(V)}let ie=u.ridgeCorrection??u.aromaticCorrection;if(ie!=null){let j=ie<0?"\u2212":"+",V=s?"Aromatic":"Ridge",fe=_(V+" correction "+j+Math.abs(ie).toFixed(s?3:2)+" ppm");fe.className="correction",E.append(fe),E.title+=" \xB7 Reference median "+u.referencePpm+" ppm before "+V.toLowerCase()+" correction"}if(u.observations===1){let j=_("Limited reference data \xB7 1 observation");j.className="limited",E.append(j),E.title+=" \xB7 Single observation. Spread unavailable."}return E.onclick=()=>te(u.atoms),E})),R=H=s?Math.max(12,Math.ceil((l[0]?.ppm||0)+.5)):Math.max(220,Math.ceil((l[0]?.ppm||0)/10)*10),g=z=s?Math.min(0,Math.floor((l.at(-1)?.ppm||0)-.2)):Math.min(0,Math.floor((l.at(-1)?.ppm||0)/10)*10),$(),G()}function q(){if(c)return;let d=++C;clearTimeout(k),ne(s?"Preparing \xB9H prediction\u2026":"Preparing \xB9\xB3C prediction\u2026"),k=setTimeout(async()=>{try{let w=await n.predictNMR(s?{nucleus:o,solvent:y}:{nucleus:o});!c&&d===C&&await Oe(w)}catch(w){!c&&d===C&&ne(w.message,!0)}},160)}r("retry").onclick=q;let le=new ResizeObserver($);return le.observe(f),n.on("selectionchange",G),n.on("molchange",q),m(p),{getNucleus:()=>o,setNucleus:m,getSolvent:()=>y,setSolvent:b,refresh:q,destroy(){c=!0,clearTimeout(k),n.off("molchange",q),n.off("selectionchange",G),le.disconnect(),M.remove()}}}function we(e,n){if(typeof n!="number"||!Number.isFinite(n)||n<0||n>14)throw new RangeError("pH must be a number from 0 to 14.");let a=e.forms.map(x=>x.steps*n-x.offset),p=Math.max(...a),i=p+Math.log10(a.reduce((x,b)=>x+10**(b-p),0)),o={},s=e.sites.map(()=>0),y=0,M=null,S=a.map((x,b)=>{let{charge:m,protonated:k,unionized:C}=e.forms[b],c=10**(x-i);return o[m]=(o[m]||0)+c,y+=m*c,C&&e.logP!==null&&(M=e.logP+x-i),k.forEach((t,l)=>{s[l]+=c*t}),c}),r=M===null?null:10**(M-e.logP),f=r!==null&&r<.01?"Less than 1% is uncharged. Predicted logD can be much too low because the model ignores partitioning of charged forms.":null;return{pH:n,neutralFraction:r,logDWarning:f,fractions:S,chargeFractions:o,siteFractions:s,meanCharge:y,logD:M,dominant:a.indexOf(p)}}var ye=`
:host {display:block;min-width:0;color:#152e38;background:white;--blue:#1854c3;--sea:#00756c;--soft:#576c79;--line:#dce5e9;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
[hidden]{display:none!important}
h2,h3,p{margin:0}
h2{overflow-wrap:anywhere;font-size:23px;letter-spacing:-.55px;line-height:1.22}
h3{font-size:14px;font-weight:650}
button,input{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0}
button:disabled{cursor:default}
a,summary{color:var(--blue)}
:focus-visible{outline:3px solid #729ff7;outline-offset:3px}
section,.blank,.footer{padding:17px 22px}
section+section,.footer{border-top:1px solid var(--line)}
.blank{min-height:160px;color:var(--soft)}
.row,.spread,.tools,.legend{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.spread{justify-content:space-between}
.badge{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;line-height:1.4;padding:4px 9px;color:#006452;background:#e1f5ec;border-radius:16px;font-weight:600}
.badge.estimate{background:#fff1d6;color:#86510f}
.badge.estimate:before{content:"";width:6px;height:6px;background:currentColor;border-radius:100%}
.sites{display:grid;gap:6px;margin-top:12px}
.site{display:flex;align-items:center;justify-content:space-between;gap:10px}
.focus{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;text-align:left;font-weight:550}
.focus:hover{color:var(--blue);text-decoration:underline}
.atom{font-size:12px;color:var(--soft);font-weight:400}
.pka,.preset,.csv{padding:4px 9px;border-radius:6px;background:#f0f5ff;color:#174eac;font-size:12px;font-weight:600;white-space:nowrap}
.pka:hover,.preset:hover,.csv:hover{background:#deeaff}
.pka:disabled{color:var(--soft);background:#edf1f5}
#confidence{display:flex;flex-wrap:wrap;gap:3px 9px;align-items:baseline;margin-top:10px;font-size:12px;color:var(--soft)}
#confidence strong{font-weight:600;color:#455a70}
#confidence .high{color:#006452}
#confidence .medium{color:#1854a7}
#confidence .low{color:#983e10}
.msg{color:#82500e;font-size:12.5px;margin:8px 0}
.tools{gap:6px}
.field{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:620}
#value{width:87px;padding:4px 5px;border:1px solid #c4d4e3;border-radius:7px;text-align:center;color:#174eac;font-size:17px;background:white}
.preset{background:#f2f5f7;color:#324e60;padding:5px 9px}
#ph{width:100%;height:20px;appearance:none;background:none;margin:13px 0 0;cursor:pointer;display:block;accent-color:var(--blue)}
#ph::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:linear-gradient(to right,#ed996f 0%,#d8b264 26%,#52b5a5 50%,#6c9ce8 75%,#7167bd 100%)}
#ph::-webkit-slider-thumb{appearance:none;background:white;border:3px solid #1b4c93;width:18px;height:18px;border-radius:50%;box-shadow:0 1px 4px #24497b42;margin-top:-6px}
#ph::-moz-range-track{height:6px;border-radius:6px;background:linear-gradient(to right,#ed996f,#52b5a5,#7167bd)}
#ph::-moz-range-thumb{border:3px solid #1b4c93;background:white;border-radius:50%;height:13px;width:13px}
.scale{display:flex;justify-content:space-between;font-size:11px;color:var(--soft);padding:1px 3px 0}
.metrics{margin:12px 0 0;display:grid;grid-template-columns:1.1fr 1fr .9fr;border:1px solid var(--line);border-radius:9px;background:#f8fbfc;padding:11px 0}
.metrics div{padding:0 12px;min-width:0}
.metrics div+div{border-left:1px solid var(--line)}
dt{color:var(--soft);font-size:12px}
dd{margin:2px 0 0;font-size:21px;font-weight:620;line-height:1.2;letter-spacing:-.4px}
#mean{color:var(--sea)}
.tabs{display:flex;background:#edf2f5;padding:3px;border-radius:7px;gap:2px}
.tabs button{border-radius:5px;font-size:12.5px;font-weight:500;padding:5px 10px;color:#506575}
.tabs button[aria-pressed=true]{background:white;box-shadow:0 1px 4px #112f491f;color:#16386b;font-weight:600}
.tabs button:disabled{opacity:.52}
.csv{background:transparent;padding:5px}
#plot{width:100%;height:178px;display:block;margin-top:7px;cursor:crosshair;touch-action:pan-y}
.legend{margin-top:5px;gap:6px 17px}
.legend span{display:flex;align-items:center;gap:6px;font-size:12px;color:#425866}
.dot{width:9px;height:9px;border-radius:50%;background:var(--color);flex-shrink:0}
.legend strong{font-weight:620;color:#122f3b}
#forms{display:flex;gap:9px;overflow:auto;padding:2px 1px 6px;margin:10px -1px -6px}
.form{flex:1 0 115px;min-width:0;border:1px solid var(--line);border-radius:9px;padding:8px 10px;display:flex;flex-direction:column;gap:4px}
.form.top{border-color:var(--color);box-shadow:inset 0 0 0 .5px var(--color)}
.form .row{font-size:12px;gap:5px;color:#3d5666}
.form strong{font-weight:620;font-size:14px}
.form img{width:100%;height:78px;object-fit:contain;display:block;margin:3px auto}
.pair{color:#395262;font-size:12px;overflow-wrap:anywhere}
.bar{margin-top:auto;background:#e9eff4;border-radius:8px;overflow:hidden;height:4px}
.bar i{display:block;background:var(--color);height:100%}
#status{font-size:12px;color:var(--soft)}
.footer{color:var(--soft);font-size:12.5px}
.footer p{margin-top:7px}
.footer summary{cursor:pointer;font-weight:520}
.footer a{display:block;margin-top:7px;text-decoration:underline;text-underline-offset:2px}
@media(max-width:500px){section,.footer,.blank{padding:14px 15px}.metrics div{padding:0 8px}dd{font-size:18px}dt{font-size:11px}#plot{height:155px}.form{flex-basis:109px;padding:8px}.tabs button{padding:6px 8px}.preset{padding:6px 7px}.form img{height:70px}.atom{font-size:11px}#value{font-size:16px;width:79px}}
`;var Te=["#00796d","#215ccc","#ba5224","#7246b8","#9d3e72","#577814","#504da2"],ce=e=>Te[e===0?0:e<0?2*-e-1:2*e]||"hsl("+e*137%360+" 65% 38%)",Ue=e=>e>0?"+"+e:String(e).replace("-","\u2212"),ke=e=>e>0&&e<1e-4?"<0.01%":e>.9999&&e<1?">99.99%":+(100*e).toFixed(2)+"%",Y=e=>e==null?"\u2014":(Math.abs(e)<.005?0:e).toFixed(2).replace("-","\u2212"),se=e=>e===0?"Net 0":"Net "+Ue(e),Ie=`
<style>${ye}</style>
<div id="empty" role="status" class="blank">Reading the drawing\u2026</div>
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
      <button id="save" class="csv" title="Download all 141 pH points">\u2193 CSV</button>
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
      <p>Estimated logD = neutral Wildman\u2013Crippen logP + log\u2081\u2080(unionized fraction). The model ignores ionic partitioning, solvent effects and ion pairing. Values can be especially uncertain at high ionization.</p>
      <a id="citation" target="_blank" rel="noopener noreferrer"></a>
    </details>
  </div>
</div>`;function D(e,n,a){let p=document.createElement(e);return p.className=n,a!=null&&(p.textContent=a),p}function Q(e,n){e.hidden=!n,e.textContent=n||""}function Ce(e){let n=D("i","dot");return n.style.setProperty("--color",ce(e)),n}function Be(e,n,a,p,i){let o=Math.max(245,e.clientWidth),s=e.clientHeight||178,y=39,M=o-13,S=s-31,r=13,f=c=>y+c/14*(M-y),x=n.curve.map(c=>c.logD),b=p?Math.floor(Math.min(...x)):0,m=p?Math.max(b+1,Math.ceil(Math.max(...x))):1,k=c=>S-(c-b)/(m-b)*(S-r);e.setAttribute("viewBox",`0 0 ${o} ${s}`),e.setAttribute("aria-label",(p?"Predicted logD":"Fraction at each net charge")+" from pH 0 to 14");let C='<g font-size="11" fill="#526776">';for(let c=0;c<=4;c++){let t=b+c*(m-b)/4;C+=`<path d="M${y} ${k(t)} H${M}" stroke="#e2e9ed"/><text x="${y-6}" y="${k(t)+4}" text-anchor="end">${p?+t.toFixed(2):Math.round(t*100)+"%"}</text>`}for(let c=0;c<=14;c+=2)C+=`<text x="${f(c)}" y="${S+15}" text-anchor="middle">${c}</text>`;C+=`<text x="${f(7)}" y="${s-1}" text-anchor="middle">pH</text></g>`;for(let{pKa:c}of n.sites)c>=0&&c<=14&&(C+=`<path d="M${f(c)} ${r}V${S}" stroke="#a6b4be" stroke-dasharray="3 3"/>`);C+=`<path d="M${f(a.pH)} ${r}V${S}" stroke="#4c5c6c" stroke-width="1.3"/>`;for(let c of p?[0]:i){let t=g=>p?g.logD:g.chargeFractions[c],l=p?"#6442b8":ce(c),h=n.curve.map(g=>f(g.pH).toFixed(2)+","+k(t(g)).toFixed(2)).join(" ");C+=`<polyline fill="none" stroke="${l}" stroke-width="2.5" stroke-linejoin="round" points="${h}"/>
    <circle cx="${f(a.pH)}" cy="${k(t(a))}" r="4.5" fill="${l}" stroke="white" stroke-width="1.7"/>`}e.innerHTML=C}function We(e,n){let a=[["pH","mean_charge","predicted_logD",...n.map(o=>"fraction_charge_"+o)]];for(let o of e.curve)a.push([o.pH,o.meanCharge,o.logD??"",...n.map(s=>o.chargeFractions[s])]);let p=URL.createObjectURL(new Blob([a.map(o=>o.join(",")).join(`
`)+`
`],{type:"text/csv"})),i=document.createElement("a");i.href=p,i.download="chemica-ionization.csv",i.click(),setTimeout(()=>URL.revokeObjectURL(p),2e3)}function Se(e,n,{pH:a=7.4}={}){if(!Number.isFinite(a)||a<0||a>14)throw new RangeError("pH must be between 0 and 14.");a=+a.toFixed(3);let p=document.createElement("div"),i=p.attachShadow({mode:"open"});i.innerHTML=Ie,e.append(p);let o=t=>i.getElementById(t),s,y,M,S=!1,r=0,f=!1,x=t=>{s=null,o("view").hidden=!0,Q(o("empty"),t)},b=t=>{Number.isFinite(t)&&(a=Math.max(0,Math.min(14,+t.toFixed(3))),m())},m=()=>{if(!s)return;let t=we(s,a);o("ph").value=String(a),i.activeElement!==o("value")&&(o("value").value=Number.isInteger(a*100)?a.toFixed(2):+a.toFixed(3)),o("mean").textContent=Y(t.meanCharge),o("dist").textContent=Y(t.logD),Q(o("why"),t.logDWarning||s.issues.find(g=>g.includes("logD"))),o("part").textContent=Y(s.logP),o("logd").disabled=s.logP===null,o("logd").setAttribute("aria-pressed",String(S)),o("charges").setAttribute("aria-pressed",String(!S)),Be(o("plot"),s,t,S,y),o("legend").replaceChildren(...S?[D("span","","Predicted logD at pH "+a+" = "+Y(t.logD))]:y.map(g=>{let R=D("span","");return R.append(Ce(g),se(g),D("strong","",ke(t.chargeFractions[g]))),R}));let l=Math.max(...Object.values(t.chargeFractions)),h=y.filter(g=>l-t.chargeFractions[g]<1e-10);o("status").textContent=h.length>1?"Equal leading fractions":"Dominant \xB7 "+se(h[0]);for(let g of o("forms").children){let R=+g.dataset.index,z=t.fractions[R];g.classList.toggle("top",Math.abs(z-t.fractions[t.dominant])<1e-10),g.querySelector("strong").textContent=ke(z),g.querySelector(".bar i").style.width=100*z+"%"}},k=t=>{if(!t)return x("Draw or import a molecule to see its pH profile.");if(!t.current)return x(t.issues.join(" "));s=t;let{sites:l,issues:h,reference:g,forms:R}=t;t.logP===null&&(S=!1),y=Object.keys(t.current.chargeFractions).map(Number).sort((v,N)=>N-v),o("title").textContent=g?.name||"Drawn molecule",o("badge").textContent=g?"Reference pKa":"Estimated pKa",o("badge").classList.toggle("estimate",!g);let z=l[0].confidence,H=o("confidence");if(H.hidden=!!g,H.replaceChildren(),z){let{level:v,withinOne:N,total:$}=z,O=v[0].toUpperCase()+v.slice(1);H.append(D("strong",v,O+" confidence"),D("span","",`${N} of ${$} calibration estimates in this band were within 1 pKa unit.`))}else g||H.append(D("strong","","Confidence unavailable"),D("span","","This group or combination of sites has no calibrated rating."));Q(o("estimate"),!g&&h[0]),Q(o("steps"),h.filter(v=>v.startsWith("Stepwise")||v.startsWith("Only")).join(" ")),o("citation").hidden=!g,g?(o("citation").href=g.url,o("citation").textContent=g.citation+" \u2197"):(o("citation").removeAttribute("href"),o("citation").textContent=""),o("sites").replaceChildren(...l.map((v,N)=>{let $=D("div","site"),O=D("button","focus",v.group);O.append(D("span","atom",(v.type==="acid"?"Acid":"Base")+" \xB7 atom "+v.atom)),O.title="Select atom "+v.atom+" on the drawing",O.onclick=()=>n.setSelection({atoms:[v.atom]});let T=D("button","pka",((g||t.method==="stepwise")&&l.length>1?"pKa "+(N+1)+"  \xB7  ":"pKa ")+(g?"":"\u2248 ")+(g?String(v.pKa):v.pKa.toFixed(1)));return T.disabled=v.pKa<0||v.pKa>14,T.title=T.disabled?"Outside the pH range":"Move the pH slider to this pKa",T.onclick=()=>b(v.pKa),$.append(O,T),$})),o("forms").replaceChildren(...R.map((v,N)=>{let $=D("div","form");$.dataset.index=N,$.style.setProperty("--color",ce(v.charge));let O=D("div","spread"),T=D("span","row");if(T.append(Ce(v.charge),se(v.charge)),O.append(T,D("strong","")),$.append(O),v.image){let L=D("img","");L.alt="Representative structure at charge "+v.charge,L.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(v.image),$.append(L)}let W=D("div","bar");return W.append(D("i","")),$.append(D("span","pair",v.labels.join(" \xB7 ")),W),$})),o("empty").hidden=!0,o("view").hidden=!1,m()};function C(){let t=++r;clearTimeout(M),x("Reading the drawing\u2026"),M=setTimeout(async()=>{try{let l=await n.getIonization({pH:a,images:!0});t===r&&!f&&k(l)}catch(l){t===r&&!f&&x(l.message)}},110)}o("ph").oninput=t=>b(t.target.valueAsNumber),o("value").oninput=t=>{t.target.validity.valid&&b(t.target.valueAsNumber)},o("value").onblur=t=>{b(t.target.valueAsNumber),t.target.value=+a.toFixed(3)},o("value").onkeydown=t=>{t.key==="Enter"&&t.target.blur()};for(let t of i.querySelectorAll(".preset"))t.onclick=()=>b(+t.dataset.value);o("plot").onclick=t=>{let l=o("plot").getBoundingClientRect();b(Math.round(1400*(t.clientX-l.left-39)/(l.width-52))/100)},o("logd").onclick=()=>{S=!0,m()},o("charges").onclick=()=>{S=!1,m()},o("save").onclick=()=>We(s,y);let c=new ResizeObserver(m);return c.observe(o("plot")),n.on("molchange",C),C(),{setPH:b,getPH:()=>a,refresh:C,destroy(){f=!0,clearTimeout(M),n.off("molchange",C),c.disconnect(),p.remove()}}}function qe(){if(typeof document>"u")return null;if(document.currentScript?.src)return document.currentScript.src;if(import.meta.url)return import.meta.url;let e=/((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack||"");return e?e[1]:[...document.querySelectorAll("script[type=module][src]")].map(n=>n.src).find(n=>/\/chemica\.js([?#]|$)/.test(n))||null}var Me=qe(),Ee=Me?new URL(Me.replace(/[?#].*$/,"").replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/,""),document.baseURI).href:null,ze='Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.',De=6e4;function Ke(e,n,a){return ve(e,n,Ee,a)}var Ve=["importStructure","pasteStructure","exportStructure","getExportWarnings","validateStructure","predictNMR","getIonization","getPkaReferences","showIonization","getProperties","showProperties","propertiesShown","showShortcuts","getSupportedFormats","isEmpty","clear","getDisplaySettings","setDisplaySettings","getSelection","setSelection","setHighlight","clean2d","aromatize","dearomatize","setServices","setAutoChirality","addTemplate"];function He(e,n){if(typeof e!="string")return e;let a=document.getElementById(e.replace(/^#/,""));if(!a)throw new Error(`Chemica: no ${n} with id "${e}"`);return a}var Ge=new Set(["pasteStructure"]);function Je(e,n){let a=0,p=null,i=!1,o=null,s=new Map,y=new Map,M=[],S=[];window.addEventListener("message",c=>{if(c.source!==e.contentWindow||c.origin!==n||c.data?.chemica!==1)return;let t=c.data;if(t.callback)y.get(t.callback)?.(...t.args);else if(s.has(t.reply)){t.snapshot!==void 0&&(o=t.snapshot);let l=s.get(t.reply);s.delete(t.reply),t.error!==void 0?l.reject(new Error(t.error)):l.resolve(t.result)}});let r=c=>e.contentWindow.postMessage({chemica:1,...c},n),f=(c,t,l,h=!1)=>new Promise((g,R)=>{let z={id:a+=1,method:c,args:t,callback:l};s.set(z.id,{resolve:g,reject:R,message:z,own:h}),r(z)}),x=()=>p!==null&&e.contentWindow===p,b=[];e.addEventListener("load",async()=>{let c=e.contentWindow,t=()=>e.contentWindow!==c,l=[...s.values()];s.clear();try{if(await f("hello",[],void 0,!0),y.set("snapshot",h=>{o=h}),i){for(let h of M)h.method!=="setHighlight"&&await f(h.method,h.args,h.callback,!0);await f("restoreSnapshot",[o],void 0,!0);for(let h of M)h.method==="setHighlight"&&await f(h.method,h.args,h.callback,!0)}await f("keepSnapshot",[],"snapshot",!0)}catch(h){t()||b.forEach(g=>g(h));return}if(!t()){p=c,i=!0;for(let h of l)h.own||(Ge.has(h.message.method)?h.reject(new Error(`The editor was moved in the page while ${h.message.method} was running; please repeat it`)):(s.set(h.message.id,h),r(h.message)));S.splice(0).forEach(h=>h())}});let m=()=>new Promise((c,t)=>{x()?c():(S.push(c),b.push(t))}),k=(c,t)=>{let l=t===void 0?-1:M.findIndex(h=>h.key===t);l>=0&&M.splice(l,1),M.push({...c,key:t})};return{call:async(c,t=[],l)=>{if(i&&!e.isConnected)throw new Error("Chemica: the editor is not in the page");x()||await m();let h;l&&(h=`cb${a+=1}`,y.set(h,l));let g=await f(c,t,h);return c==="on"?k({method:c,args:t,callback:h},`on ${t[0]}`):c==="setHighlight"?k({method:c,args:t},c):["addButton","addTemplate","addMolImportListener","setDisplaySettings"].includes(c)&&k({method:c,args:t,callback:h}),g},up:m}}var ee=new Map;function Xe(e){return new URL(e).origin!==window.location.origin?null:(ee.has(e)||ee.set(e,fetch(`${e}editor.html`).then(async n=>n.ok&&(await n.text()).includes("chemica-root"),()=>!0).then(n=>{if(!n)throw ee.delete(e),new Error(`Chemica: the editor files were not found in ${e}. ${ze}`)})),ee.get(e))}async function de(e,n,a){let p=He(e,"element"),i=n?new URL(String(n).replace(/\/?$/,"/"),document.baseURI).href:Ee;if(!i)throw new Error(`Chemica: the editor files were not found. ${ze}`);await Xe(i);let o=document.createElement("iframe");o.title="Chemical structure editor",o.style.cssText="width:100%;height:100%;border:0;display:block",o.allow="clipboard-read; clipboard-write",a?.toolbars&&(o.dataset.toolbars=a.toolbars),a?.hiddenButtons&&(o.dataset.hiddenButtons=String(a.hiddenButtons));let{call:s,up:y}=Je(o,new URL(i).origin),M,S=y();o.src=new URL("editor.html",i).href,p.append(o);try{await Promise.race([S,new Promise((x,b)=>{M=setTimeout(()=>b(new Error(`Chemica: no answer from ${o.src}`)),De)})])}catch(x){throw o.remove(),x}finally{clearTimeout(M)}let r=Object.fromEntries(Ve.map(x=>[x,(...b)=>s(x,b)])),f=Object.create(null);return r.on=async(x,b)=>{if(f[x]){f[x].add(b);return}let m=f[x]=new Set([b]);try{await s("on",[x],()=>[...m].forEach(k=>k()))}catch(k){throw delete f[x],k}},r.off=async(x,b)=>{b?f[x]?.delete(b):f[x]?.clear()},r.addButton=(x,b)=>s("addButton",[x],b),r.addMolImportListener=x=>s("addMolImportListener",[],x),r.iframe=o,a&&await r.setDisplaySettings(a),r}function $e(e){return new Promise((n,a)=>{let p=He(e,"iframe"),i=Date.now(),o=()=>{let s;try{s=p.contentWindow?.chemica,p.contentWindow?.location.href}catch{a(new Error("Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()"));return}s?s.ready.then(()=>n(s),a):Date.now()-i>De?a(new Error("Chemica: the iframe did not load editor.html")):setTimeout(o,50)};o()})}var Pe=e=>$e(e).then(n=>n.ready),Re=e=>$e(e).then(n=>n.marvin);typeof HTMLElement<"u"&&!customElements.get("chemica-editor")&&customElements.define("chemica-editor",class extends HTMLElement{connectedCallback(){if(this.ready)return;getComputedStyle(this).display==="inline"&&(this.style.display="block"),!this.style.height&&this.clientHeight===0&&(this.style.height="500px");let e={};this.hasAttribute("toolbars")&&(e.toolbars=this.getAttribute("toolbars")),this.hasAttribute("hidden-buttons")&&(e.hiddenButtons=this.getAttribute("hidden-buttons")),this.ready=de(this,this.getAttribute("base")||void 0,e).then(async n=>(await n.on("molchange",()=>this.dispatchEvent(new CustomEvent("molchange",{bubbles:!0}))),await n.on("selectionchange",()=>this.dispatchEvent(new CustomEvent("selectionchange",{bubbles:!0}))),this.dispatchEvent(new CustomEvent("ready",{detail:n})),n)),this.ready.catch(n=>console.error(n))}async getStructure(e="mol"){return(await this.ready).exportStructure(e)}async setStructure(e,n=null){return(await this.ready).importStructure(n,e)}});var _e={createEditor:de,getEditor:Pe,getPackage:Re,mountIonization:Se,mountNMR:Ke,version:"0.9.3"};typeof window<"u"&&(window.Chemica=_e,window.ChemaxonMarvinJs??(window.ChemaxonMarvinJs={createEditor:de}),window.MarvinJSUtil??(window.MarvinJSUtil={getEditor:Pe,getPackage:Re}));var dt=_e;export{de as createEditor,dt as default,Pe as getEditor,Re as getPackage,Se as mountIonization,Ke as mountNMR};
