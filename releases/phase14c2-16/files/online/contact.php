<?php
/* MetStat contact endpoint: compatible API, serialized JSON updates.
 * Management uses admin session and CSRF.
 */
declare(strict_types=1);
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
ini_set('display_errors','0');
$DIR=__DIR__; $DATA=$DIR.'/data'; $F=$DATA.'/contact.json';
function out($v,int $c=200):void {http_response_code($c);echo json_encode($v,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
function ct_read(string $p):array {
    if(is_link($p))throw new RuntimeException('storage');
    if(!file_exists($p))return [];
    if(!is_file($p)||is_link($p)||filesize($p)>32*1024*1024)throw new RuntimeException('storage');
    $raw=file_get_contents($p);$v=$raw===false?null:json_decode($raw,true);
    if(!is_array($v)||json_last_error()!==JSON_ERROR_NONE|| (basename($p)==='contact.json'&&(!array_is_list($v)||!str_starts_with(ltrim((string)$raw),'['))))throw new RuntimeException('storage');
    return $v;
}
function ct_write(string $p,array $v):void {
    $raw=json_encode($v,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
    if($raw===false||strlen($raw)>32*1024*1024||is_link($p))throw new RuntimeException('storage');
    $tmp=tempnam(dirname($p),'.contact-');
    if($tmp===false)throw new RuntimeException('storage');
    try {
        if(dirname($tmp)!==dirname($p)||!chmod($tmp,0600)||file_put_contents($tmp,$raw)!==strlen($raw)||!rename($tmp,$p))throw new RuntimeException('storage');
    } finally {if(is_file($tmp))@unlink($tmp);}
}
function ct_prune(array $a,int $now,int $ttl):array {
    foreach($a as $k=>$v){
        if(!is_array($v))throw new RuntimeException('storage');
        $v=array_values(array_filter($v,static function($t)use($now,$ttl){return is_int($t)&&$t>$now-$ttl&&$t<=$now+60;}));
        if($v)$a[$k]=$v;else unset($a[$k]);
    }
    return $a;
}
function ct_text(array $b,string $k,int $max):string {
    $v=$b[$k]??'';
    if(!is_string($v))out(['error'=>'invalid'],422);
    $v=trim($v);$len=preg_match_all('/./us',$v,$unused);
    if($len===false||$len>$max||strpos($v,"\0")!==false)out(['error'=>'invalid'],422);
    return $v;
}
function ct_clip(array $b,string $k):string {
    $v=$b[$k]??'';
    if(!is_string($v))return '';
    return preg_match('/^.{0,60}/us',$v,$m)?$m[0]:'';
}
$method=$_SERVER['REQUEST_METHOD']??'';
if($method!=='GET'&&$method!=='POST'){header('Allow: GET, POST');out(['error'=>'method'],405);}
$ip=hash('sha256',($_SERVER['REMOTE_ADDR']??'').'ct');$nw=time();
$adm=false;$del=null;$msg=null;
if(in_array($_SERVER['HTTP_SEC_FETCH_SITE']??'',['cross-site','same-site'],true))out(['error'=>'origin'],403);
$origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&!hash_equals('https://'.strtolower($_SERVER['HTTP_HOST']??''),strtolower($origin)))out(['error'=>'origin'],403);
$manage=$method==='GET'||isset($_GET['manage']);$token='';
if(isset($_GET['key']))out(['error'=>'legacy_key_disabled'],403);
if($manage){
 if($method==='GET'&&isset($_GET['del']))out(['error'=>'method'],405);
 require_once dirname(__DIR__).'/admin/inbox_guard.php';
 $token=ms_inbox_guard($method==='POST');$adm=true;
 if($method==='POST'){
  if((int)($_SERVER['CONTENT_LENGTH']??0)>1024)out(['error'=>'large'],413);
  $raw=file_get_contents('php://input',false,null,0,1025);
  if(!is_string($raw)||strlen($raw)>1024)out(['error'=>'large'],413);
  $b=json_decode($raw,true,8);$del=$b['del']??null;
  if(!is_array($b)||!is_string($del)||!preg_match('/^[a-f0-9]{12}$/D',$del))out(['error'=>'invalid'],422);
 }
}else{
    if((int)($_SERVER['CONTENT_LENGTH']??0)>32768)out(['error'=>'too_large'],413);
    $body=file_get_contents('php://input',false,null,0,32769);
    if($body===false||strlen($body)>32768)out(['error'=>'too_large'],413);
    $b=json_decode($body,true);
    if(!is_array($b))out(['error'=>'bad'],400);
    if(!empty($b['hp']))out(['ok'=>1]);
    $n=ct_text($b,'name',80);$e=ct_text($b,'email',120);$s=ct_text($b,'subject',120);$m=ct_text($b,'message',4000);
    if(preg_match_all('/./us',$m,$unused)<5)out(['error'=>'invalid'],422);
    if($e!==''&&!filter_var($e,FILTER_VALIDATE_EMAIL))out(['error'=>'email'],422);
    $msg=['id'=>bin2hex(random_bytes(6)),'t'=>gmdate('c'),'name'=>$n,'email'=>$e,'subject'=>$s,'message'=>$m,'user'=>ct_clip($b,'user'),'page'=>ct_clip($b,'page')];
}
if(is_link($DATA))out(['error'=>'disk'],507);
if(!is_dir($DATA)&&!@mkdir($DATA,0755,true)&&!is_dir($DATA))out(['error'=>'disk'],507);
$lockpath=$DATA.'/.contact.lock';
if(is_link($lockpath))out(['error'=>'disk'],507);
$lock=@fopen($lockpath,'c');
if(!$lock)out(['error'=>'disk'],507);
@chmod($lockpath,0600);
// Bound waiting so a stalled storage operation does not exhaust PHP workers.
$deadline=microtime(true)+3;
while(!flock($lock,LOCK_EX|LOCK_NB)){if(microtime(true)>=$deadline){fclose($lock);header('Retry-After: 3');out(['error'=>'busy'],503);}usleep(20000);}
$code=200;$answer=[];
try {
    if($manage){
        $L=ct_read($F);
        if($del!==null){$L=array_values(array_filter($L,static function($x)use($del){return ($x['id']??'')!==$del;}));ct_write($F,$L);$answer=['ok'=>1];}
        else $answer=['list'=>array_reverse($L),'csrf'=>$token];
    }else{
        $rf=$DATA.'/contact_rl.json';$R=ct_prune(ct_read($rf),$nw,3600);$v=$R[$ip]??[];
        if(count($v)>=5||(count($R)>=20000&&!isset($R[$ip]))){$code=429;$answer=['error'=>'rate'];}
        else{
            $L=ct_read($F);
            // Charge first: storage failure must never make the rate limit fail open.
            $v[]=$nw;$R[$ip]=$v;ct_write($rf,$R);
            if(count($L)>=1000){$code=507;$answer=['error'=>'full'];}else{$L[]=$msg;ct_write($F,$L);$answer=['ok'=>1];}
        }
    }
}catch(Throwable $e){error_log('MetStat contact: storage operation failed');$code=507;$answer=['error'=>'disk'];}
finally{flock($lock,LOCK_UN);fclose($lock);}
out($answer,$code);
