from pathlib import Path
import hashlib,base64,sys
BASE_JS='assets/ms_r5_perf_core_83e651cde26ea109.js'
BASE_SHA='83e651cde26ea109768b12d858e16ab5ed282d0e3f904aa0c46091af51fdbd56'
BASE_INDEX='fb43efb7f0205d1876b1b3d60cb0d9bbff2a7adab634f344c399264415ce1815'
def sha(b):return hashlib.sha256(b).hexdigest()
def one(s,old,new):
    if s.count(old)!=1:raise ValueError('unexpected source: '+old[:100])
    return s.replace(old,new,1)
def build(root,out):
    js=(root/BASE_JS).read_bytes();html=(root/'index.html').read_bytes()
    if sha(js)!=BASE_SHA or sha(html)!=BASE_INDEX:raise ValueError('wrong Phase43 host baseline')
    s=js.decode('utf-8')
    s=one(s,'daily:["AIGFS (NOAA)","ARPEGE (Météo-France)","JMA (Japan)","KMA (Korea)","CMA (China)"]','daily:["AIGFS (NOAA)","ARPEGE (Météo-France)","JMA (Japan)"]')
    s=one(s,'  return o.run;\n}\nfunction nvCycleSources', '''  const scope=nvWorldScope(NV.s.reg)?"world":NV.s.reg==="eu"?"eu":"me";
  if(pv&& !nvMenuRunHas(m,o.run,scope) && nvMenuRunHas(m,pv.run,scope))return pv.run;
  return o.run;
}
function nvCycleSources''')
    s=one(s,'function nvModelsOf(tc){ const M=nvViewManifest()?.models||{}; const L=Object.entries(M).filter(([k,o])=>!NV_DROP.includes(String(k).toLowerCase()) && ((o.info&&o.info.tclass)||"daily")===tc && (nvMeItems(k).length||nvWorldItems(k).length||(nvWorldScope(NV.s.reg)&&nvWorldModelHas(k))));', '''/* Phase48: menu availability is independent of selected run and frame. */
const NV_CORE_DAILY={ecmwf:"ECMWF IFS",gfs:"GFS",icon:"ICON",gem:"GEM",ukmo:"UKMO"};
let NV_MENU_OWNER=null,NV_MENU_REGIONAL=new Set();
function nvMenuRunHas(m,run,scope){
  const man=nvViewManifest(),o=man?.models?.[m];
  if(!run||!o||(run!==o.run&&run!==o.prev?.run))return false;
  if(scope==="world")return nvWorldItems(m,null,run).length>0;
  if(NV_MENU_OWNER!==man){
    NV_MENU_OWNER=man;NV_MENU_REGIONAL=new Set();
    for(const [prior,rows] of [[false,man.items||[]],[true,man.items_prev||[]]])for(const i of rows){
      if(!i||!['me','eu'].includes(i.r)||typeof i.p!=="string"||/[LHVW]$/.test(i.p))continue;
      const model=man.models[i.m],r=prior?model?.prev?.run:model?.run;
      if(r&&i.run===r&&/^20\\d{8}$/.test(i.v)&&/^[a-zA-Z0-9]{1,11}$/.test(i.p)&&i.f===`data/nwp/${i.sourceModel||i.m}/${r}/${i.r}/${i.p}_${i.v}.${i.x||"png"}`)NV_MENU_REGIONAL.add(i.m+"|"+r+"|"+i.r);
    }
  }
  return NV_MENU_REGIONAL.has(m+"|"+run+"|"+scope);
}
function nvMenuHas(m,o){return [o.run,o.prev?.run].some(r=>r&&["me","eu","world"].some(scope=>nvMenuRunHas(m,r,scope)));}
function nvModelsOf(tc){ const M=nvViewManifest()?.models||{}; const L=Object.entries(M).filter(([k,o])=>!NV_DROP.includes(String(k).toLowerCase()) && ((o.info&&o.info.tclass)||"daily")===tc && nvMenuHas(k,o));''')
    s=one(s,'  if(!opts.length) opts.push(["","— مدلی موجود نیست —",true]);\n  NV.s.m=nvFill("nvM",opts,nvFamilyKey(NV.s.m));','''  if(NV.s.tc==="daily")for(const [k,label] of Object.entries(NV_CORE_DAILY))if(!ms.some(([m])=>m===k))opts.push([k,label+(LANG==="en"?" — no published frames":" — نقشه موجود نیست"),true]);
  if(!opts.length) opts.push(["","— مدلی موجود نیست —",true]);
  NV.s.m=nvFill("nvM",opts,nvFamilyKey(NV.s.m));''')
    s=one(s,'function nvModelHas(k){ if(k===NV.s.m||!NV.s.p) return true; if(nvWorldScope(NV.s.reg))return nvWorldModelHas(k); try{ const ids=nvPids(NV.s.p), it=(nvWorldScope(NV.s.reg)?nvWorldItems(k):NV.s.reg==="eu"?nvScopeItems(k):nvMeItems(k)).filter(i=>ids.has(i.p)); if(!it.length) return false; return !NV.s.fr||nvIsLongTc(NV.s.tc)||it.some(i=>i.v===NV.s.fr); }catch(e){ return true; } }','''function nvModelHas(k){ if(k===NV.s.m||!NV.s.p) return true; if(nvWorldScope(NV.s.reg))return nvWorldModelHas(k); try{ const ids=nvPids(NV.s.p), scope=NV.s.reg==="eu"?"eu":"me", it=(scope==="eu"?nvScopeItems(k):nvMeItems(k)).filter(i=>ids.has(i.p)), prior=ms31PreviousRows(k,null,scope).filter(i=>ids.has(i.p)); if(!it.length&&!prior.length)return false; if(!NV.s.fr||nvIsLongTc(NV.s.tc)||it.some(i=>i.v===NV.s.fr))return true; const run=nvRunSel(k),lead=(onDate(NV.s.fr)-onDate(run))/3600000; return Number.isInteger(lead)&&lead>=0&&lead<=ms31Horizon(k,run)&&prior.some(i=>i.v===NV.s.fr); }catch(e){ return true; } }''')
    new=s.encode('utf-8');digest=sha(new);name='assets/ms_r5_perf_core_'+digest[:16]+'.js'
    old_sri=base64.b64encode(bytes.fromhex(BASE_SHA)).decode();new_sri=base64.b64encode(bytes.fromhex(digest)).decode()
    if html.count(BASE_JS.encode())!=2 or html.count(old_sri.encode())!=2:raise ValueError('unexpected index references')
    h=html.replace(BASE_JS.encode(),name.encode()).replace(old_sri.encode(),new_sri.encode())
    if digest!='6cbdde4d176f956531dab2681237c569e520bdf0400b6ef28437dca203334634' or sha(h)!='b3d2593e6d88ec9a6db900df563573e1c4d4e32c92807eb0ed29087df3726e3c':raise ValueError('unexpected output hash')
    (out/'assets').mkdir(parents=True,exist_ok=False);(out/name).write_bytes(new);(out/'index.html').write_bytes(h)
    print(name,digest,sha(h))
if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]))
