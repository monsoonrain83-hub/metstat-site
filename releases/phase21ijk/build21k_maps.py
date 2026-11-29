"""Use DOM text for map point and title metadata; preserve scientific values."""
from pathlib import Path
import hashlib,base64,sys
H=lambda b:hashlib.sha256(b).hexdigest()
S=lambda b:'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
base,contrast,out=map(Path,sys.argv[1:4]);assert not out.exists()
old='assets/ms_r5_perf_core_f172a76351162c46.js';cb=(base/old).read_bytes();ib=(contrast/'index.html').read_bytes()
assert H(cb)=='f172a76351162c463f10e78e61686ec0b714d062472a6f817ffbda1760d4a637'
assert H(ib)=='667e38f19def104f04de437b67f40f6d9060ad9f9db259135f84bfbbcacf7713'
c=cb.decode();i=ib.decode()
def rep(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)
c=rep(c,'''  const body=(!r||r.none)?'<span class="idV">بدون مقدار</span>':`<i class="idSw" style="background:${r.col}"></i><span class="idV">${nvIdText(e,r.j)}</span>`;
  b.innerHTML=(name?`<span class="idN">${name}</span>`:"")+`<span class="idR">${body}</span>`;''','''  const row=document.createElement("span"), value=document.createElement("span"); row.className="idR"; value.className="idV";
  if(r&&!r.none){ const sw=document.createElement("i"); sw.className="idSw"; sw.style.backgroundColor=r.col; row.append(sw); }
  value.textContent=(!r||r.none)?"بدون مقدار":nvIdText(e,r.j); row.append(value);
  b.replaceChildren(); if(name){ const label=document.createElement("span"); label.className="idN"; label.textContent=name; b.append(label); } b.append(row);''')
c=rep(c,'''  const ov=$("nvOv"); if(ov){ const lng=nvIsLong(); ov.innerHTML=`<b>${e.par?e.par.fa:""}</b><span>${M?nvLab(NV.s.m,M):""} · ${lng?"ماه پیش‌بینی: "+nvMonthLab(e.item.v):"اعتبار: "+onFmtValid(e.item.v)}</span><span>${onFmtRun(nvRunSel(NV.s.m))}${reg?" · "+nvGeoLabel(reg[0],reg[1]):""}</span>`; }''','''  const ov=$("nvOv"); if(ov){ const lng=nvIsLong(), title=document.createElement("b"), meta=document.createElement("span"), run=document.createElement("span");
    title.textContent=e.par?e.par.fa:""; meta.textContent=`${M?nvLab(NV.s.m,M):""} · ${lng?"ماه پیش‌بینی: "+nvMonthLab(e.item.v):"اعتبار: "+onFmtValid(e.item.v)}`; run.textContent=`${onFmtRun(nvRunSel(NV.s.m))}${reg?" · "+nvGeoLabel(reg[0],reg[1]):""}`; ov.replaceChildren(title,meta,run); }''')
c=rep(c,'''  const ov=$("nvOv"); t.innerHTML=ov?ov.innerHTML:""; if(t.innerHTML) t.insertAdjacentHTML("afterbegin",'<button type="button" class="fsTx" aria-label="بستن" title="بستن">×</button>');
  t.hidden=!t.innerHTML||!!NVF.titleOff;''','''  const ov=$("nvOv"); t.replaceChildren(); if(ov){ for(const node of ov.children){ if(node.tagName!=="B"&&node.tagName!=="SPAN") continue; const copy=document.createElement(node.tagName); copy.textContent=node.textContent; t.append(copy); } }
  const hasTitle=t.childElementCount>0; if(hasTitle){ const close=document.createElement("button"); close.type="button"; close.className="fsTx"; close.setAttribute("aria-label","بستن"); close.title="بستن"; close.textContent="×"; t.prepend(close); }
  t.hidden=!hasTitle||!!NVF.titleOff;''')
core=c.encode();new='assets/ms_r5_perf_core_'+H(core)[:16]+'.js'
assert i.count(old)==2 and i.count(S(cb))==2;i=i.replace(old,new).replace(S(cb),S(core));i=rep(i,'r96-phase21i-contrast-1','r96-phase21k-map-text-1')
for p,b in [(new,core),('index.html',i.encode())]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
