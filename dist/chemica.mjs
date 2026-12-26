function T(e,o){if(typeof o!="number"||!Number.isFinite(o)||o<0||o>14)throw new RangeError("pH must be a number from 0 to 14.");let a=e.forms.map(g=>g.steps*o-g.offset),d=Math.max(...a),m=d+Math.log10(a.reduce((g,l)=>g+10**(l-d),0)),n={},s=e.sites.map(()=>0),b=0,w=null,x=a.map((g,l)=>{let{charge:c,protonated:p,unionized:v}=e.forms[l],k=10**(g-m);return n[c]=(n[c]||0)+k,b+=c*k,v&&e.logP!==null&&(w=e.logP+g-m),p.forEach((E,i)=>{s[i]+=k*E}),k});return{pH:o,fractions:x,chargeFractions:n,siteFractions:s,meanCharge:b,logD:w,dominant:a.indexOf(d)}}var L=`
:host {display:block;min-width:0;color:#152e38;background:white;--blue:#1854c3;--sea:#00756c;--soft:#576c79;--line:#dce5e9;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
[hidden]{display:none!important}
h2,h3,p{margin:0}
h2{font-size:23px;letter-spacing:-.55px;line-height:1.22}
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
.badge:before{content:"";width:6px;height:6px;background:currentColor;border-radius:100%}
.badge.estimate{background:#fff1d6;color:#86510f}
.sites{display:grid;gap:6px;margin-top:12px}
.site{display:flex;align-items:center;justify-content:space-between;gap:10px}
.focus{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;text-align:left;font-weight:550}
.focus:hover{color:var(--blue);text-decoration:underline}
.atom{font-size:12px;color:var(--soft);font-weight:400}
.pka,.preset,.csv{padding:4px 9px;border-radius:6px;background:#f0f5ff;color:#174eac;font-size:12px;font-weight:600;white-space:nowrap}
.pka:hover,.preset:hover,.csv:hover{background:#deeaff}
.pka:disabled{color:var(--soft);background:#edf1f5}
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
`;var G=["#00796d","#215ccc","#ba5224","#7246b8","#9d3e72","#577814","#504da2"],H=e=>G[e===0?0:e<0?2*-e-1:2*e]||"hsl("+e*137%360+" 65% 38%)",Y=e=>e>0?"+"+e:String(e).replace("-","\u2212"),U=e=>e>0&&e<1e-4?"<0.01%":e>.9999&&e<1?">99.99%":+(100*e).toFixed(2)+"%",P=e=>e==null?"\u2014":(Math.abs(e)<.005?0:e).toFixed(2).replace("-","\u2212"),A=e=>e===0?"Net 0":"Net "+Y(e),Z=`
<style>${L}</style>
<div id="empty" role="status" class="blank">Reading the drawing\u2026</div>
<div id="view" hidden>
  <section>
    <div class="spread"><h2 id="title"></h2><span id="badge" class="badge"></span></div>
    <div id="sites" class="sites"></div>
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
      <p>Measured constants give successive charge levels. Other sites use independent Henderson\u2013Hasselbalch estimates. pH changes affect the preview only.</p>
      <p>Estimated logD = neutral Wildman\u2013Crippen logP + log\u2081\u2080(unionized fraction). The model ignores ionic partitioning, solvent effects and ion pairing. Values can be especially uncertain at high ionization.</p>
      <a id="citation" target="_blank" rel="noopener noreferrer"></a>
    </details>
  </div>
</div>`;function y(e,o,a){let d=document.createElement(e);return d.className=o,a!=null&&(d.textContent=a),d}function F(e,o){e.hidden=!o,e.textContent=o||""}function B(e){let o=y("i","dot");return o.style.setProperty("--color",H(e)),o}function Q(e,o,a,d,m){let n=Math.max(245,e.clientWidth),s=e.clientHeight||178,b=39,w=n-13,x=s-31,g=13,l=i=>b+i/14*(w-b),c=o.curve.map(i=>i.logD),p=d?Math.floor(Math.min(...c)):0,v=d?Math.max(p+1,Math.ceil(Math.max(...c))):1,k=i=>x-(i-p)/(v-p)*(x-g);e.setAttribute("viewBox",`0 0 ${n} ${s}`),e.setAttribute("aria-label",(d?"Predicted logD":"Fraction at each net charge")+" from pH 0 to 14");let E='<g font-size="11" fill="#526776">';for(let i=0;i<=4;i++){let t=p+i*(v-p)/4;E+=`<path d="M${b} ${k(t)} H${w}" stroke="#e2e9ed"/><text x="${b-6}" y="${k(t)+4}" text-anchor="end">${d?+t.toFixed(2):Math.round(t*100)+"%"}</text>`}for(let i=0;i<=14;i+=2)E+=`<text x="${l(i)}" y="${x+15}" text-anchor="middle">${i}</text>`;E+=`<text x="${l(7)}" y="${s-1}" text-anchor="middle">pH</text></g>`;for(let{pKa:i}of o.sites)i>=0&&i<=14&&(E+=`<path d="M${l(i)} ${g}V${x}" stroke="#a6b4be" stroke-dasharray="3 3"/>`);E+=`<path d="M${l(a.pH)} ${g}V${x}" stroke="#4c5c6c" stroke-width="1.3"/>`;for(let i of d?[0]:m){let t=h=>d?h.logD:h.chargeFractions[i],f=d?"#6442b8":H(i),r=o.curve.map(h=>l(h.pH).toFixed(2)+","+k(t(h)).toFixed(2)).join(" ");E+=`<polyline fill="none" stroke="${f}" stroke-width="2.5" stroke-linejoin="round" points="${r}"/>
    <circle cx="${l(a.pH)}" cy="${k(t(a))}" r="4.5" fill="${f}" stroke="white" stroke-width="1.7"/>`}e.innerHTML=E}function ee(e,o){let a=[["pH","mean_charge","predicted_logD",...o.map(n=>"fraction_charge_"+n)]];for(let n of e.curve)a.push([n.pH,n.meanCharge,n.logD??"",...o.map(s=>n.chargeFractions[s])]);let d=URL.createObjectURL(new Blob([a.map(n=>n.join(",")).join(`
`)+`
`],{type:"text/csv"})),m=document.createElement("a");m.href=d,m.download="chemica-ionization.csv",m.click(),setTimeout(()=>URL.revokeObjectURL(d),2e3)}function N(e,o,{pH:a=7.4}={}){if(!Number.isFinite(a)||a<0||a>14)throw new RangeError("pH must be between 0 and 14.");let d=document.createElement("div"),m=d.attachShadow({mode:"open"});m.innerHTML=Z,e.append(d);let n=t=>m.getElementById(t),s,b,w,x=!1,g=0,l=!1,c=t=>{s=null,n("view").hidden=!0,F(n("empty"),t)},p=t=>{Number.isFinite(t)&&(a=Math.max(0,Math.min(14,t)),v())},v=()=>{if(!s)return;let t=T(s,a);n("ph").value=String(a),m.activeElement!==n("value")&&(n("value").value=Number.isInteger(a*100)?a.toFixed(2):+a.toFixed(3)),n("mean").textContent=P(t.meanCharge),n("dist").textContent=P(t.logD),n("part").textContent=P(s.logP),n("logd").disabled=s.logP===null,n("logd").setAttribute("aria-pressed",String(x)),n("charges").setAttribute("aria-pressed",String(!x)),Q(n("plot"),s,t,x,b),n("legend").replaceChildren(...x?[y("span","","Predicted logD at pH "+a+" = "+P(t.logD))]:b.map(r=>{let h=y("span","");return h.append(B(r),A(r),y("strong","",U(t.chargeFractions[r]))),h}));let f=t.fractions.filter(r=>Math.abs(t.fractions[t.dominant]-r)<1e-10).length>1;n("status").textContent=f?"Equal leading fractions":"Dominant \xB7 "+A(s.forms[t.dominant].charge);for(let r of n("forms").children){let h=+r.dataset.index,z=t.fractions[h];r.classList.toggle("top",Math.abs(z-t.fractions[t.dominant])<1e-10),r.querySelector("strong").textContent=U(z),r.querySelector(".bar i").style.width=100*z+"%"}},k=t=>{if(!t)return c("Draw or import a molecule to see its pH profile.");if(!t.current)return c(t.issues.join(" "));s=t;let{sites:f,issues:r,reference:h,forms:z}=t;t.logP===null&&(x=!1),b=Object.keys(t.current.chargeFractions).map(Number).sort((u,M)=>M-u),n("title").textContent=h?.name||"Drawn molecule",n("badge").textContent=h?"Reference pKa":"Estimated pKa",n("badge").classList.toggle("estimate",!h),F(n("estimate"),!h&&r[0]),F(n("why"),r.find(u=>u.includes("logD"))),F(n("steps"),r.filter(u=>u.startsWith("Stepwise")||u.startsWith("Only")).join(" ")),n("citation").hidden=!h,h&&(n("citation").href=h.url,n("citation").textContent=h.citation+" \u2197"),n("sites").replaceChildren(...f.map((u,M)=>{let S=y("div","site"),$=y("button","focus",u.group);$.append(y("span","atom",(u.type==="acid"?"Acid":"Base")+" \xB7 atom "+u.atom)),$.title="Select atom "+u.atom+" on the drawing",$.onclick=()=>o.setSelection({atoms:[u.atom]});let C=y("button","pka",(h&&f.length>1?"pKa "+(M+1)+"  \xB7  ":"pKa ")+(h?"":"\u2248 ")+(h?String(u.pKa):u.pKa.toFixed(1)));return C.disabled=u.pKa<0||u.pKa>14,C.title=C.disabled?"Outside the pH range":"Move the pH slider to this pKa",C.onclick=()=>p(u.pKa),S.append($,C),S})),n("forms").replaceChildren(...z.map((u,M)=>{let S=y("div","form");S.dataset.index=M,S.style.setProperty("--color",H(u.charge));let $=y("div","spread"),C=y("span","row");if(C.append(B(u.charge),A(u.charge)),$.append(C,y("strong","")),S.append($),u.image){let j=y("img","");j.alt="Representative structure at charge "+u.charge,j.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(u.image),S.append(j)}let D=y("div","bar");return D.append(y("i","")),S.append(y("span","pair",u.labels.join(" \xB7 ")),D),S})),n("empty").hidden=!0,n("view").hidden=!1,v()};function E(){let t=++g;clearTimeout(w),c("Reading the drawing\u2026"),w=setTimeout(async()=>{try{let f=await o.getIonization({pH:a,images:!0});t===g&&!l&&k(f)}catch(f){t===g&&!l&&c(f.message)}},110)}n("ph").oninput=t=>p(t.target.valueAsNumber),n("value").oninput=t=>{t.target.validity.valid&&p(t.target.valueAsNumber)},n("value").onblur=t=>{p(t.target.valueAsNumber),t.target.value=+a.toFixed(3)},n("value").onkeydown=t=>{t.key==="Enter"&&t.target.blur()};for(let t of m.querySelectorAll(".preset"))t.onclick=()=>p(+t.dataset.value);n("plot").onclick=t=>{let f=n("plot").getBoundingClientRect();p(Math.round(1400*(t.clientX-f.left-39)/(f.width-52))/100)},n("logd").onclick=()=>{x=!0,v()},n("charges").onclick=()=>{x=!1,v()},n("save").onclick=()=>ee(s,b);let i=new ResizeObserver(v);return i.observe(n("plot")),o.on("molchange",E),E(),{setPH:p,getPH:()=>a,refresh:E,destroy(){l=!0,clearTimeout(w),o.off("molchange",E),i.disconnect(),d.remove()}}}function te(){if(typeof document>"u")return null;if(document.currentScript?.src)return document.currentScript.src;if(import.meta.url)return import.meta.url;let e=/((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack||"");return e?e[1]:[...document.querySelectorAll("script[type=module][src]")].map(o=>o.src).find(o=>/\/chemica\.js([?#]|$)/.test(o))||null}var O=te(),ne=O?new URL(O.replace(/[?#].*$/,"").replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/,""),document.baseURI).href:null,W='Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.',K=6e4,oe=["importStructure","pasteStructure","exportStructure","getExportWarnings","validateStructure","getIonization","getPkaReferences","showIonization","getProperties","showProperties","propertiesShown","showShortcuts","getSupportedFormats","isEmpty","clear","getDisplaySettings","setDisplaySettings","getSelection","setSelection","setHighlight","clean2d","aromatize","dearomatize","setServices","setAutoChirality","addTemplate"];function _(e,o){if(typeof e!="string")return e;let a=document.getElementById(e.replace(/^#/,""));if(!a)throw new Error(`Chemica: no ${o} with id "${e}"`);return a}var ie=new Set(["pasteStructure"]);function re(e,o){let a=0,d=null,m=!1,n=null,s=new Map,b=new Map,w=[],x=[];window.addEventListener("message",i=>{if(i.source!==e.contentWindow||i.origin!==o||i.data?.chemica!==1)return;let t=i.data;if(t.callback)b.get(t.callback)?.(...t.args);else if(s.has(t.reply)){t.snapshot!==void 0&&(n=t.snapshot);let f=s.get(t.reply);s.delete(t.reply),t.error!==void 0?f.reject(new Error(t.error)):f.resolve(t.result)}});let g=i=>e.contentWindow.postMessage({chemica:1,...i},o),l=(i,t,f,r=!1)=>new Promise((h,z)=>{let u={id:a+=1,method:i,args:t,callback:f};s.set(u.id,{resolve:h,reject:z,message:u,own:r}),g(u)}),c=()=>d!==null&&e.contentWindow===d,p=[];e.addEventListener("load",async()=>{let i=e.contentWindow,t=()=>e.contentWindow!==i,f=[...s.values()];s.clear();try{if(await l("hello",[],void 0,!0),b.set("snapshot",r=>{n=r}),m){for(let r of w)r.method!=="setHighlight"&&await l(r.method,r.args,r.callback,!0);await l("restoreSnapshot",[n],void 0,!0);for(let r of w)r.method==="setHighlight"&&await l(r.method,r.args,r.callback,!0)}await l("keepSnapshot",[],"snapshot",!0)}catch(r){t()||p.forEach(h=>h(r));return}if(!t()){d=i,m=!0;for(let r of f)r.own||(ie.has(r.message.method)?r.reject(new Error(`The editor was moved in the page while ${r.message.method} was running; please repeat it`)):(s.set(r.message.id,r),g(r.message)));x.splice(0).forEach(r=>r())}});let v=()=>new Promise((i,t)=>{c()?i():(x.push(i),p.push(t))}),k=(i,t)=>{let f=t===void 0?-1:w.findIndex(r=>r.key===t);f>=0&&w.splice(f,1),w.push({...i,key:t})};return{call:async(i,t=[],f)=>{if(m&&!e.isConnected)throw new Error("Chemica: the editor is not in the page");c()||await v();let r;f&&(r=`cb${a+=1}`,b.set(r,f));let h=await l(i,t,r);return i==="on"?k({method:i,args:t,callback:r},`on ${t[0]}`):i==="setHighlight"?k({method:i,args:t},i):["addButton","addTemplate","addMolImportListener","setDisplaySettings"].includes(i)&&k({method:i,args:t,callback:r}),h},up:v}}var R=new Map;function ae(e){return new URL(e).origin!==window.location.origin?null:(R.has(e)||R.set(e,fetch(`${e}editor.html`).then(async o=>o.ok&&(await o.text()).includes("chemica-root"),()=>!0).then(o=>{if(!o)throw R.delete(e),new Error(`Chemica: the editor files were not found in ${e}. ${W}`)})),R.get(e))}async function I(e,o,a){let d=_(e,"element"),m=o?new URL(String(o).replace(/\/?$/,"/"),document.baseURI).href:ne;if(!m)throw new Error(`Chemica: the editor files were not found. ${W}`);await ae(m);let n=document.createElement("iframe");n.title="Chemical structure editor",n.style.cssText="width:100%;height:100%;border:0;display:block",n.allow="clipboard-read; clipboard-write",a?.toolbars&&(n.dataset.toolbars=a.toolbars),a?.hiddenButtons&&(n.dataset.hiddenButtons=String(a.hiddenButtons));let{call:s,up:b}=re(n,new URL(m).origin),w,x=b();n.src=new URL("editor.html",m).href,d.append(n);try{await Promise.race([x,new Promise((c,p)=>{w=setTimeout(()=>p(new Error(`Chemica: no answer from ${n.src}`)),K)})])}catch(c){throw n.remove(),c}finally{clearTimeout(w)}let g=Object.fromEntries(oe.map(c=>[c,(...p)=>s(c,p)])),l={};return g.on=async(c,p)=>{if(!l[c]){l[c]=new Set;try{await s("on",[c],()=>[...l[c]].forEach(v=>v()))}catch(v){throw delete l[c],v}}l[c].add(p)},g.off=async(c,p)=>{p?l[c]?.delete(p):l[c]?.clear()},g.addButton=(c,p)=>s("addButton",[c],p),g.addMolImportListener=c=>s("addMolImportListener",[],c),g.iframe=n,a&&await g.setDisplaySettings(a),g}function V(e){return new Promise((o,a)=>{let d=_(e,"iframe"),m=Date.now(),n=()=>{let s;try{s=d.contentWindow?.chemica,d.contentWindow?.location.href}catch{a(new Error("Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()"));return}s?s.ready.then(()=>o(s),a):Date.now()-m>K?a(new Error("Chemica: the iframe did not load editor.html")):setTimeout(n,50)};n()})}var q=e=>V(e).then(o=>o.ready),J=e=>V(e).then(o=>o.marvin);typeof HTMLElement<"u"&&!customElements.get("chemica-editor")&&customElements.define("chemica-editor",class extends HTMLElement{connectedCallback(){if(this.ready)return;getComputedStyle(this).display==="inline"&&(this.style.display="block"),!this.style.height&&this.clientHeight===0&&(this.style.height="500px");let e={};this.hasAttribute("toolbars")&&(e.toolbars=this.getAttribute("toolbars")),this.hasAttribute("hidden-buttons")&&(e.hiddenButtons=this.getAttribute("hidden-buttons")),this.ready=I(this,this.getAttribute("base")||void 0,e).then(async o=>(await o.on("molchange",()=>this.dispatchEvent(new CustomEvent("molchange",{bubbles:!0}))),await o.on("selectionchange",()=>this.dispatchEvent(new CustomEvent("selectionchange",{bubbles:!0}))),this.dispatchEvent(new CustomEvent("ready",{detail:o})),o)),this.ready.catch(o=>console.error(o))}async getStructure(e="mol"){return(await this.ready).exportStructure(e)}async setStructure(e,o=null){return(await this.ready).importStructure(o,e)}});var X={createEditor:I,getEditor:q,getPackage:J,mountIonization:N,version:"0.8.1"};typeof window<"u"&&(window.Chemica=X,window.ChemaxonMarvinJs??(window.ChemaxonMarvinJs={createEditor:I}),window.MarvinJSUtil??(window.MarvinJSUtil={getEditor:q,getPackage:J}));var he=X;export{I as createEditor,he as default,q as getEditor,J as getPackage,N as mountIonization};
