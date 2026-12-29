var J=[["all","All solvents"],["CDCl3","CDCl\u2083","Chloroform-D1 (CDCl3)"],["DMSO-d6","DMSO-d\u2086","Dimethylsulphoxide-D6 (DMSO-D6, C2D6SO)"],["D2O","D\u2082O","Deuteriumoxide (D2O)"],["CD3OD","CD\u2083OD","Methanol-D4 (CD3OD)"],["acetone-d6","Acetone-d\u2086","Acetone-D6 ((CD3)2CO)"],["CCl4","CCl\u2084","TETRACHLORO-METHANE (CCl4)"]];function oe(e){if(!J.some(([n])=>n===e))throw new RangeError("Unsupported \xB9H solvent. Choose a listed solvent or all.");return e}var he=`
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
.solvent-used{grid-column:1/-1;font-size:11.5px;color:var(--low)}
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
`;var ie={C:["C","#255bcd"],CH:["CH","#007c73"],CH2:["CH\u2082","#804cb1"],CH3:["CH\u2083","#c05222"],CH4:["CH\u2084","#8b3c70"]},B=(e,n)=>e+" "+n+(e===1?"":"s"),X=e=>e==="all"?"Pooled":J.find(([n])=>n===e)[1],Ne=`
<style>${he}</style>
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
        <p>Count gives the number of \xB9H nuclei in the drawing for this row. It includes equivalent atoms. The sticks mark predicted shifts. They do not simulate measured areas, line shapes or splitting.</p>
        <p>Protons on the same carbon can be distinct. Rows with the same predicted shift share a stick. OH, NH and SH positions can exchange in solution and have no assigned shift here.</p>
        <p>A pair shows two shift estimates with no assignment to a specific hydrogen. Tied rows share a shift when fewer than three structures support a separation.</p>
        <p>Selecting a solvent uses its median when at least three structures match the same environment. Pooled estimates combine all available data, including unknown solvents. For a pair, the midpoint and separation are checked independently.</p>
        <p>Levels 5 and 4 use HOSE codes and local bond patterns. Level 3 uses the parent carbon and neighboring atoms. Refs counts distinct training structures. SD is the spread of their shifts in ppm.</p>
        <p>High needs a level 5 match with at least three structures, SD up to 0.25 ppm and specified stereochemistry. Unordered pairs reach at most Medium. Level 3, a single structure, unresolved shifts or SD above 0.45 ppm give Low. Other matches are Medium.</p>
      </div>
      <div id="carbon-help">
      <p>Each row groups equivalent carbons. Different groups can share a predicted shift. All sticks have equal height. Peak intensities and splitting are outside this model.</p>
      <p>HOSE codes describe each carbon\u2019s bonded surroundings. Chemica shows the median shift from the most specific matching environment. Refs counts observations. SD is their spread in ppm, available for two or more observations. It does not measure prediction accuracy.</p>
      <p><b>Level</b> ranges from 2 to 5. Level 1 is the carbon itself. Level 2 includes its immediate neighbors, and level 5 extends four bonds. \u201CWhole molecule\u201D means the matched fragment contains every heavy atom in this drawing. It does not identify which compounds supplied the observations.</p>
      <p>At levels 2 and 3 Chemica can refine partial matches by checking hydrogen counts, bonding, charge and ring size at the edge of the fragment. This requires at least three distinct reference structures.</p>
      <p><b>Low</b> includes all matches with SD above 5 ppm and partial level 2 matches. Partial level 3 matches are Low unless at least 10 observations have SD up to 2 ppm.</p>
      <p><b>High</b> requires SD up to 2 ppm and at least 3 observations at level 5 or 10 at level 4. For whole molecules it requires support from at least three structures, estimated from equivalent carbons if needed. Charged drawings and ambiguous relative stereochemistry are capped at Medium.</p>
      <p>Other matches are <b>Medium</b>. Small reference sets can have unknown spread. These ratings describe average performance across groups of matches.</p>
      </div>
      <p>Predictions use the structure as drawn, independently of the pH slider.</p>
      <p><a id="data" download>Download the reference index</a> \xB7 JSON, gzip</p>
    </details>
    <p>Contains data from <a href="https://nmrshiftdb.nmr.uni-koeln.de/portal" target="_blank" rel="noopener noreferrer">nmrshiftdb2</a> under the <a id="license" target="_blank" rel="noopener noreferrer">nmrshiftdb2 Database License</a>.</p>
  </div>
</div>`;function F(e,n="span"){let r=document.createElement(n);return r.textContent=e,r}function fe(e){let[n,r]=ie[e]||[e.replace(/[2-4]/g,s=>"\u2080\u2081\u2082\u2083\u2084"[s]),"#607485"],p=F(n);return p.className="type",p.style.setProperty("--tint",r),p.prepend(document.createElement("i")),p}function me(e){return e?e[0].toUpperCase()+e.slice(1):"No match"}function Oe(e,n,r){let p=[["group_id","parent_atom_ids","hydrogen_atom_ids","group_type","expected_h","status","exchangeable","unresolved","predicted_ppm","hose_level","observations","reference_structures","reference_sd_ppm","refined","confidence","deuterium_present","tritium_present","ambiguous_stereo","source","license","requested_solvent","solvent_used","unordered_pair","pair_gap_ppm","pair_structures","pair_level","pair_solvent"]];for(let s of e)p.push([s.id,s.atoms.join(" "),s.hydrogens.join(" "),s.type,s.count,s.status,s.exchangeable,s.unresolved,s.ppm,s.level,s.observations,s.structures,s.std,s.refined,s.confidence,r.deuterated,r.tritiated,r.ambiguousStereo,r.source,n,r.solvent,s.solventUsed,!!s.unordered,s.pairGap,s.pairStructures,s.pairLevel,s.pairSolvent]);ge(p,"chemica-1h.csv")}function Fe(e,n,r){if(r.nucleus==="1H")return Oe(e,n,r);let p=[["atom_ids","carbon_type","predicted_ppm","hose_level","whole_molecule","observations","reference_sd_ppm","source","license","confidence","formal_charges_present","deuterium_as_hydrogen","refined","reference_structures","experimental_ppm","experimental_source"]];for(let s of e)p.push([s.atoms.join(" "),s.type,s.ppm,s.level,s.saturated??"",s.observations,s.std,"nmrshiftdb2",n,s.confidence,r.hasFormalCharge,r.deuterated,s.refined??"",s.structures,s.experimentalPpm,s.experimentalPpm==null?"":r.reference.url]);ge(p,"chemica-13c.csv")}function ge(e,n){let r=document.createElement("a");r.download=n,r.href=URL.createObjectURL(new Blob([e.map(p=>p.join(",")).join(`
`)+`
`],{type:"text/csv"})),r.click(),setTimeout(()=>URL.revokeObjectURL(r.href),2e3)}var U=19;function Le(e,n,r,p,s,o){let a=Math.max(180,e.clientWidth),y=s-p,M=f=>U+(a-2*U)*(s-f)/y,S=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,25,50,100,200,500].find(f=>f*(a-2*U)/y>=35)||1e3,i=n.filter(f=>f.ppm>=p&&f.ppm<=s);e.setAttribute("viewBox",`0 0 ${a} 187`);let h="";for(let f=Math.ceil(p/S);f<=Math.floor(s/S);f++){let k=+(f*S).toFixed(2),C=M(k);h+=`<path d="M${C} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${C}" y="174" fill="#526978" text-anchor="middle">${k}</text>`}h+=`<path d="M${U} 155H${a-U}" stroke="#8297a4"/>`;let x=[[],[]],b=new Set;for(let f of i.sort((k,C)=>Number(r(C))-Number(r(k)))){if(o&&b.has(f.ppm))continue;b.add(f.ppm);let k=M(f.ppm),C=ie[f.type]?.[1]||"#607485",l=o?n.filter(c=>c.ppm===f.ppm).reduce((c,u)=>c+u.count,0):0,t=x.findIndex(c=>c.every(u=>Math.abs(u-k)>36));t>=0&&(x[t].push(k),h+=`<text x="${k}" y="${t?31:15}" fill="${C}" text-anchor="middle">${f.ppm.toFixed(o?2:1)}</text>`),r(f)&&(h+=`<rect x="${k-5}" y="37" width="10" height="118" fill="${C}" opacity=".13"/>`),h+=`<path class="line" d="M${k} 43V155" stroke="${C}" stroke-width="${r(f)?3.5:2}" stroke-linecap="round"><title>${f.ppm.toFixed(2)} ppm \xB7 ${o?l+"H \xB7 ":""}${o?"Environment":"HOSE"} level ${f.level}${f.saturated?" (whole molecule)":""} \xB7 ${me(f.confidence)} confidence \xB7 ${f.atoms.join(", ")}</title></path>`}e.innerHTML=h+'<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>'}function xe(e,n,r,{nucleus:p="13C",solvent:s="all"}={}){if(p!=="13C"&&p!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");let o,a,y=oe(s),M=document.createElement("div"),S=M.attachShadow({mode:"open"});S.innerHTML=Ne,e.append(M);let i=d=>S.getElementById(d),h=i("plot"),x=n.iframe?.src||r||document.baseURI;i("license").href=new URL("nmr/LICENSE-nmrshiftdb2.txt",x);for(let[d,w]of J)i("solvent").add(new Option(w,d));i("solvent").value=y;function b(d){l||d===y||(y=oe(d),i("solvent").value=y,a&&K())}i("solvent").onchange=d=>b(d.target.value);function f(d){if(d!=="13C"&&d!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");if(l||o===d)return;o=d,a=d==="1H";let w=a?"Proton":"Carbon";i(a?"nucleus-1h":"nucleus-13c").checked=!0,i("heading").textContent=a?"\xB9H NMR":"\xB9\xB3C NMR",i("save").title="Download "+w.toLowerCase()+" assignments",i("assignment-title").textContent=w+" assignments",i("results").classList.toggle("proton",a),S.querySelector(".head .count").hidden=!a,i("level-title").title=a?"Environment match level, 3 to 5":"HOSE match level, 2 to 5",i("conditions").hidden=!a,i("proton-help").hidden=!a,i("carbon-help").hidden=a,i("data").href=new URL(a?"nmr/1h.json.gz":"nmr/13c.json.gz",x),h.setAttribute("aria-label","Predicted "+w.toLowerCase()+" spectrum with decreasing ppm from left to right"),i("tip").textContent=a?"Select a stick or row to locate its atoms. Drag to zoom. Counts come from the drawing.":"Choose a peak or row to select its atoms. Drag across the spectrum to zoom.",i("support").textContent=a?"Expected \xB9H counts include equivalent sites. Confidence reflects reference support. Splitting is not simulated.":"Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.",K()}i("nucleus").onchange=d=>f(d.target.value);let k,C=0,l=!1,t=[],c=[],u=new Set,g,R,E,$,v,N=d=>d.atoms.some(w=>u.has(w))||!!d.hydrogens?.some(w=>u.has(w));function H(){!c.length||!h.clientWidth||(i("full").disabled=i("out").disabled=E===g&&$===R,i("in").disabled=$-E<=(a?.100001:1),Le(h,c,N,E,$,a))}function _(d,w){w=Math.min(R-g,Math.max(a?.1:1,w)),E=Math.max(g,Math.min(R-w,d-w/2)),$=E+w,H()}function A(d){let w=c.find(P=>N(P)&&P.ppm>=E&&P.ppm<=$);_(w?.ppm??(E+$)/2,($-E)*d)}i("in").onclick=()=>A(.5),i("out").onclick=()=>A(2),i("full").onclick=()=>_((g+R)/2,R-g);let W=d=>Math.min(h.clientWidth-U,Math.max(U,d.clientX-h.getBoundingClientRect().left)),O=d=>$-(d-U)/(h.clientWidth-2*U)*($-E);h.onpointerdown=d=>{!d.isPrimary||d.button!==0||(h.setPointerCapture(d.pointerId),v=W(d))},h.onpointermove=d=>{if(v==null||!d.isPrimary)return;let w=W(d);i("brush").setAttribute("x",Math.min(v,w)),i("brush").setAttribute("width",Math.abs(v-w))},h.onpointercancel=()=>{v=null,H()},h.onpointerup=d=>{if(v==null||!d.isPrimary)return;let w=v,P=W(d);if(v=null,Math.abs(w-P)>6)return _((O(w)+O(P))/2,Math.abs(O(w)-O(P)));H();let L=c.filter(j=>j.ppm>=E&&j.ppm<=$).sort((j,G)=>Math.abs(j.ppm-O(P))-Math.abs(G.ppm-O(P)))[0];L&&Math.abs(L.ppm-O(P))<=Math.abs(O(14)-O(0))&&ee([...new Set(c.filter(j=>j.ppm===L.ppm).flatMap(j=>j.atoms))])};async function V(){if(l)return;let d=C,w=await n.getSelection();if(l||d!==C)return;u=new Set(String(w?.atoms||"").split(",").filter(Boolean).map(Number)),Array.from(i("rows").children).forEach((L,j)=>L.setAttribute("aria-pressed",String(N(t[j])))),i("reset").hidden=!t.some(N);let P=c.find(N);P&&(P.ppm<E||P.ppm>$)?_(P.ppm,$-E):H()}async function ee(d){await n.setSelection({atoms:d}),l||await V()}i("reset").onclick=()=>ee([]);function te(d,w=!1){v=null,t=c=[],i("rows").replaceChildren(),h.replaceChildren(),i("save").onclick=null,i("message").textContent=d,i("retry").hidden=!w,i("results").hidden=!0,i("status").hidden=!1}function Re(d){if(!d)return te("Draw or import a molecule to predict its "+(a?"\xB9H":"\xB9\xB3C")+" spectrum.");c=d.signals,t=[...c,...d.unmatched,...d.exchangeable||[]];let w=d.unmatched.reduce((m,z)=>m+z.atoms.length,0),{warnings:P,reference:L}=d;i("save").onclick=()=>Fe(t,"https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt",d),i("status").hidden=!0,i("results").hidden=!1,i("spectrum").hidden=!c.length;let j=a?null:w?d.carbonCount-w+" of "+B(d.carbonCount,"carbon")+" matched":B(d.carbonCount,"carbon"),G=d.exchangeable?.reduce((m,z)=>m+z.count,0);i("summary").textContent=a?[B(d.protonCount,"proton"),B(c.length,"assignment"),G&&G+" exchangeable",w&&B(d.unmatched.length,"unmatched group")].filter(Boolean).join(" \xB7 "):j+" \xB7 "+B(c.length,"assignment")+" \xB7 HOSE";let ne=a&&y!=="all"&&c.length>0;if(i("solvent-summary").hidden=!ne,ne&&(i("solvent-summary").textContent=d.solventMatches+" of "+c.length+" shifts use "+X(y)+" references \xB7 "+(c.length-d.solventMatches)+" pooled"+(c.some(m=>m.unordered)?". For pairs this counts the midpoint. Each row lists the gap source.":"")),i("badge").hidden=!c.length,i("notice").hidden=!P.length,i("notice").replaceChildren(...P.map(m=>F(m,"p"))),i("reference").hidden=!L,L){let z=t.filter(T=>T.experimentalPpm!=null).sort((T,q)=>q.experimentalPpm-T.experimentalPpm).map(T=>(T.atoms.length===1?"Atom ":"Atoms ")+T.atoms.join(", ")+" \xB7 "+T.experimentalPpm+" ppm");i("sample").textContent=[L.sample+" in "+L.solvent,...z].join(`
`),i("source").href=L.url,i("source").textContent=L.citation+" \u2197"}i("support").hidden=!c.length;let _e=[...new Set([...Object.keys(ie),...c.map(m=>m.type)])];return i("legend").replaceChildren(..._e.filter(m=>c.some(z=>z.type===m)).map(fe)),i("rows").replaceChildren(...t.map(m=>{let z=document.createElement("button");z.className="grid",z.title=m.level?(a?"Environment level ":"HOSE level ")+m.level+(m.saturated?", covering the whole molecule":"")+(m.refined?", refined using "+m.structures+" structures":"")+" \xB7 Select "+B(m.atoms.length,"atom"):"No matching environment",a&&(z.dataset.group=m.id,z.dataset.status=m.status,m.unordered&&(z.title+=" \xB7 Unordered pair, separation "+m.pairGap+" ppm from "+m.pairStructures+" structures"),m.exchangeable&&(z.title="Exchangeable proton. Shift omitted."),m.unresolved&&(z.title+=" \xB7 Coincident proton estimates"));let T=F(m.exchangeable?"Exchange":me(m.confidence));T.className="rating "+(m.confidence||"missing");let q=document.createElement("span");q.className="stats";let de=F(m.observations??"\u2014"),ce=F(m.std?.toFixed(2)??"\u2014");de.prepend(F("Refs ")),ce.prepend(F("SD ")),q.append(de,ce);let pe=F(m.level??"\u2014");if(pe.className="level",z.append(F(m.ppm?.toFixed(2)??"\u2014","strong"),fe(m.type),F(m.atoms.join(", "))),a){let I=F(m.count+"H");I.className="count",z.append(I)}if(z.append(pe,T,q),m.unresolved||m.unordered){let I=F(m.unresolved?"Tied":"Pair");I.className=m.unresolved?"unresolved":"pair",z.firstChild.append(I)}if(ne&&m.solventUsed){let I=m.unordered?"Midpoint \xB7 "+X(m.solventUsed)+"   /   Gap \xB7 "+X(m.pairSolvent):X(m.solventUsed),ue=F(I);ue.className="solvent-used",z.append(ue)}return z.onclick=()=>ee(m.atoms),z})),R=$=a?Math.max(12,Math.ceil((c[0]?.ppm||0)+.5)):Math.max(220,Math.ceil((c[0]?.ppm||0)/10)*10),g=E=a?Math.min(0,Math.floor((c.at(-1)?.ppm||0)-.2)):Math.min(0,Math.floor((c.at(-1)?.ppm||0)/10)*10),H(),V()}function K(){if(l)return;let d=++C;clearTimeout(k),te(a?"Preparing \xB9H prediction\u2026":"Preparing \xB9\xB3C prediction\u2026"),k=setTimeout(async()=>{try{let w=await n.predictNMR(a?{nucleus:o,solvent:y}:{nucleus:o});!l&&d===C&&await Re(w)}catch(w){!l&&d===C&&te(w.message,!0)}},160)}i("retry").onclick=K;let le=new ResizeObserver(H);return le.observe(h),n.on("selectionchange",V),n.on("molchange",K),f(p),{getNucleus:()=>o,setNucleus:f,getSolvent:()=>y,setSolvent:b,refresh:K,destroy(){l=!0,clearTimeout(k),n.off("molchange",K),n.off("selectionchange",V),le.disconnect(),M.remove()}}}function be(e,n){if(typeof n!="number"||!Number.isFinite(n)||n<0||n>14)throw new RangeError("pH must be a number from 0 to 14.");let r=e.forms.map(x=>x.steps*n-x.offset),p=Math.max(...r),s=p+Math.log10(r.reduce((x,b)=>x+10**(b-p),0)),o={},a=e.sites.map(()=>0),y=0,M=null,S=r.map((x,b)=>{let{charge:f,protonated:k,unionized:C}=e.forms[b],l=10**(x-s);return o[f]=(o[f]||0)+l,y+=f*l,C&&e.logP!==null&&(M=e.logP+x-s),k.forEach((t,c)=>{a[c]+=l*t}),l}),i=M===null?null:10**(M-e.logP),h=i!==null&&i<.01?"Less than 1% is uncharged. Predicted logD can be much too low because the model ignores partitioning of charged forms.":null;return{pH:n,neutralFraction:i,logDWarning:h,fractions:S,chargeFractions:o,siteFractions:a,meanCharge:y,logD:M,dominant:r.indexOf(p)}}var ve=`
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
`;var je=["#00796d","#215ccc","#ba5224","#7246b8","#9d3e72","#577814","#504da2"],ae=e=>je[e===0?0:e<0?2*-e-1:2*e]||"hsl("+e*137%360+" 65% 38%)",Ae=e=>e>0?"+"+e:String(e).replace("-","\u2212"),we=e=>e>0&&e<1e-4?"<0.01%":e>.9999&&e<1?">99.99%":+(100*e).toFixed(2)+"%",Z=e=>e==null?"\u2014":(Math.abs(e)<.005?0:e).toFixed(2).replace("-","\u2212"),re=e=>e===0?"Net 0":"Net "+Ae(e),Te=`
<style>${ve}</style>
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
</div>`;function D(e,n,r){let p=document.createElement(e);return p.className=n,r!=null&&(p.textContent=r),p}function Y(e,n){e.hidden=!n,e.textContent=n||""}function ye(e){let n=D("i","dot");return n.style.setProperty("--color",ae(e)),n}function Ue(e,n,r,p,s){let o=Math.max(245,e.clientWidth),a=e.clientHeight||178,y=39,M=o-13,S=a-31,i=13,h=l=>y+l/14*(M-y),x=n.curve.map(l=>l.logD),b=p?Math.floor(Math.min(...x)):0,f=p?Math.max(b+1,Math.ceil(Math.max(...x))):1,k=l=>S-(l-b)/(f-b)*(S-i);e.setAttribute("viewBox",`0 0 ${o} ${a}`),e.setAttribute("aria-label",(p?"Predicted logD":"Fraction at each net charge")+" from pH 0 to 14");let C='<g font-size="11" fill="#526776">';for(let l=0;l<=4;l++){let t=b+l*(f-b)/4;C+=`<path d="M${y} ${k(t)} H${M}" stroke="#e2e9ed"/><text x="${y-6}" y="${k(t)+4}" text-anchor="end">${p?+t.toFixed(2):Math.round(t*100)+"%"}</text>`}for(let l=0;l<=14;l+=2)C+=`<text x="${h(l)}" y="${S+15}" text-anchor="middle">${l}</text>`;C+=`<text x="${h(7)}" y="${a-1}" text-anchor="middle">pH</text></g>`;for(let{pKa:l}of n.sites)l>=0&&l<=14&&(C+=`<path d="M${h(l)} ${i}V${S}" stroke="#a6b4be" stroke-dasharray="3 3"/>`);C+=`<path d="M${h(r.pH)} ${i}V${S}" stroke="#4c5c6c" stroke-width="1.3"/>`;for(let l of p?[0]:s){let t=g=>p?g.logD:g.chargeFractions[l],c=p?"#6442b8":ae(l),u=n.curve.map(g=>h(g.pH).toFixed(2)+","+k(t(g)).toFixed(2)).join(" ");C+=`<polyline fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" points="${u}"/>
    <circle cx="${h(r.pH)}" cy="${k(t(r))}" r="4.5" fill="${c}" stroke="white" stroke-width="1.7"/>`}e.innerHTML=C}function Ie(e,n){let r=[["pH","mean_charge","predicted_logD",...n.map(o=>"fraction_charge_"+o)]];for(let o of e.curve)r.push([o.pH,o.meanCharge,o.logD??"",...n.map(a=>o.chargeFractions[a])]);let p=URL.createObjectURL(new Blob([r.map(o=>o.join(",")).join(`
`)+`
`],{type:"text/csv"})),s=document.createElement("a");s.href=p,s.download="chemica-ionization.csv",s.click(),setTimeout(()=>URL.revokeObjectURL(p),2e3)}function ke(e,n,{pH:r=7.4}={}){if(!Number.isFinite(r)||r<0||r>14)throw new RangeError("pH must be between 0 and 14.");r=+r.toFixed(3);let p=document.createElement("div"),s=p.attachShadow({mode:"open"});s.innerHTML=Te,e.append(p);let o=t=>s.getElementById(t),a,y,M,S=!1,i=0,h=!1,x=t=>{a=null,o("view").hidden=!0,Y(o("empty"),t)},b=t=>{Number.isFinite(t)&&(r=Math.max(0,Math.min(14,+t.toFixed(3))),f())},f=()=>{if(!a)return;let t=be(a,r);o("ph").value=String(r),s.activeElement!==o("value")&&(o("value").value=Number.isInteger(r*100)?r.toFixed(2):+r.toFixed(3)),o("mean").textContent=Z(t.meanCharge),o("dist").textContent=Z(t.logD),Y(o("why"),t.logDWarning||a.issues.find(g=>g.includes("logD"))),o("part").textContent=Z(a.logP),o("logd").disabled=a.logP===null,o("logd").setAttribute("aria-pressed",String(S)),o("charges").setAttribute("aria-pressed",String(!S)),Ue(o("plot"),a,t,S,y),o("legend").replaceChildren(...S?[D("span","","Predicted logD at pH "+r+" = "+Z(t.logD))]:y.map(g=>{let R=D("span","");return R.append(ye(g),re(g),D("strong","",we(t.chargeFractions[g]))),R}));let c=Math.max(...Object.values(t.chargeFractions)),u=y.filter(g=>c-t.chargeFractions[g]<1e-10);o("status").textContent=u.length>1?"Equal leading fractions":"Dominant \xB7 "+re(u[0]);for(let g of o("forms").children){let R=+g.dataset.index,E=t.fractions[R];g.classList.toggle("top",Math.abs(E-t.fractions[t.dominant])<1e-10),g.querySelector("strong").textContent=we(E),g.querySelector(".bar i").style.width=100*E+"%"}},k=t=>{if(!t)return x("Draw or import a molecule to see its pH profile.");if(!t.current)return x(t.issues.join(" "));a=t;let{sites:c,issues:u,reference:g,forms:R}=t;t.logP===null&&(S=!1),y=Object.keys(t.current.chargeFractions).map(Number).sort((v,N)=>N-v),o("title").textContent=g?.name||"Drawn molecule",o("badge").textContent=g?"Reference pKa":"Estimated pKa",o("badge").classList.toggle("estimate",!g);let E=c[0].confidence,$=o("confidence");if($.hidden=!!g,$.replaceChildren(),E){let{level:v,withinOne:N,total:H}=E,_=v[0].toUpperCase()+v.slice(1);$.append(D("strong",v,_+" confidence"),D("span","",`${N} of ${H} calibration estimates in this band were within 1 pKa unit.`))}else g||$.append(D("strong","","Confidence unavailable"),D("span","","This group or combination of sites has no calibrated rating."));Y(o("estimate"),!g&&u[0]),Y(o("steps"),u.filter(v=>v.startsWith("Stepwise")||v.startsWith("Only")).join(" ")),o("citation").hidden=!g,g?(o("citation").href=g.url,o("citation").textContent=g.citation+" \u2197"):(o("citation").removeAttribute("href"),o("citation").textContent=""),o("sites").replaceChildren(...c.map((v,N)=>{let H=D("div","site"),_=D("button","focus",v.group);_.append(D("span","atom",(v.type==="acid"?"Acid":"Base")+" \xB7 atom "+v.atom)),_.title="Select atom "+v.atom+" on the drawing",_.onclick=()=>n.setSelection({atoms:[v.atom]});let A=D("button","pka",((g||t.method==="stepwise")&&c.length>1?"pKa "+(N+1)+"  \xB7  ":"pKa ")+(g?"":"\u2248 ")+(g?String(v.pKa):v.pKa.toFixed(1)));return A.disabled=v.pKa<0||v.pKa>14,A.title=A.disabled?"Outside the pH range":"Move the pH slider to this pKa",A.onclick=()=>b(v.pKa),H.append(_,A),H})),o("forms").replaceChildren(...R.map((v,N)=>{let H=D("div","form");H.dataset.index=N,H.style.setProperty("--color",ae(v.charge));let _=D("div","spread"),A=D("span","row");if(A.append(ye(v.charge),re(v.charge)),_.append(A,D("strong","")),H.append(_),v.image){let O=D("img","");O.alt="Representative structure at charge "+v.charge,O.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(v.image),H.append(O)}let W=D("div","bar");return W.append(D("i","")),H.append(D("span","pair",v.labels.join(" \xB7 ")),W),H})),o("empty").hidden=!0,o("view").hidden=!1,f()};function C(){let t=++i;clearTimeout(M),x("Reading the drawing\u2026"),M=setTimeout(async()=>{try{let c=await n.getIonization({pH:r,images:!0});t===i&&!h&&k(c)}catch(c){t===i&&!h&&x(c.message)}},110)}o("ph").oninput=t=>b(t.target.valueAsNumber),o("value").oninput=t=>{t.target.validity.valid&&b(t.target.valueAsNumber)},o("value").onblur=t=>{b(t.target.valueAsNumber),t.target.value=+r.toFixed(3)},o("value").onkeydown=t=>{t.key==="Enter"&&t.target.blur()};for(let t of s.querySelectorAll(".preset"))t.onclick=()=>b(+t.dataset.value);o("plot").onclick=t=>{let c=o("plot").getBoundingClientRect();b(Math.round(1400*(t.clientX-c.left-39)/(c.width-52))/100)},o("logd").onclick=()=>{S=!0,f()},o("charges").onclick=()=>{S=!1,f()},o("save").onclick=()=>Ie(a,y);let l=new ResizeObserver(f);return l.observe(o("plot")),n.on("molchange",C),C(),{setPH:b,getPH:()=>r,refresh:C,destroy(){h=!0,clearTimeout(M),n.off("molchange",C),l.disconnect(),p.remove()}}}function Be(){if(typeof document>"u")return null;if(document.currentScript?.src)return document.currentScript.src;if(import.meta.url)return import.meta.url;let e=/((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack||"");return e?e[1]:[...document.querySelectorAll("script[type=module][src]")].map(n=>n.src).find(n=>/\/chemica\.js([?#]|$)/.test(n))||null}var Ce=Be(),Se=Ce?new URL(Ce.replace(/[?#].*$/,"").replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/,""),document.baseURI).href:null,Me='Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.',Ee=6e4;function We(e,n,r){return xe(e,n,Se,r)}var Ke=["importStructure","pasteStructure","exportStructure","getExportWarnings","validateStructure","predictNMR","getIonization","getPkaReferences","showIonization","getProperties","showProperties","propertiesShown","showShortcuts","getSupportedFormats","isEmpty","clear","getDisplaySettings","setDisplaySettings","getSelection","setSelection","setHighlight","clean2d","aromatize","dearomatize","setServices","setAutoChirality","addTemplate"];function ze(e,n){if(typeof e!="string")return e;let r=document.getElementById(e.replace(/^#/,""));if(!r)throw new Error(`Chemica: no ${n} with id "${e}"`);return r}var qe=new Set(["pasteStructure"]);function Ve(e,n){let r=0,p=null,s=!1,o=null,a=new Map,y=new Map,M=[],S=[];window.addEventListener("message",l=>{if(l.source!==e.contentWindow||l.origin!==n||l.data?.chemica!==1)return;let t=l.data;if(t.callback)y.get(t.callback)?.(...t.args);else if(a.has(t.reply)){t.snapshot!==void 0&&(o=t.snapshot);let c=a.get(t.reply);a.delete(t.reply),t.error!==void 0?c.reject(new Error(t.error)):c.resolve(t.result)}});let i=l=>e.contentWindow.postMessage({chemica:1,...l},n),h=(l,t,c,u=!1)=>new Promise((g,R)=>{let E={id:r+=1,method:l,args:t,callback:c};a.set(E.id,{resolve:g,reject:R,message:E,own:u}),i(E)}),x=()=>p!==null&&e.contentWindow===p,b=[];e.addEventListener("load",async()=>{let l=e.contentWindow,t=()=>e.contentWindow!==l,c=[...a.values()];a.clear();try{if(await h("hello",[],void 0,!0),y.set("snapshot",u=>{o=u}),s){for(let u of M)u.method!=="setHighlight"&&await h(u.method,u.args,u.callback,!0);await h("restoreSnapshot",[o],void 0,!0);for(let u of M)u.method==="setHighlight"&&await h(u.method,u.args,u.callback,!0)}await h("keepSnapshot",[],"snapshot",!0)}catch(u){t()||b.forEach(g=>g(u));return}if(!t()){p=l,s=!0;for(let u of c)u.own||(qe.has(u.message.method)?u.reject(new Error(`The editor was moved in the page while ${u.message.method} was running; please repeat it`)):(a.set(u.message.id,u),i(u.message)));S.splice(0).forEach(u=>u())}});let f=()=>new Promise((l,t)=>{x()?l():(S.push(l),b.push(t))}),k=(l,t)=>{let c=t===void 0?-1:M.findIndex(u=>u.key===t);c>=0&&M.splice(c,1),M.push({...l,key:t})};return{call:async(l,t=[],c)=>{if(s&&!e.isConnected)throw new Error("Chemica: the editor is not in the page");x()||await f();let u;c&&(u=`cb${r+=1}`,y.set(u,c));let g=await h(l,t,u);return l==="on"?k({method:l,args:t,callback:u},`on ${t[0]}`):l==="setHighlight"?k({method:l,args:t},l):["addButton","addTemplate","addMolImportListener","setDisplaySettings"].includes(l)&&k({method:l,args:t,callback:u}),g},up:f}}var Q=new Map;function Ge(e){return new URL(e).origin!==window.location.origin?null:(Q.has(e)||Q.set(e,fetch(`${e}editor.html`).then(async n=>n.ok&&(await n.text()).includes("chemica-root"),()=>!0).then(n=>{if(!n)throw Q.delete(e),new Error(`Chemica: the editor files were not found in ${e}. ${Me}`)})),Q.get(e))}async function se(e,n,r){let p=ze(e,"element"),s=n?new URL(String(n).replace(/\/?$/,"/"),document.baseURI).href:Se;if(!s)throw new Error(`Chemica: the editor files were not found. ${Me}`);await Ge(s);let o=document.createElement("iframe");o.title="Chemical structure editor",o.style.cssText="width:100%;height:100%;border:0;display:block",o.allow="clipboard-read; clipboard-write",r?.toolbars&&(o.dataset.toolbars=r.toolbars),r?.hiddenButtons&&(o.dataset.hiddenButtons=String(r.hiddenButtons));let{call:a,up:y}=Ve(o,new URL(s).origin),M,S=y();o.src=new URL("editor.html",s).href,p.append(o);try{await Promise.race([S,new Promise((x,b)=>{M=setTimeout(()=>b(new Error(`Chemica: no answer from ${o.src}`)),Ee)})])}catch(x){throw o.remove(),x}finally{clearTimeout(M)}let i=Object.fromEntries(Ke.map(x=>[x,(...b)=>a(x,b)])),h=Object.create(null);return i.on=async(x,b)=>{if(h[x]){h[x].add(b);return}let f=h[x]=new Set([b]);try{await a("on",[x],()=>[...f].forEach(k=>k()))}catch(k){throw delete h[x],k}},i.off=async(x,b)=>{b?h[x]?.delete(b):h[x]?.clear()},i.addButton=(x,b)=>a("addButton",[x],b),i.addMolImportListener=x=>a("addMolImportListener",[],x),i.iframe=o,r&&await i.setDisplaySettings(r),i}function De(e){return new Promise((n,r)=>{let p=ze(e,"iframe"),s=Date.now(),o=()=>{let a;try{a=p.contentWindow?.chemica,p.contentWindow?.location.href}catch{r(new Error("Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()"));return}a?a.ready.then(()=>n(a),r):Date.now()-s>Ee?r(new Error("Chemica: the iframe did not load editor.html")):setTimeout(o,50)};o()})}var $e=e=>De(e).then(n=>n.ready),He=e=>De(e).then(n=>n.marvin);typeof HTMLElement<"u"&&!customElements.get("chemica-editor")&&customElements.define("chemica-editor",class extends HTMLElement{connectedCallback(){if(this.ready)return;getComputedStyle(this).display==="inline"&&(this.style.display="block"),!this.style.height&&this.clientHeight===0&&(this.style.height="500px");let e={};this.hasAttribute("toolbars")&&(e.toolbars=this.getAttribute("toolbars")),this.hasAttribute("hidden-buttons")&&(e.hiddenButtons=this.getAttribute("hidden-buttons")),this.ready=se(this,this.getAttribute("base")||void 0,e).then(async n=>(await n.on("molchange",()=>this.dispatchEvent(new CustomEvent("molchange",{bubbles:!0}))),await n.on("selectionchange",()=>this.dispatchEvent(new CustomEvent("selectionchange",{bubbles:!0}))),this.dispatchEvent(new CustomEvent("ready",{detail:n})),n)),this.ready.catch(n=>console.error(n))}async getStructure(e="mol"){return(await this.ready).exportStructure(e)}async setStructure(e,n=null){return(await this.ready).importStructure(n,e)}});var Pe={createEditor:se,getEditor:$e,getPackage:He,mountIonization:ke,mountNMR:We,version:"0.9.1"};typeof window<"u"&&(window.Chemica=Pe,window.ChemaxonMarvinJs??(window.ChemaxonMarvinJs={createEditor:se}),window.MarvinJSUtil??(window.MarvinJSUtil={getEditor:$e,getPackage:He}));var st=Pe;export{se as createEditor,st as default,$e as getEditor,He as getPackage,ke as mountIonization,We as mountNMR};
