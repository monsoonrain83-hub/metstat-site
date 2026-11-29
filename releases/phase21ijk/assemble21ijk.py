"""Assemble the local-only staging candidate; no deployment. Exact cache allowlist."""
from pathlib import Path
import hashlib,re,sys,zipfile
H=lambda b:hashlib.sha256(b).hexdigest()
w=Path(sys.argv[1]);z=zipfile.ZipFile(sys.argv[2]);out=Path(sys.argv[3]);assert not out.exists()
p='public html/public html/';a=w/'phase21f';b=w/'phase21k_maps';c=w/'phase21i';d=w/'phase21ijk'
idx=(d/'index.html').read_bytes();assert H(idx)=='ecc76811f37b2d37e89e2af691c31fd0362b29053a1134bf3d38c6151607f9c1'
files={'index.html':idx}
for root in [a,b,c]:
 for f in (root/'assets').glob('*'):
  if root==a and f.suffix!='.webp':continue
  files['assets/'+f.name]=f.read_bytes()
# Catalog already in phase21E archive; retain identical file for cumulative deployment.
php=z.read(p+'online/model_catalog.php');assert H(php)=='b369c2796216256643fc58c6f03a15037b0168e8e712015d3bc99c5bbd816471';files['online/model_catalog.php']=php
old=(w/'assets.htaccess').read_text();assert H(old.encode())=='9c34adcb579399af23baba032352ca8a677db3cd6e9bc5ab8730e9507e42d19b'
# Keep old 21G allowlist entries only if present in archive or 21F. New core/style appended.
names=[x.replace('\\.','.') for x in re.findall(r'[A-Za-z0-9_]+\\\.[a-z]+',old)];assert len(names)==13
for f in files:
 if f.startswith('assets/') and f.split('/')[-1] not in names:names.append(f.split('/')[-1])
for n in names:
 path='assets/'+n;v=files.get(path)
 if v is None:v=(a/path).read_bytes() if (a/path).is_file() else z.read(p+path)
 assert H(v).startswith(re.search(r'_([a-f0-9]{12,64})\.',n)[1]),n
pat='^(?:'+'|'.join(re.escape(n) for n in sorted(names))+')$';policy=re.sub(r'<FilesMatch "[^"]+">',lambda _:f'<FilesMatch "{pat}">',old,count=1).replace('MetStat 21G:','MetStat 21IJK:');files['assets/.htaccess']=policy.encode()
assert len(files)==6 and len(names)==15
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as f:
 for n,v in sorted(files.items()):
  zi=zipfile.ZipInfo(n,date_time=(2026,11,29,0,0,0));zi.compress_type=zipfile.ZIP_DEFLATED;zi.external_attr=0o100644<<16;f.writestr(zi,v,compresslevel=9)
with zipfile.ZipFile(out) as f:assert f.testzip() is None and all(f.read(n)==v for n,v in files.items())
for n,v in sorted(files.items()):print(n,len(v),H(v))
print('LOCAL-ONLY ZIP',out.stat().st_size,H(out.read_bytes()))
