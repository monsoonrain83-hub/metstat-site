from pathlib import Path
import hashlib,base64,sys,zipfile
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(Path,sys.argv[1:3]);assert not out.exists()
old='assets/ms_r5_perf_core_ab1ddae60431c808.js';cb=(base/old).read_bytes();ib=(base/'index.html').read_bytes()
assert H(cb)=='ab1ddae60431c8089f1fd3f3f690347c1ef289af24b19780f1b2539a56507ac7'
assert H(ib)=='0a06483f74089319777d81d39383c5d7832fcde482c4781b3fe00f5d76a3dfaf'
c=cb.decode();i=ib.decode()
def rep(a,b):
 global c
 assert c.count(a)==1,(a,c.count(a));c=c.replace(a,b,1)
# Keep nvIndex and all numeric classifications intact. Mixed mode ONLY for original native regional raster with sparse unmapped pixels;
# never derive class from unmatched RGB. The 1% cap is a conservative UI acceptance threshold, not a meteorological threshold.
rep('function nvDisplayIndex(e){const I=nvIndex(e);return I&&!e.ms21dOtherMiss?I:false;}','''function nvDisplayIndex(e){const I=nvIndex(e);return I&&!e.ms21dOtherMiss?I:false;}
function nvPaletteMode(e){
  if(!e||!e.img||!e.sc||e.sc.lab||e.item?.r==="world") return "none";
  if(["me","eu"].includes(e.item?.r)&&(e.img.naturalWidth!==NV_TW||e.img.naturalHeight!==NV_TH))return "none";
  const I=nvIndex(e); if(!I) return "none";
  if(!e.ms21dOtherMiss) return "exact";
  // Never recolor extensively mismatched or non-native-size images; leave original pixels intact.
  return e.item&&["me","eu"].includes(e.item.r)&&e.img.naturalWidth===NV_TW&&e.img.naturalHeight===NV_TH&&e.ms21dOtherMiss<=I.length*.01?"mixed":"none";
}
function nvCbEffective(e,par){
  const id=nvCbCur(par,e); if(!e||!e.img||id==="def") return id;
  if(e.item?.r==="world") return "def";
  const mode=nvPaletteMode(e);
  return mode==="exact"||(mode==="mixed"&&NV.s.cb)?id:"def";
}
function nvMixedNote(e){ if(!NV.s.cb||NV.s.cb==="def"||!e?.ms21dOtherMiss)return ""; return nvPaletteMode(e)==="mixed"&&nvCbEffective(e,e.par)!=="def"&&nvEffScale(e)!==e.sc?(LANG==="en"?"Unmatched pixels retain source colors; do not read them from this legend.":"پیکسل‌های نامنطبق با رنگ منبع باقی مانده‌اند؛ از این نوار تفسیر نشوند."):""; }
function nvPaintMixed(x,e,sc,dx,dy,dw,dh){
  const I=nvIndex(e), d=nvReadTilePixels(e.img), pal=nvPal32(sc), t=document.createElement("canvas");
  try{t.width=NV_TW;t.height=NV_TH;const y=t.getContext("2d"), rgba=new ImageData(d,NV_TW,NV_TH), out=new Uint32Array(d.buffer,d.byteOffset,d.byteLength/4);
    for(let p=0;p<I.length;p++){const j=I[p];if(j>=0&&j<pal.length&&d[p*4+3]===255)out[p]=pal[j];}
    y.putImageData(rgba,0,0);x.drawImage(t,0,0,NV_TW,NV_TH,dx,dy,dw,dh);
  }finally{t.width=0;t.height=0;}
}''')
rep('const cbOn=nvCbCur(e.par,e)!=="def"&&nvCbIds(e.par).includes(nvCbCur(e.par,e)), I=((cbOn&&e.sc&&!e.sc.lab)||(!fast && f>1.25))?nvDisplayIndex(e):null;\n  if(I && !e.sc.lab){','''const effective=nvCbEffective(e,e.par), cbOn=effective!=="def"&&nvCbIds(e.par).includes(effective), I=((cbOn&&e.sc&&!e.sc.lab)||(!fast && f>1.25))&&nvPaletteMode(e)==="exact"?nvDisplayIndex(e):null;
  if(cbOn&&nvPaletteMode(e)==="mixed") nvPaintMixed(x,e,nvEffScale(e),dx,dy,dw,dh);
  else if(I && !e.sc.lab){''')
rep('const id=nvCbCur(e&&e.par,e); if(!id||id==="def"||sc.lab||!nvCbIds(e.par).includes(id)) return sc;','const id=nvCbEffective(e,e&&e.par); if(!id||id==="def"||sc.lab||!nvCbIds(e.par).includes(id)) return sc;')
rep('if(e.item&&e.img&&!nvDisplayIndex(e))return sc;','if(e.item&&e.img&&nvPaletteMode(e)==="none")return sc;')
rep('ids=nvCbIds(par), cur=ids.includes(nvCbCur(par,e))?nvCbCur(par,e):"def";\n  const long=','ids=nvCbIds(par), effective=nvCbEffective(e,par), cur=ids.includes(effective)?effective:"def";\n  const long=')
rep('  if(e?.item?.r!=="world"&&e?.img&&!long&&(e.idx===false||e.ms21dOtherMiss>0))return \'<div class="hint">\'+(LANG==="en"?"Original raster and legend retained: source colors cannot be safely recolored.":"تصویر و نوار رنگ اصلی حفظ شده‌اند؛ تغییر ایمن رنگ‌بندی این فریم ممکن نیست.")+\'</div>\';','''  const mode=e?.img&&!long?nvPaletteMode(e):null;
  const blocked=mode==="none", mixed=mode==="mixed";
  const pct=e?.ms21dOtherMiss?" ("+(100*e.ms21dOtherMiss/(NV_TW*NV_TH)).toFixed(3)+"%)":"";
  const note=blocked?(LANG==="en"?"Original palette retained: this raster cannot be safely recolored.":"رنگ اصلی حفظ شده؛ رنگ‌بندی جایگزین برای این فریم قابل اعتماد نیست.")+pct:mixed?(LANG==="en"?"Only exact palette matches are recolored; unmatched pixels retain source colors.":"فقط رنگ‌های منطبق تغییر می‌کنند؛ پیکسل‌های نامنطبق با رنگ اصلی باقی می‌مانند."):"رنگ‌بندی با کلاس‌ها و مقادیر اصلی نقشه هماهنگ می‌ماند.";''')
rep('return `<div class="hint">رنگ‌بندی با کلاس‌ها و مقادیر اصلی نقشه هماهنگ می‌ماند.</div><div class="wxRow msR5-palette-choices">${ids.map(k=>`<button type="button" class="wxChip msR5-palette-choice${k===cur?" on":""}" data-cb="${k}" aria-pressed="${k===cur}">','return `<div class="hint">${note}</div><div class="wxRow msR5-palette-choices">${ids.map(k=>`<button type="button" class="wxChip msR5-palette-choice${k===cur?" on":""}" data-cb="${k}" aria-pressed="${k===cur}"${blocked&&k!=="def"?" disabled":""}>')
rep('e.ms21dOtherMiss?(LANG==="en"?"Original raster colors retained":"رنگ‌های اصلی تصویر حفظ شده‌اند"):""','nvMixedNote(e)||(e.ms21dOtherMiss?(LANG==="en"?"Original raster colors retained":"رنگ‌های اصلی تصویر حفظ شده‌اند"):"")')
# Add note inside legend so it travels into fullscreen and exported PNG/GIF. Keep exact-frame dimensions unchanged.
rep('function nvLegendDraw(c, W, sc, unit, q, th){','function nvLegendDraw(c, W, sc, unit, q, th, note){')
rep('if(unit){ x.textAlign="right"; x.font=`700 ${Math.round(15*s)}px sans-serif`; x.fillStyle="#222"; x.fillText(unit,W-bx0,top+bar+Math.round((thin?3:24)*s)); }','''if(unit){ x.textAlign="right"; x.font=`700 ${Math.round(15*s)}px sans-serif`; x.fillStyle="#222"; x.fillText(unit,W-bx0,top+bar+Math.round((thin?3:24)*s)); }
  if(note){x.save();x.font=`600 ${Math.max(9,Math.round(11*s))}px sans-serif`;x.fillStyle="#333";x.textAlign="left";x.direction=LANG==="en"?"ltr":"rtl";x.textBaseline="bottom";x.fillText(note,bx0,H-2*s,thin?W-2*bx0:W*.79);x.restore();}''')
rep('L.push({sc:nvEffScale(e),unit:e.par&&(e.par.mu||e.par.unit)})','L.push({sc:nvEffScale(e),unit:e.par&&(e.par.mu||e.par.unit),note:nvMixedNote(e)})')
rep('hs=Array.from({length:n},(_,i)=>i?Math.round(h1*0.7):h1);','hs=Array.from({length:n},(_,i)=>(i?Math.round(h1*0.7):h1)+(L[i]?.note?Math.round(16*d*(NV.z||1)):0));')
rep('nvLegendDraw(t,w,q.sc,q.unit,d*(NV.z||1)*(i?0.7:1),0.58);','nvLegendDraw(t,w,q.sc,q.unit,d*(NV.z||1)*(i?0.7:1),0.58,q.note);')
rep('nvLegendDraw(l,W,q.sc,q.unit,W/760*1.5);','nvLegendDraw(l,W,q.sc,q.unit,W/760*1.5,undefined,q.note);')
# Fullscreen must reflect the same actual palette state, including unavailable choices.
rep('const ids=nvCbIds(par); cb.innerHTML=ids.map(k=>`<option value="${k}">${k==="def"?"رنگ‌بندی: پیش‌فرض":"رنگ‌بندی: "+(lib.find(x=>x[1]===k)||[k])[0]}</option>`).join(""); cb.value=ids.includes(nvCbCur(par,e))?nvCbCur(par,e):"def";','const ids=nvCbIds(par), mode=e?.img?nvPaletteMode(e):null, effective=nvCbEffective(e,par); cb.innerHTML=ids.map(k=>`<option value="${k}"${mode==="none"&&k!=="def"?" disabled":""}>${k==="def"?"رنگ‌بندی: پیش‌فرض":"رنگ‌بندی: "+(lib.find(x=>x[1]===k)||[k])[0]}</option>`).join(""); cb.value=ids.includes(effective)?effective:"def";')
# Prevent programmatic activation of disabled controls, keep shared state synced after manual selection.
rep('if(!b) return; NV.s.cb=b.dataset.cb; nvSave(); nvLegend(); nvDraw(); cb.open=false;','if(!b||b.disabled) return; NV.s.cb=b.dataset.cb; nvSave(); nvLegend(); nvDraw(); cb.open=false;')
rep('else if(t.id==="fsCb"){ NV.s.cb=t.value; nvSave(); nvLegend(); nvDraw(); }','else if(t.id==="fsCb"){ if(t.selectedOptions[0]?.disabled)return; NV.s.cb=t.value; nvSave(); nvLegend(); nvDraw(); try{nvrCb();}catch(_){} }')
# Recolored mixed pixels must never be assigned a nearest class in Identify (preserve existing exact/nonmixed path).
rep('const r=d[q], g=d[q+1], b=d[q+2]; if(!sc.__rgb)','const r=d[q], g=d[q+1], b=d[q+2]; if(nvPaletteMode(e)==="mixed"&&nvCbEffective(e,e.par)!=="def"&&nvIndex(e)[w*NV_TW+u]<0)return {none:1}; if(!sc.__rgb)')
core=c.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js';assert i.count(old)==2 and i.count(S(cb))==2
i=i.replace(old,new).replace(S(cb),S(core));assert i.count('r96-phase21k-download-1')==1;i=i.replace('r96-phase21k-download-1','r96-phase21k-colorbar-1')
for p,b in [(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
