from pathlib import Path
import hashlib,base64,sys,zipfile
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(Path,sys.argv[1:3]); assert not out.exists()
old='assets/ms_r5_perf_core_b35ac7c5b309b701.js'; cb=(base/old).read_bytes(); ib=(base/'index.html').read_bytes()
assert H(cb)=='b35ac7c5b309b701b46c1613b12fc53b9eaf1e1c642e786e7b3e330112c1f272' and H(ib)=='ec12a467bc0d22b0cd2661e50c7a986fd226d0ecff16d0c4f017f7941eb85f55'
c=cb.decode(); i=ib.decode()
def rep(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)
c=rep(c,'function onSave(blob,name){ const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.append(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },2000); }','''// Keep one explicit user-gesture retry link, independently of browser auto-download policy.
let MS_SAVE_LAST=null;
const MS_SAVE_URLS=new Set();
function msSaveError(err){ console.warn("map export",err); alert(typeof LANG!=="undefined"&&LANG==="en"?"Export failed. Try a smaller image size and retry.":"ذخیره انجام نشد. اندازه تصویر را کمتر کنید و دوباره تلاش کنید."); }
function onSave(blob,name){
  if(!(blob instanceof Blob)||!blob.size){ msSaveError(new Error("empty export")); return false; }
  let url=null,box=null,mount=null,dispose=null;
  try{
    url=URL.createObjectURL(blob); box=document.createElement("div"); box.setAttribute("data-noi18n",""); box.setAttribute("role","status");
    box.style.cssText="position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:2147483000;background:#172033;color:#fff;border:1px solid #fff;border-radius:8px;padding:8px 12px;display:flex;align-items:center;gap:10px;max-width:90vw;font:14px system-ui,sans-serif;box-shadow:0 2px 8px #0005";
    const en=typeof LANG!=="undefined"&&LANG==="en", label=document.createElement("span"), a=document.createElement("a"), close=document.createElement("button");
    label.textContent=en?"File ready — if needed:":"فایل آماده است؛ در صورت نیاز:";
    a.href=url; a.download=name; a.textContent=en?"Download":"دانلود"; a.style.cssText="color:#fff;text-decoration:underline;font-weight:bold;padding:5px";
    close.type="button"; close.textContent="×"; close.setAttribute("aria-label",en?"Close":"بستن"); close.style.cssText="color:#172033;background:#fff;border:0;border-radius:4px;min-width:30px;min-height:30px;cursor:pointer";
    box.append(label,a,close);
    mount=()=>{ (document.fullscreenElement||document.body).append(box); };
    mount(); document.addEventListener("fullscreenchange",mount);
    let timer=null,closed=false;
    dispose=()=>{ if(closed)return; closed=true; clearTimeout(timer); document.removeEventListener("fullscreenchange",mount); box.remove(); URL.revokeObjectURL(url); MS_SAVE_URLS.delete(dispose); if(MS_SAVE_LAST===retire) MS_SAVE_LAST=null; };
    // Retain prior downloads briefly, even after the next export. The latest one remains retryable.
    if(MS_SAVE_LAST) MS_SAVE_LAST(true);
    const retire=(keep)=>{ if(!keep){ dispose(); return; } box.remove(); document.removeEventListener("fullscreenchange",mount); };
    MS_SAVE_LAST=retire; MS_SAVE_URLS.add(dispose); close.onclick=()=>{ retire(true); if(MS_SAVE_LAST===retire) MS_SAVE_LAST=null; }; timer=setTimeout(dispose,60000);
    // Bound memory to the latest three prepared downloads; no accumulating object URLs.
    while(MS_SAVE_URLS.size>3) MS_SAVE_URLS.values().next().value();
    if(!navigator.userActivation||navigator.userActivation.isActive) a.click();
    return true;
  }catch(e){ if(dispose) dispose(); else{ if(mount) document.removeEventListener("fullscreenchange",mount); if(box) box.remove(); if(url) URL.revokeObjectURL(url); } msSaveError(e); return false; }
}
function msSaveCanvas(c,name){
  if(!c){ msSaveError(new Error("map not ready")); return; }
  const release=()=>{ c.width=0;c.height=0; };
  try{ c.toBlob(b=>{ release(); onSave(b,name); },"image/png"); }
  catch(e){ release(); msSaveError(e); }
}''')
# Ensure only private temporary export canvases are reset, not the displayed map canvas.
c=rep(c,'function nvCanvas(e0,W0){ const c=nvCanvas0(e0,W0); if(!c) return c; const m=Math.round(c.width*0.03), o=document.createElement("canvas"); o.width=c.width+2*m; o.height=c.height+2*m; const x=o.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,o.width,o.height); x.drawImage(c,m,m); return o; }','function nvCanvas(e0,W0){ const c=nvCanvas0(e0,W0); if(!c) return c; const m=Math.round(c.width*0.03), o=document.createElement("canvas"); o.width=c.width+2*m; o.height=c.height+2*m; const x=o.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,o.width,o.height); x.drawImage(c,m,m); c.width=0;c.height=0; return o; }')
c=rep(c,'function nvExport(w){ const c=nvCanvas(null,w?nvClampW(w):nvPngW()), e=NV.entry; if(!c) return; c.toBlob(b=>onSave(b,`metstat_${NV.s.m}_${nvPid()}_${e.item.v}_${NV.s.reg.replace(/[^a-z]/g,"")||"reg"}.png`)); }','function nvExport(w){ try{ const e=NV.entry; if(!e||!e.img) return msSaveError(new Error("map not ready")); const name=`metstat_${NV.s.m}_${nvPid()}_${e.item.v}_${NV.s.reg.replace(/[^a-z]/g,"")||"reg"}.png`; msSaveCanvas(nvCanvas(null,w?nvClampW(w):nvPngW()),name); }catch(err){ msSaveError(err); } }')
c=rep(c,'function mcSavePng(w){ const c=mcCanvas(w||msPngW()); if(!c) return; c.toBlob(b=>onSave(b,`metstat_multimodel_${MC.p}_${MC.v}_${MC.tab}.png`)); }','function mcSavePng(w){ try{ const name=`metstat_multimodel_${MC.p}_${MC.v}_${MC.tab}.png`; msSaveCanvas(mcCanvas(w||msPngW()),name); }catch(err){ msSaveError(err); } }')
c=rep(c,'function mfSaveImg(img,name){ if(!img||!img.naturalWidth) return; const c=document.createElement("canvas"); c.width=img.naturalWidth; c.height=img.naturalHeight; c.getContext("2d").drawImage(img,0,0); c.toBlob(b=>onSave(b,name||"metstat_map.png"),"image/png"); }','function mfSaveImg(img,name){ try{ if(!img||!img.naturalWidth) return msSaveError(new Error("image not ready")); const c=document.createElement("canvas"); c.width=img.naturalWidth; c.height=img.naturalHeight; c.getContext("2d").drawImage(img,0,0); msSaveCanvas(c,name||"metstat_map.png"); }catch(err){ msSaveError(err); } }')
c=rep(c,'document.body.append(o);const S=o.querySelector("#msPdS")','(document.fullscreenElement||document.body).append(o);const S=o.querySelector("#msPdS")')
c=rep(c,'close();try{fn(w);}catch(err){console.warn(err);}','close();try{fn(w);}catch(err){msSaveError(err);}')
core=c.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(old)==2 and i.count(S(cb))==2;i=i.replace(old,new).replace(S(cb),S(core));i=rep(i,'r96-phase21j-static-1','r96-phase21k-download-1')
for p,b in [(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
