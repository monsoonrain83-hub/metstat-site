"""Map metadata contrast: scoped CSS only; keep science/core byte identical."""
from pathlib import Path
import hashlib, sys, re
H=lambda b:hashlib.sha256(b).hexdigest()
base,cssfile,out=map(Path,sys.argv[1:4]);assert not out.exists()
old='assets/ms20c_workspace_f1c5ce625138a8ca.css'
ib=(base/'index.html').read_bytes();cb=cssfile.read_bytes()
assert H(ib)=='048e6a4244355136953899e7cf41692b13ee3161ad81492c9bddddaa01f664ba'
assert H(cb).startswith('f1c5ce625138a8ca')
i=ib.decode();c=cb.decode()
def rule(selector,oldval,newval):
 global c
 a=selector+'{'
 matches=[(m.end(),c.index('}',m.end())) for m in re.finditer(re.escape(a),c) if oldval in c[m.end():c.index('}',m.end())]]
 assert len(matches)==1,(selector,oldval)
 start,end=matches[0]
 s=c[start:end];assert s.count(oldval)==1,(selector,oldval)
 c=c[:start]+s.replace(oldval,newval,1)+c[end:]
# Keep tooltip light in both themes; dark text must not depend on theme variables.
rule('.nvIdent','color:var(--c-ink)','color:#172033')
rule('.nvIdent .idN','color:var(--c-text2)','color:#26364a')
rule('.nvIdent .idS','color:var(--c-muted)','color:#35465a')
rule('.nvCoord','background:rgba(15,23,42,.78)','background:#172033')
rule('.nvCoord span','opacity:.75','opacity:1')
rule('.nvfOn .fsCoord','background:rgba(17,24,39,.78)','background:#172033')
rule('.nvModB','background:rgba(15,23,42,.78)','background:#172033')
# fsTitle has multiple rules, only the original full declaration has this color.
a='background:rgba(255,255,255,.93);color:#111;border:1px solid rgba(0,0,0,.22)';assert c.count(a)==1;c=c.replace(a,'background:#fff;color:#111;border:1px solid rgba(0,0,0,.22)')
b=c.encode();new='assets/ms21i_workspace_'+H(b)[:16]+'.css'
assert i.count(old)==1;i=i.replace(old,new);assert i.count('r96-phase21h-memory-1')==1;i=i.replace('r96-phase21h-memory-1','r96-phase21i-contrast-1')
for p,v in [(new,b),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(v);print(p,len(v),H(v))
