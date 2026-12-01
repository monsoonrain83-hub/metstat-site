"""Phase 20A: lazy warning math extraction; offline build only."""
from pathlib import Path
import hashlib,base64,sys
h=lambda b:hashlib.sha256(b).hexdigest()
base=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
assert not out.exists() and base not in out.parents
old='assets/ms_r5_perf_core_10a786d625a20bfe.js'
cb=(base/old).read_bytes();ib=(base/'index.html').read_bytes()
assert h(cb)=='10a786d625a20bfe8eca06bfd2d7348dba2f62d55084d0f44c54a8bff5828dc4'
assert h(ib)=='6ac72eb7259cd0e4034d92dcd70841b460769fb19ae751e069480bc9aefeca35'
s=cb.decode();i=ib.decode()
a=s.index('// سطح و «شدت درون سطح»');b=s.index('// ماتریس ریسک',a)
body=s[a:b]; assert all(body.count('function '+n+'(')==1 for n in ('wnLevel','heatIndex','heatIndexRH','windChill'))
module=('(function(){\n"use strict";\n'+body+'window.MS20_WARNING_MATH=Object.freeze({wnLevel,heatIndex,heatIndexRH,windChill});\n})();\n').encode()
name='assets/ms20_warning_math_'+h(module)[:16]+'.js'; integrity='sha256-'+base64.b64encode(hashlib.sha256(module).digest()).decode()
s=s[:a]+'// Warning math is loaded before the warning analysis begins (phase 20A).\n'+s[b:]
needle='  try{\n    const ref=maps.find(m=>!m.sig);'
assert s.count(needle)==1
s=s.replace(needle,'''  try{
    try{await lzLoad("warningMath");}catch(e){throw Error("موتور محاسبه هشدار بارگیری نشد؛ دوباره تلاش کنید");}
    const {wnLevel,heatIndex,heatIndexRH,windChill}=window.MS20_WARNING_MATH;
    const ref=maps.find(m=>!m.sig);''',1)
# Extend only the new key's security/timeout behavior; preserve other lazy assets.
def one(a,b):
 global i
 assert i.count(a)==1,a
 i=i.replace(a,b,1)
one("tt:'assets/tt_me_overlay.js?v=b89ffc6f'","tt:'assets/tt_me_overlay.js?v=b89ffc6f',\n  warningMath:'"+name+"'")
one('  let script;\n  const fail=()=>{if(pending.get(key)!==task)return;', '  let script,timer;\n  const fail=()=>{if(pending.get(key)!==task)return;clearTimeout(timer);')
one('   script.onload=()=>{script.onload=null;script.onerror=null;resolve()};', '''   if(key==='warningMath'){
    script.integrity='''+"'"+integrity+"'"+''';script.crossOrigin='anonymous';
    timer=setTimeout(fail,15000);
   }
   script.onload=()=>{
    if(pending.get(key)!==task)return;
    if(key==='warningMath'&&!['wnLevel','heatIndex','heatIndexRH','windChill'].every(n=>typeof window.MS20_WARNING_MATH?.[n]==='function')){fail();return;}
    clearTimeout(timer);script.onload=null;script.onerror=null;resolve();
   };''')
core=s.encode();new='assets/ms_r5_perf_core_'+h(core)[:16]+'.js'
assert i.count(old)==2;i=i.replace(old,new)
one('r96-phase19b-css-1','r96-phase20a-warning-math-1')
css='assets/ms19b_workspace_60a12d58c6786603.css'; cssbytes=(base/css).read_bytes();assert h(cssbytes)=='60a12d58c67866030c12396be04754c2325ee537d9bef70c622e2f2a42f46516'
for path,data in [(name,module),(new,core),('index.html',i.encode()),(css,cssbytes)]:
 f=out/path;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data);print(path,len(data),h(data))
