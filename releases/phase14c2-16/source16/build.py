"""Source-only deterministic build. No network, no deployment, no database changes."""
from pathlib import Path
import hashlib,json,sys,subprocess
root=Path(__file__).resolve().parent
m=json.loads((root/'manifest.json').read_text())
h=lambda b:hashlib.sha256(b).hexdigest()
chunks=[]
for item in m['entries']:
 p=(root/item['file']).resolve()
 assert p.is_relative_to(root/'src') and p.is_file()
 b=p.read_bytes()
 if len(b)!=item['bytes'] or h(b)!=item['sha256']:raise SystemExit('Integrity check failed: '+item['file'])
 chunks.append(b)
out=b''.join(chunks)
if len(out)!=m['bytes'] or h(out)!=m['sha256']:raise SystemExit('Final integrity check failed')
p=root/'dist'/m['source'];p.parent.mkdir(exist_ok=True);p.write_bytes(out)
subprocess.run(['node','--check',str(p)],check=True)
print(f'PASS: {len(chunks)} segments; {len(out)} bytes; SHA256={h(out)}')
