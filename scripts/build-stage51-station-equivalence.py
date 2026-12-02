"""Reproduce the Stage 51 resolver from the exact Stage 49/50 host resolver."""
import argparse, hashlib, zipfile
from pathlib import Path
BASE="38c307f3c24a22ead592ee05d26080c62ba98569153b8fa095cc5fbc7677fbff"
RESULT="349ee223734eba0a7856f10072432ad123b1e45f5dfb6fe2f607f021a891f79e"
PATH="online/rainfall_resolver_v76.php"
def digest(b): return hashlib.sha256(b).hexdigest()
def one(s,a,b):
    if s.count(a)!=1: raise ValueError("unexpected anchor")
    return s.replace(a,b,1)
def build(raw):
    if digest(raw)!=BASE: raise ValueError("baseline mismatch")
    s=raw.decode("utf-8")
    s=one(s,"// Ranking uses a representative actual coordinate, never an invented averaged station.",'''// A catalog may contain multiple source records for the same observation point.
// Keep independent networks and IDs; count each exact coordinate once in spatial support.
function ms76_point_key(array $r):string{
 return json_encode([ms76_norm($r['province']),$r['network'],(float)$r['lat'],(float)$r['lon']],JSON_PRESERVE_ZERO_FRACTION);
}
// Only equivalent station records collapse in automatic alternatives. Different names,
// elevation, verification, network, capability or coordinates remain independently reviewable.
function ms76_equivalent_key(array $r):?string{
 if($r['kind']!=='station')return null;
 return json_encode([ms76_point_key($r),ms76_norm($r['county']??''),ms76_norm($r['name_fa']),ms76_norm($r['name_en']),$r['elev']===null?null:(float)$r['elev'],(int)$r['precip_capable'],(int)$r['verified']],JSON_PRESERVE_ZERO_FRACTION);
}
function ms76_distinct_alternatives(array $ranked):array{
 $out=[];$seen=[];foreach($ranked as $r){$key=ms76_equivalent_key($r);if($key!==null&&isset($seen[$key]))continue;if($key!==null)$seen[$key]=true;$out[]=$r;}return $out;
}
// Ranking uses a representative actual coordinate, never an invented averaged station.''')
    s=one(s,"$lat=0;$lon=0;foreach($rows as $s)if($s['network']===$r['network']&&ms76_norm($s['province'])===ms76_norm($r['province'])&&ms76_dist($r,$s)<=2.5){$r['_support']++;$lat+=$s['lat'];$lon+=$s['lon'];}","$lat=0;$lon=0;$points=[];foreach($rows as $s)if($s['network']===$r['network']&&ms76_norm($s['province'])===ms76_norm($r['province'])&&ms76_dist($r,$s)<=2.5){$key=ms76_point_key($s);if(isset($points[$key]))continue;$points[$key]=true;$r['_support']++;$lat+=$s['lat'];$lon+=$s['lon'];}")
    s=one(s,"$ranked=ms76_rank_rows(array_values($rows),$anchors);$best=$ranked[0];","$ranked=ms76_rank_rows(array_values($rows),$anchors);if($sid==='')$ranked=ms76_distinct_alternatives($ranked);$best=$ranked[0];")
    out=s.encode()
    if digest(out)!=RESULT: raise ValueError("output mismatch")
    return out
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("public_root",type=Path);p.add_argument("zip",type=Path);a=p.parse_args()
    out=build((a.public_root/PATH).read_bytes())
    with zipfile.ZipFile(a.zip,"x",zipfile.ZIP_DEFLATED) as z:z.writestr(PATH,out)
