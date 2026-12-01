"""Pin integrity for verified content-addressed static script/style tags only."""
from pathlib import Path
import hashlib,base64,sys,zipfile,re
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,contrast,archive,out=map(Path,sys.argv[1:5]);assert not out.exists()
ib=(base/'index.html').read_bytes();assert H(ib)=='55a45d71c4cdc034e109b1759ae55a0d632681565e6b71a494c2940e43174f7d'
i=ib.decode();z=zipfile.ZipFile(archive);prefix='public html/public html/'
def get(path):
 for root in (base,contrast):
  if (root/path).is_file():return (root/path).read_bytes()
 return z.read(prefix+path)
checked=[];added=[];mutable=[]
def tag(m):
 t=m.group();p=re.search(r'(?:src|href)="([^"]+)"',t)[1].lstrip('/');path=p.split('?')[0];b=get(path);sig=S(b);sha=H(b)
 if re.search(r'_[a-f0-9]{12,64}\.(js|css)$',path):
  assert sha.startswith(re.search(r'_([a-f0-9]{12,64})\.',path)[1]),path
  a=re.search(r' integrity="([^"]+)"',t)
  if a: assert a[1]==sig,path;checked.append(path);return t
  added.append(path);return t[:-1]+' integrity="'+sig+'" crossorigin="anonymous">'
 mutable.append(path);return t
s=re.sub(r'<(?:script|link)\b[^>]*(?:src|href)="/?assets/[^">]+"[^>]*>',tag,i)
assert len(checked)==6 and len(added)==3 and len(mutable)==3,(checked,added,mutable)
assert s.count('r96-phase21k-map-text-1')==1;s=s.replace('r96-phase21k-map-text-1','r96-phase21ijk-1')
out.mkdir();(out/'index.html').write_bytes(s.encode());print('existing',checked,'added',added,'mutable',mutable,'index SHA256',H(s.encode()))
