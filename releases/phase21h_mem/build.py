"""Release temporary pixel-readback canvas backing stores and hidden identify references."""
from pathlib import Path
import hashlib,base64,sys
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(Path,sys.argv[1:3]);assert not out.exists()
old='assets/ms_r5_perf_core_ce43520a23cd2b6e.js'
cb=(base/old).read_bytes();ib=(base/'index.html').read_bytes()
assert H(cb)=='ce43520a23cd2b6e28b5f400966903b44574457941aa486a011ca307bf235a96'
assert H(ib)=='554ee7cced23c7096f98a6f56a4d8e1275b53d050b7b415d8a219cc2b93e9032'
c=cb.decode();i=ib.decode()
def rep(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)
a='function nvIndex(e){'
c=rep(c,a,'''// The returned ImageData owns its pixels independently of the temporary canvas.
function nvReadTilePixels(img){
  const c=document.createElement("canvas");
  try{ c.width=NV_TW; c.height=NV_TH; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(img,0,0); return x.getImageData(0,0,NV_TW,NV_TH).data; }
  finally{ c.width=0; c.height=0; }
}
'''+a)
a='try{ const c=document.createElement("canvas"); c.width=NV_TW; c.height=NV_TH; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(e.img,0,0); const d=x.getImageData(0,0,NV_TW,NV_TH).data;'
c=rep(c,a,'try{ const d=nvReadTilePixels(e.img);')
a='function nvIdPx(e){ if(e.__px) return e.__px; const c=document.createElement("canvas"); c.width=NV_TW; c.height=NV_TH; const x=c.getContext("2d",{willReadFrequently:true}); x.drawImage(e.img,0,0); return e.__px=x.getImageData(0,0,NV_TW,NV_TH).data; }'
c=rep(c,a,'function nvIdPx(e){ if(e.__px) return e.__px; return e.__px=nvReadTilePixels(e.img); }')
c=rep(c,'function nvIdHide(){ const b=$("nvIdent"); if(b){ b.classList.remove("on"); } NVID.on=null; }','function nvIdHide(){ const b=$("nvIdent"); if(b){ b.classList.remove("on"); } NVID.on=null; NVID.e=null; NVID.v=null; }')
core=c.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(old)==2 and i.count(S(cb))==2
i=i.replace(old,new).replace(S(cb),S(core));i=rep(i,'r96-phase21h-label-perf-1','r96-phase21h-memory-1')
for p,b in [(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
