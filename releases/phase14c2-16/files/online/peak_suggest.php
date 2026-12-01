<?php
/* MetStat peak proposals: atomic writes; admin session + CSRF. */
declare(strict_types=1);
ini_set('display_errors','0');header('Cache-Control: no-store');header('Content-Type: application/json; charset=utf-8');header('X-Content-Type-Options: nosniff');header('Referrer-Policy: no-referrer');
$DIR=__DIR__;$DATA=$DIR.'/data';$F=$DATA.'/peak_suggest.json';
function out(array $v,int $c=200):void{http_response_code($c);echo json_encode($v,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
function pk_read(string $p,bool $list=false):array{
 if(is_link($p))throw new RuntimeException('storage');if(!file_exists($p))return [];
 if(!is_file($p))throw new RuntimeException('storage');$raw=@file_get_contents($p,false,null,0,4194305);
 if(!is_string($raw)||strlen($raw)>4194304)throw new RuntimeException('storage');$v=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
 if(!is_array($v)||($list&&(!array_is_list($v)||!str_starts_with(ltrim($raw),'['))))throw new RuntimeException('storage');
 if($list)foreach($v as $row)if(!is_array($row)||!is_string($row['id']??null)||!preg_match('/^[a-f0-9]{10}$/D',$row['id']))throw new RuntimeException('storage');return $v;
}
function pk_write(string $p,array $v):void{
 $raw=json_encode($v,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);if(strlen($raw)>4194304||is_link($p))throw new RuntimeException('storage');
 $tmp=@tempnam(dirname($p),'.peak-');if(!$tmp)throw new RuntimeException('storage');
 try{if(dirname($tmp)!==dirname($p)||!@chmod($tmp,0600)||@file_put_contents($tmp,$raw)!==strlen($raw)||!@rename($tmp,$p))throw new RuntimeException('storage');}finally{if(is_file($tmp))@unlink($tmp);}
}
function pk_text($v,int $limit):string{if(!is_string($v)||preg_match('/[<>\x00-\x1f]/u',$v)!==0||preg_match_all('/./us',$v)>$limit)out(['error'=>'invalid'],422);return trim($v);}
function pk_num($v):float{if(!(is_int($v)||is_float($v)||is_string($v))||!is_numeric($v)||!is_finite((float)$v))out(['error'=>'invalid'],422);return (float)$v;}
$method=$_SERVER['REQUEST_METHOD']??'';if(!in_array($method,['GET','POST'],true)){header('Allow: GET, POST');out(['error'=>'method'],405);}
if(in_array($_SERVER['HTTP_SEC_FETCH_SITE']??'',['cross-site','same-site'],true))out(['error'=>'origin'],403);
$origin=$_SERVER['HTTP_ORIGIN']??'';if($origin!==''&&!hash_equals('https://'.strtolower($_SERVER['HTTP_HOST']??''),strtolower($origin)))out(['error'=>'origin'],403);
$now=time();$ip=hash('sha256',($_SERVER['REMOTE_ADDR']??'').'ps');$ipk=hash('sha256',($_SERVER['REMOTE_ADDR']??'').'bf');$adm=false;$del=null;$row=null;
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
  if(!is_array($b)||!is_string($del)||!preg_match('/^[a-f0-9]{10}$/D',$del))out(['error'=>'invalid'],422);
 }
}else{
 if((int)($_SERVER['CONTENT_LENGTH']??0)>8192)out(['error'=>'large'],413);$raw=file_get_contents('php://input',false,null,0,8193);
 if(!is_string($raw)||strlen($raw)>8192)out(['error'=>'large'],413);$b=json_decode($raw,true,32);if(!is_array($b)||array_is_list($b))out(['error'=>'bad'],400);
 if(!empty($b['hp']))out(['ok'=>1]);
 $n=pk_text($b['name']??'',80);$la=pk_num($b['lat']??null);$lo=pk_num($b['lon']??null);$el=pk_num($b['elev']??0);
 if($n===''||$la< -90||$la>90||$lo< -180||$lo>180||$el<0||$el>9000)out(['error'=>'invalid'],422);
 $row=['id'=>bin2hex(random_bytes(5)),'t'=>$now,'ip'=>$ip,'name'=>$n,'lat'=>$la,'lon'=>$lo,'elev'=>$el,'region'=>pk_text($b['region']??'',120),'note'=>pk_text($b['note']??'',300)];
}
if(is_link($DATA)||(!is_dir($DATA)&&!@mkdir($DATA,0755,true)&&!is_dir($DATA)))out(['error'=>'disk'],507);
$lp=$DATA.'/.peak.lock';if(is_link($lp)||!($lock=@fopen($lp,'c')))out(['error'=>'disk'],507);@chmod($lp,0600);
$end=microtime(true)+2;$code=200;$answer=[];
try{
 while(!flock($lock,LOCK_EX|LOCK_NB)){if(microtime(true)>=$end){$code=503;break;}usleep(20000);}
 if($code===503){$answer=['error'=>'busy'];}
 elseif($manage){
  $L=pk_read($F,true);
  if($del!==null){$L=array_values(array_filter($L,static fn($x)=>$x['id']!==$del));pk_write($F,$L);$answer=['ok'=>1];}
  else{foreach($L as $item)foreach(['name','region','note','lat','lon','elev'] as $field)if(isset($item[$field])&&!is_scalar($item[$field]))throw new RuntimeException('storage');$answer=['list'=>array_map(static function($x){unset($x['ip']);return $x;},$L),'csrf'=>$token];}
 }else{
  $L=pk_read($F,true);$cnt=0;$total=0;foreach($L as $x)if($now-($x['t']??0)<3600){$total++;if(($x['ip']??'')===$ip)$cnt++;}
  if($cnt>=5||$total>=100){$code=429;$answer=['error'=>'rate'];}elseif(count($L)>=500){$code=507;$answer=['error'=>'full'];}else{$L[]=$row;pk_write($F,$L);$answer=['ok'=>1];}
 }
}catch(Throwable $e){error_log('MetStat peak: storage failed');$code=507;$answer=['error'=>'disk'];}finally{flock($lock,LOCK_UN);fclose($lock);}
out($answer,$code);
