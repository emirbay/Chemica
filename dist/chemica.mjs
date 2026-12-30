var Ue="H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(" "),We=new Set("Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv".split(" "));var He=8*1024*1024,G=e=>{if(!/^[+-]?\d+$/.test(String(e).trim()))throw new Error("Invalid integer in the connection table.");let n=Number(e);if(!Number.isSafeInteger(n))throw new Error("Integer outside the supported range.");return n},xt=e=>{if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(String(e).trim())||!(Math.abs(Number(e))<=1e6))throw new Error("Missing or invalid 3D coordinates.");return Number(e)};function wt(e){let n=e.split(`
`),a=n.findIndex((h,g)=>g>=4&&/^M  END\s*$/.test(h));if(a<0||!/V[23]000\s*$/.test(n[3]))throw new Error("Choose a 3D MOL or SDF file (V2000 or V3000).");let s=n.slice(0,a+1).join(`
`)+`
`,l=[],t=[],o=[],z=new Map,y=new Set;function k(h,g,x,M,d){if(h<1||z.has(h))throw new Error("Invalid or repeated atom number.");if((g==="D"||g==="T")&&(d=g==="D"?2:3,g="H"),!Ue.includes(g))throw new Error("A 3D record must contain ordinary element symbols.");z.set(h,l.length),l.push({element:g,charge:M,isotope:d,editorId:null,fileId:h}),o.push(x.map(xt))}function p(h,g,x){let M=z.get(h),d=z.get(g),r=Math.min(h,g)+"-"+Math.max(h,g);if(M==null||d==null||M===d||y.has(r))throw new Error("Invalid or repeated bond.");if(![1,2,3,4,9,10].includes(x))throw new Error("Unsupported bond type in 3D file.");y.add(r),t.push({a:M,b:d,order:x<=3?x:1,type:x})}function w(h,g){if(h<1||h>999||g<0||g>2e3)throw new Error("Each 3D record needs 1\u2013999 atoms and at most 2,000 bonds.");return[h,g]}if(n[3].includes("V2000")){let[h,g]=w(G(n[3].slice(0,3)),G(n[3].slice(3,6)));if(a<4+h+g)throw new Error("Incomplete 3D record.");for(let x=0;x<h;x++){let M=n[4+x],d=G(M.slice(36,39).trim()||0);if(d<0||d>7)throw new Error("Invalid atom charge.");k(x+1,M.slice(31,34).trim(),[M.slice(0,10),M.slice(10,20),M.slice(20,30)],d?4-d:0,0);let r=G(M.slice(34,36).trim()||0);r&&(l[x].massDifference=r)}for(let x of n.slice(4+h,4+h+g))p(G(x.slice(0,3)),G(x.slice(3,6)),G(x.slice(6,9)));for(let x of n.slice(4+h+g,a)){if(!/^M  (CHG|ISO)\s/.test(x))continue;let[,M,d,...r]=x.trim().split(/\s+/);if(2*G(d)!==r.length)throw new Error("Invalid atom properties.");for(let m=0;m<r.length;m+=2){let v=l[G(r[m])-1];if(!v)throw new Error("Unknown atom number in 3D file.");v[M==="CHG"?"charge":"isotope"]=G(r[m+1])}}}else{let d=function(r,m){let v=h.indexOf("BEGIN "+r);if(!m&&v<0)return[];if(v<0||h.indexOf("END "+r)!==v+m+1)throw new Error("Incorrect V3000 "+r+" count.");return h.slice(v+1,v+1+m).map(S=>S.split(/\s+/))},h=n.slice(4,a).join(`
`).replace(/-\nM  V30 /g,"").split(`
`).map(r=>r.replace(/^M  V30 /,"").trim()),g=h.find(r=>r.startsWith("COUNTS "))?.split(/\s+/);if(!g||!h.includes("END CTAB"))throw new Error("Incomplete V3000 structure.");let[x,M]=w(G(g[1]),G(g[2]));for(let[r,m,v,S,T,N,...F]of d("ATOM",x)){let O=B=>G(F.find(L=>L.startsWith(B+"="))?.split("=")[1]??0);k(G(r),m,[v,S,T],O("CHG"),O("MASS"))}for(let[,r,m,v]of d("BOND",M))p(G(m),G(v),G(r))}if(n[1].slice(20,22)!=="3D"&&!o.some(h=>h[2]!==0))throw new Error("This record looks 2D. Open a 3D file or generate coordinates from the drawing.");if(new Set(o.map(h=>h.join(","))).size!==l.length)throw new Error("Multiple atoms share identical coordinates.");let D=[];return(l.some(h=>We.has(h.element))||t.some(h=>h.type===9))&&D.push("Metal or coordination structure. Positions and connections come directly from the file. No coordination geometry was predicted."),t.some(h=>h.type===4)&&D.push("Aromatic bonds are shown as single sticks."),{source:"file",title:n[0].trim(),atoms:l,bonds:t,warnings:D,energyUnit:null,forceField:null,conformers:[{coordinates:o,molfile:s,energy:null,relativeEnergy:null}],sdf:e.replace(/\n?$/,`
`)+`$$$$
`}}function ve(e){if(typeof e!="string"||!e.trim()||e.length>He)throw new Error("Choose a nonempty 3D MOL or SDF up to 8 MiB.");let n=e.replace(/^\uFEFF/,"").replace(/\r\n?/g,`
`).split(/^\${4}[ \t]*(?:\n|$)/m);if(n.at(-1).trim()||n.pop(),n.length>500)throw new Error("Open at most 500 records at a time.");return n.map((a,s)=>{try{return wt(a)}catch(l){throw new Error("Record "+(s+1)+". "+l.message)}})}var Ve={C:[65,82,104],H:[232,239,247],O:[236,57,63],N:[52,101,232],P:[245,131,43],S:[247,193,35],F:[100,211,161],Cl:[42,183,95],Br:[174,65,44],I:[135,75,190],Gd:[29,161,167],Na:[143,94,217],K:[134,70,176],Cu:[194,104,55],Fe:[179,85,47],Zn:[104,128,169],Mg:[93,175,90],Ca:[94,157,79]},vt={H:1.2,C:1.7,O:1.52,N:1.55,F:1.47,Cl:1.75,Br:1.85,I:1.98,S:1.8,P:1.8,Gd:2.35,Na:2.15,K:2.4},ie=(e,n)=>e.map((a,s)=>a-n[s]),re=(e,n)=>e.reduce((a,s,l)=>a+s*n[l],0),he=e=>e.map(n=>n/Math.hypot(...e)),Ke=([e,n,a],[s,l,t])=>[n*t-a*l,a*s-e*t,e*l-n*s],se=(e,n,a)=>e.map((s,l)=>s*Math.cos(a)+n[l]*Math.sin(a));function Ge(e){let[n,a,s]=e;if(!s)return Math.hypot(...ie(n,a));let l=re(he(ie(n,a)),he(ie(s,a)));return Math.acos(Math.max(-1,Math.min(1,l)))*180/Math.PI}function yt(e){let[n]=e,a=[1,0,0],s=[0,1,0],l=0;for(let z of e)for(let y of e){let k=ie(z,y);re(k,k)>l&&(l=re(k,k),a=he(k))}let t=0;for(let z of[...e,n.map((y,k)=>y+ +(k===(Math.abs(a[1])<.9?1:0))*.01)]){let y=ie(z,n),k=ie(y,a.map(p=>p*re(a,y)));re(k,k)>t&&(t=re(k,k),s=he(k))}let o=he(Ke(a,s));return s=se(s,o,.42),[se(a,s,.2),se(s,a,-.2),se(o,Ke(o,a),-.42)]}function Ye(e,n,a){let s=e.getContext("2d"),l,t,o,z,y,k,p,w,D,h,g,x,M,d,r=1,m=!1,v=!0,S=[],T=1,N=i=>v||l[i].element!=="H",F=i=>{let f=vt[l[i].element]??1.95;return m?f:l[i].element==="H"?.235:.235*f};function O(){let i=o.filter((E,c)=>N(c));if(!i.length){y=o,k=1;return}let f=[0,1,2].map(E=>i.reduce((c,u)=>c+u[E],0)/i.length);y=o.map(E=>ie(E,f)),k=Math.max(...y.map((E,c)=>N(c)?Math.hypot(...E)+F(c):0))}function B(){if(!o)return;let i=o.filter((f,E)=>l[E].element!=="H");z=yt(i.length>=3?i:o),r=1,O(),_()}function L(i,f){let[E,c,u]=z,C=se(u,E,-i);z=[se(E,u,i),se(c,C,-f),se(C,c,f)],_()}function $(i){r=Math.max(.35,Math.min(4,r*i)),_()}function U(i,f,E,c,u,C=0){let[A,P,b]=i,H=f?f[0]-A:0,R=f?f[1]-P:0,Y=f?f[2]-b:0,j=Math.hypot(H,R);if(f&&j<.01)return;let q=f?H/j:1,J=f?R/j:0,K=f?Y/j:0,I=Math.hypot(1,K);A-=J*C,P+=q*C;let oe=Math.max(0,Math.floor(A+Math.min(0,H)-E)),de=Math.min(x-1,Math.ceil(A+Math.max(0,H)+E)),Ee=Math.min(M-1,Math.ceil(P+Math.max(0,R)+E)),gt=Math.max(0,Math.floor(P+Math.min(0,R)-E)),me=D.data;for(let pe=gt;pe<=Ee;pe++)for(let ue=oe;ue<=de;ue++){let fe=(ue-A)*q+(pe-P)*J,ge=(pe-P)*q-(ue-A)*J,Fe=E*E-ge*ge-(f?0:fe*fe);if(Fe<=0)continue;let be=Math.sqrt(Fe),Ie=fe+be*K/I;if(f&&(Ie<0||Ie>j))continue;let Te=b+fe*K+be*I,xe=pe*x+ue;if(Te<=h[xe])continue;h[xe]=Te,g[xe]=u;let $e=f?-be*K/I:fe,_e=($e*q-ge*J)/E,Be=($e*J+ge*q)/E,De=be/(I*E),bt=Math.max(0,-.4*_e-.61*Be+.68*De),je=Math.max(0,-.24*_e-.34*Be+.909*De),ze=.49+.49*bt+.12*De,Oe=96*je**26+9*je**4,we=xe*4;me[we]=c[0]*ze+Oe,me[we+1]=c[1]*ze+Oe,me[we+2]=c[2]*ze+Oe,me[we+3]=255}}function X(){if(w=0,!o||!e.clientWidth||!e.clientHeight)return;let i=e.clientWidth,f=e.clientHeight;d=Math.min(2,1250/Math.max(i,f)),(!D||x!==Math.round(i*d)||M!==Math.round(f*d))&&(x=e.width=Math.round(i*d),M=e.height=Math.round(f*d),D=s.createImageData(x,M),h=new Float32Array(x*M),g=new Int16Array(x*M)),h.fill(-1/0),g.fill(-1),D.data.fill(0);let E=r*Math.min(x-32*d,M-30*d)/(2*k);if(p=y.map((u,C)=>[x/2+re(u,z[0])*E,M/2-re(u,z[1])*E,re(u,z[2])*E,F(C)*E]),!m)for(let{a:u,b:C,order:A,type:P}of t){if(!N(u)||!N(C))continue;let b=p[u],H=p[C],R=b.map((Y,j)=>(Y+H[j])/2);for(let Y=0;Y<A;Y++){let j=(Y-(A-1)*.5)*E*.2,q=E*(A===1?.115:.073);if(P===9||P===10){for(let K=0;K<6;K++){let I=oe=>b.map((de,Ee)=>de+(H[Ee]-de)*oe);U(I(K/6),I((K+.58)/6),E*.062,[65,134,154],-1)}continue}let J=K=>(Ve[l[K].element]??[41,154,165]).map(I=>I*.72+53);U(b,R,q,J(u),-1,j),U(R,H,q,J(C),-1,j)}}p.forEach((u,C)=>{N(C)&&U(u,null,u[3],Ve[l[C].element]??[41,154,165],C)}),s.putImageData(D,0,0),s.save(),s.scale(d,d);let c=S.filter(N);if(T>1&&c.length>1){s.beginPath();for(let u of c)s.lineTo(p[u][0]/d,p[u][1]/d);s.strokeStyle="white",s.lineWidth=4,s.stroke(),s.strokeStyle="#1455bd",s.lineWidth=2,s.setLineDash([4,3]),s.stroke(),s.setLineDash([])}c.forEach((u,C)=>{let[A,P,,b]=p[u].map(H=>H/d);s.beginPath(),s.arc(A,P,b+3,0,2*Math.PI),s.lineWidth=4,s.strokeStyle="white",s.stroke(),s.lineWidth=2,s.strokeStyle="#1969d2",s.stroke(),T!==1&&(s.fillStyle="#1754bb",s.beginPath(),s.arc(A,P-b-4,8,0,2*Math.PI),s.fill(),s.textAlign="center",s.fillStyle="white",s.font="bold 11px system-ui",s.fillText(String(C+1),A,P-b))}),s.restore()}function _(){w||(w=requestAnimationFrame(X))}function ee(i){if(!g)return-1;let f=e.getBoundingClientRect(),E=Math.floor((i.clientX-f.left)*d),c=Math.floor((i.clientY-f.top)*d);return E>=0&&E<x&&c>=0&&c<M?g[c*x+E]:-1}let V=new Map,te,ne,Q=()=>Math.hypot(...ie(...V.values()));e.onpointerdown=i=>{!o||i.button!==0||(e.setPointerCapture(i.pointerId),V.set(i.pointerId,[i.clientX,i.clientY]),te=V.size>1,te&&(ne=Q()))},e.onpointermove=i=>{if(!o)return;if(!V.has(i.pointerId)){let c=ee(i);e.style.cursor=c<0?"grab":"pointer",a(c);return}let[f,E]=ie([i.clientX,i.clientY],V.get(i.pointerId));if(!(!te&&Math.hypot(f,E)<3)&&(te=!0,a(-1),V.set(i.pointerId,[i.clientX,i.clientY]),V.size===1&&L(f*.013,E*.013),V.size===2)){let c=Q();ne&&c&&$(c/ne),ne=c}},e.onpointerup=i=>{V.delete(i.pointerId)&&!te&&n(ee(i))},e.onpointercancel=e.onlostpointercapture=i=>V.delete(i.pointerId),e.onpointerleave=()=>a(-1),e.onwheel=i=>{i.preventDefault(),$(Math.exp(-i.deltaY*.0015))},e.onkeydown=i=>{let f={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]};if(f[i.key])L(...f[i.key]);else if(i.key==="+"||i.key==="=")$(1.2);else if(i.key==="-")$(1/1.2);else if(i.key==="Home")B();else return;i.preventDefault()};let le=new ResizeObserver(_);return le.observe(e),{show(i,f){({atoms:l,bonds:t}=i),o=i.conformers[f].coordinates,B()},style(i,f){m=i,v=f,o&&(O(),_())},mark(i,f){S=i,T=f,_()},reset:B,magnify:$,destroy(){le.disconnect(),cancelAnimationFrame(w)}}}var kt=`<style>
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
  <div id="scene">
    <div class="row" id="toolbar">
      <select id="style" aria-label="Display style"><option value="ball">Ball and stick</option><option value="space">Space filling</option></select>
      <label><input type="checkbox" id="hydrogens" checked>Hydrogens</label>
    </div>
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
    <div class="row" id="calc"><span id="count"></span><select id="rank" aria-label="Conformer order" aria-describedby="rankNote"><option value="ml">ML + diversity</option><option value="diverse">Diverse first</option><option value="energy">Lowest energy first</option></select></div>
    <p id="rankNote"></p>
    <div id="list" role="group" aria-label="Conformers with relative energies"></div>
    <p id="scale"><span>Number \xB7 Energy rank</span><span>Bars \xB7 Relative MMFF94 energy</span></p>
    <p id="warning" hidden></p>
    <div class="row" id="actions"><button id="mol">Current MOL</button><button id="sdf">All as SDF</button></div>
    <details><summary>How to read the 3D model</summary>
    <p id="method">Each row is an optimized shape of the same molecule. Zero marks the lowest energy found in this sample. Longer bars mean higher energy. Sampling can miss other shapes. The energies do not predict populations in solution.</p>
    <p>Distances use \xE5ngstr\xF6ms. Pick the vertex second for an angle. Added hydrogens are numbered within the 3D model only. Hiding them does not change exports.</p>
    <p id="how">OpenChemLib generates coordinates from the drawing with explicit hydrogens and optimizes them locally with MMFF94. Structures closer than 0.30 \xC5 after heavy-atom alignment share one row. Auto samples up to 10, 20, 32 or 50 candidates depending on flexibility and size. ML + diversity uses XGBoost trained on organic crystal structures to suggest a first shape and then show different alternatives. The ranking is a guide. The first shape may differ from a measured crystal or a shape in solution. Diverse first uses energy and shape alone. You can also sort by energy.</p></details>
  </div>
</div>`;function Ze(e){return e.source==="file"?e.sdf:e.conformers.map((n,a)=>{let s=(t,o)=>">  <"+t+`>
`+o+`

`,l=n.energy==null?s("CHEMICA_LAYOUT",e.source):s("CONFORMER",a+1)+s("MMFF94_KCAL_MOL",n.energy.toFixed(6))+s("RELATIVE_KCAL_MOL",n.relativeEnergy.toFixed(6))+(e.mlOrder?s("ML_DIVERSITY_RANK",e.mlOrder.indexOf(a)+1):"")+(e.diverseOrder?s("DIVERSE_RANK",e.diverseOrder.indexOf(a)+1):"");return n.molfile+l+(e.warnings.length?s("CHEMICA_WARNINGS",e.warnings.join(" ")):"")+`$$$$
`}).join("")}function Ct(e,n){let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([e],{type:"chemical/x-mdl-"+(n==="mol"?"molfile":"sdfile")})),a.download="chemica-3d."+n,a.click(),setTimeout(()=>URL.revokeObjectURL(a.href),1e3)}function Xe(e,n,a={}){let s=document.createElement("div"),l=s.attachShadow({mode:"open"});l.innerHTML=kt,e.append(s);let t=c=>l.getElementById(c),o,z=0,y=[],k=1,p=0,w=!1,D=!1,h,g=0,x=a.maxConformers,M="ml",d,r,m=0,v=l.querySelector("canvas"),S=Ye(v,X,B),T=()=>t("hydrogens").checked,N=c=>T()||o.atoms[c].element!=="H",F=Array.from(t("mode").children),O=c=>{let{element:u,editorId:C,fileId:A,isotope:P,charge:b,massDifference:H}=o.atoms[c];return(P||"")+u+(!P&&H?" (mass "+(H>0?"+":"")+H+")":"")+(b?(b>0?"+":"\u2212")+(Math.abs(b)===1?"":Math.abs(b)):"")+(A?" \xB7 file "+A:C?" "+C:" \xB7 added "+(c+1))};function B(c){t("hint").textContent=o?.atoms[c]?O(c):"Drag to rotate \xB7 Scroll or pinch to zoom"}function L(){if(!o)return;S.mark(y,k),t("clear").disabled=!y.length;let c=t("reading");c.removeAttribute("data-value");let u=y.map(O).join(" \u2013 ");if(k>1&&new Set(y.map(C=>o.atoms[C].fragment)).size>1)c.textContent="Choose atoms in one fragment. Their relative placement across fragments is arbitrary.";else if(k>1&&y.length===k){let C=Ge(y.map(A=>o.conformers[z].coordinates[A]));c.textContent=u+" \xB7 "+(k===2?C.toFixed(3)+" \xC5":C.toFixed(1)+"\xB0"),c.dataset.value=C}else{let C=k===1?"Select an atom":k===2?["Pick two atoms","Pick a second atom"][y.length]:["Pick three atoms","Pick the vertex","Pick the last atom"][y.length];c.textContent=u&&k===1?u:[u,C].filter(Boolean).join(" \xB7 ")}}let $=()=>y.map(c=>o.atoms[c].editorId).filter(Boolean);async function U(){if(w||!o||d)return;let c=++g,u=await n.getSelection();if(c!==g||w||!o)return;let C=String(u?.atoms||"").split(",").filter(Boolean).map(Number),A=$();C.length===A.length&&C.every(P=>A.includes(P))||(y=C.map(P=>o.atoms.findIndex(b=>b.editorId===P)).filter(P=>P>=0&&N(P)),k>1&&(y=y.slice(0,k)),L())}function X(c){!o||w||(g++,c<0?y=[]:k===1||y.length>=k?y=[c]:y.includes(c)||y.push(c),L(),d||n.setSelection({atoms:$()}))}function _(){let c=t("target");c.replaceChildren(new Option("Pick atom\u2026","")),o.atoms.forEach((u,C)=>{N(C)&&c.add(new Option(O(C),C))}),S.style(t("style").value==="space",T()),y.some(u=>!N(u))&&X(-1)}function ee(c){if(o?.conformers[c]){z=c;for(let u of t("list").children)u.setAttribute("aria-pressed",String(Number(u.dataset.index)===c));S.show(o,c),B(-1),L()}}function V(c){g++,o=c,y=[],t("pending").hidden=!0,t("content").hidden=!1,t("warning").textContent=o.warnings.join(" "),t("warning").hidden=!o.warnings.length;let u=o.conformers,C=u[0].energy!=null,A=!!d;t("heading").textContent=A?"File coordinates":r===o?"Separate fragments":C?"Conformers":o.source==="water"?"Water":"Isolated ion",t("origin").textContent=A?"Imported 3D":"From drawing",t("back").hidden=!A,t("sample").hidden=A||!C,t("parts").hidden=!(d?.length>1||r);for(let R of["list","rank","rankNote","method","how","scale"])t(R).hidden=!C;t("count").textContent=C?u.length+" kept of "+o.attempted:A?(o.title?o.title.slice(0,80)+" \xB7 ":"")+o.atoms.length+" atoms \xB7 Original coordinates, no optimization":o.atoms.length+" atoms \xB7 Illustrative positions";let P=u.at(-1).relativeEnergy,b=t("rank");b.options[0].disabled=!o.mlOrder,b.value=M==="ml"&&!o.mlOrder?"diverse":M,b.disabled=u.length<2;let H=C?b.value==="ml"?o.mlOrder:b.value==="diverse"&&o.diverseOrder?o.diverseOrder:[...u.keys()]:[];t("limit").options[0].textContent=C&&!x&&o.maxConformers?"Auto \xB7 "+o.maxConformers:"Auto",t("rankNote").textContent=u.length<2?"Only one shape was retained.":b.value==="ml"?"XGBoost uses energy, shape and crystal torsion data to suggest a first shape.":b.value==="energy"?"Lowest to highest energy in this sample.":o.rankingReason||"The first shape balances energy and geometry. Later rows show distinct alternatives.",t("list").replaceChildren(...H.map(R=>{let{relativeEnergy:Y}=u[R],j=document.createElement("button");j.dataset.index=R,j.dataset.first=R===H[0];let q=document.createElement("b");q.textContent=String(R+1).padStart(2,"0");let J=document.createElement("i"),K=document.createElement("i");K.style.width=(P?100*Y/P:0)+"%",J.append(K);let I=Y.toFixed(2)+" kcal/mol";return j.setAttribute("aria-label","Conformer "+(R+1)+", "+I),j.title="MMFF94 energy "+u[R].energy.toFixed(4)+" kcal/mol",j.append(q,J,I),j.onclick=()=>ee(R),j})),t("list").scrollTop=0,_(),ee(H[0]??0),A||U()}function te(c){r=c.fragments?c:null;let u=t("part");u.replaceChildren(),r&&(u.add(new Option("All "+c.fragments.length+" fragments \xB7 separate","")),c.fragments.forEach((C,A)=>{let P=C.atoms.length===1?C.atoms[0].element:C.atoms.length+" atoms";u.add(new Option("Fragment "+(A+1)+" \xB7 "+P,A))})),V(c)}function ne(c){if(w)return;let u=ve(c);return m++,p++,clearTimeout(h),d=u,r=null,t("fileError").hidden=!0,t("part").replaceChildren(...u.map((C,A)=>new Option(A+1+" / "+u.length+" \xB7 "+(C.title||"Untitled"),A))),V(u[0]),u.length}t("part").onchange=c=>{let u=c.target.value;V(d?d[u]:u===""?r:r.fragments[u])},t("rank").onchange=()=>{M=t("rank").value,V(o)},t("open").onclick=()=>t("file").click(),t("file").onchange=async c=>{let[u]=c.target.files;if(!u)return;let C=++m;c.target.value="";try{if(u.size>He)throw new Error("Choose a MOL or SDF file up to 8 MiB.");let A=await u.text();!w&&C===m&&ne(A)}catch(A){if(w||C!==m)return;t("fileError").textContent=A.message,t("fileError").hidden=!1}},t("back").onclick=f;function Q(c,u=!1){o=null,y=[],t("message").textContent=c,t("retry").hidden=!u,t("smaller").hidden=!u||!c.includes("timed out")||x!=null&&x<=5,t("pending").hidden=!1,t("content").hidden=!0}async function le(){if(D||w||d)return;let c=p;D=!0;try{let u=await n.generateConformers({...a,maxConformers:x});if(w||c!==p)return;u?te(u):Q("Draw or import a molecule to see its 3D structure.")}catch(u){!w&&c===p&&Q(u.message,!0)}finally{D=!1,!w&&!d&&c!==p&&i()}}function i(){clearTimeout(h),h=setTimeout(le,250)}function f(){w||(p++,m++,d=r=null,t("back").hidden=t("fileError").hidden=!0,t("origin").textContent="From drawing",Q("Generating and optimizing conformers\u2026"),i())}F.forEach((c,u)=>c.onclick=()=>{k=u+1,F.forEach(C=>C.setAttribute("aria-pressed",String(C===c))),X(-1)}),t("target").onchange=c=>{c.target.value!==""&&X(Number(c.target.value)),c.target.value=""},t("limit").add(new Option("Auto","",!1,x==null));for(let c of[...new Set([1,5,10,20,32,50,x].filter(Boolean))].sort((u,C)=>u-C))t("limit").add(new Option(c,c,!1,c===x));t("limit").onchange=()=>{x=Number(t("limit").value)||void 0,f()},t("clear").onclick=()=>X(-1),t("retry").onclick=f,t("smaller").onclick=()=>{x=5,t("limit").value="5",f()},t("hydrogens").onchange=t("style").onchange=_,t("in").onclick=()=>S.magnify(1.2),t("out").onclick=()=>S.magnify(1/1.2),t("reset").onclick=S.reset;for(let c of["mol","sdf"])t(c).insertAdjacentHTML("afterbegin",'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>'),t(c).onclick=()=>Ct(c==="mol"?o.conformers[z].molfile:d?d.map(Ze).join(""):Ze(o),c);function E(){d||f()}return n.on("molchange",E),n.on("selectionchange",U),f(),{refresh:f,load3D:ne,getIndex:()=>o?z:null,setIndex:ee,destroy(){w||(w=!0,clearTimeout(h),n.off("molchange",E),n.off("selectionchange",U),S.destroy(),d=r=o=null,s.remove())}}}var ye=[["all","All solvents"],["CDCl3","CDCl\u2083","Chloroform-D1 (CDCl3)"],["DMSO-d6","DMSO-d\u2086","Dimethylsulphoxide-D6 (DMSO-D6, C2D6SO)"],["D2O","D\u2082O","Deuteriumoxide (D2O)"],["CD3OD","CD\u2083OD","Methanol-D4 (CD3OD)"],["acetone-d6","Acetone-d\u2086","Acetone-D6 ((CD3)2CO)"],["CCl4","CCl\u2084","TETRACHLORO-METHANE (CCl4)"]];function Ae(e){if(!ye.some(([n])=>n===e))throw new RangeError("Unsupported \xB9H solvent. Choose a listed solvent or all.");return e}var qe=`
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
`;var Ne={C:["C","#255bcd"],CH:["CH","#007c73"],CH2:["CH\u2082","#804cb1"],CH3:["CH\u2083","#c05222"],CH4:["CH\u2084","#8b3c70"]},ce=(e,n)=>e+" "+n+(e===1?"":"s"),ke=e=>e==="all"?"Pooled":ye.find(([n])=>n===e)[1],Mt=`
<style>${qe}</style>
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
</div>`;function Z(e,n="span"){let a=document.createElement(n);return a.textContent=e,a}function Je(e){let[n,a]=Ne[e]||[e.replace(/[2-4]/g,l=>"\u2080\u2081\u2082\u2083\u2084"[l]),"#607485"],s=Z(n);return s.className="type",s.style.setProperty("--tint",a),s.prepend(document.createElement("i")),s}function Qe(e){return e?e[0].toUpperCase()+e.slice(1):"No match"}function St(e,n,a){let s=[["group_id","parent_atom_ids","hydrogen_atom_ids","group_type","expected_h","status","exchangeable","unresolved","predicted_ppm","hose_level","observations","reference_structures","reference_sd_ppm","refined","confidence","deuterium_present","tritium_present","ambiguous_stereo","source","license","requested_solvent","solvent_used","unordered_pair","pair_gap_ppm","pair_structures","pair_level","pair_solvent","aromatic_reference_ppm","aromatic_correction_ppm","oxygen_environment","limited_reference"]];for(let l of e)s.push([l.id,l.atoms.join(" "),l.hydrogens.join(" "),l.type,l.count,l.status,l.exchangeable,l.unresolved,l.ppm,l.level,l.observations,l.structures,l.std,l.refined,l.confidence,a.deuterated,a.tritiated,a.ambiguousStereo,a.source,n,a.solvent,l.solventUsed,!!l.unordered,l.pairGap,l.pairStructures,l.pairLevel,l.pairSolvent,l.referencePpm,l.aromaticCorrection,l.oxygenEnvironment,l.observations==null?"":l.observations===1]);et(s,"chemica-1h.csv")}function Et(e,n,a){if(a.nucleus==="1H")return St(e,n,a);let s=[["atom_ids","carbon_type","predicted_ppm","hose_level","whole_molecule","observations","reference_sd_ppm","source","license","confidence","formal_charges_present","deuterium_as_hydrogen","refined","reference_structures","experimental_ppm","experimental_source","limited_reference","reference_ppm","ridge_correction_ppm","ridge_family"]];for(let l of e)s.push([l.atoms.join(" "),l.type,l.ppm,l.level,l.saturated??"",l.observations,l.std,"nmrshiftdb2",n,l.confidence,a.hasFormalCharge,a.deuterated,l.refined??"",l.structures,l.experimentalPpm,l.experimentalPpm==null?"":a.reference.url,l.observations==null?"":l.observations===1,l.referencePpm??l.ppm,l.ridgeCorrection,l.ridgeFamily]);et(s,"chemica-13c.csv")}function et(e,n){let a=document.createElement("a");a.download=n,a.href=URL.createObjectURL(new Blob([e.map(s=>s.join(",")).join(`
`)+`
`],{type:"text/csv"})),a.click(),setTimeout(()=>URL.revokeObjectURL(a.href),2e3)}var ae=19;function Dt(e,n,a,s,l,t){let o=Math.max(180,e.clientWidth),z=l-s,y=g=>ae+(o-2*ae)*(l-g)/z,k=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,25,50,100,200,500].find(g=>g*(o-2*ae)/z>=35)||1e3,p=n.filter(g=>g.ppm>=s&&g.ppm<=l);e.setAttribute("viewBox",`0 0 ${o} 187`);let w="";for(let g=Math.ceil(s/k);g<=Math.floor(l/k);g++){let x=+(g*k).toFixed(2),M=y(x);w+=`<path d="M${M} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${M}" y="174" fill="#526978" text-anchor="middle">${x}</text>`}w+=`<path d="M${ae} 155H${o-ae}" stroke="#8297a4"/>`;let D=[[],[]],h=new Set;for(let g of p.sort((x,M)=>Number(a(M))-Number(a(x)))){if(t&&h.has(g.ppm))continue;h.add(g.ppm);let x=y(g.ppm),M=Ne[g.type]?.[1]||"#607485",d=t?n.filter(m=>m.ppm===g.ppm).reduce((m,v)=>m+v.count,0):0,r=D.findIndex(m=>m.every(v=>Math.abs(v-x)>36));r>=0&&(D[r].push(x),w+=`<text x="${x}" y="${r?31:15}" fill="${M}" text-anchor="middle">${g.ppm.toFixed(t?2:1)}</text>`),a(g)&&(w+=`<rect x="${x-5}" y="37" width="10" height="118" fill="${M}" opacity=".13"/>`),w+=`<path class="line" d="M${x} 43V155" stroke="${M}" stroke-width="${a(g)?3.5:2}" stroke-linecap="round"><title>${g.ppm.toFixed(2)} ppm \xB7 ${t?d+"H \xB7 ":""}${t?"Environment":"HOSE"} level ${g.level}${g.saturated?" (whole molecule)":""} \xB7 ${Qe(g.confidence)} confidence \xB7 ${g.atoms.join(", ")}</title></path>`}e.innerHTML=w+'<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>'}function tt(e,n,a,{nucleus:s="13C",solvent:l="all"}={}){if(s!=="13C"&&s!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");let t,o,z=Ae(l),y=document.createElement("div"),k=y.attachShadow({mode:"open"});k.innerHTML=Mt,e.append(y);let p=i=>k.getElementById(i),w=p("plot"),D=n.iframe?.src||a||document.baseURI;p("license").href=new URL("nmr/LICENSE-nmrshiftdb2.txt",D);for(let[i,f]of ye)p("solvent").add(new Option(f,i));p("solvent").value=z;function h(i){d||i===z||(z=Ae(i),p("solvent").value=z,o&&Q())}p("solvent").onchange=i=>h(i.target.value);function g(i){if(i!=="13C"&&i!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");if(d||t===i)return;t=i,o=i==="1H";let f=o?"Proton":"Carbon";p(o?"nucleus-1h":"nucleus-13c").checked=!0,p("heading").textContent=o?"\xB9H NMR":"\xB9\xB3C NMR",p("save").title="Download "+f.toLowerCase()+" assignments",p("assignment-title").textContent=f+" assignments",p("results").classList.toggle("proton",o),k.querySelector(".head .count").hidden=!o,p("level-title").title=o?"Environment match level, 3 to 5":"HOSE match level, 2 to 5",p("conditions").hidden=!o,p("proton-help").hidden=!o,p("carbon-help").hidden=o,p("data").href=new URL(o?"nmr/1h.json.gz":"nmr/13c.json.gz",D),w.setAttribute("aria-label","Predicted "+f.toLowerCase()+" spectrum with decreasing ppm from left to right"),p("tip").textContent=o?"Select a stick or row to locate its atoms. Drag to zoom. Counts come from the drawing.":"Choose a peak or row to select its atoms. Drag across the spectrum to zoom.",p("support").textContent=o?"Expected \xB9H counts include equivalent sites. Confidence reflects reference support. Splitting is not simulated.":"Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.",Q()}p("nucleus").onchange=i=>g(i.target.value);let x,M=0,d=!1,r=[],m=[],v=new Set,S,T,N,F,O,B=i=>i.atoms.some(f=>v.has(f))||!!i.hydrogens?.some(f=>v.has(f));function L(){!m.length||!w.clientWidth||(p("full").disabled=p("out").disabled=N===S&&F===T,p("in").disabled=F-N<=(o?.100001:1),Dt(w,m,B,N,F,o))}function $(i,f){f=Math.min(T-S,Math.max(o?.1:1,f)),N=Math.max(S,Math.min(T-f,i-f/2)),F=N+f,L()}function U(i){let f=m.find(E=>B(E)&&E.ppm>=N&&E.ppm<=F);$(f?.ppm??(N+F)/2,(F-N)*i)}p("in").onclick=()=>U(.5),p("out").onclick=()=>U(2),p("full").onclick=()=>$((S+T)/2,T-S);let X=i=>Math.min(w.clientWidth-ae,Math.max(ae,i.clientX-w.getBoundingClientRect().left)),_=i=>F-(i-ae)/(w.clientWidth-2*ae)*(F-N);w.onpointerdown=i=>{!i.isPrimary||i.button!==0||(w.setPointerCapture(i.pointerId),O=X(i))},w.onpointermove=i=>{if(O==null||!i.isPrimary)return;let f=X(i);p("brush").setAttribute("x",Math.min(O,f)),p("brush").setAttribute("width",Math.abs(O-f))},w.onpointercancel=()=>{O=null,L()},w.onpointerup=i=>{if(O==null||!i.isPrimary)return;let f=O,E=X(i);if(O=null,Math.abs(f-E)>6)return $((_(f)+_(E))/2,Math.abs(_(f)-_(E)));L();let c=m.filter(u=>u.ppm>=N&&u.ppm<=F).sort((u,C)=>Math.abs(u.ppm-_(E))-Math.abs(C.ppm-_(E)))[0];c&&Math.abs(c.ppm-_(E))<=Math.abs(_(14)-_(0))&&V([...new Set(m.filter(u=>u.ppm===c.ppm).flatMap(u=>u.atoms))])};async function ee(){if(d)return;let i=M,f=await n.getSelection();if(d||i!==M)return;v=new Set(String(f?.atoms||"").split(",").filter(Boolean).map(Number)),Array.from(p("rows").children).forEach((c,u)=>c.setAttribute("aria-pressed",String(B(r[u])))),p("reset").hidden=!r.some(B);let E=m.find(B);E&&(E.ppm<N||E.ppm>F)?$(E.ppm,F-N):L()}async function V(i){await n.setSelection({atoms:i}),d||await ee()}p("reset").onclick=()=>V([]);function te(i,f=!1){O=null,r=m=[],p("rows").replaceChildren(),w.replaceChildren(),p("save").onclick=null,p("message").textContent=i,p("retry").hidden=!f,p("results").hidden=!0,p("status").hidden=!1}function ne(i){if(!i)return te("Draw or import a molecule to predict its "+(o?"\xB9H":"\xB9\xB3C")+" spectrum.");m=i.signals,r=[...m,...i.unmatched,...i.exchangeable||[]];let f=i.unmatched.reduce((b,H)=>b+H.atoms.length,0),{warnings:E,reference:c}=i;p("save").onclick=()=>Et(r,"https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt",i),p("status").hidden=!0,p("results").hidden=!1,p("spectrum").hidden=!m.length;let u=o?null:f?i.carbonCount-f+" of "+ce(i.carbonCount,"carbon")+" matched":ce(i.carbonCount,"carbon"),C=i.exchangeable?.reduce((b,H)=>b+H.count,0);p("summary").textContent=o?[ce(i.protonCount,"proton"),ce(m.length,"assignment"),C&&C+" exchangeable",f&&ce(i.unmatched.length,"unmatched group")].filter(Boolean).join(" \xB7 "):u+" \xB7 "+ce(m.length,"assignment")+(i.method==="HOSE+ridge"?" \xB7 HOSE + ridge":" \xB7 HOSE");let A=o&&z!=="all"&&m.length>0;if(p("solvent-summary").hidden=!A,A&&(p("solvent-summary").textContent=i.solventMatches+" of "+m.length+" shifts use "+ke(z)+" references \xB7 "+(m.length-i.solventMatches)+" pooled"+(m.some(b=>b.unordered)?". For pairs this counts the midpoint. Each row lists the gap source.":"")),p("badge").hidden=!m.length,p("notice").hidden=!E.length,p("notice").replaceChildren(...E.map(b=>Z(b,"p"))),p("reference").hidden=!c,c){let H=r.filter(R=>R.experimentalPpm!=null).sort((R,Y)=>Y.experimentalPpm-R.experimentalPpm).map(R=>(R.atoms.length===1?"Atom ":"Atoms ")+R.atoms.join(", ")+" \xB7 "+R.experimentalPpm+" ppm");p("sample").textContent=[c.sample+" in "+c.solvent,...H].join(`
`),p("source").href=c.url,p("source").textContent=c.citation+" \u2197"}p("support").hidden=!m.length;let P=[...new Set([...Object.keys(Ne),...m.map(b=>b.type)])];return p("legend").replaceChildren(...P.filter(b=>m.some(H=>H.type===b)).map(Je)),p("rows").replaceChildren(...r.map(b=>{let H=document.createElement("button");H.className="grid",H.title=b.level?(o?"Environment level ":"HOSE level ")+b.level+(b.saturated?", covering the whole molecule":"")+(b.refined?", refined using "+b.structures+" structures":"")+" \xB7 Select "+ce(b.atoms.length,"atom"):"No matching environment",o&&(H.dataset.group=b.id,H.dataset.status=b.status,b.unordered&&(H.title+=" \xB7 Unordered pair, separation "+b.pairGap+" ppm from "+b.pairStructures+" structures"),b.exchangeable&&(H.title="Exchangeable proton. Shift omitted."),b.unresolved&&(H.title+=" \xB7 Coincident proton estimates"));let R=Z(b.exchangeable?"Exchange":Qe(b.confidence));R.className="rating "+(b.confidence||"missing");let Y=document.createElement("span");Y.className="stats";let j=Z(b.observations??"\u2014"),q=Z(b.std?.toFixed(2)??"\u2014");j.prepend(Z("Refs ")),q.prepend(Z("SD ")),Y.append(j,q);let J=Z(b.level??"\u2014");if(J.className="level",H.append(Z(b.ppm?.toFixed(2)??"\u2014","strong"),Je(b.type),Z(b.atoms.join(", "))),o){let I=Z(b.count+"H");I.className="count",H.append(I)}if(H.append(J,R,Y),b.unresolved||b.unordered){let I=Z(b.unresolved?"Tied":"Pair");I.className=b.unresolved?"unresolved":"pair",H.firstChild.append(I)}if(A&&b.solventUsed){let I=b.unordered?"Midpoint \xB7 "+ke(b.solventUsed)+"   /   Gap \xB7 "+ke(b.pairSolvent):ke(b.solventUsed),oe=Z(I);oe.className="solvent-used",H.append(oe)}let K=b.ridgeCorrection??b.aromaticCorrection;if(K!=null){let I=K<0?"\u2212":"+",oe=o?"Aromatic":"Ridge",de=Z(oe+" correction "+I+Math.abs(K).toFixed(o?3:2)+" ppm");de.className="correction",H.append(de),H.title+=" \xB7 Reference median "+b.referencePpm+" ppm before "+oe.toLowerCase()+" correction"}if(b.observations===1){let I=Z("Limited reference data \xB7 1 observation");I.className="limited",H.append(I),H.title+=" \xB7 Single observation. Spread unavailable."}return H.onclick=()=>V(b.atoms),H})),T=F=o?Math.max(12,Math.ceil((m[0]?.ppm||0)+.5)):Math.max(220,Math.ceil((m[0]?.ppm||0)/10)*10),S=N=o?Math.min(0,Math.floor((m.at(-1)?.ppm||0)-.2)):Math.min(0,Math.floor((m.at(-1)?.ppm||0)/10)*10),L(),ee()}function Q(){if(d)return;let i=++M;clearTimeout(x),te(o?"Preparing \xB9H prediction\u2026":"Preparing \xB9\xB3C prediction\u2026"),x=setTimeout(async()=>{try{let f=await n.predictNMR(o?{nucleus:t,solvent:z}:{nucleus:t});!d&&i===M&&await ne(f)}catch(f){!d&&i===M&&te(f.message,!0)}},160)}p("retry").onclick=Q;let le=new ResizeObserver(L);return le.observe(w),n.on("selectionchange",ee),n.on("molchange",Q),g(s),{getNucleus:()=>t,setNucleus:g,getSolvent:()=>z,setSolvent:h,refresh:Q,destroy(){d=!0,clearTimeout(x),n.off("molchange",Q),n.off("selectionchange",ee),le.disconnect(),y.remove()}}}function nt(e,n){if(typeof n!="number"||!Number.isFinite(n)||n<0||n>14)throw new RangeError("pH must be a number from 0 to 14.");let a=e.forms.map(D=>D.steps*n-D.offset),s=Math.max(...a),l=s+Math.log10(a.reduce((D,h)=>D+10**(h-s),0)),t={},o=e.sites.map(()=>0),z=0,y=null,k=a.map((D,h)=>{let{charge:g,protonated:x,unionized:M}=e.forms[h],d=10**(D-l);return t[g]=(t[g]||0)+d,z+=g*d,M&&e.logP!==null&&(y=e.logP+D-l),x.forEach((r,m)=>{o[m]+=d*r}),d}),p=y===null?null:10**(y-e.logP),w=p!==null&&p<.01?"Less than 1% is uncharged. Predicted logD can be much too low because the model ignores partitioning of charged forms.":null;return{pH:n,neutralFraction:p,logDWarning:w,fractions:k,chargeFractions:t,siteFractions:o,meanCharge:z,logD:y,dominant:a.indexOf(s)}}var ot=`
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
`;var zt=["#00796d","#215ccc","#ba5224","#7246b8","#9d3e72","#577814","#504da2"],Re=e=>zt[e===0?0:e<0?2*-e-1:2*e]||"hsl("+e*137%360+" 65% 38%)",Ot=e=>e>0?"+"+e:String(e).replace("-","\u2212"),rt=e=>e>0&&e<1e-4?"<0.01%":e>.9999&&e<1?">99.99%":+(100*e).toFixed(2)+"%",Ce=e=>e==null?"\u2014":(Math.abs(e)<.005?0:e).toFixed(2).replace("-","\u2212"),Pe=e=>e===0?"Net 0":"Net "+Ot(e),Ht=`
<style>${ot}</style>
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
</div>`;function W(e,n,a){let s=document.createElement(e);return s.className=n,a!=null&&(s.textContent=a),s}function Me(e,n){e.hidden=!n,e.textContent=n||""}function it(e){let n=W("i","dot");return n.style.setProperty("--color",Re(e)),n}function At(e,n,a,s,l){let t=Math.max(245,e.clientWidth),o=e.clientHeight||178,z=39,y=t-13,k=o-31,p=13,w=d=>z+d/14*(y-z),D=n.curve.map(d=>d.logD),h=s?Math.floor(Math.min(...D)):0,g=s?Math.max(h+1,Math.ceil(Math.max(...D))):1,x=d=>k-(d-h)/(g-h)*(k-p);e.setAttribute("viewBox",`0 0 ${t} ${o}`),e.setAttribute("aria-label",(s?"Predicted logD":"Fraction at each net charge")+" from pH 0 to 14");let M='<g font-size="11" fill="#526776">';for(let d=0;d<=4;d++){let r=h+d*(g-h)/4;M+=`<path d="M${z} ${x(r)} H${y}" stroke="#e2e9ed"/><text x="${z-6}" y="${x(r)+4}" text-anchor="end">${s?+r.toFixed(2):Math.round(r*100)+"%"}</text>`}for(let d=0;d<=14;d+=2)M+=`<text x="${w(d)}" y="${k+15}" text-anchor="middle">${d}</text>`;M+=`<text x="${w(7)}" y="${o-1}" text-anchor="middle">pH</text></g>`;for(let{pKa:d}of n.sites)d>=0&&d<=14&&(M+=`<path d="M${w(d)} ${p}V${k}" stroke="#a6b4be" stroke-dasharray="3 3"/>`);M+=`<path d="M${w(a.pH)} ${p}V${k}" stroke="#4c5c6c" stroke-width="1.3"/>`;for(let d of s?[0]:l){let r=S=>s?S.logD:S.chargeFractions[d],m=s?"#6442b8":Re(d),v=n.curve.map(S=>w(S.pH).toFixed(2)+","+x(r(S)).toFixed(2)).join(" ");M+=`<polyline fill="none" stroke="${m}" stroke-width="2.5" stroke-linejoin="round" points="${v}"/>
    <circle cx="${w(a.pH)}" cy="${x(r(a))}" r="4.5" fill="${m}" stroke="white" stroke-width="1.7"/>`}e.innerHTML=M}function Nt(e,n){let a=[["pH","mean_charge","predicted_logD",...n.map(t=>"fraction_charge_"+t)]];for(let t of e.curve)a.push([t.pH,t.meanCharge,t.logD??"",...n.map(o=>t.chargeFractions[o])]);let s=URL.createObjectURL(new Blob([a.map(t=>t.join(",")).join(`
`)+`
`],{type:"text/csv"})),l=document.createElement("a");l.href=s,l.download="chemica-ionization.csv",l.click(),setTimeout(()=>URL.revokeObjectURL(s),2e3)}function at(e,n,{pH:a=7.4}={}){if(!Number.isFinite(a)||a<0||a>14)throw new RangeError("pH must be between 0 and 14.");a=+a.toFixed(3);let s=document.createElement("div"),l=s.attachShadow({mode:"open"});l.innerHTML=Ht,e.append(s);let t=r=>l.getElementById(r),o,z,y,k=!1,p=0,w=!1,D=r=>{o=null,t("view").hidden=!0,Me(t("empty"),r)},h=r=>{Number.isFinite(r)&&(a=Math.max(0,Math.min(14,+r.toFixed(3))),g())},g=()=>{if(!o)return;let r=nt(o,a);t("ph").value=String(a),l.activeElement!==t("value")&&(t("value").value=Number.isInteger(a*100)?a.toFixed(2):+a.toFixed(3)),t("mean").textContent=Ce(r.meanCharge),t("dist").textContent=Ce(r.logD),Me(t("why"),r.logDWarning||o.issues.find(S=>S.includes("logD"))),t("part").textContent=Ce(o.logP),t("logd").disabled=o.logP===null,t("logd").setAttribute("aria-pressed",String(k)),t("charges").setAttribute("aria-pressed",String(!k)),At(t("plot"),o,r,k,z),t("legend").replaceChildren(...k?[W("span","","Predicted logD at pH "+a+" = "+Ce(r.logD))]:z.map(S=>{let T=W("span","");return T.append(it(S),Pe(S),W("strong","",rt(r.chargeFractions[S]))),T}));let m=Math.max(...Object.values(r.chargeFractions)),v=z.filter(S=>m-r.chargeFractions[S]<1e-10);t("status").textContent=v.length>1?"Equal leading fractions":"Dominant \xB7 "+Pe(v[0]);for(let S of t("forms").children){let T=+S.dataset.index,N=r.fractions[T];S.classList.toggle("top",Math.abs(N-r.fractions[r.dominant])<1e-10),S.querySelector("strong").textContent=rt(N),S.querySelector(".bar i").style.width=100*N+"%"}},x=r=>{if(!r)return D("Draw or import a molecule to see its pH profile.");if(!r.current)return D(r.issues.join(" "));o=r;let{sites:m,issues:v,reference:S,forms:T}=r;r.logP===null&&(k=!1),z=Object.keys(r.current.chargeFractions).map(Number).sort((O,B)=>B-O),t("title").textContent=S?.name||"Drawn molecule",t("badge").textContent=S?"Reference pKa":"Estimated pKa",t("badge").classList.toggle("estimate",!S);let N=m[0].confidence,F=t("confidence");if(F.hidden=!!S,F.replaceChildren(),N){let{level:O,withinOne:B,total:L}=N,$=O[0].toUpperCase()+O.slice(1);F.append(W("strong",O,$+" confidence"),W("span","",`${B} of ${L} calibration estimates in this band were within 1 pKa unit.`))}else S||F.append(W("strong","","Confidence unavailable"),W("span","","This group or combination of sites has no calibrated rating."));Me(t("estimate"),!S&&v[0]),Me(t("steps"),v.filter(O=>O.startsWith("Stepwise")||O.startsWith("Only")).join(" ")),t("citation").hidden=!S,S?(t("citation").href=S.url,t("citation").textContent=S.citation+" \u2197"):(t("citation").removeAttribute("href"),t("citation").textContent=""),t("sites").replaceChildren(...m.map((O,B)=>{let L=W("div","site"),$=W("button","focus",O.group);$.append(W("span","atom",(O.type==="acid"?"Acid":"Base")+" \xB7 atom "+O.atom)),$.title="Select atom "+O.atom+" on the drawing",$.onclick=()=>n.setSelection({atoms:[O.atom]});let U=W("button","pka",((S||r.method==="stepwise")&&m.length>1?"pKa "+(B+1)+"  \xB7  ":"pKa ")+(S?"":"\u2248 ")+(S?String(O.pKa):O.pKa.toFixed(1)));return U.disabled=O.pKa<0||O.pKa>14,U.title=U.disabled?"Outside the pH range":"Move the pH slider to this pKa",U.onclick=()=>h(O.pKa),L.append($,U),L})),t("forms").replaceChildren(...T.map((O,B)=>{let L=W("div","form");L.dataset.index=B,L.style.setProperty("--color",Re(O.charge));let $=W("div","spread"),U=W("span","row");if(U.append(it(O.charge),Pe(O.charge)),$.append(U,W("strong","")),L.append($),O.image){let _=W("img","");_.alt="Representative structure at charge "+O.charge,_.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(O.image),L.append(_)}let X=W("div","bar");return X.append(W("i","")),L.append(W("span","pair",O.labels.join(" \xB7 ")),X),L})),t("empty").hidden=!0,t("view").hidden=!1,g()};function M(){let r=++p;clearTimeout(y),D("Reading the drawing\u2026"),y=setTimeout(async()=>{try{let m=await n.getIonization({pH:a,images:!0});r===p&&!w&&x(m)}catch(m){r===p&&!w&&D(m.message)}},110)}t("ph").oninput=r=>h(r.target.valueAsNumber),t("value").oninput=r=>{r.target.validity.valid&&h(r.target.valueAsNumber)},t("value").onblur=r=>{h(r.target.valueAsNumber),r.target.value=+a.toFixed(3)},t("value").onkeydown=r=>{r.key==="Enter"&&r.target.blur()};for(let r of l.querySelectorAll(".preset"))r.onclick=()=>h(+r.dataset.value);t("plot").onclick=r=>{let m=t("plot").getBoundingClientRect();h(Math.round(1400*(r.clientX-m.left-39)/(m.width-52))/100)},t("logd").onclick=()=>{k=!0,g()},t("charges").onclick=()=>{k=!1,g()},t("save").onclick=()=>Nt(o,z);let d=new ResizeObserver(g);return d.observe(t("plot")),n.on("molchange",M),M(),{setPH:h,getPH:()=>a,refresh:M,destroy(){w=!0,clearTimeout(y),n.off("molchange",M),d.disconnect(),s.remove()}}}function Pt(){if(typeof document>"u")return null;if(document.currentScript?.src)return document.currentScript.src;if(import.meta.url)return import.meta.url;let e=/((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack||"");return e?e[1]:[...document.querySelectorAll("script[type=module][src]")].map(n=>n.src).find(n=>/\/chemica\.js([?#]|$)/.test(n))||null}var st=Pt(),lt=st?new URL(st.replace(/[?#].*$/,"").replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/,""),document.baseURI).href:null,dt='Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.',ct=6e4;function Rt(e,n,a){return tt(e,n,lt,a)}var Lt=["importStructure","pasteStructure","exportStructure","getExportWarnings","validateStructure","generateConformers","predictNMR","getIonization","getPkaReferences","showIonization","getProperties","showProperties","propertiesShown","showShortcuts","getSupportedFormats","isEmpty","clear","getDisplaySettings","setDisplaySettings","getSelection","setSelection","setHighlight","clean2d","aromatize","dearomatize","setServices","setAutoChirality","addTemplate"];function pt(e,n){if(typeof e!="string")return e;let a=document.getElementById(e.replace(/^#/,""));if(!a)throw new Error(`Chemica: no ${n} with id "${e}"`);return a}var Ft=new Set(["pasteStructure"]);function It(e,n){let a=0,s=null,l=!1,t=null,o=new Map,z=new Map,y=[],k=[];window.addEventListener("message",d=>{if(d.source!==e.contentWindow||d.origin!==n||d.data?.chemica!==1)return;let r=d.data;if(r.callback)z.get(r.callback)?.(...r.args);else if(o.has(r.reply)){r.snapshot!==void 0&&(t=r.snapshot);let m=o.get(r.reply);o.delete(r.reply),r.error!==void 0?m.reject(new Error(r.error)):m.resolve(r.result)}});let p=d=>e.contentWindow.postMessage({chemica:1,...d},n),w=(d,r,m,v=!1)=>new Promise((S,T)=>{let N={id:a+=1,method:d,args:r,callback:m};o.set(N.id,{resolve:S,reject:T,message:N,own:v}),p(N)}),D=()=>s!==null&&e.contentWindow===s,h=[];e.addEventListener("load",async()=>{let d=e.contentWindow,r=()=>e.contentWindow!==d,m=[...o.values()];o.clear();try{if(await w("hello",[],void 0,!0),z.set("snapshot",v=>{t=v}),l){for(let v of y)v.method!=="setHighlight"&&await w(v.method,v.args,v.callback,!0);await w("restoreSnapshot",[t],void 0,!0);for(let v of y)v.method==="setHighlight"&&await w(v.method,v.args,v.callback,!0)}await w("keepSnapshot",[],"snapshot",!0)}catch(v){r()||h.forEach(S=>S(v));return}if(!r()){s=d,l=!0;for(let v of m)v.own||(Ft.has(v.message.method)?v.reject(new Error(`The editor was moved in the page while ${v.message.method} was running; please repeat it`)):(o.set(v.message.id,v),p(v.message)));k.splice(0).forEach(v=>v())}});let g=()=>new Promise((d,r)=>{D()?d():(k.push(d),h.push(r))}),x=(d,r)=>{let m=r===void 0?-1:y.findIndex(v=>v.key===r);m>=0&&y.splice(m,1),y.push({...d,key:r})};return{call:async(d,r=[],m)=>{if(l&&!e.isConnected)throw new Error("Chemica: the editor is not in the page");D()||await g();let v;m&&(v=`cb${a+=1}`,z.set(v,m));let S=await w(d,r,v);return d==="on"?x({method:d,args:r,callback:v},`on ${r[0]}`):d==="setHighlight"?x({method:d,args:r},d):["addButton","addTemplate","addMolImportListener","setDisplaySettings"].includes(d)&&x({method:d,args:r,callback:v}),S},up:g}}var Se=new Map;function Tt(e){return new URL(e).origin!==window.location.origin?null:(Se.has(e)||Se.set(e,fetch(`${e}editor.html`).then(async n=>n.ok&&(await n.text()).includes("chemica-root"),()=>!0).then(n=>{if(!n)throw Se.delete(e),new Error(`Chemica: the editor files were not found in ${e}. ${dt}`)})),Se.get(e))}async function Le(e,n,a){let s=pt(e,"element"),l=n?new URL(String(n).replace(/\/?$/,"/"),document.baseURI).href:lt;if(!l)throw new Error(`Chemica: the editor files were not found. ${dt}`);await Tt(l);let t=document.createElement("iframe");t.title="Chemical structure editor",t.style.cssText="width:100%;height:100%;border:0;display:block",t.allow="clipboard-read; clipboard-write",a?.toolbars&&(t.dataset.toolbars=a.toolbars),a?.hiddenButtons&&(t.dataset.hiddenButtons=String(a.hiddenButtons));let{call:o,up:z}=It(t,new URL(l).origin),y,k=z();t.src=new URL("editor.html",l).href,s.append(t);try{await Promise.race([k,new Promise((D,h)=>{y=setTimeout(()=>h(new Error(`Chemica: no answer from ${t.src}`)),ct)})])}catch(D){throw t.remove(),D}finally{clearTimeout(y)}let p=Object.fromEntries(Lt.map(D=>[D,(...h)=>o(D,h)])),w=Object.create(null);return p.on=async(D,h)=>{if(w[D]){w[D].add(h);return}let g=w[D]=new Set([h]);try{await o("on",[D],()=>[...g].forEach(x=>x()))}catch(x){throw delete w[D],x}},p.off=async(D,h)=>{h?w[D]?.delete(h):w[D]?.clear()},p.addButton=(D,h)=>o("addButton",[D],h),p.addMolImportListener=D=>o("addMolImportListener",[],D),p.iframe=t,a&&await p.setDisplaySettings(a),p}function ut(e){return new Promise((n,a)=>{let s=pt(e,"iframe"),l=Date.now(),t=()=>{let o;try{o=s.contentWindow?.chemica,s.contentWindow?.location.href}catch{a(new Error("Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()"));return}o?o.ready.then(()=>n(o),a):Date.now()-l>ct?a(new Error("Chemica: the iframe did not load editor.html")):setTimeout(t,50)};t()})}var ft=e=>ut(e).then(n=>n.ready),ht=e=>ut(e).then(n=>n.marvin);typeof HTMLElement<"u"&&!customElements.get("chemica-editor")&&customElements.define("chemica-editor",class extends HTMLElement{connectedCallback(){if(this.ready)return;getComputedStyle(this).display==="inline"&&(this.style.display="block"),!this.style.height&&this.clientHeight===0&&(this.style.height="500px");let e={};this.hasAttribute("toolbars")&&(e.toolbars=this.getAttribute("toolbars")),this.hasAttribute("hidden-buttons")&&(e.hiddenButtons=this.getAttribute("hidden-buttons")),this.ready=Le(this,this.getAttribute("base")||void 0,e).then(async n=>(await n.on("molchange",()=>this.dispatchEvent(new CustomEvent("molchange",{bubbles:!0}))),await n.on("selectionchange",()=>this.dispatchEvent(new CustomEvent("selectionchange",{bubbles:!0}))),this.dispatchEvent(new CustomEvent("ready",{detail:n})),n)),this.ready.catch(n=>console.error(n))}async getStructure(e="mol"){return(await this.ready).exportStructure(e)}async setStructure(e,n=null){return(await this.ready).importStructure(n,e)}});var mt={createEditor:Le,getEditor:ft,getPackage:ht,mountIonization:at,mountNMR:Rt,mount3D:Xe,read3D:ve,version:"0.10.2"};typeof window<"u"&&(window.Chemica=mt,window.ChemaxonMarvinJs??(window.ChemaxonMarvinJs={createEditor:Le}),window.MarvinJSUtil??(window.MarvinJSUtil={getEditor:ft,getPackage:ht}));var sn=mt;export{Le as createEditor,sn as default,ft as getEditor,ht as getPackage,Xe as mount3D,at as mountIonization,Rt as mountNMR,ve as read3D};
