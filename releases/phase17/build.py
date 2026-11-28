from pathlib import Path
import base64, hashlib, gzip, json, re, sys, zlib
sha=lambda b:hashlib.sha256(b).hexdigest()
base=Path(sys.argv[1]); out=Path(sys.argv[2]); assert not out.exists()
old='assets/ms_r5_perf_core_8b940996c6312114.js'
cb=(base/old).read_bytes(); ib=(base/'index.html').read_bytes()
assert sha(cb)=='8b940996c6312114730921728370e90fa083d2ced104f8acd5e32c4278c78dc1'
assert sha(ib)=='4451e3d41bc03d5d8246897879eaf801b27e34af01cc701b1f5478200ef1a81c'
s=cb.decode(); i=ib.decode(); assets={}
def one(a,b):
 global s
 assert s.count(a)==1, a[:120]
 s=s.replace(a,b,1)
def asset(label, data):
 h=sha(data); path='assets/ms17_'+label+'_'+h[:16]+'.bin';assets[path]=data
 return json.dumps([path,len(data),h],separators=(',',':'))
line=re.search(r'^const TERRAIN_B64="([A-Za-z0-9+/=]+)";$',s,re.M);assert line
terrain=base64.b64decode(line[1],validate=True);assert len(zlib.decompress(terrain))==936000
terrain_spec=asset('terrain',terrain)
line2=re.search(r'^const WM_LINES=\{W:938,H:686,x0:6,y0:45,b64:"([A-Za-z0-9+/=]+)",lakes:"([A-Za-z0-9+/=]+)"\};$',s,re.M);assert line2
wm, lakes=[base64.b64decode(x,validate=True) for x in line2.groups()];assert len(zlib.decompress(wm))==len(zlib.decompress(lakes))==80434
wm_spec=asset('wm_mask',wm+lakes)
loader='''// Phase 17: fetch only fixed, content-addressed scientific data on demand.
async function ms17Data(spec){
  const [path,size,hash]=spec;
  const url=new URL('/'+path,location.origin);
  if(url.origin!==location.origin||url.protocol!=="https:"||!globalThis.crypto?.subtle) throw Error("نیاز به اتصال امن برای داده نقشه");
  const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),20000);
  let reader;
  try{
    const r=await fetch(url,{credentials:"same-origin",redirect:"error",signal:ctl.signal});
    if(!r.ok||!r.body)throw Error("HTTP "+r.status);
    reader=r.body.getReader();const bytes=new Uint8Array(size);let pos=0;
    while(true){const {done,value}=await reader.read();if(done)break;
      if(pos+value.length>size)throw Error("size");bytes.set(value,pos);pos+=value.length;}
    if(pos!==size)throw Error("size");
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
    if(digest!==hash)throw Error("integrity");return bytes;
  }catch(e){throw Error("داده ضروری نقشه دریافت یا اعتبارسنجی نشد؛ دوباره تلاش کنید");}
  finally{clearTimeout(timer);if(reader){try{await reader.cancel();}catch(_){}}}
}
'''
one(line[0],loader+'const MS17_TERRAIN='+terrain_spec+';')
one('''let _terrain=null;
async function terrainLoad(){
  if(_terrain) return _terrain;
  const raw=await dsInflate(b64u8(TERRAIN_B64)), n=TERRAIN_META.nx*TERRAIN_META.ny;
  _terrain={lf:raw.subarray(0,n), ero:raw.subarray(n,2*n)}; return _terrain;
}''','''let _terrain=null, _terrainPending=null;
function terrainLoad(){
  if(_terrain) return Promise.resolve(_terrain);
  if(_terrainPending) return _terrainPending;
  _terrainPending=(async()=>{
    const raw=await dsInflate(await ms17Data(MS17_TERRAIN)), n=TERRAIN_META.nx*TERRAIN_META.ny;
    if(raw.length!==2*n)throw Error("اندازه داده زمین نامعتبر است");
    _terrain={lf:raw.subarray(0,n), ero:raw.subarray(n,2*n)};return _terrain;
  })().finally(()=>{_terrainPending=null;});
  return _terrainPending;
}''')
one(line2[0],'const WM_LINES={W:938,H:686,x0:6,y0:45};\nconst MS17_WM='+wm_spec+';')
start=s.index('let _wmLines=null;');end=s.index('function wmDetect(m){',start)
oldwm=s[start:end];assert 'WM_LINES.lakes' in oldwm
newwm='''let _wmLines=null, _wmPending=null;
function wmLinesLoad(){
  if(_wmLines) return Promise.resolve(_wmLines);
  if(_wmPending) return _wmPending;
  _wmPending=(async()=>{
    const n=WM_LINES.W*WM_LINES.H, m=new Uint8Array(n), bytes=await ms17Data(MS17_WM);
    const raw=await dsInflate(bytes.subarray(0,SPLIT)),lk=await dsInflate(bytes.subarray(SPLIT));
    if(raw.length!==Math.ceil(n/8)||lk.length!==Math.ceil(n/8))throw Error("اندازه ماسک نقشه نامعتبر است");
    for(let i=0;i<n;i++) m[i]=(raw[i>>3]>>(7-(i&7)))&1;
    for(let i=0;i<n;i++) if(!m[i] && ((lk[i>>3]>>(7-(i&7)))&1)) m[i]=2;
    _wmLines=m;return _wmLines;
  })().finally(()=>{_wmPending=null;});
  return _wmPending;
}
'''.replace('SPLIT',str(len(wm)))
one(oldwm,newwm)
# Preserve successful scientific calculations. Do not silently generate a flood warning with missing mandatory data.
one('let TR=null; try{ if(rp.geo) TR=await terrainLoad(); }catch(e){ console.warn("terrain",e); }','let TR=null; if(rp.geo){try{TR=await terrainLoad();}catch(e){const err=Error(String(e.message));err.ms17RequiredData=true;throw err;}}')
one('fp=await floodPotential(fields, rp, sea, meanF); }catch(e){ console.warn("flood",e); }','fp=await floodPotential(fields, rp, sea, meanF); }catch(e){ if(e.ms17RequiredData)throw e;console.warn("flood",e); }')
# Existing optional script loader: fixed URLs, retain globals and ordering, no timeout for classic scripts.
a='''   script=document.createElement('script');script.src=urls[key];'''
b='''   const url=new URL(urls[key],document.baseURI);
   if(url.origin!==location.origin||url.protocol!=="https:"||!/^\\/assets\\/[a-zA-Z0-9_.-]+\\.js$/.test(url.pathname)||url.username||url.password)throw Error('Invalid optional asset URL');
   script=document.createElement('script');script.src=url.href;'''
assert i.count(a)==1;i=i.replace(a,b,1)
new=s.encode(); name='assets/ms_r5_perf_core_'+sha(new)[:16]+'.js';assert i.count(old)==1;i=i.replace(old,name,1)
assert i.count('r96-phase7-nav-language-1')==1;i=i.replace('r96-phase7-nav-language-1','r96-phase17-lazy-data-1')
assets[name]=new;assets['index.html']=i.encode()
for p,data in assets.items():
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data)
print(json.dumps({'core_before':len(cb),'core_after':len(new),'gzip_before':len(gzip.compress(cb,mtime=0)),'gzip_after':len(gzip.compress(new,mtime=0)),'files':{p:{'bytes':len(b),'sha256':sha(b)} for p,b in assets.items()}},indent=2))
