"""Version the last three static index resources without modifying their contents."""
from pathlib import Path
import hashlib,base64,sys,zipfile,re
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
pack,archive,out=map(Path,sys.argv[1:4]);assert not out.exists()
assert H(pack.read_bytes())=='286446fa6e70f580733d607c5cc5508af01dcaa363674818df73e1518484b711'
old_files={
'metstat_map_ui_r201.css':('b6b8ef2a9ad22a8956f77c9d4cba8e511d4e289faf3598fde0e20cad5e73a306','metstat_map_ui'),
'metstat_r5_stage21_bilingual.js':('23c96149eb0ac7b5dd15fea0ad30138aa3e902214493b587b1c0c453b074b340','metstat_r5_stage21_bilingual'),
'metstat_r5_stage22_converters.js':('7ca1686bf8449a7c37c3e4b05f165a5defdc83aa1713c612342f9bf516b1e6c2','metstat_r5_stage22_converters')}
with zipfile.ZipFile(pack) as z:
 assert z.testzip() is None
 files={n:z.read(n) for n in z.namelist()}
i=files['index.html'].decode();policy=files['assets/.htaccess'].decode()
with zipfile.ZipFile(archive) as z:
 for old,(sha,stem) in old_files.items():
  data=z.read('public html/public html/assets/'+old);assert H(data)==sha
  new=stem+'_'+sha[:16]+Path(old).suffix
  pattern=r'<(?:script|link)\b[^>]*(?:src|href)="/?assets/'+re.escape(old)+r'(?:\?[^"<>]*)?"[^>]*>'
  tags=re.findall(pattern,i);assert len(tags)==1 and 'integrity=' not in tags[0]
  tag=re.sub(r'("/?assets/)'+re.escape(old)+r'(?:\?[^"<>]*)?"',lambda m:m[1]+new+'"',tags[0]);tag=tag[:-1]+' integrity="'+S(data)+'" crossorigin="anonymous">'
  i=i.replace(tags[0],tag,1);files['assets/'+new]=data
  policy,n=re.subn(r'\)\$">',lambda m:'|'+re.escape(new)+m[0],policy,count=1);assert n==1
assert i.count('r96-phase21ijk-1')==1;i=i.replace('r96-phase21ijk-1','r96-phase21j-static-1')
files['index.html']=i.encode();files['assets/.htaccess']=policy.replace('MetStat 21IJK:','MetStat 21J static:').encode()
assert len(files)==9
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for n,v in sorted(files.items()):
  zi=zipfile.ZipInfo(n,date_time=(2026,11,29,0,0,0));zi.compress_type=zipfile.ZIP_DEFLATED;zi.external_attr=0o100644<<16;z.writestr(zi,v,compresslevel=9)
with zipfile.ZipFile(out) as z:assert z.testzip() is None and all(z.read(n)==v for n,v in files.items())
for n,v in sorted(files.items()):print(n,len(v),H(v))
print('ZIP',out.stat().st_size,H(out.read_bytes()))
