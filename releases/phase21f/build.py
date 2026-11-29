"""Phase 21F offline build, original geographic JSON untouched."""
from pathlib import Path
from PIL import Image
import io,base64,hashlib,sys
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:3]);assert not out.exists() and base not in out.parents
old='assets/metstat_logo_88edf0cc653d.webp'
oldcore='assets/ms_r5_perf_core_da749a49adda5d57.js'
lb=(base/old).read_bytes();cb=(base/oldcore).read_bytes();ib=(base/'index.html').read_bytes()
assert H(lb)=='88edf0cc653dd1fe1a55699f300961287573155b1eb0d6a17c36dd27fa04a0b8'
assert H(cb)=='da749a49adda5d57b216188c48fb381f8585d16b5a34c3218196bed8e30ee7f9'
assert H(ib)=='e1b91a8f71eada822a55290fae4f3ab2fb2c7c8344ce7a4eae0c328753601761'
im=Image.open(io.BytesIO(lb)).convert('RGBA');assert im.size==(480,495)
buf=io.BytesIO();im.resize((192,198),Image.Resampling.LANCZOS).save(buf,'WEBP',quality=95,method=6,alpha_quality=100)
logo=buf.getvalue();name='assets/ms21f_logo_'+H(logo)[:16]+'.webp'
s=cb.decode();i=ib.decode()
for a in ('fetch("data/geo_extra.json",{cache:"no-cache"})','fetch((typeof ON!=="undefined"&&ON.base?ON.base:"online/")+"data/geo.json",{cache:"no-cache"})'):
 assert s.count(a)==1;s=s.replace(a,a.replace('no-cache','default'),1)
assert s.count('/'+old)==2 and i.count('/'+old)==1
s=s.replace('/'+old,'/'+name);i=i.replace('/'+old,'/'+name)
core=s.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(oldcore)==2 and i.count(S(cb))==2;i=i.replace(oldcore,new).replace(S(cb),S(core))
assert i.count('r96-phase21d-model-order-1')==1;i=i.replace('r96-phase21d-model-order-1','r96-phase21f-geo-cache-1')
for p,b in [(name,logo),(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
