"""Phase 20B offline build: isolate flood calculation and pin new assets. No host changes."""
from pathlib import Path
import hashlib,base64,re,sys
h=lambda b:hashlib.sha256(b).hexdigest()
sri=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
assert not out.exists() and base not in out.parents
old='assets/ms_r5_perf_core_26947f3866b8ea30.js'
cb=(base/old).read_bytes();ib=(base/'index.html').read_bytes()
assert h(cb)=='26947f3866b8ea30775d7bbde7a24aa66166e312a8120b704fd2915777bc747c'
assert h(ib)=='d48e0171d9c70f7c56b94d608a3c8912701b44c9bd2a2e5917cbdc48b15bb91b'
s=cb.decode();i=ib.decode()
a=s.index('async function floodPotential(fields, rp, sea, meanF){');b=s.index('\nasync function wnRun(){',a)
body=s[a:b];assert body.endswith('}') and s.count('floodPotential(')==2
# Preserve the original function body verbatim in the factory. Explicit getters keep live grid semantics across awaits.
# All eight free dependencies are bound by lexical parameters (grid is read via getters below).
# Only identifier references to dimensions are rewritten; verify free identifiers separately in QA.
for n in ('N','FW','FH'):
    body=re.sub(r'\b'+n+r'\b','grid.'+n,body)
body=body.replace('meanF){','meanF, grid, dsBuiltinDEM, terrainLoad, demSlopeLoad, terrainAt, demSlopeAt, gauss){',1)
module=('(function(){\n"use strict";\n'+body+'\nwindow.MS20_FLOOD=Object.freeze({floodPotential});\n})();\n').encode()
name='assets/ms20_flood_'+h(module)[:16]+'.js'
wrapper='''async function floodPotential(fields, rp, sea, meanF){
  if(!fields.some(f=>f.m.type==="w_rain"||f.m.type==="w_rainwx"||f.m.type==="w_rate"))return null;
  try{await lzLoad("floodMath");}catch(e){const err=Error("موتور محاسبه سیلاب بارگیری نشد؛ دوباره تلاش کنید");err.ms17RequiredData=true;throw err;}
  const grid={get N(){return N},get FW(){return FW},get FH(){return FH}};
  return window.MS20_FLOOD.floodPotential(fields,rp,sea,meanF,grid,dsBuiltinDEM,terrainLoad,demSlopeLoad,terrainAt,demSlopeAt,gauss);
}'''
s=s[:a]+wrapper+s[b:]
def one(a,b):
    global i
    assert i.count(a)==1,a
    i=i.replace(a,b,1)
one("warningMath:'assets/ms20_warning_math_1693d4e615f2fb29.js'","warningMath:'assets/ms20_warning_math_1693d4e615f2fb29.js',\n  floodMath:'"+name+"'")
one("   script.onload=()=>{", "   if(key==='floodMath'){script.integrity='"+sri(module)+"';script.crossOrigin='anonymous';timer=setTimeout(fail,15000);}\n   script.onload=()=>{")
one('    clearTimeout(timer);script.onload=null;script.onerror=null;resolve();',"    if(key==='floodMath'&&typeof window.MS20_FLOOD?.floodPotential!=='function'){fail();return;}\n    clearTimeout(timer);script.onload=null;script.onerror=null;resolve();")
core=s.encode();new='assets/ms_r5_perf_core_'+h(core)[:16]+'.js'
assert i.count(old)==2;i=i.replace(old,new)
# Pin the delivered core at both preload and script; old host assets deliberately unchanged.
for tag in (f'<link rel="preload" as="script" href="/{new}">',f'<script src="/{new}">'):
    one(tag,tag[:-1]+' integrity="'+sri(core)+'" crossorigin="anonymous">')
one('r96-phase20a-warning-math-1','r96-phase20b-flood-1')
for path,data in [(name,module),(new,core),('index.html',i.encode())]:
    f=out/path;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data);print(path,len(data),h(data))
