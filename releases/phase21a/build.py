"""Offline phase 21A: defer lab UI only, overlap geo requests. Preserve science."""
from pathlib import Path
import hashlib,base64,sys
H=lambda b:hashlib.sha256(b).hexdigest()
SRI=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);assert not out.exists() and base not in out.parents
old='assets/ms_r5_perf_core_f1145e297e7292c1.js';lab='assets/ms_r5_perf_lab_f2c40984e011ab74.js'
ib=(base/'index.html').read_bytes();cb=(base/old).read_bytes();lb=(base/lab).read_bytes()
assert H(ib)=='7dda96452bd110101ea95107471869d2d031da936e84083b3d0369b4e5fbb46e'
assert H(cb)=='f1145e297e7292c19c2fe1d1f0faef558ad795a476cf3683dec73b15661be344'
assert H(lb)=='f2c40984e011ab741f7479f8b321b4317a8ddaa4a1f04da9efe50c80b19ff498'
i=ib.decode();s=cb.decode();l=lb.decode()
a=l.index('/* ===== رابط «آزمایشگاه محاسبات» (فاز ۳)');prefix=l[:a];ui=l[a:];assert ui.count('window.labInit = function(host)')==1
# Match the original eager UI's defaults, even though store now exists at load time.
ui=ui.replace('+(typeof store!=="undefined"&&store.get?store.get("mg.range",15):15)||15','15',1).replace('!!(typeof store!=="undefined"&&store.get&&store.get("mg.clim",0))','false',1)
assert ui!=l[a:]
math=prefix.encode();ui=ui.encode();mathname='assets/ms21_lab_math_'+H(math)[:16]+'.js';uiname='assets/ms21_lab_ui_'+H(ui)[:16]+'.js'
def one(s,a,b):
 assert s.count(a)==1,a[:120]
 return s.replace(a,b,1)
s=one(s,'AN.lab=true; labA.hidden=false; try{ labInit(labA); }catch(e){ labA.textContent="lab init failed: "+e.message; }','''AN.lab=true; labA.hidden=false;
    const init=()=>{if(!AN.lab||labA.hidden)return;try{labInit(labA);}catch(e){labA.textContent="lab init failed: "+e.message;}};
    if(typeof window.labInit==="function")init();
    else{labA.textContent=LANG==="en"?"Loading laboratory…":"در حال بارگیری آزمایشگاه…";
      lzLoad("labUI").then(init,()=>{if(AN.lab&&!labA.hidden)labA.textContent=LANG==="en"?"Laboratory failed to load; reopen to retry.":"بارگیری آزمایشگاه ناموفق بود؛ دوباره صفحه را باز کنید.";});}''')
s=one(s,'  try{ await geoExtra(); const r=await fetch((typeof ON!=="undefined"&&ON.base?ON.base:"online/")+"data/geo.json?"+(Date.now()/36e5|0),{cache:"default"}); if(!r.ok) throw new Error(r.status);','''  try{ const extra=geoExtra();
    const pending=fetch((typeof ON!=="undefined"&&ON.base?ON.base:"online/")+"data/geo.json?"+(Date.now()/36e5|0),{cache:"default"}).then(r=>({r}),error=>({error}));
    await extra; const result=await pending;if(!result.r)throw result.error;const r=result.r;if(!r.ok) throw new Error(r.status);''')
core=s.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(old)==2 and i.count(SRI(cb))==2;i=i.replace(old,new).replace(SRI(cb),SRI(core))
i=one(i,'<script src="/'+lab+'">','<script src="/'+mathname+'" integrity="'+SRI(math)+'" crossorigin="anonymous">')
i=one(i,"floodMath:'assets/ms20_flood_bb41b0be4c8f8ae7.js'","floodMath:'assets/ms20_flood_bb41b0be4c8f8ae7.js',\n  labUI:'"+uiname+"'")
i=one(i,'   script.onload=()=>{',"   if(key==='labUI'){script.integrity='"+SRI(ui)+"';script.crossOrigin='anonymous';timer=setTimeout(fail,15000);}\n   script.onload=()=>{")
i=one(i,'    clearTimeout(timer);script.onload=null;script.onerror=null;resolve();',"    if(key==='labUI'&&typeof window.labInit!=='function'){fail();return;}\n    clearTimeout(timer);script.onload=null;script.onerror=null;resolve();")
i=one(i,'r96-phase20c-css-1','r96-phase21a-lab-geo-1')
for n,b in [('index.html',i.encode()),(new,core),(mathname,math),(uiname,ui)]:
 f=out/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(n,len(b),H(b))
