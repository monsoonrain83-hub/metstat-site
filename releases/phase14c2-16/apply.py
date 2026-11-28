# Developer reconstruction only; never run in the live web root.
from pathlib import Path
import hashlib,json,sys,shutil
r=Path(__file__).resolve().parent; base=Path(sys.argv[1]).resolve(); out=Path(sys.argv[2]).resolve()
assert not out.exists() and out!=base and base not in out.parents
h=lambda b:hashlib.sha256(b).hexdigest()
for path,v in json.loads((r/'delta.json').read_text()).items():
 b=(base/v['base']).read_bytes();assert h(b)==v['before'],path
 a=b.decode()
 for op in reversed(v['operations']):a=a[:op['start']]+op['text']+a[op['end']:]
 b=a.encode();assert h(b)==v['after'],path
 p=out/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
shutil.copytree(r/'files',out,dirs_exist_ok=True)
