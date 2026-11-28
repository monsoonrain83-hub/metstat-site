"""Phase 19 CSS consolidation, offline build only. No host writes."""
from pathlib import Path
import hashlib,sys,re,shutil
h=lambda b:hashlib.sha256(b).hexdigest()
base=Path(sys.argv[1]).resolve(); host=Path(sys.argv[2]).resolve(); out=Path(sys.argv[3]).resolve(); assert not out.exists() and base not in out.parents and host not in out.parents
s=(base/'index.html').read_bytes(); assert h(s)=='7349f9f862fb834002f62d3931942859ebb7bb72d991ed9ccf3773cb3530dacd'
s=s.decode()
items=[('metstat_r5_stage20_workspaces.css','20','data-ms-stage20'),('metstat_r5_stage22_converters.css','22','data-ms-stage22'),('metstat_r5_stage23_restore.css','23','data-ms23')]
expected=['366286ef9af67f91c1103630e6eaeb4482d9d551d8095d285d0c11bc8db83b39','6ef81b826ef1cfb30014729cc5ad6625f8006367c91a66fbcc9c2135bc5a1905','e7930ff3b2fb92166496f98a7007a35b2c8f9c7b55324c7045ea1ababdad1cb5']
css=[]; links=[]
for (name,ver,attr),digest in zip(items,expected):
 b=(host/'assets'/name).read_bytes();assert h(b)==digest,name;assert not re.search(rb'@(?:import|charset|namespace)\b|url\s*\(',b,re.I);css.append(b)
 prefix='/' if ver=='23' else ''
 links.append(f'<link rel="stylesheet" href="{prefix}assets/{name}?v={ver}" {attr}="1">')
old='\n'.join(links);assert s.count(old)==1
bundle=b'\n'.join(css)+b'\n';name='assets/ms19_workspaces_'+h(bundle)[:16]+'.css'
s=s.replace(old,f'<link rel="stylesheet" href="/{name}" data-ms-stage20="1" data-ms-stage22="1" data-ms23="1">',1)
# Keep inline CSS and all their DOM IDs, order and bytes unchanged.
assert s.count('r96-phase18b-startup-1')==1
s=s.replace('r96-phase18b-startup-1','r96-phase19-css-1',1)
assert h(bundle)=='30a26a575e2a00bb8b65ea3c9bb99e25417d8455fcc8532d16d821603d6a1ad3'
assert h(s.encode())=='0ab303e4e58f726fb32678f09d8ed4a07504ff6a9fd1b914c2c0fec4cb06d4aa'
out.mkdir(parents=True);(out/'assets').mkdir()
for f in (base/'assets').iterdir(): shutil.copyfile(f,out/'assets'/f.name)
(out/name).write_bytes(bundle);(out/'index.html').write_text(s)
print('bundle',name,len(bundle),h(bundle));print('index',h((out/'index.html').read_bytes()))
