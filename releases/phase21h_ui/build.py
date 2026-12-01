"""Build narrow model-rail UI candidate from verified phase21F. No scientific changes."""
from pathlib import Path
import hashlib,base64,sys
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,out=map(Path,sys.argv[1:3]);assert not out.exists()
old='assets/ms_r5_perf_core_1156a588f9938c7e.js'
cb=(base/old).read_bytes(); ib=(base/'index.html').read_bytes()
assert H(cb)=='1156a588f9938c7ee00dcb53d7e6b04705260d1b9498a1663a4db202881e12bf'
assert H(ib)=='435c6a33ef45b69de02236a8fab960fdd8a991e52648341b03f61ce347dbb076'
i=ib.decode();c=cb.decode()
def replace(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)
i=replace(i,'min-height:32px;padding:4px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:1px;border-radius:9px','min-height:32px;padding:1px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:1px;border-radius:5px')
i=replace(i,'width:25px;height:18px;object-fit:contain;background:#fff;border-radius:2px','width:34px;height:25px;object-fit:contain;background:#fff;border-radius:2px')
i=replace(i,'min-width:40px;display:flex;align-items:center;justify-content:center;gap:3px;padding:4px 7px','min-width:40px;display:flex;align-items:center;justify-content:center;gap:3px;padding:2px 3px;border-radius:5px')
a='html.ms9-active #onAside .msR5-model-row{padding:5px 7px;min-height:32px;gap:6px}'
i=replace(i,a,'''html.ms9-active #onViewer #nvStage>.nvChipRow .wxChip.wxM.on{box-shadow:0 0 0 1px #fff;outline:1px solid #111827;outline-offset:1px}
html.ms9-active #onViewer #nvStage>.nvChipRow .wxChip.wxM.ms-g:not(.on){outline:1px dashed #fff;outline-offset:-2px}
html.ms9-active #nvFs #fsMods .fsChip.ms-b{background:var(--c-accent);border-color:var(--c-accent);color:#fff}
html.ms9-active #nvFs #fsMods .fsChip.ms-g{background:#16a34a;border-color:#16a34a;color:#fff}
html.ms9-active #nvFs #fsMods .fsChip.ms-r{background:#dc2626;border-color:#dc2626;color:#fff}
html.ms9-active #nvFs #fsMods .fsChip.on{box-shadow:0 0 0 1px #fff;outline:1px solid #111827;outline-offset:1px}
html.ms9-active #onViewer #nvStage>.nvChipRow .wxChip:focus-visible,html.ms9-active #nvFs #fsMods .fsChip:focus-visible{outline:2px solid #111827;outline-offset:2px}
'''+a)
a='const ms=nvModelsOf(NV.s.tc), box=$("fsMods"), html=ms.map(([k,o])=>`<button type="button" class="fsChip${k===NV.s.m?" on":""}"'
b='const ms=nvModelsOf(NV.s.tc), box=$("fsMods"), group={tc:NV.s.tc,models:ms.map(q=>q[1]).filter(o=>o?.run)}, html=ms.map(([k,o])=>`<button type="button" class="fsChip ${nvMState(k,group)}${k===NV.s.m?" on":""}" aria-pressed="${k===NV.s.m}"'
c=replace(c,a,b)
core=c.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(old)==2 and i.count(S(cb))==2
i=i.replace(old,new).replace(S(cb),S(core));i=replace(i,'r96-phase21f-geo-cache-1','r96-phase21h-rail-1')
for p,b in [(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
