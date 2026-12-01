"""Phase 21B: lazy materialization of optional geographic layers, preserving sync API.
Offline build only; no host edits or scientific data changes.
"""
from pathlib import Path
import base64, hashlib, json, sys
H=lambda b:hashlib.sha256(b).hexdigest()
SRI=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:3])
assert not out.exists() and base not in out.parents
old='assets/map_layers.js'; ib=(base/'index.html').read_bytes(); mb=(base/old).read_bytes()
assert H(ib)=='9876ed23276e9444e55d3e5c350dddc0c6fc5eee2b0806122cdd74f997cf132b'
assert H(mb)=='b32b491c7105f77c7d23767dd8773f37edb9eda480b9067a2ace6f4d616380b8'
s=mb.decode().strip(); assert s.startswith('const LAYERS={') and s.endswith('};')
raw=s[len('const LAYERS='):-1]; dec=json.JSONDecoder(); pos=1; pairs=[]
# Preserve exact JSON value lexemes; do not reserialize coordinates or labels.
while pos<len(raw)-1:
    key,end=dec.raw_decode(raw,pos); assert raw[end]==':'
    value,stop=dec.raw_decode(raw,end+1); assert isinstance(value,list)
    pairs.append((key,raw[end+1:stop])); pos=stop+1
    assert raw[stop] in ',}'
assert [k for k,_ in pairs]==['iran','ostan','county','basin','sea','island','clim','rain','syn','subbasin']
lazy={'basin','subbasin','island','rain','syn'}
# Each accessor becomes an ordinary mutable data property on the first read/write.
# No asynchronous state, new network request, or silent missing-layer fallback.
head='''const LAYERS=(()=>{
const layers={};
function later(key,text){
  const put=value=>{Object.defineProperty(layers,key,{value,writable:true,enumerable:true,configurable:true});text=null;return value;};
  Object.defineProperty(layers,key,{enumerable:true,configurable:true,get(){return put(JSON.parse(text));},set(value){put(value);}});
}
'''
lines=[head]
for key,value in pairs:
    k=json.dumps(key); lines.append('later('+k+','+json.dumps(value,ensure_ascii=False)+');\n' if key in lazy else 'layers['+k+']='+value+';\n')
lines.append('return layers;\n})();\n'); data=''.join(lines).encode()
name='assets/ms21b_map_layers_'+H(data)[:16]+'.js'; i=ib.decode()
for tag in ('<link rel="preload" as="script" href="assets/map_layers.js?v=4b129a31">','<script src="assets/map_layers.js?v=4b129a31">'):
    assert i.count(tag)==1
    i=i.replace(tag,tag.replace('assets/map_layers.js?v=4b129a31','/'+name)[:-1]+' integrity="'+SRI(data)+'" crossorigin="anonymous">',1)
assert i.count('r96-phase21a-lab-geo-1')==1;i=i.replace('r96-phase21a-lab-geo-1','r96-phase21b-layer-materialization-1')
for path,b in [(name,data),('index.html',i.encode())]:
    f=out/path;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(path,len(b),H(b))
