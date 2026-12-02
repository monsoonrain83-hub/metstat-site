"""Stage 49 host builder. Exact public backup only; no private files or host writes."""
import argparse, base64, hashlib, re, zipfile
from pathlib import Path

OLD_CORE = "assets/ms_r5_perf_core_bf7051ad5dbfe0bf.js"
NEW_CORE = "assets/ms_r5_perf_core_969cbfb4dd87500c.js"
PAGE = "online/station_isohyet_unified_v66.html"
LOOKUP = "online/rain_station_lookup_v76.php"
RESOLVER = "online/rainfall_resolver_v76.php"
BATCH = "online/rainfall_admin_batch_v76.php"
INPUT = {
    "index.html":"79487ddceb2082549dce8687874db47c0bf031b306a48a570d961c207a29b7eb",
    OLD_CORE:"bf7051ad5dbfe0bfe4eddbcf2df8f2f5228060bdadf35d57d70a47b1723d348b",
    PAGE:"5e0ab2aee7751bae4e90b3af916e83af49cb597bf7d690732a0b8d1ba12088bb",
    LOOKUP:"3cc4b554baa204cc7a197e880df953acd2b4a7ca82f8baff7fa4d0e42429a4b8",
    RESOLVER:"e937632421abc32ca919204f47cd29e395c29dd437aafe54c4e8d706677b5107",
    BATCH:"e30596d695b44ff1a3001356a7c05ef5d7f4979d03c71412a24ec98da95283e3",
}
OUTPUT = {
    "index.html":"2a8464b03d0cd46754a2d25415f78a5506246f73b6f85e6c1e0ad862c930d287",
    NEW_CORE:"969cbfb4dd87500c16052da217c3234f468cca7313f2dd173a061d239ed68df7",
    PAGE:"de7bbcc99b8ad030337bc17138cd7b4958cdafdab3fd16e073f0cb55cd509b68",
    LOOKUP:"d48b6a0168d6e3c729bf155f6209c9cf9bb241e31ce2fe672c4818fc67973098",
    RESOLVER:"38c307f3c24a22ead592ee05d26080c62ba98569153b8fa095cc5fbc7677fbff",
    BATCH:"06f8b1fe08b100aa0433ca442e982b2817307b201937d609fbe5e48c462c7ac6",
}

def sha(b): return hashlib.sha256(b).hexdigest()
def sri(b): return 'sha256-'+base64.b64encode(hashlib.sha256(b).digest()).decode()
def one(s,a,b):
    if s.count(a)!=1: raise ValueError('anchor mismatch: '+a[:80])
    return s.replace(a,b,1)

def build(root):
    root=Path(root)
    for p,h in INPUT.items():
        if (root/p).is_symlink() or sha((root/p).read_bytes())!=h:
            raise ValueError("baseline mismatch: "+p)
    def get(p): return (root/p).read_text(encoding='utf-8')
    h=get('index.html');old=(root/OLD_CORE).read_bytes();s=old.decode()
    a=s.index('/* r57: دکمهٔ مدل فقط وقتی');b=s.index('function nvIsLongTc',a)
    s=s[:a]+'''/* Model navigation is scoped to actual model coverage, independent of the previous selection.
   Parameter/time selectors resolve the new model using its own published frames. */
function nvModelHas(k){
  if(k===NV.s.m) return true;
  if(!nvViewModel(k)) return false;
  if(nvWorldScope(NV.s.reg)) return nvWorldModelHas(k);
  const scope=NV.s.reg==="eu"?"eu":"me";
  return nvScopeItems(k).length>0||ms31PreviousRows(k,null,scope).length>0;
}
'''+s[b:]
    s=one(s,'(nvMeItems(k).length||nvWorldItems(k).length||(nvWorldScope(NV.s.reg)&&nvWorldModelHas(k)))','(nvMeItems(k).length||nvWorldItems(k).length||(NV.s.reg==="eu"&&nvScopeItems(k).length)||(nvWorldScope(NV.s.reg)&&nvWorldModelHas(k)))')
    if 'nvPids(' in s or h.count(Path(OLD_CORE).name)!=2 or h.count(sri(old))!=2: raise ValueError("core contract")
    new=s.encode();files={NEW_CORE:new,'index.html':h.replace(Path(OLD_CORE).name,Path(NEW_CORE).name).replace(sri(old),sri(new)).encode()}
    t=get(PAGE)
    t=one(t,"fetch('rain_station_lookup_v76.php',{method:'POST',credentials:'same-origin',headers:","fetch('/online/rain_station_lookup_v76.php',{method:'POST',credentials:'same-origin',redirect:'error',headers:")
    t=one(t,"if(resp.status===429){let q={};","if(resp.status===404)throw Error('سرویس بانک V76 در مسیر /online/rain_station_lookup_v76.php یافت نشد (HTTP 404). نصب فایل API و مسیر هاست را بررسی کنید.');if(resp.status===429){let q={};")
    files[PAGE]=t.encode()
    t=get(RESOLVER);i=t.index('function ms76_open_index(')
    t=t[:i]+'''function ms76_has_edits($db):bool{
 return (bool)$db->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ms75_edits'")->fetchColumn();
}
'''+t[i:]
    t=one(t,'function ms76_saved($db,$idx,array $keys,string $pk,string $ck):array{','function ms76_saved($db,$idx,array $keys,string $pk,string $ck,bool $hasEdits):array{')
    t=one(t,'$disabled=false;foreach(array_unique($ids) as $id){',' $disabled=false;if($hasEdits)foreach(array_unique($ids) as $id){')
    t=one(t,'function ms76_resolve($db,$idx,array $req):array{','function ms76_resolve($db,$idx,array $req,bool $hasEdits):array{')
    t=one(t,'ms76_saved($db,$idx,$keys,$pk,$ck);','ms76_saved($db,$idx,$keys,$pk,$ck,$hasEdits);')
    t=one(t,"LEFT JOIN ms75_edits e ON e.id=l.id WHERE a.normalized=? AND a.kind<>'generated' AND COALESCE(e.active,1)=1 AND",'''" .($hasEdits?'LEFT JOIN ms75_edits e ON e.id=l.id ':'')."WHERE a.normalized=? AND a.kind<>'generated' ".($hasEdits?'AND COALESCE(e.active,1)=1 ':'')."AND'''.replace('" .','".',1))
    files[RESOLVER]=t.encode()
    t=get(LOOKUP)
    t=one(t,"$results=[];foreach($q as $req){$results[]=ms76_resolve($catalog,$idx,$req);}","$hasEdits=ms76_has_edits($catalog);$results=[];foreach($q as $req){$results[]=ms76_resolve($catalog,$idx,$req,$hasEdits);}")
    t=one(t,"$catalog->exec('PRAGMA query_only=ON');","$catalog->exec('PRAGMA query_only=ON; PRAGMA busy_timeout=1000');")
    files[LOOKUP]=t.encode()
    t=get(BATCH)
    t=one(t,'$result=[];$seen=[];$pending=[];','$result=[];$seen=[];$pending=[];$hasEdits=ms76_has_edits($db);')
    t=one(t,"'SELECT l.* FROM locations l LEFT JOIN ms75_edits e ON e.id=l.id WHERE l.id=? AND COALESCE(e.active,1)=1'","'SELECT l.* FROM locations l '.($hasEdits?'LEFT JOIN ms75_edits e ON e.id=l.id ':'').'WHERE l.id=?'.($hasEdits?' AND COALESCE(e.active,1)=1':'')")
    files[BATCH]=t.encode()
    if {p:sha(b) for p,b in files.items()}!=OUTPUT: raise ValueError('output hash mismatch')
    return files

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('public_root',type=Path);a.add_argument('output_zip',type=Path);args=a.parse_args()
    files=build(args.public_root)
    with zipfile.ZipFile(args.output_zip,'x',zipfile.ZIP_DEFLATED) as z:
        for p,b in sorted(files.items()):z.writestr(p,b)
    with zipfile.ZipFile(args.output_zip) as z:
        if z.testzip() is not None:raise ValueError('ZIP CRC failure')
    print('Verified six public files; no private database exported.')
