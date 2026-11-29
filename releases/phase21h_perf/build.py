"""Exact viewport rejection before geographic label lookup; no data edits."""
from pathlib import Path
import hashlib,base64,sys
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(Path,sys.argv[1:3]);assert not out.exists()
old='assets/ms_r5_perf_core_aedf26ab9fe67d17.js'
cb=(base/old).read_bytes();ib=(base/'index.html').read_bytes()
assert H(cb)=='aedf26ab9fe67d17fc50863bf8a63da986790dfcb701f1a722b226730803db61'
assert H(ib)=='951c8add11d63c0e4fbb0a43b2a7d2c6d942cc173bdc57643c55aeddde317816'
c=cb.decode();i=ib.decode()
start=c.index('function geoLabels(');end=c.index('\n/* =====================================================================',start)
s=c[start:end]
def rep(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)
s=rep(s,'  const draw=(t,nm,la,lo,point=true,label=true)=>','  // Exact same viewport exclusion as draw; avoid expensive lookup for invisible points.\n  const outside=(la,lo)=>{const X=(lo-x0)*k,Y=(y0-la)*k;return X<-10||Y<-10||X>W+10||Y>H+10;};\n  const draw=(t,nm,la,lo,point=true,label=true)=>')
s=rep(s,'${FT.body}`; const w_=x.measureText(nm).width;\n    if(t<=1)', '${FT.body}`;\n    if(t<=1)')
s=rep(s,'    if(!fit(X-w_/2-1,Y-fs-r-2','    const w_=x.measureText(nm).width;\n    if(!fit(X-w_/2-1,Y-fs-r-2')
s=rep(s,'if(lv>2||kc<GEO_LV_KC[lv]) continue; if(near','if(lv>2||kc<GEO_LV_KC[lv]||outside(p[1],p[2])) continue; if(near')
s=rep(s,'if(nv>=cap) break; if(near','if(nv>=cap) break; if(outside(p[1],p[2])) continue; if(near')
c=c[:start]+s+c[end:];core=c.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(old)==2 and i.count(S(cb))==2
i=i.replace(old,new).replace(S(cb),S(core));i=rep(i,'r96-phase21h-rail-1','r96-phase21h-label-perf-1')
for p,b in [(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
