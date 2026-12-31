var St="H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(" "),Et=new Set("Li Be Na Mg Al K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv".split(" "));var He=8*1024*1024,fe=e=>{if(!/^[+-]?\d+$/.test(String(e).trim()))throw new Error("Invalid integer in the connection table.");let t=Number(e);if(!Number.isSafeInteger(t))throw new Error("Integer outside the supported range.");return t},En=e=>{if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(String(e).trim())||!(Math.abs(Number(e))<=1e6))throw new Error("Missing or invalid 3D coordinates.");return Number(e)};function An(e){let t=e.split(`
`),i=t.findIndex((l,v)=>v>=4&&/^M  END\s*$/.test(l));if(i<0||!/V[23]000\s*$/.test(t[3]))throw new Error("Choose a 3D MOL or SDF file (V2000 or V3000).");let n=t.slice(0,i+1).join(`
`)+`
`,r=[],d=[],o=[],a=new Map,c=new Set;function u(l,v,b,s,m){if(l<1||a.has(l))throw new Error("Invalid or repeated atom number.");if((v==="D"||v==="T")&&(m=v==="D"?2:3,v="H"),!St.includes(v))throw new Error("A 3D record must contain ordinary element symbols.");a.set(l,r.length),r.push({element:v,charge:s,isotope:m,editorId:null,fileId:l}),o.push(b.map(En))}function x(l,v,b){let s=a.get(l),m=a.get(v),h=Math.min(l,v)+"-"+Math.max(l,v);if(s==null||m==null||s===m||c.has(h))throw new Error("Invalid or repeated bond.");if(![1,2,3,4,9,10].includes(b))throw new Error("Unsupported bond type in 3D file.");c.add(h),d.push({a:s,b:m,order:b<=3?b:1,type:b})}function k(l,v){if(l<1||l>999||v<0||v>2e3)throw new Error("Each 3D record needs 1\u2013999 atoms and at most 2,000 bonds.");return[l,v]}if(t[3].includes("V2000")){let[l,v]=k(fe(t[3].slice(0,3)),fe(t[3].slice(3,6)));if(i<4+l+v)throw new Error("Incomplete 3D record.");for(let b=0;b<l;b++){let s=t[4+b],m=fe(s.slice(36,39).trim()||0);if(m<0||m>7)throw new Error("Invalid atom charge.");u(b+1,s.slice(31,34).trim(),[s.slice(0,10),s.slice(10,20),s.slice(20,30)],m?4-m:0,0),m===4&&(r[b].radical=2);let h=fe(s.slice(34,36).trim()||0);h&&(r[b].massDifference=h)}for(let b of t.slice(4+l,4+l+v))x(fe(b.slice(0,3)),fe(b.slice(3,6)),fe(b.slice(6,9)));for(let b of t.slice(4+l+v,i)){if(!/^M  (CHG|ISO|RAD)\s/.test(b))continue;let[,s,m,...h]=b.trim().split(/\s+/);if(2*fe(m)!==h.length)throw new Error("Invalid atom properties.");for(let S=0;S<h.length;S+=2){let N=r[fe(h[S])-1];if(!N)throw new Error("Unknown atom number in 3D file.");N[s==="CHG"?"charge":s==="RAD"?"radical":"isotope"]=fe(h[S+1])}}}else{let m=function(h,S){let N=l.indexOf("BEGIN "+h);if(!S&&N<0)return[];if(N<0||l.indexOf("END "+h)!==N+S+1)throw new Error("Incorrect V3000 "+h+" count.");return l.slice(N+1,N+1+S).map(M=>M.split(/\s+/))},l=t.slice(4,i).join(`
`).replace(/-\nM  V30 /g,"").split(`
`).map(h=>h.replace(/^M  V30 /,"").trim()),v=l.find(h=>h.startsWith("COUNTS "))?.split(/\s+/);if(!v||!l.includes("END CTAB"))throw new Error("Incomplete V3000 structure.");let[b,s]=k(fe(v[1]),fe(v[2]));for(let[h,S,N,M,D,L,...j]of m("ATOM",b)){let O=A=>fe(j.find(y=>y.startsWith(A+"="))?.split("=")[1]??0);u(fe(h),S,[N,M,D],O("CHG"),O("MASS")),O("RAD")&&(r.at(-1).radical=O("RAD"))}for(let[,h,S,N]of m("BOND",s))x(fe(S),fe(N),fe(h))}if(t[1].slice(20,22)!=="3D"&&!o.some(l=>l[2]!==0))throw new Error("This record looks 2D. Open a 3D file or generate coordinates from the drawing.");if(new Set(o.map(l=>l.join(","))).size!==r.length)throw new Error("Multiple atoms share identical coordinates.");let p=[];return(r.some(l=>Et.has(l.element))||d.some(l=>l.type===9))&&p.push("Metal or coordination structure. Positions and connections come directly from the file. No coordination geometry was predicted."),d.some(l=>l.type===4)&&p.push("Aromatic bonds are shown as single sticks."),{source:"file",title:t[0].trim(),atoms:r,bonds:d,warnings:p,energyUnit:null,forceField:null,conformers:[{coordinates:o,molfile:n,energy:null,relativeEnergy:null}],sdf:e.replace(/\n?$/,`
`)+`$$$$
`}}function De(e){if(typeof e!="string"||!e.trim()||e.length>He)throw new Error("Choose a nonempty 3D MOL or SDF up to 8 MiB.");let t=e.replace(/^\uFEFF/,"").replace(/\r\n?/g,`
`).split(/^\${4}[ \t]*(?:\n|$)/m);if(t.at(-1).trim()||t.pop(),t.length>500)throw new Error("Open at most 500 records at a time.");return t.map((i,n)=>{try{return An(i)}catch(r){throw new Error("Record "+(n+1)+". "+r.message)}})}var At=`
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
}`,Rt=`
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
  </div>`,Nt=`<div id="layers" class="row" hidden>
  <label><input type="checkbox" id="movingOn" checked><span id="movingName">Prediction</span></label>
  <label><input type="checkbox" id="refOn" checked>Reference</label>
  <label id="offsetsRow"><input type="checkbox" id="offsets">Offsets</label>
</div>`;function Rn(e,t,i){let n=["model_number,reference_record,heavy_atoms,rmsd_angstrom,rmsd_rank,suggested,relative_kcal_mol"];return t.fits.forEach(({rmsd:r},d)=>{n.push([d+1,i+1,t.heavyAtoms,r.toFixed(8),t.byRmsd.indexOf(d)+1,e.source==="generated"?+(d===t.suggestedIndex):"",e.conformers[d].relativeEnergy??""].join(","))}),n.join(`\r
`)+`\r
`}function Nn(e,t,i,n){let{rmsd:r,coordinates:d}=t.fits[i],o=e.conformers[i].molfile.trimEnd().split(`
`);return o[0]="Chemica aligned conformer "+(i+1),d.forEach((a,c)=>{let u=a.map(x=>x.toFixed(4).padStart(10)).join("");if(u.length!==30)throw new Error("Aligned coordinates exceed the V2000 range. Use the comparison CSV instead.");o[4+c]=u+o[4+c].slice(30)}),o.join(`
`)+`
>  <HEAVY_ATOM_RMSD_ANGSTROM>
`+r.toFixed(8)+`

$$$$
`+n.sdf}function It(e,t,i,n,r,d,o){let a,c,u,x,k=0,p=0,l,v=e("refError"),b=e("refSelect"),s=e("exampleRef"),m=i.referenceExample;function h(){l?.abort(),l=c=u=x=null,b.replaceChildren(),b.hidden=e("removeRef").hidden=v.hidden=e("match").hidden=!0,e("compareName").textContent="Compare with",e("refOpen").textContent="Reference file",s.hidden=!m||!a||!m.applies(a)}function S(A){h(),a=A;let y=a&&(a.source==="generated"||a.source==="file");e("compare").hidden=!y,s.hidden=!y||!m||!m.applies(a)}function N(){h(),a&&n(p)}function M(A){v.hidden=!1,v.textContent=A.message||"Could not compare this record."}async function D(A,y=0){if(!a||e("compare").hidden)throw new Error("Wait for a molecule or select one fragment to compare.");l?.abort();let f=new AbortController;l=f;let R=c;c=u=null,v.hidden=s.hidden=!0,e("removeRef").hidden=!1,e("compareName").textContent="Aligning\u2026",e("refOpen").textContent="Change",R&&n(p),(A!==x||!x)&&(x=null,b.hidden=!0,b.replaceChildren());try{if(A!==x||!x){let ee=typeof A=="function"?await A():A;f.signal.throwIfAborted(),x=De(ee),x.length>1&&(b.replaceChildren(...x.map((Q,$)=>new Option($+1+" / "+x.length+" \xB7 "+(Q.title||"Untitled").slice(0,80),$))),b.hidden=!1)}if(!Number.isInteger(y)||!x?.[y])throw new Error("Select a reference record from the file.");k=y,b.value=String(y);let T=x[y],V=await t(a,T,{signal:f.signal,base:i.base});return f.signal.throwIfAborted(),c=V,u=T,e("compareName").textContent=(T.title||"Reference "+(y+1)).slice(0,85),e("movingOn").checked=e("refOn").checked=!0,e("offsets").checked=!0,L(),n(p),V}catch(T){throw f.signal.aborted||(e("compareName").textContent="No match",M(T)),T}finally{l===f&&(l=null)}}function L(A){let y=e("movingOn"),f=e("refOn"),R=e("offsets");!y.checked&&!f.checked&&((A?.target===y?f:y).checked=!0),R.disabled=!f.checked||!y.checked,d(y.checked,f.checked,R.checked)}for(let A of["movingOn","refOn","offsets"])e(A).onchange=L;let j=(A,y)=>D(A,y).catch(()=>{});b.onchange=()=>j(x,Number(b.value)),e("removeRef").onclick=N,m&&(s.textContent=m.label,s.onclick=()=>j(m.load)),e("refOpen").onclick=()=>e("refFile").click(),e("refFile").onchange=A=>{let[y]=A.target.files;A.target.value="",y&&j(()=>{if(y.size>He)throw new Error("Choose a reference file up to 8 MiB.");return y.text()})},e("csv").onclick=()=>o(Rn(a,c,k),"csv"),e("overlaySdf").onclick=()=>{try{o(Nn(a,c,p,u),"sdf","chemica-overlay")}catch(A){M(A)}},e("jump").onclick=()=>{let A=p===c.bestIndex?c.suggestedIndex:c.bestIndex;r(A);let y=e("list"),f=y.querySelector("[aria-pressed=true]");f&&(y.scrollTop+=f.getBoundingClientRect().top-y.getBoundingClientRect().top-1)};function O(A){p=A;for(let ne of["layers","match","comparisonFiles","fitHelp"])e(ne).hidden=!c;if(e("hydrogens").parentElement.hidden=!!c,!c){e("rmsd").textContent="",delete e("rmsd").dataset.value;return}let{bestIndex:y,suggestedIndex:f,fits:R,heavyAtoms:T}=c,V=a.source==="generated";e("movingName").textContent=V?"Prediction":"Model",e("overlaySdf").hidden=!V,e("rmsd").textContent=R[A].rmsd.toFixed(3)+" \xC5",e("rmsd").dataset.value=R[A].rmsd;let ee=A===y,Q=e("jump"),$=ee?f:y;Q.hidden=$===A,Q.textContent=(ee?"Suggested":"Closest")+" \xB7 "+R[$].rmsd.toFixed(3)+" \xC5",e("fitDetail").textContent=T+" heavy atoms"+(V?" \xB7 Shape "+(A+1)+(ee?" \xB7 Closest match":A===f?" \xB7 Suggested":""):"")+" \xB7 Lower is closer",e("fitNote").hidden=!c.warnings.length,e("fitNote").textContent=c.warnings.join(" ")}return{reset:S,load:D,remove:N,update:O,get result(){return c},get reference(){return u}}}var In={C:[65,82,104],H:[232,239,247],O:[236,57,63],N:[52,101,232],P:[245,131,43],S:[247,193,35],F:[100,211,161],Cl:[42,183,95],Br:[174,65,44],I:[135,75,190],Gd:[29,161,167],Na:[143,94,217],K:[134,70,176],Cu:[194,104,55],Fe:[179,85,47],Zn:[104,128,169],Mg:[93,175,90],Ca:[94,157,79]},Dn={H:1.2,C:1.7,O:1.52,N:1.55,F:1.47,Cl:1.75,Br:1.85,I:1.98,S:1.8,P:1.8,Gd:2.35,Na:2.15,K:2.4},we=(e,t)=>e.map((i,n)=>i-t[n]),Ee=(e,t)=>e.reduce((i,n,r)=>i+n*t[r],0),Le=e=>e.map(t=>t/Math.hypot(...e)),Dt=([e,t,i],[n,r,d])=>[t*d-i*r,i*n-e*d,e*r-t*n],Ne=(e,t,i)=>e.map((n,r)=>n*Math.cos(i)+t[r]*Math.sin(i));function ot(e){let[t,i,n]=e;if(!n)return Math.hypot(...we(t,i));let r=Ee(Le(we(t,i)),Le(we(n,i)));return Math.acos(Math.max(-1,Math.min(1,r)))*180/Math.PI}function zn(e){let[t]=e,i=[1,0,0],n=[0,1,0],r=0;for(let a of e)for(let c of e){let u=we(a,c);Ee(u,u)>r&&(r=Ee(u,u),i=Le(u))}let d=0;for(let a of[...e,t.map((c,u)=>c+ +(u===(Math.abs(i[1])<.9?1:0))*.01)]){let c=we(a,t),u=we(c,i.map(x=>x*Ee(i,c)));Ee(u,u)>d&&(d=Ee(u,u),n=Le(u))}let o=Le(Dt(i,n));return n=Ne(n,o,.42),[Ne(i,n,.2),Ne(n,i,-.2),Ne(o,Dt(o,i),-.42)]}function zt(e,t,i){let n=e.getContext("2d"),r,d,o,a,c,u,x,k,p,l,v,b,s,m,h,S,N,M,D,L=!0,j=!0,O=!1,A=1,y=!1,f=!0,R=[],T=1,V=I=>f||r[I].element!=="H",ee=I=>{let w=Dn[r[I].element]??1.95;return y?w:r[I].element==="H"?.235:.235*w};function Q(){let I=(S??o).filter((z,_)=>V(_));if(!I.length){c=o,u=1;return}let w=[0,1,2].map(z=>I.reduce((_,W)=>_+W[z],0)/I.length);c=o.map(z=>we(z,w));let E=z=>Math.max(...z.map((_,W)=>V(W)?Math.hypot(..._)+ee(W):0));if(u=E(c),h){N=S.map(z=>we(z,w)),u=Math.max(u,E(N));for(let z of h.fits)u=Math.max(u,E(z.coordinates.map(_=>we(_,w))))}}function $(){if(!o)return;let I=(S??o).filter((w,E)=>r[E].element!=="H");a=zn(I.length>=3?I:o),A=1,Q(),G()}function ne(I,w){let[E,z,_]=a,W=Ne(_,E,-I);a=[Ne(E,_,I),Ne(z,W,-w),Ne(W,z,w)],G()}function Y(I){A=Math.max(.35,Math.min(4,A*I)),G()}function le(I,w,E,z,_,W=0){let[F,g,C]=I,H=w?w[0]-F:0,U=w?w[1]-g:0,J=w?w[2]-C:0,X=Math.hypot(H,U);if(w&&X<.01)return;let Z=w?H/X:1,q=w?U/X:0,oe=w?J/X:0,ue=Math.hypot(1,oe);F-=q*W,g+=Z*W;let ae=Math.max(0,Math.floor(F+Math.min(0,H)-E)),Re=Math.min(b-1,Math.ceil(F+Math.max(0,H)+E)),me=Math.min(s-1,Math.ceil(g+Math.max(0,U)+E)),ie=Math.max(0,Math.floor(g+Math.min(0,U)-E)),ge=p.data;for(let be=ie;be<=me;be++)for(let ce=ae;ce<=Re;ce++){let ve=(ce-F)*Z+(be-g)*q,Pe=(be-g)*Z-(ce-F)*q,Oe=E*E-Pe*Pe-(w?0:ve*ve);if(Oe<=0)continue;let Te=Math.sqrt(Oe),vt=ve+Te*oe/ue;if(w&&(vt<0||vt>X))continue;let wt=C+ve*oe+Te*ue,Ue=be*b+ce;if(wt<=l[Ue])continue;l[Ue]=wt,v[Ue]=_;let yt=w?-Te*oe/ue:ve,kt=(yt*Z-Pe*q)/E,Ct=(yt*q+Pe*Z)/E,et=Te/(ue*E),Sn=Math.max(0,-.4*kt-.61*Ct+.68*et),Mt=Math.max(0,-.24*kt-.34*Ct+.909*et),tt=.49+.49*Sn+.12*et,nt=96*Mt**26+9*Mt**4,Be=Ue*4;ge[Be]=z[0]*tt+nt,ge[Be+1]=z[1]*tt+nt,ge[Be+2]=z[2]*tt+nt,ge[Be+3]=255}}function se(){if(k=0,!o||!e.clientWidth||!e.clientHeight)return;let I=e.clientWidth,w=e.clientHeight;m=Math.min(2,1250/Math.max(I,w)),(!p||b!==Math.round(I*m)||s!==Math.round(w*m))&&(b=e.width=Math.round(I*m),s=e.height=Math.round(w*m),p=n.createImageData(b,s),l=new Float32Array(b*s),v=new Int16Array(b*s)),l.fill(-1/0),v.fill(-1),p.data.fill(0);let E=A*Math.min(b-32*m,s-30*m)/(2*u),z=C=>C.map((H,U)=>[b/2+Ee(H,a[0])*E,s/2-Ee(H,a[1])*E,Ee(H,a[2])*E,ee(U)*E]),_=z(c),W=h&&z(N);x=h&&!L?W:_;function F(C,H,U){let J=X=>H??In[r[X].element]??[41,154,165];if(!y)for(let{a:X,b:Z,order:q,type:oe}of d){if(!V(X)||!V(Z))continue;let ue=C[X],ae=C[Z],Re=ue.map((me,ie)=>(me+ae[ie])/2);for(let me=0;me<q;me++){let ie=(me-(q-1)*.5)*E*.2,ge=U*E*(q===1?.115:.073);if(oe===9||oe===10){for(let ce=0;ce<6;ce++){let ve=Pe=>ue.map((Oe,Te)=>Oe+(ae[Te]-Oe)*Pe);le(ve(ce/6),ve((ce+.58)/6),E*.062,[65,134,154],-1)}continue}let be=ce=>J(ce).map(ve=>ve*.72+53);le(ue,Re,ge,be(X),-1,ie),le(Re,ae,ge,be(Z),-1,ie)}}C.forEach((X,Z)=>{V(Z)&&le(X,null,X[3]*U,J(Z),Z)})}if(!h)F(_,null,1);else if(L&&F(_,[37,105,214],1),j&&(L&&(M?.length!==p.data.length&&(M=new Uint8ClampedArray(p.data.length)),M.set(p.data),p.data.fill(0),l.fill(-1/0)),F(W,[238,132,37],L&&!y?.7:1),L)){let C=p.data;for(let H=0;H<C.length;H+=4){if(!M[H+3])continue;let U=C[H+3]?y?.47:.79:0;for(let J=H;J<H+3;J++)C[J]=M[J]+(C[J]-M[J])*U;C[H+3]=255}}if(n.putImageData(p,0,0),n.save(),n.scale(m,m),h&&L&&j&&O){n.save(),n.beginPath(),_.forEach((H,U)=>{V(U)&&(n.moveTo(H[0]/m,H[1]/m),n.lineTo(W[U][0]/m,W[U][1]/m))}),n.strokeStyle="#183852cc",n.lineWidth=1.5,n.setLineDash([3,3]),n.stroke(),n.setLineDash([]);let C=R.length?R.filter(V):[D];for(let H of C)for(let[U,J,X]of[[_[H],"#1b5fcf",5],[W[H],"#c26006",2]])n.beginPath(),n.arc(U[0]/m,U[1]/m,U[3]/m+X,0,2*Math.PI),n.strokeStyle="#ffffffdf",n.lineWidth=3,n.stroke(),n.strokeStyle=J,n.lineWidth=1.7,n.stroke();n.restore()}let g=R.filter(V);if(T>1&&g.length>1){n.beginPath();for(let C of g)n.lineTo(x[C][0]/m,x[C][1]/m);n.strokeStyle="white",n.lineWidth=4,n.stroke(),n.strokeStyle="#1455bd",n.lineWidth=2,n.setLineDash([4,3]),n.stroke(),n.setLineDash([])}g.forEach((C,H)=>{if(h&&L&&j&&O&&T===1)return;let[U,J,,X]=x[C].map(Z=>Z/m);n.beginPath(),n.arc(U,J,X+3,0,2*Math.PI),n.lineWidth=4,n.strokeStyle="white",n.stroke(),n.lineWidth=2,n.strokeStyle="#1969d2",n.stroke(),T!==1&&(n.fillStyle="#1754bb",n.beginPath(),n.arc(U,J-X-4,8,0,2*Math.PI),n.fill(),n.textAlign="center",n.fillStyle="white",n.font="bold 11px system-ui",n.fillText(String(H+1),U,J-X))}),n.restore()}function G(){k||(k=requestAnimationFrame(se))}function xe(I){if(!v)return-1;let w=e.getBoundingClientRect(),E=Math.floor((I.clientX-w.left)*m),z=Math.floor((I.clientY-w.top)*m);return E>=0&&E<b&&z>=0&&z<s?v[z*b+E]:-1}let re=new Map,de,te,P=()=>Math.hypot(...we(...re.values()));e.onpointerdown=I=>{!o||I.button!==0||(e.setPointerCapture(I.pointerId),re.set(I.pointerId,[I.clientX,I.clientY]),de=re.size>1,de&&(te=P()))},e.onpointermove=I=>{if(!o)return;if(!re.has(I.pointerId)){let z=xe(I);e.style.cursor=z<0?"grab":"pointer",i(z);return}let[w,E]=we([I.clientX,I.clientY],re.get(I.pointerId));if(!(!de&&Math.hypot(w,E)<3)&&(de=!0,i(-1),re.set(I.pointerId,[I.clientX,I.clientY]),re.size===1&&ne(w*.013,E*.013),re.size===2)){let z=P();te&&z&&Y(z/te),te=z}},e.onpointerup=I=>{re.delete(I.pointerId)&&!de&&t(xe(I))},e.onpointercancel=e.onlostpointercapture=I=>re.delete(I.pointerId),e.onpointerleave=()=>i(-1),e.onwheel=I=>{I.preventDefault(),Y(Math.exp(-I.deltaY*.0015))},e.onkeydown=I=>{let w={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]};if(w[I.key])ne(...w[I.key]);else if(I.key==="+"||I.key==="=")Y(1.2);else if(I.key==="-")Y(1/1.2);else if(I.key==="Home")$();else return;I.preventDefault()};let B=new ResizeObserver(G);return B.observe(e),{show(I,w,E,z){let _=E&&E===h;h=E,{atoms:r,bonds:d}=I;let W=h?.fits[w];if(o=W?.coordinates??I.conformers[w].coordinates,S=null,W){D=W.pairs.reduce((F,g)=>g.distance>F.distance?g:F).moving,S=o.slice();for(let F of W.pairs)S[F.moving]=z.conformers[0].coordinates[F.reference]}_?(Q(),G()):$()},layers(I,w,E){L=I,j=w,O=E,G()},style(I,w){y=I,f=w,o&&(Q(),G())},mark(I,w){R=I,T=w,G()},reset:$,magnify:Y,destroy(){B.disconnect(),cancelAnimationFrame(k)}}}var Pn=`<style>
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
${At}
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
  ${Rt}
  <div id="scene">
    <div class="row" id="toolbar">
      <select id="style" aria-label="Display style"><option value="ball">Ball and stick</option><option value="space">Space filling</option></select>
      <label><input type="checkbox" id="hydrogens" checked>Hydrogens</label>
    </div>
    ${Nt}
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
    <p id="scale"><span>Number \xB7 Energy rank</span><span>Bars \xB7 Relative MMFF94 energy</span></p>
    <p id="warning" hidden></p>
    <div class="row" id="actions"><button id="mol">Current MOL</button><button id="sdf">All as SDF</button></div>
    <div class="row" id="comparisonFiles" hidden><button id="csv">RMSD CSV</button><button id="overlaySdf">Overlay SDF</button></div>
    <details><summary>How to read the 3D model</summary>
    <p id="fitHelp" hidden>RMSD measures the average separation of corresponding heavy atoms after the best rigid fit, using the root mean square. No reflection or stretching is allowed. The reference can be experimental or computed. Offsets connect matched atoms. Hydrogens are hidden during comparison. The closest shape uses the reference, while the prediction was made without it. Current MOL and All as SDF keep the original coordinates. Overlay SDF saves the fitted prediction followed by the reference.</p>
    <p id="method">Each row is an optimized shape of the same molecule. Zero marks the lowest energy found in this sample. Longer bars mean higher energy. Sampling can miss other shapes. The energies do not predict populations in solution.</p>
    <p>Distances use \xE5ngstr\xF6ms. Pick the vertex second for an angle. Added hydrogens are numbered within the 3D model only. Hiding them does not change exports.</p>
    <p id="how">OpenChemLib generates coordinates from the drawing with explicit hydrogens and optimizes them locally with MMFF94. Structures closer than 0.30 \xC5 after heavy-atom alignment share one row. Auto samples up to 10, 20, 32 or 50 candidates depending on flexibility and size. ML + diversity uses XGBoost trained on organic crystal structures to suggest a first shape and then show different alternatives. The ranking is a guide. The first shape may differ from a measured crystal or a shape in solution. Diverse first uses energy and shape alone. You can also sort by energy.</p></details>
  </div>
</div>`;function Pt(e){return e.source==="file"?e.sdf:e.conformers.map((t,i)=>{let n=(d,o)=>">  <"+d+`>
`+o+`

`,r=t.energy==null?n("CHEMICA_LAYOUT",e.source):n("CONFORMER",i+1)+n("MMFF94_KCAL_MOL",t.energy.toFixed(6))+n("RELATIVE_KCAL_MOL",t.relativeEnergy.toFixed(6))+(e.mlOrder?n("ML_DIVERSITY_RANK",e.mlOrder.indexOf(i)+1):"")+(e.diverseOrder?n("DIVERSE_RANK",e.diverseOrder.indexOf(i)+1):"");return t.molfile+r+(e.warnings.length?n("CHEMICA_WARNINGS",e.warnings.join(" ")):"")+`$$$$
`}).join("")}function Tt(e,t,i="chemica-3d"){let n=document.createElement("a");n.href=URL.createObjectURL(new Blob([e],{type:t==="csv"?"text/csv":"chemical/x-mdl-"+(t==="mol"?"molfile":"sdfile")})),n.download=i+"."+t,n.click(),setTimeout(()=>URL.revokeObjectURL(n.href),1e3)}function Ft(e,t,i={},n){let r=document.createElement("div"),d=r.attachShadow({mode:"open"});d.innerHTML=Pn,e.append(r);let o=w=>d.getElementById(w),a,c=0,u=[],x=1,k=0,p=!1,l=!1,v,b=0,s=i.maxConformers,m="ml",h,S,N=0,M=d.querySelector("canvas"),D=zt(M,Y,ee),{referenceExample:L,base:j,...O}=i,A=It(o,n,{referenceExample:L,base:j},w=>G(a,w),se,(w,E,z)=>D.layers(w,E,z),Tt),y=()=>!A.result&&o("hydrogens").checked,f=w=>y()||a.atoms[w].element!=="H",R=Array.from(o("mode").children),T=w=>{let{element:E,editorId:z,fileId:_,isotope:W,charge:F,massDifference:g}=a.atoms[w];return(W||"")+E+(!W&&g?" (mass "+(g>0?"+":"")+g+")":"")+(F?(F>0?"+":"\u2212")+(Math.abs(F)===1?"":Math.abs(F)):"")+(_?" \xB7 file "+_:z?" "+z:" \xB7 added "+(w+1))};function V(w){let E=A.result?.fits[c].pairs.find(z=>z.moving===w);return E?T(w)+" \u2194 Reference "+A.reference.atoms[E.reference].fileId+" \xB7 "+E.distance.toFixed(3)+" \xC5 apart":T(w)}function ee(w){let E="Drag to rotate \xB7 Scroll or pinch to zoom";if(A.result&&a){let _=A.result.fits[c].pairs.reduce((W,F)=>F.distance>W.distance?F:W);E="Largest offset \xB7 "+V(_.moving)}o("hint").textContent=a?.atoms[w]?V(w):E}function Q(){if(!a)return;D.mark(u,x),o("clear").disabled=!u.length;let w=o("reading");w.removeAttribute("data-value");let E=u.length===1&&x===1?V(u[0]):u.map(T).join(" \u2013 ");if(x>1&&new Set(u.map(z=>a.atoms[z].fragment)).size>1)w.textContent="Choose atoms in one fragment. Their relative placement across fragments is arbitrary.";else if(x>1&&u.length===x){let z=ot(u.map(_=>a.conformers[c].coordinates[_]));if(w.textContent=E+" \xB7 "+(x===2?z.toFixed(3)+" \xC5":z.toFixed(1)+"\xB0"),A.result){let{pairs:_}=A.result.fits[c],W=ot(u.map(g=>A.reference.conformers[0].coordinates[_.find(C=>C.moving===g).reference])),F=g=>x===2?g.toFixed(3)+" \xC5":g.toFixed(1)+"\xB0";w.textContent=(a.source==="file"?"Model ":"Prediction ")+F(z)+" \xB7 Reference "+F(W)}w.dataset.value=z}else{let z=x===1?"Select an atom":x===2?["Pick two atoms","Pick a second atom"][u.length]:["Pick three atoms","Pick the vertex","Pick the last atom"][u.length];w.textContent=E&&x===1?E:[E,z].filter(Boolean).join(" \xB7 ")}}let $=()=>u.map(w=>a.atoms[w].editorId).filter(Boolean);async function ne(){if(p||!a||h)return;let w=++b,E=await t.getSelection();if(w!==b||p||!a)return;let z=String(E?.atoms||"").split(",").filter(Boolean).map(Number),_=$();z.length===_.length&&z.every(W=>_.includes(W))||(u=z.map(W=>a.atoms.findIndex(F=>F.editorId===W)).filter(W=>W>=0&&f(W)),x>1&&(u=u.slice(0,x)),Q())}function Y(w){!a||p||(b++,w<0?u=[]:x===1||u.length>=x?u=[w]:u.includes(w)||u.push(w),Q(),h||t.setSelection({atoms:$()}))}function le(){let w=o("target");w.replaceChildren(new Option("Pick atom\u2026","")),a.atoms.forEach((E,z)=>{f(z)&&w.add(new Option(T(z),z))}),D.style(o("style").value==="space",y()),u.some(E=>!f(E))&&Y(-1)}function se(w){if(a?.conformers[w]){c=w;for(let E of o("list").children)E.setAttribute("aria-pressed",String(Number(E.dataset.index)===w));A.update(w),D.show(a,w,A.result,A.reference),ee(-1),Q()}}function G(w,E){a!==w&&A.reset(w);let z=A.result;b++,a=w,u=[],o("pending").hidden=!0,o("content").hidden=!1,o("warning").textContent=a.warnings.join(" "),o("warning").hidden=!a.warnings.length;let _=a.conformers,W=_[0].energy!=null,F=!!h;o("heading").textContent=F?"File coordinates":S===a?"Separate fragments":W?"Conformers":a.source==="water"?"Water":"Isolated ion",o("origin").textContent=F?"Imported 3D":"From drawing",o("back").hidden=!F,o("sample").hidden=F||!W,o("parts").hidden=!(h?.length>1||S);for(let U of["list","rank","rankNote","method","how","scale"])o(U).hidden=!W;o("count").textContent=W?_.length+" kept of "+a.attempted:F?(a.title?a.title.slice(0,80)+" \xB7 ":"")+a.atoms.length+" atoms \xB7 Original coordinates, no optimization":a.atoms.length+" atoms \xB7 Illustrative positions";let g=_.at(-1).relativeEnergy,C=o("rank");C.options[3].disabled=C.options[3].hidden=!z,!z&&m==="rmsd"&&(m="ml"),C.options[0].disabled=!a.mlOrder,C.value=m==="ml"&&!a.mlOrder?"diverse":m,C.disabled=_.length<2;let H=W?C.value==="rmsd"?z.byRmsd:C.value==="ml"?a.mlOrder:C.value==="diverse"&&a.diverseOrder?a.diverseOrder:[..._.keys()]:[];o("limit").options[0].textContent=W&&!s&&a.maxConformers?"Auto \xB7 "+a.maxConformers:"Auto",o("rankNote").textContent=_.length<2?"Only one shape was retained.":C.value==="rmsd"?"Sorted by heavy-atom RMSD to the loaded reference.":C.value==="ml"?"XGBoost uses energy, shape and crystal torsion data to suggest a first shape.":C.value==="energy"?"Lowest to highest energy in this sample.":a.rankingReason||"The first shape balances energy and geometry. Later rows show distinct alternatives.",o("list").toggleAttribute("data-fit",!!z),o("scale").lastElementChild.textContent=z?"Energy \xB7 RMSD (\xC5)":"Bars \xB7 Relative MMFF94 energy",o("list").replaceChildren(...H.map(U=>{let{relativeEnergy:J}=_[U],X=document.createElement("button");X.dataset.index=U,X.dataset.first=U===H[0];let Z=document.createElement("b");Z.textContent=String(U+1).padStart(2,"0");let q=document.createElement("i"),oe=document.createElement("i");oe.style.width=(g?100*J/g:0)+"%",q.append(oe);let ue=J.toFixed(2)+" kcal/mol";if(X.setAttribute("aria-label","Conformer "+(U+1)+", "+ue),X.title="MMFF94 energy "+_[U].energy.toFixed(4)+" kcal/mol",X.append(Z,q,ue),z){let ae=document.createElement("span");ae.className="score"+(z.bestIndex===U?" closest":""),ae.textContent=z.fits[U].rmsd.toFixed(3)+" \xC5",X.setAttribute("aria-label",X.getAttribute("aria-label")+", RMSD "+ae.textContent),X.append(ae)}return X.onclick=()=>se(U),X})),o("list").scrollTop=0,le(),se(E??H[0]??0),F||ne()}function xe(w){S=w.fragments?w:null;let E=o("part");E.replaceChildren(),S&&(E.add(new Option("All "+w.fragments.length+" fragments \xB7 separate","")),w.fragments.forEach((z,_)=>{let W=z.atoms.length===1?z.atoms[0].element:z.atoms.length+" atoms";E.add(new Option("Fragment "+(_+1)+" \xB7 "+W,_))})),G(w)}function re(w){if(p)return;let E=De(w);return N++,k++,clearTimeout(v),h=E,S=null,o("fileError").hidden=!0,o("part").replaceChildren(...E.map((z,_)=>new Option(_+1+" / "+E.length+" \xB7 "+(z.title||"Untitled"),_))),G(E[0]),E.length}o("part").onchange=w=>{let E=w.target.value;G(h?h[E]:E===""?S:S.fragments[E])},o("rank").onchange=()=>{m=o("rank").value,G(a)},o("open").onclick=()=>o("file").click(),o("file").onchange=async w=>{let[E]=w.target.files;if(!E)return;let z=++N;w.target.value="";try{if(E.size>He)throw new Error("Choose a MOL or SDF file up to 8 MiB.");let _=await E.text();!p&&z===N&&re(_)}catch(_){if(p||z!==N)return;o("fileError").textContent=_.message,o("fileError").hidden=!1}},o("back").onclick=B;function de(w,E=!1){A.reset(null),a=null,u=[],o("message").textContent=w,o("retry").hidden=!E,o("smaller").hidden=!E||!w.includes("timed out")||s!=null&&s<=5,o("pending").hidden=!1,o("content").hidden=!0}async function te(){if(l||p||h)return;let w=k;l=!0;try{let E=await t.generateConformers({...O,maxConformers:s});if(p||w!==k)return;E?xe(E):de("Draw or import a molecule to see its 3D structure.")}catch(E){!p&&w===k&&de(E.message,!0)}finally{l=!1,!p&&!h&&w!==k&&P()}}function P(){clearTimeout(v),v=setTimeout(te,250)}function B(){p||(k++,N++,h=S=null,o("back").hidden=o("fileError").hidden=!0,o("origin").textContent="From drawing",de("Generating and optimizing conformers\u2026"),P())}R.forEach((w,E)=>w.onclick=()=>{x=E+1,R.forEach(z=>z.setAttribute("aria-pressed",String(z===w))),Y(-1)}),o("target").onchange=w=>{w.target.value!==""&&Y(Number(w.target.value)),w.target.value=""},o("limit").add(new Option("Auto","",!1,s==null));for(let w of[...new Set([1,5,10,20,32,50,s].filter(Boolean))].sort((E,z)=>E-z))o("limit").add(new Option(w,w,!1,w===s));o("limit").onchange=()=>{s=Number(o("limit").value)||void 0,B()},o("clear").onclick=()=>Y(-1),o("retry").onclick=B,o("smaller").onclick=()=>{s=5,o("limit").value="5",B()},o("hydrogens").onchange=o("style").onchange=le,o("in").onclick=()=>D.magnify(1.2),o("out").onclick=()=>D.magnify(1/1.2),o("reset").onclick=D.reset;for(let w of["mol","sdf"])o(w).insertAdjacentHTML("afterbegin",'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>'),o(w).onclick=()=>Tt(w==="mol"?a.conformers[c].molfile:h?h.map(Pt).join(""):Pt(a),w);function I(){h||B()}return t.on("molchange",I),t.on("selectionchange",ne),B(),{refresh:B,load3D:re,compare3D:A.load,clearComparison:A.remove,getComparison:()=>A.result,getIndex:()=>a?c:null,setIndex:se,destroy(){p||(p=!0,clearTimeout(v),t.off("molchange",I),t.off("selectionchange",ne),A.reset(null),D.destroy(),h=S=a=null,r.remove())}}}function Tn(e,t,i){let n=e.length,r=t+n,d=new Int32Array(r+1),o=new Int32Array(r+1),a=new Float64Array(n+1),c=new Float64Array(r+1),u=new Uint8Array(r+1),x=new Float64Array(r+1);for(let k=1;k<=n;k++){d[0]=k;let p=0;u.fill(0),x.fill(1/0);do{u[p]=1;let l=d[p],v=e[l-1],b=1/0,s=0;for(let m=1;m<=r;m++){if(u[m])continue;let h=(m<=t?v[m-1]:i)-a[l]-c[m];h<x[m]&&(x[m]=h,o[m]=p),x[m]<b&&(b=x[m],s=m)}for(let m=0;m<=r;m++)u[m]?(a[d[m]]+=b,c[m]-=b):x[m]-=b;p=s}while(d[p]);do{let l=o[p];d[p]=d[l],p=l}while(p)}return d}var it={2:2.84,3:2.18,4:1.29,5:.4};function Ot(e,t,i,n){let r=e.filter(u=>!u.manual&&u.ambiguous).sort((u,x)=>u.predicted-x.predicted);if(!r.length||!r.every(u=>it[t[u.signalIndex].level]))return;let d=[...new Set(r.flatMap(u=>u.candidates))].sort((u,x)=>i[u]-i[x]),o=0,a=r.map(u=>{let x=it[t[u.signalIndex].level],k=new Set(u.candidates),p=new Float64Array(d.length);for(let l=0;l<d.length;l++){let v=d[l];if(!k.has(v)){p[l]=1/0;continue}let b=(i[v]-u.predicted)/x;p[l]=Math.log1p(b*b)+Math.log(x/it[5])+(u.peakIndex===v?0:1e-10),o=Math.max(o,p[l])}return p}),c=Tn(a,d.length,(o+1)*(r.length+1));for(let u of r)u.peakIndex!==null&&n.delete(u.peakIndex),u.peakIndex=null;for(let u=1;u<=d.length;u++){if(!c[u])continue;let x=r[c[u]-1];x.peakIndex=d[u-1],n.add(x.peakIndex)}}var Fn=[-.900487,-.215923,-.16067,.013043,.290179,.536478,-.369976,-.262898,.183293,.252696,-.011152,.202658,.064249,.127036,.607011,-.161472,.107073,.117485,-.474507,-.064277,.192492,-.273419,-1.153707,.287663,.843748,-.401815,-.384924,.504142,.494534,-.261205,.109536,.107901,.522396,.152695,-.042329,.063306,-.207041,-.044895,-.013222,-.103656,.020656,.11062,-.059366,-.144948,-.122406,.017048,.229507,-.009833,-.047782,.210829],Ce=e=>1/(1+(e/.1)**2),Me=e=>Math.abs(e)/.2;function Ht(e){return[Math.min(e.std??.25,1),e.level-4,+(e.type==="CH3"),+!!(e.unordered||e.unresolved),Math.min(e.ppm,12)/8,Math.min(1,Math.log(1+e.structures)/6),e.referencePpm==null?0:e.referencePpm-e.ppm,+(e.confidence==="high")]}function On(e,t,i,n){let r=e.ppm-i,d=t.ppm-n,o=e.ppm-n,a=t.ppm-i,c=Me(e.ppm-t.ppm),u=Me(i-n),x=Me(o)-Me(r),k=Me(a)-Me(d),p=Ce(o)-Ce(r),l=Ce(a)-Ce(d),v=Ce(e.ppm-t.ppm),b=Ce(i-n),s=Ht(e),m=Ht(t);return[1,c,u,c*u,v,b,v*b,x+k,p+l,Me(r)+Me(d),Me(r+d),Me(r-d),Ce(r)+Ce(d),Ce(o)+Ce(a),...s.map((h,S)=>h*x+m[S]*k),...s.map((h,S)=>h*p+m[S]*l),...s.map((h,S)=>h-m[S]),...s.map((h,S)=>h+m[S]),+((e.ppm+t.ppm)/2>6),+(e.type===t.type),+(e.level===t.level),+(e.type==="CH3"&&t.type==="CH3")]}function Lt(e,t,i){let n=e.filter(o=>o.ambiguous&&!o.manual&&o.peakIndex!==null).sort((o,a)=>a.predicted-o.predicted),r=[];for(let o=0;o<n.length;o++){let a=n[o],c=t[a.signalIndex],u=new Set(a.candidates);for(let x=o+1;x<n.length;x++){let k=n[x],p=t[k.signalIndex];if(!u.has(k.peakIndex)||!k.candidates.includes(a.peakIndex)||c.atoms.join()===p.atoms.join()||c.ppm===p.ppm||c.unresolved||p.unresolved)continue;let l=i[a.peakIndex],v=i[k.peakIndex];if(l===v||!c.level||!p.level||!c.structures||!p.structures)continue;let b=On(c,p,l,v),s=Fn.reduce((m,h,S)=>m+h*b[S],0);s>=Math.log(.6/.4)&&r.push({r:a,q:k,logit:s})}}let d=new Set;for(let{r:o,q:a}of r.sort((c,u)=>u.logit-c.logit))d.has(o)||d.has(a)||([o.peakIndex,a.peakIndex]=[a.peakIndex,o.peakIndex],d.add(o),d.add(a))}var Se=512,rt=128*1024,Hn={"1H":.5,"13C":5},Ln=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;function $n(e,t){if(!Number.isFinite(e)||Math.abs(e)>1e3)throw new RangeError("Expected a shift from \u22121000 to 1000 ppm on line "+t+".");return e}function jn(e,t,i){if(!t)return e.split(/\s+/);let n=[],r="",d=!1,o=!1;for(let a=0;a<e.length;a++){let c=e[a];if(d)c!=='"'?r+=c:e[a+1]==='"'?(r+='"',a++):(d=!1,o=!0);else if(c===t)n.push(r.trim()),r="",o=!1;else if(c==='"'&&!r.trim()&&!o)d=!0;else{if(c==='"'||o&&c.trim())throw new Error("Invalid quotes on line "+i+".");r+=c}}if(d)throw new Error("Unclosed quote on line "+i+".");return[...n,r.trim()]}function _n(e,t){let i=[],n=(r,d)=>{if(i.length>=Se)throw new RangeError("Use at most "+Se+" measured peaks.");i.push($n(r,d))};if(Array.isArray(e))for(let r of e)n(r,i.length+1);else{if(typeof e!="string"||e.length>rt)throw new Error("Provide a short ppm list or an array of numbers.");let r=e.split(/\r\n?|\n/).map((u,x)=>[u.trim(),x+1]).filter(([u])=>u&&!u.startsWith("#")),d,o,a,c;for(let[u,x]of r){let k=d?c:["	",";",","].find(l=>u.includes(l)),p=jn(u,k,x);if(!d&&!i.length){let l=p.map(b=>b.toLowerCase().replace(/[\s_()\-]/g,"")),v=l.map(b=>/^(?:ppm|δ|shift|chemicalshift|delta|observed|experimental|measured)(?:ppm)?$/.test(b));if(o=v.indexOf(!0),o!==-1){if(v.filter(Boolean).length>1)throw new Error("Choose one measured ppm column.");d=l,a=l.indexOf("nucleus"),c=k;continue}}if(d){if(p.length!==d.length)throw new Error("Column count changed on line "+x+".");if(a>=0&&p[a].toUpperCase().replaceAll("\xB9","1").replaceAll("\xB3","3").replace(/\^/g,"")!==t)throw new Error("Line "+x+" does not match the selected nucleus.")}else if(r.length>1&&p.length>1)throw new Error("For multiple columns include a ppm header. Otherwise use one shift per line or a single row.");for(let l of d?[p[o]]:p){let v=l.replace(/^−/,"-");if(!Ln.test(v))throw new Error("Invalid shift on line "+x+". Use decimal points and a ppm column for tables.");n(Number(v),x)}}}if(!i.length)throw new Error("Enter at least one measured shift in ppm.");return i}var $t=(e,t,i)=>Math.abs(e-t)<=i+1e-12;function Un(e,t,i,n){let r=e.filter(l=>!l.manual).sort((l,v)=>l.predicted-v.predicted),d=t.map((l,v)=>v).filter(l=>!i.has(l)).sort((l,v)=>t[l]-t[v]),o=d.length+1,a=new Uint8Array((r.length+1)*o),c=new Uint16Array(o),u=new Float64Array(o),x=new Uint16Array(t.length);for(let l=1;l<=r.length;l++){let v=r[l-1],b=0,s=0;for(let m=1;m<o;m++){let h=l*o+m,S=d[m-1],N=c[m],M=u[m];if((c[m-1]>N||c[m-1]===N&&u[m-1]<M)&&(c[m]=c[m-1],u[m]=u[m-1],a[h]=1),$t(v.predicted,t[S],n)){v.candidates.push(S),x[S]++;let D=s+Math.abs(v.predicted-t[S]);(b+1>c[m]||b+1===c[m]&&D<u[m])&&(c[m]=b+1,u[m]=D,a[h]=2)}b=N,s=M}}let k=r.length,p=d.length;for(;k&&p;){let l=a[k*o+p];l===2?(r[--k].peakIndex=d[--p],i.add(d[p])):l===1?p--:k--}for(let l of r)l.ambiguous=l.candidates.length>1||l.candidates.some(v=>x[v]>1)}function Fe(e,t,{tolerance:i=Hn[e?.nucleus],overrides:n={},matching:r="adaptive"}={}){if(r!=="adaptive"&&r!=="distance")throw new RangeError("Choose adaptive or distance matching.");let{nucleus:d,signals:o}=e||{};if(!["1H","13C"].includes(d)||!Array.isArray(o)||o.length>Se)throw new TypeError("Provide a \xB9H or \xB9\xB3C prediction with up to "+Se+" signals.");if(!Number.isFinite(i)||i<0||i>1e3)throw new RangeError("Use a tolerance between 0 and 1000 ppm.");let a=_n(t,d),c=new Set,u=o.map(({atoms:l,ppm:v,id:b,type:s,unresolved:m,unordered:h},S)=>{if(!Number.isFinite(v)||!Array.isArray(l)||!l.every(Number.isInteger))throw new TypeError("Invalid predicted signal.");return{signalIndex:S,atoms:[...l],id:b,type:s,unresolved:!!m,unordered:!!h,predicted:v,peakIndex:null,manual:!1,ambiguous:!1,candidates:[]}});for(let[l,v]of Object.entries(n)){if(!/^(0|[1-9]\d*)$/.test(l)||!u[l]||v!==null&&(!Number.isInteger(v)||v<0||v>=a.length))throw new RangeError("Invalid signal or measured peak index.");if(v!==null&&c.has(v))throw new Error("A measured peak can only be assigned once.");v!==null&&c.add(v),u[l].manual=!0,u[l].peakIndex=v}Un(u,a,c,i);for(let l of u)l.distancePeakIndex=l.peakIndex;r==="adaptive"&&(d==="13C"?Ot(u,o,a,c):Lt(u,o,a));let x=0,k=0;for(let l of u)l.reassigned=l.peakIndex!==l.distancePeakIndex,l.observed=l.peakIndex===null?null:a[l.peakIndex],l.delta=l.observed===null?null:l.predicted-l.observed,l.outside=l.observed!==null&&!$t(l.predicted,l.observed,i),l.delta!==null&&(x+=Math.abs(l.delta),k+=l.delta**2);let p=c.size;return{nucleus:d,solvent:e.solvent,tolerance:i,measured:a,rows:u,matched:p,matching:r,reassigned:u.filter(l=>l.reassigned).length,missing:u.length-p,extra:a.map((l,v)=>v).filter(l=>!c.has(l)),ambiguous:u.filter(l=>l.ambiguous&&l.peakIndex!==null).length,omitted:(e.unmatched?.length||0)+(e.exchangeable?.length||0),mae:p?x/p:null,rmse:p?Math.sqrt(k/p):null}}function jt(e){let t=[["nucleus","requested_solvent","signal","atom_ids","predicted_ppm","peak","measured_ppm","delta_ppm","assignment","ambiguous","outside_tolerance","pair","tied","tolerance_ppm","matched","missing","extra","omitted_groups","mae_ppm","rmse_ppm","matching","reassigned","distance_peak","distance_ppm"]],i=(n,r)=>{let d=r?.distancePeakIndex;t.push([e.nucleus,e.solvent,...n,e.tolerance,e.matched,e.missing,e.extra.length,e.omitted,e.mae,e.rmse,e.matching,r?.reassigned,d==null?"":d+1,d==null?"":e.measured[d]])};for(let n of e.rows)i([n.signalIndex+1,n.atoms.join(" "),n.predicted,n.peakIndex===null?"":n.peakIndex+1,n.observed,n.delta?.toFixed(6),n.manual?n.observed===null?"excluded":"manual":n.observed===null?"missing":"auto",n.ambiguous,n.outside,n.unordered,n.unresolved],n);for(let n of e.extra)i(["","","",n+1,e.measured[n],"","extra","","","",""]);return t.map(n=>n.join(",")).join(`
`)+`
`}var $e=e=>e.toUpperCase().replace(/[\s._-]/g,""),Bn=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/,K=e=>{throw new Error(e)};function ye(e,t){return(!Bn.test(e)||!Number.isFinite(+e))&&K("Missing or invalid JCAMP "+t+"."),+e}function Vn(e){let t=[],i,n,r=0;for(let[d]of e.matchAll(/[^\r\n]+/g)){++r>1064960&&K("Too many lines in the JCAMP file.");let o=d.split("$$",1)[0].trim();if(!o)continue;if(!o.startsWith("##")){n&&n.lines.push(o);continue}n=null;let a=o.indexOf("=");if(a<0)continue;let c=$e(o.slice(2,a)),u=o.slice(a+1).trim();if(c==="TITLE"&&(t.length>=256&&K("Too many blocks in the JCAMP file."),i={title:u.slice(0,150),headers:Object.create(null),tables:[]},t.push(i)),!!i){if(c==="END"){i.end=!0,i=null;continue}c==="XYDATA"||c==="XYPOINTS"||c==="DATATABLE"?(n={format:u.toUpperCase().replace(/\s/g,""),lines:[]},i.tables.length>32&&K("Too many tables in the JCAMP file."),i.tables.push(n)):c.startsWith("$")||(c==="NUMDIM"&&+u>1&&K("Only processed 1D spectra can be opened."),/^(?:DATA(?:TYPE|CLASS)|NUMDIM|NDIMS|OBSERVE(?:NUCLEUS|FREQUENCY)|NTUPLES|SYMBOL|VARDIM|UNITS|FACTOR|FIRST|LAST|XUNITS|[XY]FACTOR|FIRSTX|LASTX|DELTAX|NPOINTS|SHIFTREFERENCE)$/.test(c)&&(i.headers[c]=u))}}return t}var Wn="@ABCDEFGHI",_t="%JKLMNOPQR",Ut=" STUVWXYZs",at=/[+-]?(?:\d+\.?\d*|\.\d+)/y,st=/[eE][+-]?\d+/y;function Xn(e,t,i,n,r,d,o){let a=new Float64Array(t),c=new Float64Array(t),u=(n-i)/(t-1),x=0,k=0,p=!1,l=!1,v=(b,s)=>{x>=t&&K("JCAMP contains more points than declared."),a[x]=o?s*r:i+u*x,c[x]=b*d,(!Number.isFinite(a[x])||!Number.isFinite(c[x])||Math.abs(c[x])>1e100)&&K("Invalid JCAMP point."),k=b,x++};for(let b of e){let s=0,m=0,h,S,N,M=p,D=M||/[@A-DF-Za-df-z%]/.test(b)||!o&&/^[+-]?\d+[eE]\d+$/.test(b);for(;s<b.length;){let L=b[s];if(/[\s,;]/.test(L)){s++;continue}let j,O="absolute";if(/[+\d.-]/.test(L)){at.lastIndex=s,at.exec(b)||K("Invalid number in the JCAMP trace.");let y=s;s=at.lastIndex,!D&&/[eE]/.test(b[s]||"")&&(st.lastIndex=s,st.test(b)&&(s=st.lastIndex)),j=+b.slice(y,s)}else{let A=L.toUpperCase(),y=Wn.indexOf(A);Ut.includes(L)?(O="repeat",y=Ut.indexOf(L)):_t.includes(A)&&(O="difference",y=_t.indexOf(A)),(y<0||o||!m)&&K("Invalid or unsupported JCAMP encoding.");let f=++s;for(;s<b.length&&b[s]>="0"&&b[s]<="9";)s++;j=Number(y+b.slice(f,s)),O!=="repeat"&&L!==A&&(j=-j)}if(Number.isFinite(j)||K("Invalid JCAMP data value."),o){m++%2?v(j,h):h=j;continue}if(!m++){let A=i+u*(x-Number(M)),y=Math.abs(j*r-A),f=Math.abs(r)*.51+1e-6;y>f+Math.abs(u)*.51&&(l=!0),y>f+Math.abs(u)*(x===0?.51:3)&&K("JCAMP x checkpoint does not agree with the axis.");continue}if(m===2&&(O!=="absolute"&&K("Expected an absolute ordinate at the start of each JCAMP row."),M)){j!==k&&K("JCAMP difference checkpoint failed."),p=!1,N=O,S=j;continue}if(O==="repeat"){(!N||N==="repeat"||j<1||j>t-x+1)&&K("Invalid JCAMP repeat count.");for(let A=1;A<j;A++)v(p?k+S:S)}else p=O==="difference",v(p?k+j:j),S=j;N=O}(m<2||o&&m%2)&&K("Incomplete JCAMP row.")}return x!==t&&K("JCAMP point count differs from NPOINTS."),{x:a,y:c,roundedAxis:l}}function Ve(e,{nucleus:t}={}){(typeof e!="string"||e.length>16777216||!e.trim()||e.length>16777216/3&&new TextEncoder().encode(e).length>16777216)&&K("Choose a JCAMP-DX text file up to 16 MiB."),t!=null&&!["1H","13C"].includes(t)&&K("Select \xB9H or \xB9\xB3C.");let n=Vn(e).filter(f=>f.tables.length&&$e(f.headers.DATATYPE||"")==="NMRSPECTRUM");n.length||K("Expected a processed 1D NMR spectrum. FIDs, 2D spectra and peak tables alone cannot be opened.");let r=n.map(f=>{let R=$e(f.headers.OBSERVENUCLEUS||"").replace(/[<>^]/g,"").replaceAll("\xB9","1").replaceAll("\xB3","3");return{...f,nucleus:R||t}}),d=t?r.filter(f=>f.nucleus===t):r;d.length||K("Spectrum nucleus does not match the selected tab. Switch to the matching nucleus."),d.length!==1&&K("Select a single processed spectrum per nucleus.");let{title:o,headers:a,tables:c,nucleus:u,end:x}=d[0];["1H","13C"].includes(u)||K("Missing or unsupported nucleus. Choose \xB9H or \xB9\xB3C."),x||K("Incomplete JCAMP spectrum. Missing END."),a.DATACLASS&&!["XYDATA","XYPOINTS","NTUPLES"].includes($e(a.DATACLASS))&&K("Unsupported JCAMP data class."),(a.NUMDIM&&ye(a.NUMDIM,"NUMDIM")!==1||a.NDIMS&&ye(a.NDIMS,"NDIMS")!==1)&&K("Expected a single 1D spectrum.");let k=c.filter(f=>!f.format.startsWith("(X++(I..I))"));(k.length!==1||c.length>2)&&K("Expected a single real 1D channel.");let{format:p,lines:l}=k[0],v=p.startsWith("(XY..XY)");if(!v&&!/^\(X\+\+\(([YR])\.\.\1\)\)/.test(p)&&K("Unsupported JCAMP data layout."),a.NTUPLES){let f=V=>(a[V]||"").split(",").map(ee=>ee.trim()),R=f("SYMBOL"),T=R.indexOf(p.startsWith("(X++(R")?"R":"Y");(R[0]!=="X"||T<1||f("VARDIM")[0]!==f("VARDIM")[T])&&K("Expected a 1D real NTUPLES channel."),a.XUNITS=f("UNITS")[0],a.XFACTOR=f("FACTOR")[0],a.YFACTOR=f("FACTOR")[T],a.FIRSTX=f("FIRST")[0],a.LASTX=f("LAST")[0],a.NPOINTS=f("VARDIM")[0]}let b=ye(a.NPOINTS,"NPOINTS");(!Number.isInteger(b)||b<2||b>1048576)&&K("Use a spectrum with 2 to 1,048,576 points.");let s=$e(a.XUNITS||"");["PPM","HZ"].includes(s)||K("Use a ppm or Hz axis.");let m=a.OBSERVEFREQUENCY?ye(a.OBSERVEFREQUENCY,"observe frequency"):null;(s==="HZ"||m!=null)&&!(m>0)&&K("Hz axes require a positive observe frequency in MHz.");let h=ye(a.XFACTOR??"1","XFACTOR"),S=ye(a.YFACTOR??"1","YFACTOR");(!h||!S)&&K("JCAMP scale factors cannot be zero.");let N=v?0:ye(a.FIRSTX,"FIRSTX"),M=v?0:a.LASTX==null?N+ye(a.DELTAX,"DELTAX")*(b-1):ye(a.LASTX,"LASTX"),{x:D,y:L,roundedAxis:j}=Xn(l,b,N,M,h,S,v),O=s==="HZ"?m:1,A=0;if(a.SHIFTREFERENCE){let f=a.SHIFTREFERENCE.split(",").map(T=>T.trim()),R=ye(f[2],"reference point")-1;(!Number.isInteger(R)||R<0||R>=b)&&K("Reference point outside the measured data."),A=ye(f[3],"reference ppm")-D[R]/O}let y=D[0]<D[b-1];for(let f=0;f<b;f++)D[f]=D[f]/O+A,(!Number.isFinite(D[f])||Math.abs(D[f])>1e3||f&&(y?D[f]<=D[f-1]:D[f]>=D[f-1]))&&K("Invalid or non-monotonic ppm axis.");return y&&(D.reverse(),L.reverse()),D[0]-D[b-1]<1e-6&&K("Invalid chemical shift range."),{title:o,nucleus:u,frequency:m,units:s,offset:A,x:D,y:L,roundedAxis:j,assumedNucleus:!a.OBSERVENUCLEUS}}var Bt=e=>e.sort((t,i)=>t-i)[e.length>>1];function dt(e,t,i){let n=e[i+1]-e[i],r=t[i-1]-2*t[i]+t[i+1],d=r&&Math.abs(e[i]-e[i-1]-n)<Math.abs(n)*1e-5?.5*(t[i-1]-t[i+1])/r:0;return e[i]+n*Math.max(-.5,Math.min(.5,d))}function Yn(e,t,i,n,r){let d=e[t],o=1/0;for(let a of[-1,1]){let c=0;for(let u=1;u<=n;u++){let x=t+a*u;if(x<0||x>=e.length)break;let k=i*(d-e[x]);if(k<0)break;c=Math.max(c,k)}if(c<r)return 0;o=Math.min(o,c)}return o}function Vt(e,t,{baseline:i,sigma:n,noise:r,threshold:d,signs:o}){let{x:a,y:c,frequency:u}=e,x=[];if(!t.length||!Number.isFinite(u)||u<=0||a.length<256||!n||!d||r===0)return x;let k=(a[0]-a[a.length-1])/(a.length-1),p=k*u;if(p>.5||p<.005)return x;let l=Math.round(1/p),v=[];for(let f=1;f<a.length;f++)if(Math.abs(a[f-1]-a[f]-k)>k*1e-4)return x;for(let f=l;f<c.length;f+=Math.ceil(c.length/8192))v.push(Math.abs(c[f]-c[f-l]));let b=Bt(v)*1.4826/Math.SQRT2;if(!(b>0))return x;let s=b<n/8,m=t.map(({index:f,height:R})=>{let T=Math.abs(2*c[f]-c[f-1]-c[f+1]);return T?p*Math.sqrt(8*Math.abs(R)/T):0}),h=t.reduce((f,R)=>f+Math.abs(R.height),0),S=t.reduce((f,R)=>Math.max(f,Math.abs(R.height)),0),N=h<=5*S,M=Bt(m)>=2&&b>=n/2&&b<=2*n,L=t.length*200<p*(a.length-1)&&(s&&N||M),j=Math.max(r*(s?b:n),d*1e-6),O=L?j:Math.max(j,d/8),A=new Set(t.map(f=>f.index)),y=Math.min(128,Math.ceil(5/p));for(let f of o)for(let R=1;R<c.length-1;R++){if(f*(c[R]-c[R-1])<=0||f*(c[R]-c[R+1])<0||A.has(R)||!L&&f*(c[R]-i)<d)continue;let T=Yn(c,R,f,y,O);if(!T)continue;let V=dt(a,c,R);if(x.push({ppm:V,index:R,height:f*T,weak:!0,lines:1,from:V,to:V}),x.length+t.length>2e4)throw new Error("Too many maxima. Increase the noise threshold or use fixed detection.")}return x}var lt={d:[1,1],t:[1,2,1],q:[1,3,3,1],quint:[1,4,6,4,1],sext:[1,5,10,10,5,1],sept:[1,6,15,20,15,6,1]},We={s:"Singlet",d:"Doublet",t:"Triplet",q:"Quartet",quint:"Quintet",sext:"Sextet",sept:"Septet",dd:"Doublet of doublets",m:"Unresolved or overlapping"};function Jn(e,t){if(e.length>=3&&(e[1]<1.2*e[0]||e.at(-2)<1.2*e.at(-1)))return!1;let i=e.reduce((r,d)=>r+d,0),n=t.reduce((r,d)=>r+d,0);return e.every((r,d)=>{let o=r/i*n/t[d];return o>=.45&&o<=2.2&&r/e[e.length-1-d]<=2.1})}function Wt(e,t){let i=e.length,n=Number.isFinite(t)&&t>0,r=(c,...u)=>({multiplicity:c,couplingsHz:n?u.map(x=>x*t):[]});if(i===1)return r("s");if(i>7)return r("m");let d=e.slice(1).map((c,u)=>e[u].ppm-c.ppm),o=(e[0].ppm-e[i-1].ppm)/(i-1);if(d.some(c=>!(c>0)||n&&(c*t<.4||c*t>22)))return r("m");let a=e.map(c=>Math.abs(c.height));if(d.every(c=>Math.abs(c-o)<=.14*o)){let c=Object.keys(lt).find(u=>lt[u].length===i);if(Jn(a,lt[c]))return r(c,o)}if(i===4){let c=(d[0]+d[2])/2,u=c+d[1];if(Math.abs(d[0]-d[2])<=.2*c&&Math.abs(d[1]-c)>.2*c&&(!n||u*t<=25)&&Math.max(...a)<=2.1*Math.min(...a))return r("dd",u,c)}return r("m")}function Jt(e){if(!e||!["1H","13C"].includes(e.nucleus)||!e.x||!e.y||e.x.length!==e.y.length||e.x.length<2||e.x.length>1048576)throw new Error("Provide a processed 1D spectrum.");for(let t=0;t<e.x.length;t++)if(!Number.isFinite(e.x[t])||!Number.isFinite(e.y[t])||Math.abs(e.x[t])>1e3||Math.abs(e.y[t])>1e100||t&&e.x[t-1]<=e.x[t])throw new Error("Invalid spectrum or ppm axis.")}function je(e,t){let i=0,n=e.length;for(;i<n;){let r=i+n>>>1;e[r]>t?i=r+1:n=r}return i}function Xt(e,t,i){let n=je(e,i);return n===0?t[0]:n===e.length?t[n-1]:t[n-1]+(t[n]-t[n-1])*(i-e[n-1])/(e[n]-e[n-1])}function Xe(e,t,i,{baseline:n="linear"}={}){Jt(e);let{x:r,y:d}=e,o=Math.max(t,i),a=Math.min(t,i);if(![t,i].every(Number.isFinite)||!(o>a)||o>r[0]||a<r.at(-1))throw new RangeError("Select two different positions inside the measured range.");if(!["linear","zero"].includes(n))throw new RangeError("Choose a linear or zero baseline.");let c=Xt(r,d,o),u=Xt(r,d,a),x=0,k=o,p=c;for(let l=je(r,o);l<r.length&&r[l]>a;l++)x+=(k-r[l])*(p+d[l])/2,k=r[l],p=d[l];return x+=(k-a)*(p+u)/2,n==="linear"&&(x-=(o-a)*(c+u)/2),{from:o,to:a,area:x,baseline:n}}function Yt(e){return e.sort((t,i)=>t-i),e[Math.floor(e.length/2)]}function _e(e,{noise:t=6,minPercent:i=1,gap:n=0,polarity:r="positive",detection:d=e?.nucleus==="1H"?"adaptive":"fixed"}={}){Jt(e);let o=e.nucleus==="1H";if(d!=="fixed"&&!(o&&d==="adaptive"))throw new RangeError("Adaptive line detection requires a proton spectrum.");let a=o&&n==="auto";if(a&&(n=.02),![t,i,n].every(Number.isFinite)||t<0||t>100||i<0||i>100||n<0||n>10||!["positive","negative","both"].includes(r))throw new RangeError("Invalid NMR peak filter settings.");let{x:c,y:u}=e,x=Math.max(1,Math.floor(u.length/8192)),k=[];for(let D=0;D<u.length;D+=x)k.push(u[D]);let p=Yt(k),l=1.4826*Yt(k.map(D=>Math.abs(D-p))),v=0,b=r==="both"?[1,-1]:[r==="positive"?1:-1];for(let D of b)for(let L=0;L<u.length;L++)v=Math.max(v,D*(u[L]-p));let s=Math.max(t*l,v*i/100),m=[];for(let D of b){let L=0,j=D*(u[0]-p),O=!1,A=Math.max(s/2,v*1e-10);for(let y=1;y<u.length;y++){let f=D*(u[y]-p);if(!O){j=Math.min(f,j),f-j>A&&(O=!0,L=y);continue}f>D*(u[L]-p)&&(L=y);let R=D*(u[L]-p);if(!(R-f<A)){if(R>=s&&L>0&&L<u.length-1){let T=dt(c,u,L);if(m.push({ppm:T,height:u[L]-p,index:L,lines:1,from:T,to:T}),m.length>2e4)throw new Error("Too many maxima. Increase the noise threshold.")}O=!1,j=f}}}let h=d==="adaptive"?Vt(e,m,{baseline:p,sigma:l,noise:t,threshold:s,signs:b}):[],S=ct(m,n),N=a?qn(S,e.frequency):S,M=[...N,...ct(h,n)].sort((D,L)=>L.ppm-D.ppm);if(o&&n)for(let D of N)Object.assign(D,Wt(D.members,e.frequency));return{peaks:M,baseline:p,sigma:l,threshold:s,detection:d,lineCount:m.length+h.length,reviewLines:h.length}}function ct(e,t){e.sort((n,r)=>r.ppm-n.ppm);let i=[];for(let n of e){let r=i.at(-1);t&&r&&r.to-n.ppm<=t&&Math.sign(r.height)===Math.sign(n.height)?(r.to=n.ppm,r.ppm=(r.from+r.to)/2,r.lines++,r.members.push(n),Math.abs(n.height)>Math.abs(r.height)&&(r.height=n.height,r.index=n.index)):i.push({...n,members:[n]})}return i}function qn(e,t){if(!Number.isFinite(t)||t<=0)return e;let i=[];for(let n=0;n<e.length;n++){let r=e[n],d=e[n+1],o=d?r.ppm-d.ppm:1/0;if(r.lines===1&&d?.lines===1&&o*t<=18&&o*t>=.4&&r.height/d.height>=.8&&r.height/d.height<=1.25&&(!e[n-1]||e[n-1].to-r.ppm>1.5*o)&&(!e[n+2]||d.ppm-e[n+2].from>1.5*o)){let a=ct([...r.members,...d.members],o)[0];a.wide=!0,i.push(a),n++}else i.push(r)}return i}var Ye=[["all","All solvents"],["CDCl3","CDCl\u2083","Chloroform-D1 (CDCl3)"],["DMSO-d6","DMSO-d\u2086","Dimethylsulphoxide-D6 (DMSO-D6, C2D6SO)"],["D2O","D\u2082O","Deuteriumoxide (D2O)"],["CD3OD","CD\u2083OD","Methanol-D4 (CD3OD)"],["acetone-d6","Acetone-d\u2086","Acetone-D6 ((CD3)2CO)"],["CCl4","CCl\u2084","TETRACHLORO-METHANE (CCl4)"]];function pt(e){if(!Ye.some(([t])=>t===e))throw new RangeError("Unsupported \xB9H solvent. Choose a listed solvent or all.");return e}var qt=`
<details id="peak-entry">
  <summary id="peak-title">Compare experimental shifts</summary>
  <div class="entry-body">
    <label for="peak-list" id="peak-prompt"></label>
    <textarea id="peak-list" spellcheck="false" rows="3"></textarea>
    <p class="sub">Enter one centre per signal, separated by commas or new lines. For tables, label the shift column \u201Cppm\u201D. Use decimal points.</p>
    <div class="spread actions">
      <input type="file" id="peak-file" accept=".txt,.csv,.tsv,text/plain,text/csv" hidden>
      <button id="peak-browse">Open CSV / TXT</button>
      <button id="peak-apply">Compare</button>
    </div>
    <div id="peak-example" class="spread" hidden>
      <button id="peak-try"></button>
      <a target="_blank" rel="noopener noreferrer" id="peak-source">Published shifts \u2197</a>
    </div>
    <p id="peak-error" role="alert" hidden></p>
  </div>
</details>
<div id="peak-key" class="spread" hidden>
  <span>\u2191 Predicted &nbsp; <b>\u2193 Measured</b></span>
  <button id="peak-clear">Clear comparison</button>
</div>
<p class="sub" id="peak-info" role="status"></p>`,Kt=`
<section id="comparison" hidden>
  <div class="spread"><h3>Peak assignments</h3><button id="peak-csv">\u2193 Comparison CSV</button></div>
  <div id="peak-metrics" role="status"></div>
  <p id="peak-summary"></p>
  <div class="spread controls">
    <label>Matching <select id="peak-method"><option value="adaptive">Adaptive</option><option value="distance">Distance only</option></select></label>
    <label>Tolerance \xB1 <input type="number" min="0" max="1000" step="any" id="peak-window"> ppm</label>
    <button id="peak-reset">Reset assignments</button>
  </div>
  <p id="peak-method-note" class="sub" role="status"></p>
  <div class="peak-row peak-header"><span>Atoms</span><span>Pred.</span><span>Measured</span><span>\u0394 ppm</span></div>
  <div id="peak-rows"></div>
  <p id="peak-extra" hidden></p>
  <p class="sub">\u0394 = predicted \u2212 measured. Errors use matched pairs only. Automatic pairing can make errors look smaller. Review indicates competing matches. Choose a measured value to lock a pair.</p>
</section>`,Gt=`
#peak-entry{margin-top:12px;border-radius:8px;background:#f2f6fc;border:1px solid #dbe6f6}
#peak-entry summary{padding:9px 11px;font-size:13px}
.entry-body{padding:0 11px 11px;font-size:12px}
#peak-list,#comparison select,#peak-window{font:inherit;border:1px solid #bccedb;border-radius:5px;color:#142f40;background:white;padding:5px}
#peak-list{resize:vertical;display:block;width:100%;margin-top:5px;min-height:60px}
#peak-entry .actions,#peak-example{margin-top:9px}
#peak-entry button,#peak-key button,#comparison button{font-size:12px}
#peak-apply{background:var(--blue);color:#fff;border-color:var(--blue);padding-inline:15px}
#peak-apply:hover{background:#10489d}
#peak-error{color:#a42d1e;margin-top:8px}
#peak-key{font-size:12px;font-weight:600;margin-top:9px}
#peak-key b{color:#a13e0d}
#peak-clear,#peak-reset{padding:3px 0;border:0}
#comparison{border-top:1px solid var(--line);font-size:12.5px}
#peak-metrics{display:flex;gap:12px;flex-wrap:wrap;background:#eff5fc;border-radius:7px;padding:9px 12px;margin:10px 0 6px}
#peak-metrics span{display:grid;gap:1px;color:var(--low);font-size:11px;flex:1}
#peak-metrics strong{font-size:16px;color:#123a63;font-weight:600;white-space:nowrap}
#peak-summary,#peak-extra{overflow-wrap:anywhere;color:#784312}
#peak-extra{background:#fff5e7;border-radius:5px;padding:6px 8px;margin:8px 0}
#peak-info:empty{display:none}
#comparison .controls{margin:8px 0}
#peak-window{width:62px}
#comparison #peak-method{width:auto;padding:4px}
#peak-method-note{margin:2px 0 9px}
.peak-row[data-adjusted=true] .review-note{color:#234f99;font-weight:550;overflow-wrap:anywhere}
.peak-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(49px,.83fr) minmax(92px,1.45fr) minmax(50px,.8fr);align-items:center;gap:6px;padding:6px;border-bottom:1px solid #e7edf3}
.peak-header{font-weight:550;font-size:11.5px;color:var(--low);background:#f5f8fb}
.peak-row>:nth-child(4){text-align:right}
#peak-rows{max-height:300px;overflow:auto;margin-bottom:8px}
.peak-row[data-selected=true]{background:#edf5ff;box-shadow:inset 3px 0 var(--blue)}
#comparison .peak-row button{padding:4px 0;border:none;text-align:left;background:none;overflow-wrap:anywhere}
#comparison select{width:100%;min-width:0;padding:4px 1px;cursor:pointer}
.peak-row small{display:block;font-size:11px;color:#526978}
.peak-row .review-note{grid-column:3/-1;color:#854706;margin-top:-6px}
.peak-row .attention{color:#924407;font-weight:550}
@container (max-width:350px){
 .peak-row{padding:5px 2px;gap:3px;font-size:11.5px;grid-template-columns:minmax(0,1fr) 46px minmax(79px,1.65fr) minmax(45px,1fr)}
 #peak-metrics{gap:6px;padding:7px}
 #peak-metrics strong{font-size:14px}
 .peak-row small{font-size:10px}
}`,Ie=(e,t)=>{let i=document.createElement(e);return i.textContent=t,i};function Zt(e,t,i,n,r,d){let o,a,c=0,u=new Map,x=e("peak-entry"),k=e("peak-list"),p=e("peak-file"),l=e("peak-window"),v=e("peak-rows"),b=e("peak-error"),s=()=>u.get(o.nucleus);function m(){a&&Array.from(v.children).forEach((y,f)=>{let R=i(o.signals[f]);y.dataset.selected=R,y.firstChild.setAttribute("aria-pressed",String(R))})}function h(y=!1){let f=a;if(b.hidden=!0,e("peak-info").textContent="",e("comparison").hidden=e("peak-key").hidden=!f,e("peak-title").textContent=f?"Edit measured shifts ("+f.measured.length+")":"Compare experimental shifts",n(f,y),!f){v.replaceChildren();return}l.value=f.tolerance,e("peak-method").value=f.matching,e("peak-method-note").textContent=f.matching==="distance"?"Distance only minimizes the total ppm difference among the most complete pairings.":f.reassigned?(f.nucleus==="1H"?"Proton swap model":"Carbon error weighting")+" changed "+f.reassigned+(f.reassigned===1?" row.":" rows.")+" Review the original values below.":"Adaptive and distance matching agree for these peaks.";let R=$=>$==null?"\u2014":$.toFixed(f.nucleus==="1H"?3:2),T=($,ne)=>{let Y=Ie("span",$);return Y.append(Ie("strong",ne)),Y};e("peak-metrics").replaceChildren(T("Matched",f.matched+" / "+f.rows.length),T("MAE (ppm)",R(f.mae)),T("RMSE (ppm)",R(f.rmse))),e("peak-summary").textContent=[f.ambiguous+" to review",f.missing+" missing",f.extra.length+" extra",f.omitted&&f.omitted+" without predicted shifts"].filter(Boolean).join(" \xB7 "),e("peak-extra").hidden=!f.extra.length,e("peak-extra").textContent="Extra measured peaks (ppm)  "+f.extra.map($=>f.measured[$]).join(", "),e("peak-reset").disabled=!f.rows.some($=>$.manual);let V=new Map(f.rows.filter($=>$.manual&&$.peakIndex!==null).map($=>[$.peakIndex,$.signalIndex])),ee=f.measured.map(($,ne)=>ne),Q=v.scrollTop;v.replaceChildren(...f.rows.map(($,ne)=>{let Y=document.createElement("div");Y.className="peak-row",Y.dataset.adjusted=String($.reassigned);let le=Ie("button",$.atoms.join(", "));le.title="Select "+$.type+" atoms",le.onclick=()=>t($.atoms);let se=Ie("span",R($.predicted));($.unordered||$.unresolved)&&se.append(Ie("small",$.unresolved?"Tied":"Pair"));let G=document.createElement("select");G.setAttribute("aria-label","Measured peak for prediction "+(ne+1)+", atoms "+le.textContent),G.add(new Option($.manual?"Auto":"Auto "+($.observed??"\u2014"),"auto")),G.add(new Option("Unassigned","none"));let xe=te=>Math.abs(f.measured[te]-$.predicted);for(let te of[...ee].sort((P,B)=>xe(P)-xe(B))){let P=V.has(te)&&V.get(te)!==ne,B=P?" \xB7 Locked":xe(te)>f.tolerance+1e-12?" \xB7 Outside":"",I=new Option(f.measured[te]+"  \xB7  #"+(te+1)+B,te);I.disabled=P,G.add(I)}G.value=$.manual?$.peakIndex??"none":"auto",G.onchange=()=>{let te={...s().overrides};G.value==="auto"?delete te[ne]:te[ne]=G.value==="none"?null:Number(G.value),S(f.tolerance,te),v.children[ne].querySelector("select").focus({preventScroll:!0})};let re=Ie("span",($.delta>0?"+":"")+R($.delta)),de=Ie("small",$.outside?"Outside":$.manual?"Locked":$.observed==null?"Missing":$.ambiguous?"Review":"Auto");if(($.outside||!$.manual&&($.ambiguous||$.observed==null))&&(de.className="attention"),$.ambiguous&&($.observed!==null||$.reassigned)){let te=$.candidates.length>1?$.candidates.length+" choices":"Shared peak";de.title=te+" in the tolerance window",G.setAttribute("aria-description",de.title);let P=$.distancePeakIndex===null?"unassigned":f.measured[$.distancePeakIndex]+" ppm",B=Ie("small",$.reassigned?te+" \xB7 Distance only "+P:te);B.className="review-note",Y.append(le,se,G,re,B)}else Y.append(le,se,G,re);return re.append(de),Y})),v.scrollTop=y?0:Q,m()}function S(y,f,R=a.matching){a=Fe(o,a.measured,{tolerance:y,overrides:f,matching:R}),Object.assign(s(),{tolerance:y,overrides:f,matching:R}),h()}function N(y,f={},R="list"){if(!o?.signals.length)throw new Error("Wait for a prediction with at least one shift.");let T=Fe(o,y,f);return c++,k.value=typeof y=="string"?y:T.measured.join(`
`),Object.assign(s(),{measured:T.measured,matching:T.matching,tolerance:T.tolerance,overrides:{...f.overrides},draft:k.value}),a=T,x.open=!1,h(!0),d(R),structuredClone(a)}function M(){o&&(c++,k.value="",u.set(o.nucleus,{}),a=null,x.open=!1,h(!0),d(null))}function D(y){b.textContent=y.message+(a?" The previous comparison is still shown.":""),b.hidden=!1,x.open=!0}function L(){c++;try{N(k.value,{tolerance:a?.tolerance,matching:a?.matching})}catch(y){D(y)}}async function j(y){let f=++c;try{if(y.length!==1||y[0].size>rt)throw new Error("Choose one CSV or TXT file up to 128 KiB.");let R=await y[0].text();if(f!==c||!o)return;k.value=R,L()}catch(R){f===c&&D(R)}}k.oninput=()=>{c++,b.hidden=!0},x.ondragover=y=>y.preventDefault(),x.ondrop=y=>{y.preventDefault(),j(y.dataTransfer.files)},e("peak-apply").onclick=L,e("peak-browse").onclick=()=>p.click(),p.onchange=()=>{p.files.length&&j(p.files),p.value=""},e("peak-clear").onclick=M,e("peak-reset").onclick=()=>S(a.tolerance,{}),e("peak-method").onchange=y=>S(a.tolerance,s().overrides,y.target.value),l.onchange=()=>{!Number.isFinite(l.valueAsNumber)||!l.checkValidity()?(l.value=a.tolerance,e("peak-info").textContent="Tolerance must be between 0 and 1000 ppm."):S(l.valueAsNumber,s().overrides)},e("peak-csv").onclick=()=>{let y=document.createElement("a");y.download="chemica-"+a.nucleus.toLowerCase()+"-comparison.csv",y.href=URL.createObjectURL(new Blob([jt(a)],{type:"text/csv"})),y.click(),setTimeout(()=>URL.revokeObjectURL(y.href),2e3)};function O(y=!1){c++,o&&Object.assign(s(),{draft:k.value,open:x.open}),y&&(u.clear(),k.value="",v.replaceChildren()),o=a=null,e("peak-try").onclick=null}function A(y){o=y;let{nucleus:f,signals:R}=o;u.has(f)||u.set(f,{});let T=s();if(x.hidden=!R.length,x.open=!!T.open,k.value=T.draft||"",k.placeholder=f==="1H"?"4.12, 2.05, 1.26":"171.36, 60.49, 21.04, 14.19",e("peak-prompt").textContent="Measured "+(f==="1H"?"\xB9H":"\xB9\xB3C")+" shifts (ppm)",e("peak-example").hidden=!0,r&&R.length){let Q=c;Promise.resolve().then(()=>r(f)).then($=>{!$||Q!==c||(e("peak-example").hidden=!1,e("peak-try").textContent=$.label,e("peak-source").textContent=($.source||"Published shifts")+" \u2197",e("peak-source").href=$.url,e("peak-try").onclick=()=>{k.value=$.peaks.join(", "),L()})}).catch(()=>{})}let V=JSON.stringify(R.map(Q=>[Q.id,Q.atoms,Q.ppm])),ee=T.order!==V&&Object.keys(T.overrides||{}).length;ee&&(T.overrides={}),T.order=V,a=T.measured&&R.length?Fe(o,T.measured,T):null,h(!0),ee&&(e("peak-info").textContent="Predictions changed. Review the new automatic assignments.")}return{pause:O,show:A,selection:m,loadExperimental:N,clearExperimental:M,forget(y){o?.nucleus===y?M():u.delete(y)},getComparison:()=>a&&structuredClone(a),hasExperimental:()=>[...u.values()].some(y=>y.measured||y.draft)||!!k.value}}var Qt=`
<div id="trace-host" data-view="predicted">
  <div id="trace-views" role="group" aria-label="Spectrum view">
    <button id="view-predicted">Predicted</button>
    <button id="view-experimental">Experimental</button>
    <button id="view-comparison">Comparison</button>
  </div>
  <section id="trace-body" hidden>
    <div id="trace-drop">
      <div class="spread">
        <h3 id="trace-title">Processed 1D spectrum</h3>
        <div class="tools">
          <input type="file" id="trace-file" accept=".jdx,.dx,.jcamp,.jcm,.txt" hidden>
          <button id="trace-browse">Open JCAMP-DX</button>
          <button id="trace-clear" hidden>Remove</button>
        </div>
      </div>
      <p class="sub" id="trace-metadata"></p>
      <div id="trace-example" hidden class="spread"><button id="trace-try">Load measured spectrum</button><a id="trace-credit" target="_blank" rel="noopener noreferrer"></a></div>
    </div>
    <p id="trace-error" role="alert" hidden></p>
    <div id="trace-loaded" hidden>
      <div class="spread" id="trace-tools">
        <div class="tools"><button id="trace-zoom">Zoom</button><button id="trace-integrate">Integrate</button></div>
        <div class="tools"><button id="trace-minus" aria-label="Zoom trace out">\u2212</button><button id="trace-plus" aria-label="Zoom trace in">+</button><button id="trace-full">Full range</button></div>
      </div>
      <div class="spread sub"><span><b id="stick-key">Predicted sticks \xB7 </b><b id="trace-key">Measured</b></span><span id="trace-coordinate">\u03B4 (ppm)</span></div>
      <svg id="trace-plot" role="img" aria-label="Measured spectrum, decreasing ppm from left to right"></svg>
      <p class="sub" id="trace-tip"></p>
      <details id="region-panel">
        <summary>Integrals <span id="region-count"></span></summary>
        <div class="trace-fields">
          <label>From (ppm)<input type="number" id="region-from" step="any"></label>
          <label>To (ppm)<input type="number" id="region-to" step="any"></label>
          <button id="region-add">Add area</button>
        </div>
        <div id="regions"></div>
        <div class="spread" id="region-actions"><label>First area = <input type="number" id="region-scale" value="1" step="any" min="0"></label><button id="region-save">\u2193 Areas CSV</button></div>
        <p id="region-note" class="sub"></p>
      </details>
      <details id="detection">
        <summary id="trace-count">Detected peaks</summary>
        <div class="trace-fields">
          <label id="trace-method">Detection<select id="trace-detection"><option value="adaptive">Adaptive</option><option value="fixed">Fixed</option></select></label>
          <label>Min height %<input id="trace-min" type="number" min="0" max="100" step="any"></label>
          <label>Noise \xD7 \u03C3<input id="trace-noise" type="number" min="0" max="100" step="any"></label>
          <label>Join \u2264 ppm<input id="trace-gap" type="number" min="0" max="10" step="any"></label>
          <label>Polarity<select id="trace-polarity"><option value="positive">Positive</option><option value="negative">Negative</option><option value="both">Both</option></select></label>
          <button id="trace-pick">Detect</button>
        </div>
        <label id="trace-wide-label"><input id="trace-wide" type="checkbox"> Try wider doublets up to 18 Hz</label>
        <p class="sub" id="trace-stats"></p>
        <p class="sub" id="trace-help">Nearby lines form a single centre. Set Join to 0 for individual lines. Uncheck solvent or unwanted peaks before comparing.</p>
        <div class="spread" id="trace-actions"><button id="trace-all"></button><div class="tools"><button id="line-save">\u2193 Lines CSV</button><button id="trace-save">\u2193 Peaks CSV</button></div></div>
        <div id="trace-list"></div>
        <div id="pattern-info" role="status" hidden></div>
        <p class="sub" id="pattern-help" hidden></p>
      </details>
      <div class="spread" id="trace-submit"><span id="trace-selected"></span><button id="trace-compare">Compare selected</button></div>
      <p id="trace-hint" class="sub"></p>
    </div>
  </section>
</div>`,en=`
#trace-views{display:flex;margin:9px 18px 0;border-bottom:1px solid var(--line)}
#trace-views button{flex:1;border:0;border-bottom:2px solid transparent;border-radius:0;padding:8px 2px;color:var(--low);font-size:13px}
#trace-views button[aria-pressed=true]{border-color:var(--blue);color:var(--blue)}
#trace-host[data-view=experimental]~#status,#trace-host[data-view=experimental]~#results,
#trace-host[data-view=predicted]~#results :is(#comparison,#peak-key,#peak-info),
#trace-host[data-overlay=true]~#results :is(#spectrum,#peak-key span){display:none!important}
#trace-body{font-size:13px;padding-bottom:8px}
#trace-drop{padding:11px 12px;border:1px dashed #b7cadc;border-radius:9px;background:#f7fafe;overflow-wrap:anywhere}
#trace-title{font-size:13px}
#trace-example{margin-top:8px;font-size:12px}
#trace-error{color:#9e3417;background:#fff2e7;padding:7px 9px;margin-top:8px;border-radius:6px}
#trace-tools,#trace-actions,#trace-submit,#region-actions{margin-top:10px}
#trace-tools button[aria-pressed=true],#trace-compare:enabled{color:white;background:var(--blue);border-color:var(--blue)}
#trace-tools+.spread{margin-top:10px}
#trace-key{color:#ad4817}
#stick-key{color:var(--blue)}
#trace-plot{display:block;width:100%;height:202px;touch-action:pan-y;user-select:none;cursor:crosshair}
#trace-plot text{font-size:11px}
#trace-loaded details{margin-top:10px;padding:9px 10px;border:1px solid var(--line);border-radius:8px}
#trace-loaded summary{font-weight:600}
.trace-fields{display:flex;align-items:end;flex-wrap:wrap;gap:7px;margin:9px 0}
#trace-loaded label{font-size:12px;color:var(--low)}
.trace-fields label{flex:1;min-width:78px}
#trace-loaded input[type=number],#trace-loaded select{display:block;background:white;border:1px solid #cbd9e3;color:#142f40;border-radius:5px;font:inherit;font-size:13px;padding:5px;width:100%;margin-top:2px;height:30px}
#trace-loaded #region-scale{display:inline;width:66px}
#trace-list,#regions{max-height:180px;overflow:auto;margin-top:6px}
#trace-list>div,#regions>div{display:grid;align-items:center;grid-template-columns:22px 1fr 1fr .8fr;gap:4px;text-align:right;font-size:12px;padding:3px;border-top:1px solid var(--line)}
#regions>div{grid-template-columns:1.5fr 1fr 1fr 26px}
#trace-list button,#regions button{padding:3px;border:0;background:#f2f6fc;font-size:12px}
#trace-list>div:first-child,#regions>div:first-child{color:var(--low);background:white;position:sticky;top:0}
#trace-submit{font-weight:550}
#trace-wide-label{display:flex;align-items:center;gap:4px}
#trace-list.patterns{max-height:250px}
#trace-list.patterns>div{grid-template-columns:20px 1fr .9fr .55fr 1.25fr 1fr}
#trace-list.patterns>div>span:nth-child(5){font-weight:550;color:#245182}
#trace-list>div[data-review=true]{background:#fff8ee}
#trace-list>div[data-review=true] button{background:#fff1dd;color:#8c4305}
#trace-list>div[data-focus=true]{box-shadow:inset 3px 0 #1754bb;background:#edf5ff}
#pattern-info{margin:7px 0;padding:8px 10px;border-radius:6px;background:#f0f6ff;color:#234977;font-size:12px;overflow-wrap:anywhere}
#trace-list button{overflow-wrap:anywhere}
#trace-actions .tools{flex-wrap:wrap}
@container(max-width:435px){
 #trace-list.patterns>div{grid-template-columns:18px minmax(54px,1fr) minmax(26px,.65fr) minmax(25px,.55fr) minmax(31px,.65fr) minmax(40px,.82fr);font-size:11px;gap:2px;padding:3px 0}
 #trace-list.patterns>div>span:nth-child(5){font-size:0}
 #trace-list.patterns>div>span:nth-child(5)::after{content:attr(data-code);font-size:11px}
 #trace-list.patterns button{font-size:11px}
}
@container(max-width:400px){
 #trace-views{margin:6px 9px 0}
 #trace-views button{font-size:12px}
 #trace-body{padding:10px}
 #trace-drop,#trace-loaded details{padding:8px}
 #trace-submit{font-size:12px}
 #trace-list>div,#regions>div{font-size:11px;overflow-wrap:anywhere}
}`,ke=23;function tn(e,t,i,n,r){let{trace:{x:d,y:o},lo:a,hi:c,areas:u,picked:x,excluded:k}=t,p=e.clientWidth,l=p-2*ke;if(l<30)return;let v=f=>ke+l*(c-f)/(c-a),b=Math.max(0,je(d,c)-1),s=Math.min(d.length,je(d,a)+1),m=n?62:26,h=x.baseline,S=h;for(let f=b;f<s;f++)h=Math.min(h,o[f]),S=Math.max(S,o[f]);let N=f=>m+(S-f)*(173-m)/(S-h||1),M=10**Math.floor(Math.log10((c-a)*52/l)),D=M*([1,2,5,10].find(f=>f*M*l/(c-a)>=52)||10),L="";for(let f=Math.ceil(a/D);f<=Math.floor(c/D);f++){let R=v(f*D);L+=`<path d="M${R} 16V176" stroke="#dee7ee" stroke-dasharray="3 4"/><text x="${R}" y="193" fill="#526978" text-anchor="middle">${+(f*D).toFixed(8)}</text>`}for(let f of u){let R=v(Math.min(c,f.from)),T=v(Math.max(a,f.to));T>R&&(L+=`<rect x="${R}" width="${T-R}" y="${m-5}" height="${180-m}" fill="#128473" opacity=".13"/>`)}let j="";function O(f){let R=Math.max(ke,Math.min(p-ke,v(d[f])));j+=(j?"L":"M")+R.toFixed(2)+" "+N(o[f]).toFixed(2)}for(let f=b;f<s;){let R=Math.floor(v(d[f])),T=f,V=f;do o[f]<o[T]&&(T=f),o[f]>o[V]&&(V=f);while(++f<s&&Math.floor(v(d[f]))===R);O(Math.min(V,T)),V!==T&&O(Math.max(V,T))}if(L+=`<path d="M${ke} ${N(x.baseline)}h${l}" stroke="#adbdcb"/><path id="trace-line" d="${j}" stroke="#ac430c" fill="none" stroke-width="1.3" stroke-linejoin="round"/>`,t.focus&&t.focus.members.length<64)for(let f of t.focus.members){if(f.ppm<a||f.ppm>c)continue;let R=v(f.ppm);L+='<path class="member-tick" d="M'+R+" "+(m-4)+'v8" stroke="#117c70" stroke-width="2"/>'}let A=new Set;if(n){for(let f of n.rows)f.observed!=null&&r(i[f.signalIndex])&&A.add(+f.observed.toFixed(5));for(let f of i){if(f.ppm<a||f.ppm>c)continue;let R=v(f.ppm);r(f)&&(L+=`<rect x="${R-4}" y="12" width="8" height="162" fill="#1754bb" opacity=".14"/>`),L+=`<path class="trace-stick" d="M${R} 10V36" stroke="#1754bb" stroke-width="${r(f)?4:2}"><title>${f.ppm} ppm</title></path>`}}let y=-1/0;for(let[f,R]of x.peaks.entries()){if(R.ppm<a||R.ppm>c||k.has(f))continue;let T=v(R.ppm),V=A.has(+R.ppm.toFixed(5));V&&(L+=`<rect x="${T-4}" width="8" y="${m-6}" height="${180-m}" fill="#ac430c" opacity=".2"/>`),T-y>42&&(L+=`<text text-anchor="middle" fill="#9e390a" font-weight="${V?700:500}" y="${m-8}" x="${T}">${R.ppm.toFixed(2)}</text>`,y=T)}e.setAttribute("viewBox",`0 0 ${p} 202`),e.innerHTML=L+'<rect id="trace-brush" y="9" height="169" width="0" fill="#1754bb" opacity=".13"/>'}var ut=["predicted","experimental","comparison"],Je=e=>+e.toPrecision(4);function qe(...e){let t=document.createElement("div");for(let i of e)if(i instanceof Node)t.append(i);else{let n=document.createElement("span");n.textContent=i,t.append(n)}return t}function nn(e,{signals:t,comparison:i,compare:n,clear:r,select:d,chosen:o,redraw:a,download:c,example:u}){let x=e("trace-host"),k=e("trace-plot"),p=e("trace-file"),l=new Map,v=new Map,b,s,m,h=0,S=0,N=!1,M=!1,D=()=>x.dataset.view,L=()=>s?.linked&&D()==="comparison"&&i(),j=()=>s.picked.peaks.filter((g,C)=>!s.excluded.has(C)),O=g=>+g.ppm.toFixed(5),A=g=>{e("trace-error").textContent=g,e("trace-error").hidden=!g};function y(){!s||e("trace-body").hidden||(e("trace-minus").disabled=e("trace-full").disabled=s.lo===s.trace.x.at(-1)&&s.hi===s.trace.x[0],e("trace-plus").disabled=s.hi-s.lo<=.001001,tn(k,s,t(),L(),o))}let f=new ResizeObserver(y);f.observe(k);function R(){let g=!!L();if(x.dataset.overlay=g,e("trace-body").hidden=D()==="predicted"||D()==="comparison"&&!!i()&&!g,e("stick-key").hidden=!g,!s)return;let C=s.picked.peaks.length-s.excluded.size;if(e("trace-all").textContent=C?"Deselect all":"Select all",e("trace-selected").textContent=C+" selected",g){let H=i();e("trace-selected").textContent=H.matched+" / "+H.rows.length+" matched \xB7 "+H.extra.length+" extra"}e("trace-save").disabled=!C,e("trace-compare").disabled=!C||C>Se||!t().length,e("trace-compare").textContent=g?"Review pairs":s.linked?"Show comparison":i()?"Replace comparison":"Compare selected",e("trace-hint").textContent=t().length?C>Se?"Choose up to 512 centres. Increase the height or noise filter to narrow the list.":C?g?"Select a stick or measured centre to find its atoms. Review the assignments below.":i()&&!s.linked?"Replacing the current peak list will reset manual assignments.":"Review solvent peaks and split signals before comparing. Changing the selection resets linked assignments.":"Check at least one peak or lower the detection threshold.":"A structure with predicted shifts is required for comparison."}function T(g){m=null,v.set(b,g),x.dataset.view=g;for(let C of ut)e("view-"+C).setAttribute("aria-pressed",String(g===C));R(),a()}function V(g){if(!ut.includes(g))throw new RangeError("Choose predicted, experimental or comparison.");if(M=!1,g==="comparison"&&!i()){if(M=!!s&&!t().length,s&&!e("trace-compare").disabled)return ee();s||(e("peak-entry").open=!0)}T(g)}for(let g of ut)e("view-"+g).onclick=()=>V(g);function ee(){if(L())return e("comparison").scrollIntoView({block:"start"});if(s.linked&&i())return T("comparison");try{n(j().map(O))}catch(g){A(g.message)}}e("trace-compare").onclick=ee;function Q(){s?.linked&&(s.linked=!1,r(b))}function $(g){s&&(s.linked=g==="trace"),T(g?"comparison":s?"experimental":"predicted")}function ne(g,C){let H=s.trace.x[0],U=s.trace.x.at(-1),J=Math.max(.001,C);J>=H-U?(s.lo=U,s.hi=H):(s.lo=Math.max(U,Math.min(g-J/2,H-J)),s.hi=Math.min(H,s.lo+J)),y()}e("trace-plus").onclick=()=>ne((s.hi+s.lo)/2,(s.hi-s.lo)/2),e("trace-minus").onclick=()=>ne((s.hi+s.lo)/2,2*(s.hi-s.lo)),e("trace-full").onclick=()=>ne(0,1/0);function Y(g){s.integrate=g,e("trace-zoom").setAttribute("aria-pressed",String(!g)),e("trace-integrate").setAttribute("aria-pressed",String(g)),e("trace-tip").textContent=g?"Drag between two baseline points to measure an area.":"Drag across the trace to zoom. Select a centre below to enlarge it.",e("region-panel").open=g}e("trace-zoom").onclick=()=>Y(!1),e("trace-integrate").onclick=()=>Y(!0);function le(g){let C=g/s.areas[0].area*s.scale;return Number.isFinite(C)?C:null}function se(){let g=e("regions");g.replaceChildren(),g.hidden=e("region-actions").hidden=!s.areas.length,e("region-count").textContent="("+s.areas.length+")",e("region-scale").value=s.scale,s.areas.length&&g.append(qe("Range (ppm)","Area","Ratio","")),s.areas.forEach(({from:C,to:H,area:U},J)=>{let X=document.createElement("button");X.textContent="\xD7",X.setAttribute("aria-label","Remove integral "+(J+1)),X.onclick=()=>{s.areas.splice(J,1),se(),y()};let Z=le(U);g.append(qe(C.toFixed(3)+" \u2013 "+H.toFixed(3),Je(U),Z==null?"\u2014":Z.toFixed(2),X))})}function G(g,C){try{if(s.areas.length>=128)throw Error("Remove a region before adding more than 128 integrals.");s.areas.push(Xe(s.trace,g,C)),A(""),e("region-panel").open=!0,e("region-from").value=e("region-to").value="",se()}catch(H){A(H.message)}y()}e("region-add").onclick=()=>G(e("region-from").valueAsNumber,e("region-to").valueAsNumber),e("region-scale").onchange=g=>{let C=g.target.valueAsNumber;C>0&&C<=1e6?(s.scale=C,A("")):A("Use a positive reference area up to 1,000,000."),se()},e("region-save").onclick=()=>c([["nucleus","from_ppm","to_ppm","baseline","signed_area","first_scale","ratio"],...s.areas.map(g=>[b,g.from,g.to,g.baseline,g.area,s.scale,le(g.area)])],"chemica-"+b.toLowerCase()+"-areas.csv"),e("trace-save").onclick=()=>{let g=b==="1H",C=["nucleus","ppm","height","lines","from_ppm","to_ppm"];g&&C.push("pattern","j_hz","review_only_candidate","height_basis","wide_pair"),c([C,...j().map(H=>{let U=[b,O(H),H.height,H.lines,H.from,H.to];return g&&U.push(H.multiplicity||"",H.couplingsHz?.join(" ")||"",!!H.weak,H.weak?"prominence":"median",!!H.wide),U})],"chemica-"+b.toLowerCase()+"-peaks.csv")},e("line-save").onclick=()=>{let g=[["nucleus","ppm","height","height_basis","group_ppm","selected","pattern","j_hz"]];s.picked.peaks.forEach((C,H)=>{for(let U of C.members)g.push([b,U.ppm,U.height,C.weak?"prominence":"median",O(C),!s.excluded.has(H),C.multiplicity||"",C.couplingsHz?.join(" ")||""])}),c(g,"chemica-1h-lines.csv")};let xe=g=>g.couplingsHz?.map(C=>C.toFixed(2)).join(" / ")||"\u2014";function re(g){s.focus=g;let C=e("pattern-info");C.hidden=b!=="1H";let H=We[g.multiplicity]||(g.lines===1?"Individual line":"Unassigned group"),U=g.members.slice(0,12).map(J=>J.ppm.toFixed(4)).join(", ");C.textContent=[g.weak&&"Review candidate",H,g.wide&&"Wide pair",g.couplingsHz?.length&&"J \u2248 "+xe(g)+" Hz",U+(g.lines>12?" \u2026":"")+" ppm"].filter(Boolean).join(" \xB7 "),ne(g.ppm,Math.max(b==="1H"?.12:5,2*(g.from-g.to)))}function de(){let{peaks:g,lineCount:C,reviewLines:H,threshold:U,sigma:J,detection:X}=s.picked,Z=e("trace-list"),q=b==="1H",oe=q&&!!s.filters.gap,ue=g.filter(me=>me.weak).length;e("trace-count").textContent="Detected peaks \xB7 "+C+" lines \u2192 "+g.length+" centres",e("trace-stats").textContent="Noise \u03C3 "+Je(J)+" \xB7 Main threshold "+Je(U)+(H?" \xB7 "+H+" extra "+(H===1?"line":"lines")+" in "+ue+" amber "+(ue===1?"row":"rows")+", unchecked by default.":"")+(g.length>Se?" \xB7 Showing the first 512 centres, main peaks first. Raise the filter or choose fixed detection.":""),e("trace-help").textContent=q?"Select a centre to inspect its lines. Join 0 keeps lines separate. "+(X==="adaptive"?"Adaptive adds local peaks for review. Fixed uses the original threshold.":"Fixed uses the original threshold."):"Nearby lines form a single centre. Set Join to 0 for individual lines. Uncheck unwanted peaks before comparing.",e("pattern-help").hidden=!oe,e("pattern-help").textContent="Apparent splitting only. Overlap or missing lines can change the pattern. m means unresolved. "+(s.trace.frequency?"J estimates use line spacing and the observe frequency.":"J needs the observe frequency in MHz."),e("pattern-info").hidden=!0,e("line-save").hidden=!q,e("line-save").disabled=!C,Z.classList.toggle("patterns",oe);let ae=qe("","\u03B4 (ppm)","Height","Lines",...oe?["Pattern","J (Hz)"]:[]);oe&&(ae.children[4].dataset.code="Type"),Z.replaceChildren(ae);let Re=[...g.entries()];Re.length>Se&&Re.sort((me,ie)=>+!!me[1].weak-+!!ie[1].weak),Re.slice(0,Se).forEach(([me,ie])=>{let ge=document.createElement("input");ge.type="checkbox",ge.checked=!s.excluded.has(me),ge.setAttribute("aria-label","Include "+O(ie)+" ppm"+(ie.weak?" review candidate":"")),ge.onchange=()=>{Q(),ge.checked?s.excluded.delete(me):s.excluded.add(me),R(),y()};let be=document.createElement("button");be.textContent=ie.ppm.toFixed(4),be.title="Zoom to "+O(ie)+" ppm"+(ie.weak?" \xB7 Review local peak":"");let ce=qe(ge,be,Je(ie.height),ie.lines,...oe?[ie.weak?"Review":ie.multiplicity==="m"?"m":We[ie.multiplicity],xe(ie)]:[]);ce.dataset.review=!!ie.weak,ce.dataset.focus=s.focus===ie,oe&&(ce.children[4].dataset.code=ie.multiplicity||"?",ce.children[4].title=We[ie.multiplicity]||"Inspect before including"),ce.children[2].title=ie.weak?"Signed local prominence":"Height from median baseline",be.onclick=()=>{for(let ve of Z.children)ve.dataset.focus=ve===ce;re(ie)},Z.append(ce)}),R()}let te=g=>new Set(g.peaks.flatMap((C,H)=>C.weak?[H]:[]));e("trace-all").onclick=()=>{Q(),j().length?s.excluded=new Set(s.picked.peaks.keys()):s.excluded.clear(),de(),y()},e("trace-wide").onchange=()=>{e("trace-gap").disabled=e("trace-wide").checked},e("trace-pick").onclick=()=>{try{let g={minPercent:e("trace-min").valueAsNumber,noise:e("trace-noise").valueAsNumber,gap:e("trace-wide").checked?"auto":e("trace-gap").valueAsNumber,detection:e("trace-detection").value,polarity:e("trace-polarity").value},C=_e(s.trace,g);Q(),Object.assign(s,{filters:g,picked:C,excluded:te(C),focus:null}),de(),A(""),y()}catch(g){A(g.message)}};function P(){A(""),e("trace-loaded").hidden=e("trace-clear").hidden=!s,e("trace-coordinate").textContent="\u03B4 (ppm)",e("trace-title").textContent=s?s.trace.title||"Measured spectrum":"Processed 1D spectrum",e("trace-browse").textContent=s?"Replace":"Open JCAMP-DX",e("trace-example").hidden=!!s||!e("trace-try").onclick,e("detection").open=!1,e("region-from").value=e("region-to").value="";let g=e("trace-metadata");if(!s){g.textContent="Drop a JCAMP-DX file here \xB7 \xB9H or \xB9\xB3C \xB7 up to 16 MiB. Choose the matching nucleus above.",k.replaceChildren(),e("trace-list").replaceChildren(),e("regions").replaceChildren();return}s.focus=null;let{trace:C,filters:H}=s;g.textContent=[C.x.length.toLocaleString("en-US")+" points",C.frequency&&C.frequency.toFixed(2)+" MHz",C.x[0].toFixed(2)+" to "+C.x.at(-1).toFixed(2)+" ppm",C.assumedNucleus&&"Nucleus assumed from tab",C.roundedAxis&&"Rounded axis checkpoints. Verify referencing."].filter(Boolean).join(" \xB7 "),e("trace-min").value=H.minPercent,e("trace-noise").value=H.noise,e("trace-method").hidden=b!=="1H",e("trace-detection").value=H.detection,e("trace-wide-label").hidden=b!=="1H"||!C.frequency,e("trace-wide").checked=e("trace-gap").disabled=H.gap==="auto",e("trace-gap").value=H.gap==="auto"?.02:H.gap,e("trace-polarity").value=H.polarity,e("region-note").textContent="Signed area above a straight line between endpoints. Ratios use the first region. "+(b==="1H"?"Check overlap and baseline before estimating proton counts.":"Routine \xB9\xB3C areas do not measure carbon counts."),Y(s.integrate),se(),de()}function B(g){if(N)throw Error("The NMR panel has been closed.");let C=Ve(g,{nucleus:b}),H={noise:6,minPercent:1,detection:b==="1H"?"adaptive":"fixed",gap:b==="1H"?.02:0,polarity:"positive"},U=_e(C,H);h++,Q(),s={trace:C,filters:H,picked:U,lo:C.x.at(-1),hi:C.x[0],areas:[],scale:1,integrate:!1,linked:!1,excluded:te(U)},l.set(b,s),P(),T("experimental")}async function I(g){let C=++h;try{let H=await g();C===h&&B(H)}catch(H){C===h&&A(H.message)}}function w(g){I(()=>{if(g.length!==1||g[0].size>16777216)throw Error("Choose one JCAMP-DX file up to 16 MiB.");return g[0].text()})}e("trace-browse").onclick=()=>p.click(),p.onchange=()=>{p.files.length&&w(p.files),p.value=""},e("trace-drop").ondragover=g=>g.preventDefault(),e("trace-drop").ondrop=g=>{g.preventDefault(),w(g.dataTransfer.files)};function E(){h++,Q(),l.delete(b),s=null,P(),T("experimental")}e("trace-clear").onclick=E;function z(){if(R(),M&&D()==="comparison"&&s&&!e("trace-compare").disabled&&!i()&&ee(),M=!1,y(),!u)return;let g=++S;Promise.resolve().then(()=>u(b)).then(C=>{!C||S!==g||(e("trace-credit").textContent=C.source+" \u2197",e("trace-credit").href=C.url,e("trace-try").onclick=()=>I(C.load),e("trace-example").hidden=!!s)}).catch(()=>{})}function _(g){h++,S++,M=!1,b=g,s=l.get(b),e("trace-try").onclick=null,P(),T(v.get(b)||(D()==="experimental"?"experimental":"predicted"))}function W(){l.clear(),v.clear(),x.dataset.view="predicted",_(b)}function F(g){let C=Math.max(0,Math.min(1,(g.clientX-k.getBoundingClientRect().left-ke)/(k.clientWidth-2*ke)));return{px:ke+C*(k.clientWidth-2*ke),value:C===1?s.lo:s.hi-C*(s.hi-s.lo)}}return k.onpointerdown=g=>{!g.isPrimary||g.button!==0||!s||(k.setPointerCapture(g.pointerId),m=F(g))},k.onpointermove=g=>{if(!s||!g.isPrimary)return;let{px:C,value:H}=F(g);e("trace-coordinate").textContent=H.toFixed(4)+" ppm",m&&(e("trace-brush").setAttribute("x",Math.min(C,m.px)),e("trace-brush").setAttribute("width",Math.abs(C-m.px)))},k.onpointercancel=()=>{m=null,y()},k.onpointerup=g=>{if(!m||!s||!g.isPrimary)return;let C=m,{px:H,value:U}=F(g);if(m=null,Math.abs(H-C.px)>5){s.integrate?G(C.value,U):ne((C.value+U)/2,Math.abs(C.value-U));return}y();let J=L(),X=J&&g.clientY-k.getBoundingClientRect().top<40,Z=X?t():j(),q,oe=13*(s.hi-s.lo)/(k.clientWidth-2*ke);for(let ae of Z)ae.ppm<s.lo||ae.ppm>s.hi||Math.abs(ae.ppm-U)>oe||(q=ae,oe=Math.abs(ae.ppm-U));if(!q||(e("trace-coordinate").textContent=q.ppm.toFixed(4)+" ppm",!J))return;let ue=X?Z.filter(ae=>ae.ppm===q.ppm):J.rows.filter(ae=>ae.observed===O(q));d([...new Set(ue.flatMap(ae=>ae.atoms))])},{ready:z,plot:y,status:R,view:D,switchTo:_,reset:W,comparisonChanged:$,has:()=>l.size>0,api:{loadSpectrum:B,clearSpectrum:E,getSpectrum:()=>s?structuredClone(s.trace):null,getSpectrumPeaks:()=>s?s.picked.peaks.map((g,C)=>({...structuredClone(g),selected:!s.excluded.has(C)})):[],getIntegrals:()=>s?structuredClone(s.areas):[],getSpectrumView:D,setSpectrumView:V},destroy(){N=!0,h++,S++,l.clear(),s=null,f.disconnect()}}}var Gn=`<details id="model-notes"><summary>Prediction method and reference data</summary>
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
    </details>`,on=`
<div class="foot">
  <button type="button" id="guide-link" aria-haspopup="dialog" aria-controls="nmr-guide">
    <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 5Q6 2 2 4v12q4-2 8 1 4-3 8-1V4q-4-2-8 1v12"/>
    </svg>
    How to read NMR results
  </button>
  <p>Contains data from <a href="https://nmrshiftdb.nmr.uni-koeln.de/portal" target="_blank" rel="noopener noreferrer">nmrshiftdb2</a> under the <a id="license" target="_blank" rel="noopener noreferrer">nmrshiftdb2 Database License</a>.</p>
</div>
<dialog id="nmr-guide" aria-labelledby="guide-title">
  <header>
    <div>
      <span class="for-proton">\xB9H Proton</span><span class="for-carbon">\xB9\xB3C Carbon</span>
      <h2 id="guide-title">How to read NMR results</h2>
    </div>
    <button type="button" id="guide-close" aria-label="Close NMR guide" autofocus>\xD7</button>
  </header>
  <div id="guide-topics">
    <details name="nmr-topic" id="guide-experimental">
      <summary>Detected peaks<span class="for-proton"> &amp; multiplets</span></summary>
      <dl>
        <dt>\u03B4 (ppm)</dt><dd>Chemical shift, or peak position. Higher values are on the left. Click a value to zoom.</dd>
        <dt>Height</dt><dd>Strength of the tallest line relative to the baseline.<span class="for-proton"> Amber rows use the local drop on either side.</span></dd>
        <dt>Lines</dt><dd>Number of peaks in a group. Its centre is halfway between the outer lines.</dd>
        <dt class="for-proton">Pattern / Type</dt><dd class="for-proton">One to seven lines can form a singlet (s), doublet (d), triplet (t), quartet (q), quintet (quint), sextet (sext) or septet (sept). <b>dd</b> means doublet of doublets. <b>m</b> means unresolved.</dd>
        <dt class="for-proton">J (Hz)</dt><dd class="for-proton">Estimated coupling from line spacing. A dash means no estimate is available.</dd>
        <dt class="for-proton">Review / ?</dt><dd class="for-proton">Inspect amber candidates before checking the box to include them.</dd>
      </dl>
      <p class="guide-example for-proton"><b>1-bromobutane</b> \xB7 The sextet at 1.4641 ppm has six lines spaced about 7.42 Hz apart. It comes from two protons.</p>
      <p class="guide-example for-carbon"><b>Carbon spectra</b> \xB7 Uncheck solvent peaks before comparing the selected centres with the drawing.</p>
    </details>
    <details name="nmr-topic" id="guide-detection">
      <summary>Peak detection settings</summary>
      <dl>
        <dt class="for-proton">Detection</dt><dd class="for-proton">Fixed uses the main threshold. Adaptive also looks for weaker local peaks and flags them for review.</dd>
        <dt>Min height %</dt><dd>Sets the minimum main peak height relative to the strongest signal.</dd>
        <dt>Noise \xD7 \u03C3</dt><dd>Multiplies the estimated noise level. The higher of the two limits sets the main threshold. Raise it to filter out more noise.</dd>
        <dt>Join \u2264 ppm</dt><dd>Groups neighbouring lines within this gap. Set it to 0 to inspect individual lines.</dd>
        <dt class="for-proton">Wider doublets</dt><dd class="for-proton">Also tests isolated pairs up to 18 Hz apart. Nearby unrelated peaks can look like a doublet.</dd>
        <dt>Polarity</dt><dd>Look for peaks pointing up, down or both ways.</dd>
      </dl>
      <p class="guide-example">Choose <b>Detect</b> to apply changes. This resets the selection and linked assignments. <b>Peaks CSV</b> saves checked groups.<span class="for-proton"> <b>Lines CSV</b> includes every line.</span></p>
    </details>
    <details name="nmr-topic" id="guide-integrals">
      <summary>Integrals &amp; ratios</summary>
      <dl>
        <dt>From / To</dt><dd>The two ends of a region in ppm. Choose baseline points on either side of the signal.</dd>
        <dt>Area</dt><dd>Signed area between the trace and the straight line joining those endpoints.</dd>
        <dt>First area</dt><dd>The value you assign to the first region to set the scale.</dd>
        <dt>Ratio</dt><dd>Each area relative to the first, using that scale. A zero first area gives no ratio.</dd>
      </dl>
      <p class="guide-example for-proton">If a known CH\u2082 has <b>First area = 2</b>, a ratio near 3 suggests three protons. Check for overlapping peaks first.</p>
      <p class="guide-example for-carbon">Routine \xB9\xB3C areas are unreliable for counting carbons.</p>
    </details>
    <details name="nmr-topic" id="guide-predicted">
      <summary>Predicted shifts &amp; confidence</summary>
      <dl>
        <dt>\u03B4 (ppm)</dt><dd>Estimated signal position. Each stick marks a shift. Its height has no measured meaning.</dd>
        <dt>Type / Atoms</dt><dd>Group name and atom numbers in the drawing. Select a row to highlight those atoms.</dd>
        <dt class="for-proton">Count</dt><dd class="for-proton">Number of protons represented by the row, including equivalent sites.</dd>
        <dt class="for-proton">Solvent</dt><dd class="for-proton">Uses matching solvent data when available. Pooled estimates combine solvents.</dd>
        <dt>Level</dt><dd>How much of the local structure matched. Higher levels include more distant neighbours.</dd>
        <dt>Refs / SD</dt><dd><span class="for-proton">Reference structures</span><span class="for-carbon">Reference observations</span> and the spread of their shifts in ppm. A dash means the spread is unknown.</dd>
        <dt>Confidence</dt><dd>How strongly the references support this prediction. Even a High estimate can differ from the measurement.</dd>
      </dl>
      ${Gn}
    </details>
    <details name="nmr-topic" id="guide-comparison">
      <summary>Peak comparison &amp; errors</summary>
      <dl>
        <dt>Pred. / Measured</dt><dd>Estimated and observed shifts. Check that the drawing matches the sample.</dd>
        <dt>\u0394 ppm</dt><dd>Predicted minus measured. A positive value means the prediction is higher.</dd>
        <dt>Matching</dt><dd>Distance only uses ppm differences. Adaptive also considers past prediction errors.</dd>
        <dt>Tolerance \xB1</dt><dd>Largest allowed shift difference for an automatic pair.</dd>
        <dt>Matched</dt><dd>Paired shifts out of all predictions. Missing means an unpaired prediction. Extra means an unpaired measurement.</dd>
        <dt>Review</dt><dd>Several matches compete. Pick a peak to lock it, Auto to release it or Unassigned to skip the row.</dd>
        <dt>MAE / RMSE</dt><dd>MAE averages absolute differences. RMSE gives large errors more weight. Both use matched pairs only. Smaller is better.</dd>
      </dl>
    </details>
  </div>
</dialog>`;function rn(e,t){let i=e("nmr-guide"),n=e("guide-topics"),r=[...n.children];e("guide-link").onclick=()=>{let d=e("guide-"+t());n.replaceChildren(d,...r.filter(o=>o!==d));for(let o of r)o.open=o===d;e("model-notes").open=!1,i.showModal(),n.scrollTop=0},e("guide-close").onclick=()=>i.close(),i.onclick=d=>{if(d.target!==i)return;let o=i.getBoundingClientRect();(d.clientX<o.left||d.clientX>o.right||d.clientY<o.top||d.clientY>o.bottom)&&i.close()}}var an=`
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
#guide-link{display:inline-flex;align-items:center;gap:7px;border:0;padding:4px 0;font-size:13px}
#guide-link:hover{text-decoration:underline;text-underline-offset:3px;background:transparent}
#nmr-guide{color:inherit;background:white;width:min(530px,94vw);max-width:none;max-height:88vh;max-height:88dvh;margin:auto;padding:0;border:0;border-radius:14px;box-shadow:0 16px 60px #0e243938;overflow:hidden;font-size:13px;line-height:1.48}
#nmr-guide[open]{display:flex;flex-direction:column}
#nmr-guide::backdrop{background:#0b233f66}
#nmr-guide.guide-proton .for-carbon,#nmr-guide:not(.guide-proton) .for-proton{display:none}
#nmr-guide header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 20px;flex-shrink:0;border-bottom:1px solid var(--line)}
#nmr-guide header span{color:var(--blue);font-weight:600;font-size:12px}
#nmr-guide h2{font-size:19px;margin-top:2px}
#guide-close{font:22px/1 Arial,sans-serif;color:var(--low);padding:4px 8px;border-radius:50%}
#guide-topics{overflow:auto;overscroll-behavior:contain;container-type:inline-size;padding:0 20px}
#guide-topics>details+details{border-top:1px solid var(--line)}
#guide-topics>details>summary{display:block;position:relative;padding:13px 24px 13px 0;font-size:14px;color:inherit;cursor:pointer}
#guide-topics>details>summary::-webkit-details-marker{display:none}
#guide-topics>details>summary::after{content:'';position:absolute;top:17px;right:6px;width:7px;height:7px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
#guide-topics>details[open]>summary,#guide-topics>details>summary:hover{color:var(--blue)}
#guide-topics>details[open]>summary::after{transform:translateY(3px) rotate(225deg)}
#guide-topics dl{margin:0 0 14px;display:grid;grid-template-columns:118px 1fr;gap:9px 12px}
#guide-topics dt{font-weight:600}
#guide-topics dd{margin:0;color:#405969}
.guide-example{background:#eff5ff;color:#234977;padding:10px 12px;border-radius:8px;margin-bottom:14px}
#model-notes{font-size:12px;color:var(--low);margin:0 0 15px}
#model-notes p{margin-top:8px}
@container(max-width:375px){
  #guide-topics dl{display:block}
  #guide-topics dt{margin-top:10px}
}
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
`;var ft={C:["C","#255bcd"],CH:["CH","#007c73"],CH2:["CH\u2082","#804cb1"],CH3:["CH\u2083","#c05222"],CH4:["CH\u2084","#8b3c70"]},ze=(e,t)=>e+" "+t+(e===1?"":"s"),Ke=e=>e==="all"?"Pooled":Ye.find(([t])=>t===e)[1],Zn=`
<style>${an}${Gt}${en}</style>
<div id="nucleus" role="radiogroup" aria-label="NMR nucleus">
  <label><input id="nucleus-13c" name="nucleus" type="radio" value="13C"><span>\xB9\xB3C Carbon</span></label>
  <label><input id="nucleus-1h" name="nucleus" type="radio" value="1H"><span>\xB9H Proton</span></label>
</div>
<label id="conditions" class="spread" hidden>Solvent<select id="solvent"></select></label>
${Qt}
<div id="status" role="status"><span id="message"></span><button id="retry" hidden>Try again</button></div>
<div id="results" hidden>
  <section>
    <div class="spread">
      <div class="heading"><h2 id="heading">\xB9\xB3C NMR</h2><span class="tag" id="badge">Predicted</span></div>
      <button id="save" title="Download carbon assignments">\u2193 CSV</button>
    </div>
    <p id="summary" class="sub"></p>
    <p id="solvent-summary" class="sub" hidden></p>
    ${qt}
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
      <div class="spread"><strong>Published reference</strong><a id="source" target="_blank" rel="noopener noreferrer"></a></div>
      <p id="sample"></p>
    </div>
  </section>
  ${Kt}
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
</div>
${on}`;function he(e,t="span"){let i=document.createElement(t);return i.textContent=e,i}function sn(e){let[t,i]=ft[e]||[e.replace(/[2-4]/g,r=>"\u2080\u2081\u2082\u2083\u2084"[r]),"#607485"],n=he(t);return n.className="type",n.style.setProperty("--tint",i),n.prepend(document.createElement("i")),n}function ln(e){return e?e[0].toUpperCase()+e.slice(1):"No match"}function Qn(e,t,i){let n=[["group_id","parent_atom_ids","hydrogen_atom_ids","group_type","expected_h","status","exchangeable","unresolved","predicted_ppm","hose_level","observations","reference_structures","reference_sd_ppm","refined","confidence","deuterium_present","tritium_present","ambiguous_stereo","source","license","requested_solvent","solvent_used","unordered_pair","pair_gap_ppm","pair_structures","pair_level","pair_solvent","aromatic_reference_ppm","aromatic_correction_ppm","oxygen_environment","limited_reference"]];for(let r of e)n.push([r.id,r.atoms.join(" "),r.hydrogens.join(" "),r.type,r.count,r.status,r.exchangeable,r.unresolved,r.ppm,r.level,r.observations,r.structures,r.std,r.refined,r.confidence,i.deuterated,i.tritiated,i.ambiguousStereo,i.source,t,i.solvent,r.solventUsed,!!r.unordered,r.pairGap,r.pairStructures,r.pairLevel,r.pairSolvent,r.referencePpm,r.aromaticCorrection,r.oxygenEnvironment,r.observations==null?"":r.observations===1]);mt(n,"chemica-1h.csv")}function eo(e,t,i){if(i.nucleus==="1H")return Qn(e,t,i);let n=[["atom_ids","carbon_type","predicted_ppm","hose_level","whole_molecule","observations","reference_sd_ppm","source","license","confidence","formal_charges_present","deuterium_as_hydrogen","refined","reference_structures","experimental_ppm","experimental_source","limited_reference","reference_ppm","ridge_correction_ppm","ridge_family"]];for(let r of e)n.push([r.atoms.join(" "),r.type,r.ppm,r.level,r.saturated??"",r.observations,r.std,"nmrshiftdb2",t,r.confidence,i.hasFormalCharge,i.deuterated,r.refined??"",r.structures,r.experimentalPpm,r.experimentalPpm==null?"":i.reference.url,r.observations==null?"":r.observations===1,r.referencePpm??r.ppm,r.ridgeCorrection,r.ridgeFamily]);mt(n,"chemica-13c.csv")}function mt(e,t){let i=document.createElement("a");i.download=t,i.href=URL.createObjectURL(new Blob([e.map(n=>n.join(",")).join(`
`)+`
`],{type:"text/csv"})),i.click(),setTimeout(()=>URL.revokeObjectURL(i.href),2e3)}var Ae=19,dn=95;function to(e,t,i,n,r,d,o){let a=o?dn:155,c=Math.max(180,e.clientWidth),u=r-n,x=s=>Ae+(c-2*Ae)*(r-s)/u,k=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,25,50,100,200,500].find(s=>s*(c-2*Ae)/u>=35)||1e3,p=t.filter(s=>s.ppm>=n&&s.ppm<=r);e.setAttribute("viewBox",`0 0 ${c} 187`);let l="";for(let s=Math.ceil(n/k);s<=Math.floor(r/k);s++){let m=+(s*k).toFixed(2),h=x(m);l+=`<path d="M${h} 42V157" stroke="#e0e8ee" stroke-dasharray="3 4"/><text x="${h}" y="174" fill="#526978" text-anchor="middle">${m}</text>`}l+=`<path d="M${Ae} ${a}H${c-Ae}" stroke="#8297a4"/>`;let v=[[],[]],b=new Set;for(let s of p.sort((m,h)=>Number(i(h))-Number(i(m)))){if(d&&b.has(s.ppm))continue;b.add(s.ppm);let m=x(s.ppm),h=ft[s.type]?.[1]||"#607485",S=d?t.filter(M=>M.ppm===s.ppm).reduce((M,D)=>M+D.count,0):0,N=v.findIndex(M=>M.every(D=>Math.abs(D-m)>36));N>=0&&(v[N].push(m),l+=`<text x="${m}" y="${N?31:15}" fill="${h}" text-anchor="middle">${s.ppm.toFixed(d?2:1)}</text>`),i(s)&&(l+=`<rect x="${m-5}" y="37" width="10" height="${a-37}" fill="${h}" opacity=".13"/>`),l+=`<path class="line" d="M${m} 43V${a}" stroke="${h}" stroke-width="${i(s)?3.5:2}" stroke-linecap="round"><title>${s.ppm.toFixed(2)} ppm \xB7 ${d?S+"H \xB7 ":""}${d?"Environment":"HOSE"} level ${s.level}${s.saturated?" (whole molecule)":""} \xB7 ${ln(s.confidence)} confidence \xB7 ${s.atoms.join(", ")}</title></path>`}if(o){let s=new Map(o.rows.filter(M=>M.observed!==null).map(M=>[M.peakIndex,M])),m=new Set,h=o.measured.map((M,D)=>({ppm:M,row:s.get(D)})).filter(M=>M.ppm>=n&&M.ppm<=r),S=M=>!!M.row&&i(t[M.row.signalIndex]),N=[];for(let M of h.sort((D,L)=>Number(S(L))-Number(S(D)))){let{ppm:D,row:L}=M;if(m.has(D))continue;m.add(D);let j=x(D),O="#ac430c";S(M)&&(l+=`<rect x="${j-5}" y="95" width="10" height="43" fill="${O}" opacity=".16"/>`,l+=`<path d="M${x(L.predicted)} 80L${j} 110" stroke="#637587" stroke-dasharray="3 2"/>`),l+=`<path class="measured" d="M${j} 95V133" stroke="${O}" stroke-width="${S(M)?4:2}" stroke-linecap="round"><title>${D} ppm \xB7 ${L?"Atoms "+L.atoms.join(", "):"Extra peak"}</title></path>`,N.every(A=>Math.abs(A-j)>37)&&(l+=`<text x="${j}" y="150" fill="${O}" text-anchor="middle">${D.toFixed(d?2:1)}</text>`,N.push(j))}}e.innerHTML=l+'<rect id="brush" y="38" height="117" width="0" fill="#1754bb" opacity=".13"/>'}function cn(e,t,i,{nucleus:n="13C",solvent:r="all",experimentalExample:d,spectrumExample:o}={}){if(n!=="13C"&&n!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");let a,c,u=pt(r),x=document.createElement("div"),k=x.attachShadow({mode:"open"});k.innerHTML=Zn,e.append(x);let p=P=>k.getElementById(P),l=p("plot"),v=t.iframe?.src||i||document.baseURI;p("license").href=new URL("nmr/LICENSE-nmrshiftdb2.txt",v);for(let[P,B]of Ye)p("solvent").add(new Option(B,P));p("solvent").value=u;function b(P){S||P===u||(u=pt(P),p("solvent").value=u,c&&re())}p("solvent").onchange=P=>b(P.target.value);function s(P){if(P!=="13C"&&P!=="1H")throw new RangeError("Choose \xB9\xB3C or \xB9H for NMR prediction.");if(S||a===P)return;a=P,c=P==="1H";let B=c?"Proton":"Carbon";p(c?"nucleus-1h":"nucleus-13c").checked=!0,p("heading").textContent=c?"\xB9H NMR":"\xB9\xB3C NMR",p("save").title="Download "+B.toLowerCase()+" assignments",p("assignment-title").textContent=B+" assignments",p("results").classList.toggle("proton",c),k.querySelector(".head .count").hidden=!c,p("level-title").title=c?"Environment match level, 3 to 5":"HOSE match level, 2 to 5",p("conditions").hidden=!c,p("nmr-guide").classList.toggle("guide-proton",c),p("proton-help").hidden=!c,p("carbon-help").hidden=c,p("data").href=new URL(c?"nmr/1h.json.gz":"nmr/13c.json.gz",v),p("tip").textContent=c?"Select a stick or row to locate its atoms. Drag to zoom. Counts come from the drawing.":"Choose a peak or row to select its atoms. Drag across the spectrum to zoom.",p("support").textContent=c?"Expected \xB9H counts include equivalent sites. Confidence reflects reference support. Splitting is not simulated.":"Confidence uses match depth, reference count and spread. Individual errors can be larger than the reference SD.",f=null,M=[],T.switchTo(a),re()}p("nucleus").onchange=P=>s(P.target.value);let m,h=0,S=!1,N=[],M=[],D=new Set,L,j,O,A,y,f,R=P=>P.atoms.some(B=>D.has(B))||!!P.hydrogens?.some(B=>D.has(B)),T=nn(p,{signals:()=>M,comparison:()=>f,chosen:R,select:se,redraw:ee,download:mt,example:o,compare:P=>V.loadExperimental(P,{},"trace"),clear:P=>V.forget(P)});rn(p,T.view);let V=Zt(p,se,R,(P,B)=>{if(f=P,T.status(),B){let I=[...M.map(z=>z.ppm),...P?.measured||[]],w=Math.max(0,...I),E=I.length?Math.min(...I):0;j=A=c?Math.max(12,Math.ceil(w+.5)):Math.max(220,Math.ceil(w/10)*10),L=O=c?Math.min(0,Math.floor(E-.2)):Math.min(0,Math.floor(E/10)*10)}ee()},d,T.comparisonChanged);function ee(){let P=T.view()==="comparison"&&f;p("badge").textContent=P?"Comparison":"Predicted",l.setAttribute("aria-label",(c?"\xB9H":"\xB9\xB3C")+(P?" predictions above measured shifts":" predictions")+", decreasing ppm from left to right"),T.plot(),!(!M.length||!l.clientWidth)&&(p("full").disabled=p("out").disabled=O===L&&A===j,p("in").disabled=A-O<=(c?.100001:1),to(l,M,R,O,A,c,P))}function Q(P,B){B=Math.min(j-L,Math.max(c?.1:1,B)),O=Math.max(L,Math.min(j-B,P-B/2)),A=O+B,ee()}function $(P){let B=M.find(I=>R(I)&&I.ppm>=O&&I.ppm<=A);Q(B?.ppm??(O+A)/2,(A-O)*P)}p("in").onclick=()=>$(.5),p("out").onclick=()=>$(2),p("full").onclick=()=>Q((L+j)/2,j-L);let ne=P=>Math.min(l.clientWidth-Ae,Math.max(Ae,P.clientX-l.getBoundingClientRect().left)),Y=P=>A-(P-Ae)/(l.clientWidth-2*Ae)*(A-O);l.onpointerdown=P=>{!P.isPrimary||P.button!==0||(l.setPointerCapture(P.pointerId),y=ne(P))},l.onpointermove=P=>{if(y==null||!P.isPrimary)return;let B=ne(P);p("brush").setAttribute("x",Math.min(y,B)),p("brush").setAttribute("width",Math.abs(y-B))},l.onpointercancel=()=>{y=null,ee()},l.onpointerup=P=>{if(y==null||!P.isPrimary)return;let B=y,I=ne(P);if(y=null,Math.abs(B-I)>6)return Q((Y(B)+Y(I))/2,Math.abs(Y(B)-Y(I)));if(ee(),f&&T.view()==="comparison"&&P.clientY-l.getBoundingClientRect().top>dn){let E=f.measured.filter(z=>z>=O&&z<=A).sort((z,_)=>Math.abs(z-Y(I))-Math.abs(_-Y(I)))[0];if(E!=null&&Math.abs(E-Y(I))<=Math.abs(Y(14)-Y(0))){let z=[...new Set(f.rows.filter(_=>_.observed===E).flatMap(_=>_.atoms))];p("peak-info").textContent=E+" ppm \xB7 "+(z.length?"Atoms "+z.join(", "):"Extra measured peak"),se(z)}return}let w=M.filter(E=>E.ppm>=O&&E.ppm<=A).sort((E,z)=>Math.abs(E.ppm-Y(I))-Math.abs(z.ppm-Y(I)))[0];w&&Math.abs(w.ppm-Y(I))<=Math.abs(Y(14)-Y(0))&&se([...new Set(M.filter(E=>E.ppm===w.ppm).flatMap(E=>E.atoms))])};async function le(){if(S)return;let P=h,B=await t.getSelection();if(S||P!==h)return;D=new Set(String(B?.atoms||"").split(",").filter(Boolean).map(Number)),Array.from(p("rows").children).forEach((w,E)=>w.setAttribute("aria-pressed",String(R(N[E])))),V.selection(),p("reset").hidden=!N.some(R);let I=M.find(R);I&&(I.ppm<O||I.ppm>A)?Q(I.ppm,A-O):ee()}async function se(P){await t.setSelection({atoms:P}),S||await le()}p("reset").onclick=()=>se([]);function G(P,B=!1){y=null,V.pause(),f=null,N=M=[],T.status(),T.plot(),p("rows").replaceChildren(),l.replaceChildren(),p("save").onclick=null,p("message").textContent=P,p("retry").hidden=!B,p("results").hidden=!0,p("status").hidden=!1}function xe(P){if(!P)return G("Draw or import a molecule to predict its "+(c?"\xB9H":"\xB9\xB3C")+" spectrum.");M=P.signals,N=[...M,...P.unmatched,...P.exchangeable||[]];let B=P.unmatched.reduce((F,g)=>F+g.atoms.length,0),{warnings:I,reference:w}=P;p("save").onclick=()=>eo(N,"https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt",P),p("status").hidden=!0,p("results").hidden=!1,p("spectrum").hidden=!M.length;let E=c?null:B?P.carbonCount-B+" of "+ze(P.carbonCount,"carbon")+" matched":ze(P.carbonCount,"carbon"),z=P.exchangeable?.reduce((F,g)=>F+g.count,0);p("summary").textContent=c?[ze(P.protonCount,"proton"),ze(M.length,"assignment"),z&&z+" exchangeable",B&&ze(P.unmatched.length,"unmatched group")].filter(Boolean).join(" \xB7 "):E+" \xB7 "+ze(M.length,"assignment")+(P.method==="HOSE+ridge"?" \xB7 HOSE + ridge":" \xB7 HOSE");let _=c&&u!=="all"&&M.length>0;if(p("solvent-summary").hidden=!_,_&&(p("solvent-summary").textContent=P.solventMatches+" of "+M.length+" shifts use "+Ke(u)+" references \xB7 "+(M.length-P.solventMatches)+" pooled"+(M.some(F=>F.unordered)?". For pairs this counts the midpoint. Each row lists the gap source.":"")),p("badge").hidden=!M.length,p("notice").hidden=!I.length,p("notice").replaceChildren(...I.map(F=>he(F,"p"))),p("reference").hidden=!w,w){let g=N.filter(C=>C.experimentalPpm!=null).sort((C,H)=>H.experimentalPpm-C.experimentalPpm).map(C=>(C.atoms.length===1?"Atom ":"Atoms ")+C.atoms.join(", ")+" \xB7 "+C.experimentalPpm+" ppm");p("sample").textContent=[w.sample+" in "+w.solvent,...g].join(`
`),p("source").href=w.url,p("source").textContent=w.citation+" \u2197"}p("support").hidden=!M.length;let W=[...new Set([...Object.keys(ft),...M.map(F=>F.type)])];return p("legend").replaceChildren(...W.filter(F=>M.some(g=>g.type===F)).map(sn)),p("rows").replaceChildren(...N.map(F=>{let g=document.createElement("button");g.className="grid",g.title=F.level?(c?"Environment level ":"HOSE level ")+F.level+(F.saturated?", covering the whole molecule":"")+(F.refined?", refined using "+F.structures+" structures":"")+" \xB7 Select "+ze(F.atoms.length,"atom"):"No matching environment",c&&(g.dataset.group=F.id,g.dataset.status=F.status,F.unordered&&(g.title+=" \xB7 Unordered pair, separation "+F.pairGap+" ppm from "+F.pairStructures+" structures"),F.exchangeable&&(g.title="Exchangeable proton. Shift omitted."),F.unresolved&&(g.title+=" \xB7 Coincident proton estimates"));let C=he(F.exchangeable?"Exchange":ln(F.confidence));C.className="rating "+(F.confidence||"missing");let H=document.createElement("span");H.className="stats";let U=he(F.observations??"\u2014"),J=he(F.std?.toFixed(2)??"\u2014");U.prepend(he("Refs ")),J.prepend(he("SD ")),H.append(U,J);let X=he(F.level??"\u2014");if(X.className="level",g.append(he(F.ppm?.toFixed(2)??"\u2014","strong"),sn(F.type),he(F.atoms.join(", "))),c){let q=he(F.count+"H");q.className="count",g.append(q)}if(g.append(X,C,H),F.unresolved||F.unordered){let q=he(F.unresolved?"Tied":"Pair");q.className=F.unresolved?"unresolved":"pair",g.firstChild.append(q)}if(_&&F.solventUsed){let q=F.unordered?"Midpoint \xB7 "+Ke(F.solventUsed)+"   /   Gap \xB7 "+Ke(F.pairSolvent):Ke(F.solventUsed),oe=he(q);oe.className="solvent-used",g.append(oe)}let Z=F.ridgeCorrection??F.aromaticCorrection;if(Z!=null){let q=Z<0?"\u2212":"+",oe=c?"Aromatic":"Ridge",ue=he(oe+" correction "+q+Math.abs(Z).toFixed(c?3:2)+" ppm");ue.className="correction",g.append(ue),g.title+=" \xB7 Reference median "+F.referencePpm+" ppm before "+oe.toLowerCase()+" correction"}if(F.observations===1){let q=he("Limited reference data \xB7 1 observation");q.className="limited",g.append(q),g.title+=" \xB7 Single observation. Spread unavailable."}return g.onclick=()=>se(F.atoms),g})),V.show(P),T.ready(),le()}function re(){if(S)return;let P=++h;clearTimeout(m),G(c?"Preparing \xB9H prediction\u2026":"Preparing \xB9\xB3C prediction\u2026"),m=setTimeout(async()=>{try{let B=await t.predictNMR(c?{nucleus:a,solvent:u}:{nucleus:a});!S&&P===h&&await xe(B)}catch(B){!S&&P===h&&G(B.message,!0)}},160)}p("retry").onclick=re;let de=new ResizeObserver(ee);de.observe(l),t.on("selectionchange",le);function te(){V.pause(!0),T.reset(),re()}return t.on("molchange",te),s(n),{...T.api,loadExperimental:(P,B)=>V.loadExperimental(P,B),getComparison:V.getComparison,clearExperimental:V.clearExperimental,hasExperimental:()=>V.hasExperimental()||T.has(),getNucleus:()=>a,setNucleus:s,getSolvent:()=>u,setSolvent:b,refresh:re,destroy(){S=!0,clearTimeout(m),t.off("molchange",te),V.pause(!0),t.off("selectionchange",le),p("nmr-guide").close(),T.destroy(),de.disconnect(),x.remove()}}}function pn(e,t){if(typeof t!="number"||!Number.isFinite(t)||t<0||t>14)throw new RangeError("pH must be a number from 0 to 14.");let i=e.forms.map(p=>p.steps*t-p.offset),n=Math.max(...i),r=n+Math.log10(i.reduce((p,l)=>p+10**(l-n),0)),d={},o=e.sites.map(()=>0),a=0,c=null,u=i.map((p,l)=>{let{charge:v,protonated:b,unionized:s}=e.forms[l],m=10**(p-r);return d[v]=(d[v]||0)+m,a+=v*m,s&&e.logP!==null&&(c=e.logP+p-r),b.forEach((h,S)=>{o[S]+=m*h}),m}),x=c===null?null:10**(c-e.logP),k=x!==null&&x<.01?"Less than 1% is uncharged. Predicted logD can be much too low because the model ignores partitioning of charged forms.":null;return{pH:t,neutralFraction:x,logDWarning:k,fractions:u,chargeFractions:d,siteFractions:o,meanCharge:a,logD:c,dominant:i.indexOf(n)}}var un=`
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
`;var no=["#00796d","#215ccc","#ba5224","#7246b8","#9d3e72","#577814","#504da2"],gt=e=>no[e===0?0:e<0?2*-e-1:2*e]||"hsl("+e*137%360+" 65% 38%)",oo=e=>e>0?"+"+e:String(e).replace("-","\u2212"),fn=e=>e>0&&e<1e-4?"<0.01%":e>.9999&&e<1?">99.99%":+(100*e).toFixed(2)+"%",Ge=e=>e==null?"\u2014":(Math.abs(e)<.005?0:e).toFixed(2).replace("-","\u2212"),ht=e=>e===0?"Net 0":"Net "+oo(e),io=`
<style>${un}</style>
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
</div>`;function pe(e,t,i){let n=document.createElement(e);return n.className=t,i!=null&&(n.textContent=i),n}function Ze(e,t){e.hidden=!t,e.textContent=t||""}function mn(e){let t=pe("i","dot");return t.style.setProperty("--color",gt(e)),t}function ro(e,t,i,n,r){let d=Math.max(245,e.clientWidth),o=e.clientHeight||178,a=39,c=d-13,u=o-31,x=13,k=m=>a+m/14*(c-a),p=t.curve.map(m=>m.logD),l=n?Math.floor(Math.min(...p)):0,v=n?Math.max(l+1,Math.ceil(Math.max(...p))):1,b=m=>u-(m-l)/(v-l)*(u-x);e.setAttribute("viewBox",`0 0 ${d} ${o}`),e.setAttribute("aria-label",(n?"Predicted logD":"Fraction at each net charge")+" from pH 0 to 14");let s='<g font-size="11" fill="#526776">';for(let m=0;m<=4;m++){let h=l+m*(v-l)/4;s+=`<path d="M${a} ${b(h)} H${c}" stroke="#e2e9ed"/><text x="${a-6}" y="${b(h)+4}" text-anchor="end">${n?+h.toFixed(2):Math.round(h*100)+"%"}</text>`}for(let m=0;m<=14;m+=2)s+=`<text x="${k(m)}" y="${u+15}" text-anchor="middle">${m}</text>`;s+=`<text x="${k(7)}" y="${o-1}" text-anchor="middle">pH</text></g>`;for(let{pKa:m}of t.sites)m>=0&&m<=14&&(s+=`<path d="M${k(m)} ${x}V${u}" stroke="#a6b4be" stroke-dasharray="3 3"/>`);s+=`<path d="M${k(i.pH)} ${x}V${u}" stroke="#4c5c6c" stroke-width="1.3"/>`;for(let m of n?[0]:r){let h=M=>n?M.logD:M.chargeFractions[m],S=n?"#6442b8":gt(m),N=t.curve.map(M=>k(M.pH).toFixed(2)+","+b(h(M)).toFixed(2)).join(" ");s+=`<polyline fill="none" stroke="${S}" stroke-width="2.5" stroke-linejoin="round" points="${N}"/>
    <circle cx="${k(i.pH)}" cy="${b(h(i))}" r="4.5" fill="${S}" stroke="white" stroke-width="1.7"/>`}e.innerHTML=s}function ao(e,t){let i=[["pH","mean_charge","predicted_logD",...t.map(d=>"fraction_charge_"+d)]];for(let d of e.curve)i.push([d.pH,d.meanCharge,d.logD??"",...t.map(o=>d.chargeFractions[o])]);let n=URL.createObjectURL(new Blob([i.map(d=>d.join(",")).join(`
`)+`
`],{type:"text/csv"})),r=document.createElement("a");r.href=n,r.download="chemica-ionization.csv",r.click(),setTimeout(()=>URL.revokeObjectURL(n),2e3)}function hn(e,t,{pH:i=7.4}={}){if(!Number.isFinite(i)||i<0||i>14)throw new RangeError("pH must be between 0 and 14.");i=+i.toFixed(3);let n=document.createElement("div"),r=n.attachShadow({mode:"open"});r.innerHTML=io,e.append(n);let d=h=>r.getElementById(h),o,a,c,u=!1,x=0,k=!1,p=h=>{o=null,d("view").hidden=!0,Ze(d("empty"),h)},l=h=>{Number.isFinite(h)&&(i=Math.max(0,Math.min(14,+h.toFixed(3))),v())},v=()=>{if(!o)return;let h=pn(o,i);d("ph").value=String(i),r.activeElement!==d("value")&&(d("value").value=Number.isInteger(i*100)?i.toFixed(2):+i.toFixed(3)),d("mean").textContent=Ge(h.meanCharge),d("dist").textContent=Ge(h.logD),Ze(d("why"),h.logDWarning||o.issues.find(M=>M.includes("logD"))),d("part").textContent=Ge(o.logP),d("logd").disabled=o.logP===null,d("logd").setAttribute("aria-pressed",String(u)),d("charges").setAttribute("aria-pressed",String(!u)),ro(d("plot"),o,h,u,a),d("legend").replaceChildren(...u?[pe("span","","Predicted logD at pH "+i+" = "+Ge(h.logD))]:a.map(M=>{let D=pe("span","");return D.append(mn(M),ht(M),pe("strong","",fn(h.chargeFractions[M]))),D}));let S=Math.max(...Object.values(h.chargeFractions)),N=a.filter(M=>S-h.chargeFractions[M]<1e-10);d("status").textContent=N.length>1?"Equal leading fractions":"Dominant \xB7 "+ht(N[0]);for(let M of d("forms").children){let D=+M.dataset.index,L=h.fractions[D];M.classList.toggle("top",Math.abs(L-h.fractions[h.dominant])<1e-10),M.querySelector("strong").textContent=fn(L),M.querySelector(".bar i").style.width=100*L+"%"}},b=h=>{if(!h)return p("Draw or import a molecule to see its pH profile.");if(!h.current)return p(h.issues.join(" "));o=h;let{sites:S,issues:N,reference:M,forms:D}=h;h.logP===null&&(u=!1),a=Object.keys(h.current.chargeFractions).map(Number).sort((O,A)=>A-O),d("title").textContent=M?.name||"Drawn molecule",d("badge").textContent=M?"Reference pKa":"Estimated pKa",d("badge").classList.toggle("estimate",!M);let L=S[0].confidence,j=d("confidence");if(j.hidden=!!M,j.replaceChildren(),L){let{level:O,withinOne:A,total:y}=L,f=O[0].toUpperCase()+O.slice(1);j.append(pe("strong",O,f+" confidence"),pe("span","",`${A} of ${y} calibration estimates in this band were within 1 pKa unit.`))}else M||j.append(pe("strong","","Confidence unavailable"),pe("span","","This group or combination of sites has no calibrated rating."));Ze(d("estimate"),!M&&N[0]),Ze(d("steps"),N.filter(O=>O.startsWith("Stepwise")||O.startsWith("Only")).join(" ")),d("citation").hidden=!M,M?(d("citation").href=M.url,d("citation").textContent=M.citation+" \u2197"):(d("citation").removeAttribute("href"),d("citation").textContent=""),d("sites").replaceChildren(...S.map((O,A)=>{let y=pe("div","site"),f=pe("button","focus",O.group);f.append(pe("span","atom",(O.type==="acid"?"Acid":"Base")+" \xB7 atom "+O.atom)),f.title="Select atom "+O.atom+" on the drawing",f.onclick=()=>t.setSelection({atoms:[O.atom]});let R=pe("button","pka",((M||h.method==="stepwise")&&S.length>1?"pKa "+(A+1)+"  \xB7  ":"pKa ")+(M?"":"\u2248 ")+(M?String(O.pKa):O.pKa.toFixed(1)));return R.disabled=O.pKa<0||O.pKa>14,R.title=R.disabled?"Outside the pH range":"Move the pH slider to this pKa",R.onclick=()=>l(O.pKa),y.append(f,R),y})),d("forms").replaceChildren(...D.map((O,A)=>{let y=pe("div","form");y.dataset.index=A,y.style.setProperty("--color",gt(O.charge));let f=pe("div","spread"),R=pe("span","row");if(R.append(mn(O.charge),ht(O.charge)),f.append(R,pe("strong","")),y.append(f),O.image){let V=pe("img","");V.alt="Representative structure at charge "+O.charge,V.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(O.image),y.append(V)}let T=pe("div","bar");return T.append(pe("i","")),y.append(pe("span","pair",O.labels.join(" \xB7 ")),T),y})),d("empty").hidden=!0,d("view").hidden=!1,v()};function s(){let h=++x;clearTimeout(c),p("Reading the drawing\u2026"),c=setTimeout(async()=>{try{let S=await t.getIonization({pH:i,images:!0});h===x&&!k&&b(S)}catch(S){h===x&&!k&&p(S.message)}},110)}d("ph").oninput=h=>l(h.target.valueAsNumber),d("value").oninput=h=>{h.target.validity.valid&&l(h.target.valueAsNumber)},d("value").onblur=h=>{l(h.target.valueAsNumber),h.target.value=+i.toFixed(3)},d("value").onkeydown=h=>{h.key==="Enter"&&h.target.blur()};for(let h of r.querySelectorAll(".preset"))h.onclick=()=>l(+h.dataset.value);d("plot").onclick=h=>{let S=d("plot").getBoundingClientRect();l(Math.round(1400*(h.clientX-S.left-39)/(S.width-52))/100)},d("logd").onclick=()=>{u=!0,v()},d("charges").onclick=()=>{u=!1,v()},d("save").onclick=()=>ao(o,a);let m=new ResizeObserver(v);return m.observe(d("plot")),t.on("molchange",s),s(),{setPH:l,getPH:()=>i,refresh:s,destroy(){k=!0,clearTimeout(c),t.off("molchange",s),m.disconnect(),n.remove()}}}function so(){if(typeof document>"u")return null;if(document.currentScript?.src)return document.currentScript.src;if(import.meta.url)return import.meta.url;let e=/((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack||"");return e?e[1]:[...document.querySelectorAll("script[type=module][src]")].map(t=>t.src).find(t=>/\/chemica\.js([?#]|$)/.test(t))||null}var gn=so(),xt=gn?new URL(gn.replace(/[?#].*$/,"").replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/,""),document.baseURI).href:null,xn='Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.',bn=6e4;function lo(e,t,i){return Ft(e,t,i,vn)}async function vn(e,t,{base:i=xt,signal:n}={}){let r=a=>{if(typeof a!="string")return a;let c=De(a);if(c.length!==1)throw new Error("Use read3D to select one record from each file.");return c[0]},d={action:"align",moving:r(e),reference:r(t)};if(n?.aborted)throw new DOMException("Comparison canceled.","AbortError");let o=new URL(i||"./",document.baseURI);return o.pathname.endsWith("/")||(o.pathname+="/"),new Promise((a,c)=>{let u=new Worker(new URL("conformers/worker.js",o),{type:"module"}),x=setTimeout(()=>p(new Error("Alignment timed out. Choose a smaller molecule.")),3e4),k=()=>p(new DOMException("Comparison canceled.","AbortError"));function p(l,v){clearTimeout(x),n?.removeEventListener("abort",k),u.terminate(),l?c(l):a(v)}n?.addEventListener("abort",k,{once:!0}),u.onmessage=({data:l})=>p(l.error?new Error(l.error):null,l.result),u.onerror=()=>p(new Error("Cannot start alignment. Check that conformers/worker.js is served with the library."));try{u.postMessage(d)}catch(l){p(l)}})}function co(e,t,i){return cn(e,t,xt,i)}var po=["importStructure","pasteStructure","exportStructure","getExportWarnings","validateStructure","generateConformers","predictNMR","getIonization","getPkaReferences","showIonization","getProperties","showProperties","propertiesShown","showShortcuts","getSupportedFormats","isEmpty","clear","getDisplaySettings","setDisplaySettings","getSelection","setSelection","setHighlight","clean2d","aromatize","dearomatize","setServices","setAutoChirality","addTemplate"];function wn(e,t){if(typeof e!="string")return e;let i=document.getElementById(e.replace(/^#/,""));if(!i)throw new Error(`Chemica: no ${t} with id "${e}"`);return i}var uo=new Set(["pasteStructure"]);function fo(e,t){let i=0,n=null,r=!1,d=null,o=new Map,a=new Map,c=[],u=[];window.addEventListener("message",m=>{if(m.source!==e.contentWindow||m.origin!==t||m.data?.chemica!==1)return;let h=m.data;if(h.callback)a.get(h.callback)?.(...h.args);else if(o.has(h.reply)){h.snapshot!==void 0&&(d=h.snapshot);let S=o.get(h.reply);o.delete(h.reply),h.error!==void 0?S.reject(new Error(h.error)):S.resolve(h.result)}});let x=m=>e.contentWindow.postMessage({chemica:1,...m},t),k=(m,h,S,N=!1)=>new Promise((M,D)=>{let L={id:i+=1,method:m,args:h,callback:S};o.set(L.id,{resolve:M,reject:D,message:L,own:N}),x(L)}),p=()=>n!==null&&e.contentWindow===n,l=[];e.addEventListener("load",async()=>{let m=e.contentWindow,h=()=>e.contentWindow!==m,S=[...o.values()];o.clear();try{if(await k("hello",[],void 0,!0),a.set("snapshot",N=>{d=N}),r){for(let N of c)N.method!=="setHighlight"&&await k(N.method,N.args,N.callback,!0);await k("restoreSnapshot",[d],void 0,!0);for(let N of c)N.method==="setHighlight"&&await k(N.method,N.args,N.callback,!0)}await k("keepSnapshot",[],"snapshot",!0)}catch(N){h()||l.forEach(M=>M(N));return}if(!h()){n=m,r=!0;for(let N of S)N.own||(uo.has(N.message.method)?N.reject(new Error(`The editor was moved in the page while ${N.message.method} was running; please repeat it`)):(o.set(N.message.id,N),x(N.message)));u.splice(0).forEach(N=>N())}});let v=()=>new Promise((m,h)=>{p()?m():(u.push(m),l.push(h))}),b=(m,h)=>{let S=h===void 0?-1:c.findIndex(N=>N.key===h);S>=0&&c.splice(S,1),c.push({...m,key:h})};return{call:async(m,h=[],S)=>{if(r&&!e.isConnected)throw new Error("Chemica: the editor is not in the page");p()||await v();let N;S&&(N=`cb${i+=1}`,a.set(N,S));let M=await k(m,h,N);return m==="on"?b({method:m,args:h,callback:N},`on ${h[0]}`):m==="setHighlight"?b({method:m,args:h},m):["addButton","addTemplate","addMolImportListener","setDisplaySettings"].includes(m)&&b({method:m,args:h,callback:N}),M},up:v}}var Qe=new Map;function mo(e){return new URL(e).origin!==window.location.origin?null:(Qe.has(e)||Qe.set(e,fetch(`${e}editor.html`).then(async t=>t.ok&&(await t.text()).includes("chemica-root"),()=>!0).then(t=>{if(!t)throw Qe.delete(e),new Error(`Chemica: the editor files were not found in ${e}. ${xn}`)})),Qe.get(e))}async function bt(e,t,i){let n=wn(e,"element"),r=t?new URL(String(t).replace(/\/?$/,"/"),document.baseURI).href:xt;if(!r)throw new Error(`Chemica: the editor files were not found. ${xn}`);await mo(r);let d=document.createElement("iframe");d.title="Chemical structure editor",d.style.cssText="width:100%;height:100%;border:0;display:block",d.allow="clipboard-read; clipboard-write",i?.toolbars&&(d.dataset.toolbars=i.toolbars),i?.hiddenButtons&&(d.dataset.hiddenButtons=String(i.hiddenButtons));let{call:o,up:a}=fo(d,new URL(r).origin),c,u=a();d.src=new URL("editor.html",r).href,n.append(d);try{await Promise.race([u,new Promise((p,l)=>{c=setTimeout(()=>l(new Error(`Chemica: no answer from ${d.src}`)),bn)})])}catch(p){throw d.remove(),p}finally{clearTimeout(c)}let x=Object.fromEntries(po.map(p=>[p,(...l)=>o(p,l)])),k=Object.create(null);return x.on=async(p,l)=>{if(k[p]){k[p].add(l);return}let v=k[p]=new Set([l]);try{await o("on",[p],()=>[...v].forEach(b=>b()))}catch(b){throw delete k[p],b}},x.off=async(p,l)=>{l?k[p]?.delete(l):k[p]?.clear()},x.addButton=(p,l)=>o("addButton",[p],l),x.addMolImportListener=p=>o("addMolImportListener",[],p),x.iframe=d,i&&await x.setDisplaySettings(i),x}function yn(e){return new Promise((t,i)=>{let n=wn(e,"iframe"),r=Date.now(),d=()=>{let o;try{o=n.contentWindow?.chemica,n.contentWindow?.location.href}catch{i(new Error("Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()"));return}o?o.ready.then(()=>t(o),i):Date.now()-r>bn?i(new Error("Chemica: the iframe did not load editor.html")):setTimeout(d,50)};d()})}var kn=e=>yn(e).then(t=>t.ready),Cn=e=>yn(e).then(t=>t.marvin);typeof HTMLElement<"u"&&!customElements.get("chemica-editor")&&customElements.define("chemica-editor",class extends HTMLElement{connectedCallback(){if(this.ready)return;getComputedStyle(this).display==="inline"&&(this.style.display="block"),!this.style.height&&this.clientHeight===0&&(this.style.height="500px");let e={};this.hasAttribute("toolbars")&&(e.toolbars=this.getAttribute("toolbars")),this.hasAttribute("hidden-buttons")&&(e.hiddenButtons=this.getAttribute("hidden-buttons")),this.ready=bt(this,this.getAttribute("base")||void 0,e).then(async t=>(await t.on("molchange",()=>this.dispatchEvent(new CustomEvent("molchange",{bubbles:!0}))),await t.on("selectionchange",()=>this.dispatchEvent(new CustomEvent("selectionchange",{bubbles:!0}))),this.dispatchEvent(new CustomEvent("ready",{detail:t})),t)),this.ready.catch(t=>console.error(t))}async getStructure(e="mol"){return(await this.ready).exportStructure(e)}async setStructure(e,t=null){return(await this.ready).importStructure(t,e)}});var Mn={createEditor:bt,getEditor:kn,getPackage:Cn,mountIonization:hn,mountNMR:co,compareNMR:Fe,readNMR:Ve,pickNMRPeaks:_e,integrateNMR:Xe,mount3D:lo,read3D:De,align3D:vn,version:"0.11.3"};typeof window<"u"&&(window.Chemica=Mn,window.ChemaxonMarvinJs??(window.ChemaxonMarvinJs={createEditor:bt}),window.MarvinJSUtil??(window.MarvinJSUtil={getEditor:kn,getPackage:Cn}));var ui=Mn;export{vn as align3D,Fe as compareNMR,bt as createEditor,ui as default,kn as getEditor,Cn as getPackage,Xe as integrateNMR,lo as mount3D,hn as mountIonization,co as mountNMR,_e as pickNMRPeaks,De as read3D,Ve as readNMR};
