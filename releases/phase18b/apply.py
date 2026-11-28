from pathlib import Path
import hashlib,json,sys,shutil
root=Path(__file__).resolve().parent
base=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
assert not out.exists() and out!=base and base not in out.parents
h=lambda b:hashlib.sha256(b).hexdigest()
for path,v in json.loads((root/'delta.json').read_text()).items():
 b=(base/v['base']).read_bytes();assert h(b)==v['before'],path
 s=b.decode()
 for op in reversed(v['operations']):s=s[:op['start']]+op['text']+s[op['end']:]
 b=s.encode();assert h(b)==v['after'],path
 p=out/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
for name,sha in [('ms17_terrain_71e506801288ddc0.bin','71e506801288ddc08a587ed13c91f0b82741b9a9a4375b327a2df26cfb8ad540'),('ms17_wm_mask_f80fe03614816996.bin','f80fe0361481699628ac743c2b9fdd1f578b6e3f4a154fef4d3a500af47aff29')]:
 p=Path('assets')/name;b=(base/p).read_bytes();assert h(b)==sha,name;(out/p).write_bytes(b)
