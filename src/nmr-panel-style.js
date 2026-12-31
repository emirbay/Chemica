export const style = `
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
`;
