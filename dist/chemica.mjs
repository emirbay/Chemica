var ee=`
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
@container (max-width:440px){
  .grid{grid-template-columns:1fr .82fr minmax(0,1.2fr) .76fr 72px;gap:4px}
  .head .stats{display:none}
  .stats{grid-column:1/-1;display:flex;gap:14px;color:var(--low);font-size:11.5px}
  .stats>span>span{display:inline}
  .rating.missing+.stats{display:none}
}
@container (max-width:390px){
  #support{padding-inline:11px}
  section,.foot,#status{padding:13px 11px}
  h2{font-size:19px}
  .grid{font-size:12px;gap:5px;padding:8px 11px}
  .head{font-size:11px}
  .assignments{padding:12px 0 3px}
  .assignments>.spread{padding:0 11px 9px}
  .type{gap:4px}
  #plot text{font-size:10px}
}
`;var V={C:["C","#255bcd"],CH:["CH","#007c73"],CH2:["CH\u2082","#804cb1"],CH3:["CH\u2083","#c05222"],CH4:["CH\u2084","#8b3c70"]},B=(t,o)=>t+" "+o+(t===1?"":"s"),be=`
<style>${ee}</style>
<div id="status" role="status"><span id="message"></span><button id="retry" hidden>Try again</button></div>
<div id="results" hidden>
  <section>
    <div class="spread">
      <div class="heading"><h2>\xB9\xB3C NMR</h2><span class="tag" id="badge">Predicted</span></div>
      <button id="save" title="Download carbon assignments">\u2193 CSV</button>
    </div>
    <p id="summary" class="sub"></p>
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
    <div class="spread"><h3>Carbon assignments</h3><button id="reset" hidden>Clear selection</button></div>
    <div class="grid head">
      <span>\u03B4 (ppm)</span><span>Type</span><span>Atoms</span><span title="HOSE match level, 2 to 5">Level</span>
      <span>Confidence</span>
      <span class="stats"><span title="Number of matched shifts">Refs</span><span title="Standard deviation of reference shifts in ppm">SD</span></span>
    </div>
    <div id="rows"></div>
    <p id="support" class="sub">Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.</p>
  </section>
  <div class="foot">
    <details><summary>How to read these estimates</summary>
      <p>Each row groups equivalent carbons. Different groups can share a predicted shift. All sticks have equal height. Peak intensities and splitting are outside this model.</p>
      <p>HOSE codes describe each carbon\u2019s bonded surroundings. Chemica shows the median shift from the most specific matching environment. Refs counts observations. SD is their spread in ppm, available for two or more observations. It does not measure prediction accuracy.</p>
      <p><b>Level</b> ranges from 2 to 5. Level 1 is the carbon itself. Level 2 includes its immediate neighbors, and level 5 extends four bonds. \u201CWhole molecule\u201D means the matched fragment contains every heavy atom in this drawing. It does not identify which compounds supplied the observations.</p>
      <p>At levels 2 and 3 Chemica can refine partial matches by checking hydrogen counts, bonding, charge and ring size at the edge of the fragment. This requires at least three distinct reference structures.</p>
      <p><b>Low</b> includes all matches with SD above 5 ppm and partial level 2 matches. Partial level 3 matches are Low unless at least 10 observations have SD up to 2 ppm.</p>
      <p><b>High</b> requires SD up to 2 ppm and at least 3 observations at level 5 or 10 at level 4. For whole molecules it requires support from at least three structures, estimated from equivalent carbons if needed. Charged drawings and ambiguous relative stereochemistry are capped at Medium.</p>
      <p>Other matches are <b>Medium</b>. Small reference sets can have unknown spread. These ratings describe average performance across groups of matches.</p>
      <p>The reference data combine solvents and conditions. Predictions use the structure as drawn, independently of the pH slider.</p>
      <p><a id="data" download>Download the reference index</a> \xB7 JSON, gzip</p>
    </details>
    <p>Contains data from <a href="https://nmrshiftdb.nmr.uni-koeln.de/portal" target="_blank" rel="noopener noreferrer">nmrshiftdb2</a> under the <a id="license" target="_blank" rel="noopener noreferrer">nmrshiftdb2 Database License</a>.</p>
  </div>
</div>`;function I(t,o="span"){let r=document.createElement(o);return r.textContent=t,r}function te(t){let[o,r]=V[t],l=I(o);return l.className="type",l.style.setProperty("--tint",r),l.prepend(document.createElement("i")),l}function ne(t){return t?t[0].toUpperCase()+t.slice(1):"No match"}function we(t,o,r){let l=[["atom_ids","carbon_type","predicted_ppm","hose_level","whole_molecule","observations","reference_sd_ppm","source","license","confidence","formal_charges_present","deuterium_as_hydrogen","refined","reference_structures","experimental_ppm","experimental_source"]];for(let e of t)l.push([e.atoms.join(" "),e.type,e.ppm,e.level,e.saturated??"",e.observations,e.std,"nmrshiftdb2",o,e.confidence,r.hasFormalCharge,r.deuterated,e.refined??"",e.structures,e.experimentalPpm,e.experimentalPpm==null?"":r.reference.url]);let h=document.createElement("a");h.download="chemica-13c.csv",h.href=URL.createObjectURL(new Blob([l.map(e=>e.join(",")).join(`
`)+`
`],{type:"text/csv"})),h.click(),setTimeout(()=>URL.revokeObjectURL(h.href),2e3)}var O=19;function ve(t,o,r,l,h){let e=Math.max(180,t.clientWidth),c=h-l,S=a=>O+(e-2*O)*(h-a)/c,y=[.1,.2,.5,1,2,5,10,20,25,50,100,200,500].find(a=>a*(e-2*O)/c>=35)||1e3,k=o.filter(a=>a.ppm>=l&&a.ppm<=h);t.setAttribute("viewBox",`0 0 ${e} 187`);let f="";for(let a=Math.ceil(l/y);a<=Math.floor(h/y);a++){let g=+(a*y).toFixed(1),w=S(g);f+=`<path d="M${w} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${w}" y="174" fill="#526978" text-anchor="middle">${g}</text>`}f+=`<path d="M${O} 155H${e-O}" stroke="#8297a4"/>`;let m=[[],[]],s=a=>a.atoms.some(g=>r.has(g));for(let a of k.sort((g,w)=>Number(s(w))-Number(s(g)))){let g=S(a.ppm),w=V[a.type][1],b=m.findIndex(i=>i.every(n=>Math.abs(n-g)>36));b>=0&&(m[b].push(g),f+=`<text x="${g}" y="${b?31:15}" fill="${w}" text-anchor="middle">${a.ppm.toFixed(1)}</text>`),s(a)&&(f+=`<rect x="${g-5}" y="37" width="10" height="118" fill="${w}" opacity=".13"/>`),f+=`<path class="line" d="M${g} 43V155" stroke="${w}" stroke-width="${s(a)?3.5:2}" stroke-linecap="round"><title>${a.ppm.toFixed(2)} ppm \xB7 HOSE level ${a.level}${a.saturated?" (whole molecule)":""} \xB7 ${ne(a.confidence)} confidence \xB7 ${a.atoms.join(", ")}</title></path>`}t.innerHTML=f+'<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>'}function oe(t,o,r){let l=document.createElement("div"),h=l.attachShadow({mode:"open"});h.innerHTML=be,t.append(l);let e=p=>h.getElementById(p),c=e("plot"),S=o.iframe?.src||r||document.baseURI;e("license").href=new URL("nmr/LICENSE-nmrshiftdb2.txt",S),e("data").href=new URL("nmr/13c.json.gz",S);let y,k=0,f=!1,m=[],s=[],a=new Set,g,w,b,i,n,x=p=>p.atoms.some(C=>a.has(C));function d(){!s.length||!c.clientWidth||(e("full").disabled=e("out").disabled=b===g&&i===w,e("in").disabled=i-b<=1,ve(c,s,a,b,i))}function u(p,C){C=Math.min(w-g,Math.max(1,C)),b=Math.max(g,Math.min(w-C,p-C/2)),i=b+C,d()}function H(p){let C=s.find(z=>x(z)&&z.ppm>=b&&z.ppm<=i);u(C?.ppm??(b+i)/2,(i-b)*p)}e("in").onclick=()=>H(.5),e("out").onclick=()=>H(2),e("full").onclick=()=>u((g+w)/2,w-g);let P=p=>Math.min(c.clientWidth-O,Math.max(O,p.clientX-c.getBoundingClientRect().left)),R=p=>i-(p-O)/(c.clientWidth-2*O)*(i-b);c.onpointerdown=p=>{!p.isPrimary||p.button!==0||(c.setPointerCapture(p.pointerId),n=P(p))},c.onpointermove=p=>{if(n==null||!p.isPrimary)return;let C=P(p);e("brush").setAttribute("x",Math.min(n,C)),e("brush").setAttribute("width",Math.abs(n-C))},c.onpointercancel=()=>{n=null,d()},c.onpointerup=p=>{if(n==null||!p.isPrimary)return;let C=n,z=P(p);if(n=null,Math.abs(C-z)>6)return u((R(C)+R(z))/2,Math.abs(R(C)-R(z)));d();let j=s.filter(D=>D.ppm>=b&&D.ppm<=i).sort((D,M)=>Math.abs(D.ppm-R(z))-Math.abs(M.ppm-R(z)))[0];j&&Math.abs(j.ppm-R(z))<=Math.abs(R(14)-R(0))&&A(s.filter(D=>D.ppm===j.ppm).flatMap(D=>D.atoms))};async function v(){if(f)return;let p=k,C=await o.getSelection();if(f||p!==k)return;a=new Set(String(C?.atoms||"").split(",").filter(Boolean).map(Number)),Array.from(e("rows").children).forEach((j,D)=>j.setAttribute("aria-pressed",String(x(m[D])))),e("reset").hidden=!m.some(x);let z=s.find(x);z&&(z.ppm<b||z.ppm>i)?u(z.ppm,i-b):d()}async function A(p){await o.setSelection({atoms:p}),f||await v()}e("reset").onclick=()=>A([]);function $(p,C=!1){n=null,m=s=[],e("rows").replaceChildren(),e("message").textContent=p,e("retry").hidden=!C,e("results").hidden=!0,e("status").hidden=!1}function L(p){if(!p)return $("Draw or import a molecule to predict its \xB9\xB3C spectrum.");s=p.signals,m=[...s,...p.unmatched];let C=p.unmatched.reduce((M,N)=>M+N.atoms.length,0),{warnings:z,reference:j}=p;e("save").onclick=()=>we(m,"https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt",p),e("status").hidden=!0,e("results").hidden=!1,e("spectrum").hidden=!s.length;let D=C?p.carbonCount-C+" of "+B(p.carbonCount,"carbon")+" matched":B(p.carbonCount,"carbon");if(e("summary").textContent=D+" \xB7 "+B(s.length,"assignment")+" \xB7 HOSE",e("badge").hidden=!s.length,e("notice").hidden=!z.length,e("notice").replaceChildren(...z.map(M=>I(M,"p"))),e("reference").hidden=!j,j){let N=m.filter(T=>T.experimentalPpm!=null).sort((T,_)=>_.experimentalPpm-T.experimentalPpm).map(T=>(T.atoms.length===1?"Atom ":"Atoms ")+T.atoms.join(", ")+" \xB7 "+T.experimentalPpm+" ppm");e("sample").textContent=[j.sample+" in "+j.solvent,...N].join(`
`),e("source").href=j.url,e("source").textContent=j.citation+" \u2197"}return e("support").hidden=!s.length,e("legend").replaceChildren(...Object.keys(V).filter(M=>s.some(N=>N.type===M)).map(te)),e("rows").replaceChildren(...m.map(M=>{let N=document.createElement("button");N.className="grid",N.title=M.level?"HOSE level "+M.level+(M.saturated?", covering the whole molecule":"")+(M.refined?", refined using "+M.structures+" structures":"")+" \xB7 Select "+B(M.atoms.length,"atom"):"No matching environment";let T=I(ne(M.confidence));T.className="rating "+(M.confidence||"missing");let _=document.createElement("span");_.className="stats";let G=I(M.observations??"\u2014"),Y=I(M.std?.toFixed(2)??"\u2014");G.prepend(I("Refs ")),Y.prepend(I("SD ")),_.append(G,Y);let Q=I(M.level??"\u2014");return Q.className="level",N.append(I(M.ppm?.toFixed(2)??"\u2014","strong"),te(M.type),I(M.atoms.join(", ")),Q,T,_),N.onclick=()=>A(M.atoms),N})),w=i=Math.max(220,Math.ceil((s[0]?.ppm||0)/10)*10),g=b=Math.min(0,Math.floor((s.at(-1)?.ppm||0)/10)*10),d(),v()}function F(){if(f)return;let p=++k;clearTimeout(y),$("Preparing \xB9\xB3C prediction\u2026"),y=setTimeout(async()=>{try{let C=await o.predictNMR({nucleus:"13C"});!f&&p===k&&await L(C)}catch(C){!f&&p===k&&$(C.message,!0)}},160)}e("retry").onclick=F;let U=new ResizeObserver(d);return U.observe(c),o.on("selectionchange",v),o.on("molchange",F),F(),{refresh:F,destroy(){f=!0,clearTimeout(y),o.off("molchange",F),o.off("selectionchange",v),U.disconnect(),l.remove()}}}function ie(t,o){if(typeof o!="number"||!Number.isFinite(o)||o<0||o>14)throw new RangeError("pH must be a number from 0 to 14.");let r=t.forms.map(s=>s.steps*o-s.offset),l=Math.max(...r),h=l+Math.log10(r.reduce((s,a)=>s+10**(a-l),0)),e={},c=t.sites.map(()=>0),S=0,y=null,k=r.map((s,a)=>{let{charge:g,protonated:w,unionized:b}=t.forms[a],i=10**(s-h);return e[g]=(e[g]||0)+i,S+=g*i,b&&t.logP!==null&&(y=t.logP+s-h),w.forEach((n,x)=>{c[x]+=i*n}),i}),f=y===null?null:10**(y-t.logP),m=f!==null&&f<.01?"Less than 1% is uncharged. Predicted logD can be much too low because the model ignores partitioning of charged forms.":null;return{pH:o,neutralFraction:f,logDWarning:m,fractions:k,chargeFractions:e,siteFractions:c,meanCharge:S,logD:y,dominant:r.indexOf(l)}}var re=`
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
`;var ye=["#00796d","#215ccc","#ba5224","#7246b8","#9d3e72","#577814","#504da2"],X=t=>ye[t===0?0:t<0?2*-t-1:2*t]||"hsl("+t*137%360+" 65% 38%)",ke=t=>t>0?"+"+t:String(t).replace("-","\u2212"),ae=t=>t>0&&t<1e-4?"<0.01%":t>.9999&&t<1?">99.99%":+(100*t).toFixed(2)+"%",W=t=>t==null?"\u2014":(Math.abs(t)<.005?0:t).toFixed(2).replace("-","\u2212"),J=t=>t===0?"Net 0":"Net "+ke(t),Ce=`
<style>${re}</style>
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
</div>`;function E(t,o,r){let l=document.createElement(t);return l.className=o,r!=null&&(l.textContent=r),l}function K(t,o){t.hidden=!o,t.textContent=o||""}function se(t){let o=E("i","dot");return o.style.setProperty("--color",X(t)),o}function Se(t,o,r,l,h){let e=Math.max(245,t.clientWidth),c=t.clientHeight||178,S=39,y=e-13,k=c-31,f=13,m=i=>S+i/14*(y-S),s=o.curve.map(i=>i.logD),a=l?Math.floor(Math.min(...s)):0,g=l?Math.max(a+1,Math.ceil(Math.max(...s))):1,w=i=>k-(i-a)/(g-a)*(k-f);t.setAttribute("viewBox",`0 0 ${e} ${c}`),t.setAttribute("aria-label",(l?"Predicted logD":"Fraction at each net charge")+" from pH 0 to 14");let b='<g font-size="11" fill="#526776">';for(let i=0;i<=4;i++){let n=a+i*(g-a)/4;b+=`<path d="M${S} ${w(n)} H${y}" stroke="#e2e9ed"/><text x="${S-6}" y="${w(n)+4}" text-anchor="end">${l?+n.toFixed(2):Math.round(n*100)+"%"}</text>`}for(let i=0;i<=14;i+=2)b+=`<text x="${m(i)}" y="${k+15}" text-anchor="middle">${i}</text>`;b+=`<text x="${m(7)}" y="${c-1}" text-anchor="middle">pH</text></g>`;for(let{pKa:i}of o.sites)i>=0&&i<=14&&(b+=`<path d="M${m(i)} ${f}V${k}" stroke="#a6b4be" stroke-dasharray="3 3"/>`);b+=`<path d="M${m(r.pH)} ${f}V${k}" stroke="#4c5c6c" stroke-width="1.3"/>`;for(let i of l?[0]:h){let n=u=>l?u.logD:u.chargeFractions[i],x=l?"#6442b8":X(i),d=o.curve.map(u=>m(u.pH).toFixed(2)+","+w(n(u)).toFixed(2)).join(" ");b+=`<polyline fill="none" stroke="${x}" stroke-width="2.5" stroke-linejoin="round" points="${d}"/>
    <circle cx="${m(r.pH)}" cy="${w(n(r))}" r="4.5" fill="${x}" stroke="white" stroke-width="1.7"/>`}t.innerHTML=b}function Me(t,o){let r=[["pH","mean_charge","predicted_logD",...o.map(e=>"fraction_charge_"+e)]];for(let e of t.curve)r.push([e.pH,e.meanCharge,e.logD??"",...o.map(c=>e.chargeFractions[c])]);let l=URL.createObjectURL(new Blob([r.map(e=>e.join(",")).join(`
`)+`
`],{type:"text/csv"})),h=document.createElement("a");h.href=l,h.download="chemica-ionization.csv",h.click(),setTimeout(()=>URL.revokeObjectURL(l),2e3)}function ce(t,o,{pH:r=7.4}={}){if(!Number.isFinite(r)||r<0||r>14)throw new RangeError("pH must be between 0 and 14.");r=+r.toFixed(3);let l=document.createElement("div"),h=l.attachShadow({mode:"open"});h.innerHTML=Ce,t.append(l);let e=n=>h.getElementById(n),c,S,y,k=!1,f=0,m=!1,s=n=>{c=null,e("view").hidden=!0,K(e("empty"),n)},a=n=>{Number.isFinite(n)&&(r=Math.max(0,Math.min(14,+n.toFixed(3))),g())},g=()=>{if(!c)return;let n=ie(c,r);e("ph").value=String(r),h.activeElement!==e("value")&&(e("value").value=Number.isInteger(r*100)?r.toFixed(2):+r.toFixed(3)),e("mean").textContent=W(n.meanCharge),e("dist").textContent=W(n.logD),K(e("why"),n.logDWarning||c.issues.find(u=>u.includes("logD"))),e("part").textContent=W(c.logP),e("logd").disabled=c.logP===null,e("logd").setAttribute("aria-pressed",String(k)),e("charges").setAttribute("aria-pressed",String(!k)),Se(e("plot"),c,n,k,S),e("legend").replaceChildren(...k?[E("span","","Predicted logD at pH "+r+" = "+W(n.logD))]:S.map(u=>{let H=E("span","");return H.append(se(u),J(u),E("strong","",ae(n.chargeFractions[u]))),H}));let x=Math.max(...Object.values(n.chargeFractions)),d=S.filter(u=>x-n.chargeFractions[u]<1e-10);e("status").textContent=d.length>1?"Equal leading fractions":"Dominant \xB7 "+J(d[0]);for(let u of e("forms").children){let H=+u.dataset.index,P=n.fractions[H];u.classList.toggle("top",Math.abs(P-n.fractions[n.dominant])<1e-10),u.querySelector("strong").textContent=ae(P),u.querySelector(".bar i").style.width=100*P+"%"}},w=n=>{if(!n)return s("Draw or import a molecule to see its pH profile.");if(!n.current)return s(n.issues.join(" "));c=n;let{sites:x,issues:d,reference:u,forms:H}=n;n.logP===null&&(k=!1),S=Object.keys(n.current.chargeFractions).map(Number).sort((v,A)=>A-v),e("title").textContent=u?.name||"Drawn molecule",e("badge").textContent=u?"Reference pKa":"Estimated pKa",e("badge").classList.toggle("estimate",!u);let P=x[0].confidence,R=e("confidence");if(R.hidden=!!u,R.replaceChildren(),P){let{level:v,withinOne:A,total:$}=P,L=v[0].toUpperCase()+v.slice(1);R.append(E("strong",v,L+" confidence"),E("span","",`${A} of ${$} calibration estimates in this band were within 1 pKa unit.`))}else u||R.append(E("strong","","Confidence unavailable"),E("span","","This group or combination of sites has no calibrated rating."));K(e("estimate"),!u&&d[0]),K(e("steps"),d.filter(v=>v.startsWith("Stepwise")||v.startsWith("Only")).join(" ")),e("citation").hidden=!u,u?(e("citation").href=u.url,e("citation").textContent=u.citation+" \u2197"):(e("citation").removeAttribute("href"),e("citation").textContent=""),e("sites").replaceChildren(...x.map((v,A)=>{let $=E("div","site"),L=E("button","focus",v.group);L.append(E("span","atom",(v.type==="acid"?"Acid":"Base")+" \xB7 atom "+v.atom)),L.title="Select atom "+v.atom+" on the drawing",L.onclick=()=>o.setSelection({atoms:[v.atom]});let F=E("button","pka",((u||n.method==="stepwise")&&x.length>1?"pKa "+(A+1)+"  \xB7  ":"pKa ")+(u?"":"\u2248 ")+(u?String(v.pKa):v.pKa.toFixed(1)));return F.disabled=v.pKa<0||v.pKa>14,F.title=F.disabled?"Outside the pH range":"Move the pH slider to this pKa",F.onclick=()=>a(v.pKa),$.append(L,F),$})),e("forms").replaceChildren(...H.map((v,A)=>{let $=E("div","form");$.dataset.index=A,$.style.setProperty("--color",X(v.charge));let L=E("div","spread"),F=E("span","row");if(F.append(se(v.charge),J(v.charge)),L.append(F,E("strong","")),$.append(L),v.image){let p=E("img","");p.alt="Representative structure at charge "+v.charge,p.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(v.image),$.append(p)}let U=E("div","bar");return U.append(E("i","")),$.append(E("span","pair",v.labels.join(" \xB7 ")),U),$})),e("empty").hidden=!0,e("view").hidden=!1,g()};function b(){let n=++f;clearTimeout(y),s("Reading the drawing\u2026"),y=setTimeout(async()=>{try{let x=await o.getIonization({pH:r,images:!0});n===f&&!m&&w(x)}catch(x){n===f&&!m&&s(x.message)}},110)}e("ph").oninput=n=>a(n.target.valueAsNumber),e("value").oninput=n=>{n.target.validity.valid&&a(n.target.valueAsNumber)},e("value").onblur=n=>{a(n.target.valueAsNumber),n.target.value=+r.toFixed(3)},e("value").onkeydown=n=>{n.key==="Enter"&&n.target.blur()};for(let n of h.querySelectorAll(".preset"))n.onclick=()=>a(+n.dataset.value);e("plot").onclick=n=>{let x=e("plot").getBoundingClientRect();a(Math.round(1400*(n.clientX-x.left-39)/(x.width-52))/100)},e("logd").onclick=()=>{k=!0,g()},e("charges").onclick=()=>{k=!1,g()},e("save").onclick=()=>Me(c,S);let i=new ResizeObserver(g);return i.observe(e("plot")),o.on("molchange",b),b(),{setPH:a,getPH:()=>r,refresh:b,destroy(){m=!0,clearTimeout(y),o.off("molchange",b),i.disconnect(),l.remove()}}}function Ee(){if(typeof document>"u")return null;if(document.currentScript?.src)return document.currentScript.src;if(import.meta.url)return import.meta.url;let t=/((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack||"");return t?t[1]:[...document.querySelectorAll("script[type=module][src]")].map(o=>o.src).find(o=>/\/chemica\.js([?#]|$)/.test(o))||null}var de=Ee(),le=de?new URL(de.replace(/[?#].*$/,"").replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/,""),document.baseURI).href:null,pe='Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.',ue=6e4;function ze(t,o){return oe(t,o,le)}var $e=["importStructure","pasteStructure","exportStructure","getExportWarnings","validateStructure","predictNMR","getIonization","getPkaReferences","showIonization","getProperties","showProperties","propertiesShown","showShortcuts","getSupportedFormats","isEmpty","clear","getDisplaySettings","setDisplaySettings","getSelection","setSelection","setHighlight","clean2d","aromatize","dearomatize","setServices","setAutoChirality","addTemplate"];function he(t,o){if(typeof t!="string")return t;let r=document.getElementById(t.replace(/^#/,""));if(!r)throw new Error(`Chemica: no ${o} with id "${t}"`);return r}var Pe=new Set(["pasteStructure"]);function Re(t,o){let r=0,l=null,h=!1,e=null,c=new Map,S=new Map,y=[],k=[];window.addEventListener("message",i=>{if(i.source!==t.contentWindow||i.origin!==o||i.data?.chemica!==1)return;let n=i.data;if(n.callback)S.get(n.callback)?.(...n.args);else if(c.has(n.reply)){n.snapshot!==void 0&&(e=n.snapshot);let x=c.get(n.reply);c.delete(n.reply),n.error!==void 0?x.reject(new Error(n.error)):x.resolve(n.result)}});let f=i=>t.contentWindow.postMessage({chemica:1,...i},o),m=(i,n,x,d=!1)=>new Promise((u,H)=>{let P={id:r+=1,method:i,args:n,callback:x};c.set(P.id,{resolve:u,reject:H,message:P,own:d}),f(P)}),s=()=>l!==null&&t.contentWindow===l,a=[];t.addEventListener("load",async()=>{let i=t.contentWindow,n=()=>t.contentWindow!==i,x=[...c.values()];c.clear();try{if(await m("hello",[],void 0,!0),S.set("snapshot",d=>{e=d}),h){for(let d of y)d.method!=="setHighlight"&&await m(d.method,d.args,d.callback,!0);await m("restoreSnapshot",[e],void 0,!0);for(let d of y)d.method==="setHighlight"&&await m(d.method,d.args,d.callback,!0)}await m("keepSnapshot",[],"snapshot",!0)}catch(d){n()||a.forEach(u=>u(d));return}if(!n()){l=i,h=!0;for(let d of x)d.own||(Pe.has(d.message.method)?d.reject(new Error(`The editor was moved in the page while ${d.message.method} was running; please repeat it`)):(c.set(d.message.id,d),f(d.message)));k.splice(0).forEach(d=>d())}});let g=()=>new Promise((i,n)=>{s()?i():(k.push(i),a.push(n))}),w=(i,n)=>{let x=n===void 0?-1:y.findIndex(d=>d.key===n);x>=0&&y.splice(x,1),y.push({...i,key:n})};return{call:async(i,n=[],x)=>{if(h&&!t.isConnected)throw new Error("Chemica: the editor is not in the page");s()||await g();let d;x&&(d=`cb${r+=1}`,S.set(d,x));let u=await m(i,n,d);return i==="on"?w({method:i,args:n,callback:d},`on ${n[0]}`):i==="setHighlight"?w({method:i,args:n},i):["addButton","addTemplate","addMolImportListener","setDisplaySettings"].includes(i)&&w({method:i,args:n,callback:d}),u},up:g}}var q=new Map;function Fe(t){return new URL(t).origin!==window.location.origin?null:(q.has(t)||q.set(t,fetch(`${t}editor.html`).then(async o=>o.ok&&(await o.text()).includes("chemica-root"),()=>!0).then(o=>{if(!o)throw q.delete(t),new Error(`Chemica: the editor files were not found in ${t}. ${pe}`)})),q.get(t))}async function Z(t,o,r){let l=he(t,"element"),h=o?new URL(String(o).replace(/\/?$/,"/"),document.baseURI).href:le;if(!h)throw new Error(`Chemica: the editor files were not found. ${pe}`);await Fe(h);let e=document.createElement("iframe");e.title="Chemical structure editor",e.style.cssText="width:100%;height:100%;border:0;display:block",e.allow="clipboard-read; clipboard-write",r?.toolbars&&(e.dataset.toolbars=r.toolbars),r?.hiddenButtons&&(e.dataset.hiddenButtons=String(r.hiddenButtons));let{call:c,up:S}=Re(e,new URL(h).origin),y,k=S();e.src=new URL("editor.html",h).href,l.append(e);try{await Promise.race([k,new Promise((s,a)=>{y=setTimeout(()=>a(new Error(`Chemica: no answer from ${e.src}`)),ue)})])}catch(s){throw e.remove(),s}finally{clearTimeout(y)}let f=Object.fromEntries($e.map(s=>[s,(...a)=>c(s,a)])),m=Object.create(null);return f.on=async(s,a)=>{if(m[s]){m[s].add(a);return}let g=m[s]=new Set([a]);try{await c("on",[s],()=>[...g].forEach(w=>w()))}catch(w){throw delete m[s],w}},f.off=async(s,a)=>{a?m[s]?.delete(a):m[s]?.clear()},f.addButton=(s,a)=>c("addButton",[s],a),f.addMolImportListener=s=>c("addMolImportListener",[],s),f.iframe=e,r&&await f.setDisplaySettings(r),f}function fe(t){return new Promise((o,r)=>{let l=he(t,"iframe"),h=Date.now(),e=()=>{let c;try{c=l.contentWindow?.chemica,l.contentWindow?.location.href}catch{r(new Error("Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()"));return}c?c.ready.then(()=>o(c),r):Date.now()-h>ue?r(new Error("Chemica: the iframe did not load editor.html")):setTimeout(e,50)};e()})}var me=t=>fe(t).then(o=>o.ready),ge=t=>fe(t).then(o=>o.marvin);typeof HTMLElement<"u"&&!customElements.get("chemica-editor")&&customElements.define("chemica-editor",class extends HTMLElement{connectedCallback(){if(this.ready)return;getComputedStyle(this).display==="inline"&&(this.style.display="block"),!this.style.height&&this.clientHeight===0&&(this.style.height="500px");let t={};this.hasAttribute("toolbars")&&(t.toolbars=this.getAttribute("toolbars")),this.hasAttribute("hidden-buttons")&&(t.hiddenButtons=this.getAttribute("hidden-buttons")),this.ready=Z(this,this.getAttribute("base")||void 0,t).then(async o=>(await o.on("molchange",()=>this.dispatchEvent(new CustomEvent("molchange",{bubbles:!0}))),await o.on("selectionchange",()=>this.dispatchEvent(new CustomEvent("selectionchange",{bubbles:!0}))),this.dispatchEvent(new CustomEvent("ready",{detail:o})),o)),this.ready.catch(o=>console.error(o))}async getStructure(t="mol"){return(await this.ready).exportStructure(t)}async setStructure(t,o=null){return(await this.ready).importStructure(o,t)}});var xe={createEditor:Z,getEditor:me,getPackage:ge,mountIonization:ce,mountNMR:ze,version:"0.8.4"};typeof window<"u"&&(window.Chemica=xe,window.ChemaxonMarvinJs??(window.ChemaxonMarvinJs={createEditor:Z}),window.MarvinJSUtil??(window.MarvinJSUtil={getEditor:me,getPackage:ge}));var _e=xe;export{Z as createEditor,_e as default,me as getEditor,ge as getPackage,ce as mountIonization,ze as mountNMR};
