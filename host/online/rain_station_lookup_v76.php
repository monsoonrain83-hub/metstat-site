<?php
declare(strict_types=1);
// MetStat v45 compatibility and error-response hardening (PHP 7.2+).
// Prevent PHP warnings/errors from turning JSON API replies into HTML.
@ini_set('display_errors', '0');
@ini_set('html_errors', '0');
@ini_set('log_errors', '1');
@ini_set('display_startup_errors', '0');
ob_start();
set_exception_handler(function (Throwable $error): void {
    error_log('[MetStat v45] Unhandled '.get_class($error).': '.$error->getMessage());
    if (ob_get_level() > 0) { ob_clean(); }
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
    }
    echo json_encode(['ok' => false, 'error' => 'server-error'], JSON_UNESCAPED_UNICODE);
    exit;
});
register_shutdown_function(function (): void {
    $last = error_get_last();
    if (!$last || !in_array($last['type'], [E_ERROR, E_PARSE, E_COMPILE_ERROR, E_CORE_ERROR], true)) { return; }
    error_log('[MetStat v45] Fatal: '.($last['message'] ?? 'unknown'));
    if (ob_get_level() > 0) { ob_clean(); }
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
    }
    echo json_encode(['ok' => false, 'error' => 'server-error'], JSON_UNESCAPED_UNICODE);
});
if (!function_exists('str_starts_with')) {
    function str_starts_with(string $haystack, string $needle): bool {
        return $needle === '' || strpos($haystack, $needle) === 0;
    }
}
if (!function_exists('str_contains')) {
    function str_contains(string $haystack, string $needle): bool {
        return $needle === '' || strpos($haystack, $needle) !== false;
    }
}

header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');
function out(int $http,array $d):void{if(ob_get_level()>0)ob_clean();http_response_code($http);echo json_encode($d,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
if(($_SERVER['REQUEST_METHOD']??'')!=='POST'){header('Allow: POST');out(405,['ok'=>false,'error'=>'post-only']);}
// Validate the request before opening either private database.
$bodyRaw=file_get_contents('php://input',false,null,0,26001);
if($bodyRaw===false)out(400,['ok'=>false,'error'=>'bad-json']);
if(strlen($bodyRaw)>26000)out(413,['ok'=>false,'error'=>'large-query']);
$body=json_decode($bodyRaw,true);
if(!is_array($body)||substr(ltrim($bodyRaw),0,1)!=='{')out(400,['ok'=>false,'error'=>'bad-json']);
$origin=$_SERVER['HTTP_ORIGIN']??'';
if($origin){$host=explode(':',$_SERVER['HTTP_HOST']??'')[0];if(strcasecmp((string)parse_url($origin,PHP_URL_HOST),$host)!==0)out(403,['ok'=>false,'error'=>'origin']);}
$isStatus=($body['action']??'')==='status';
$q=[];
if(!$isStatus){
 $q=$body['queries']??null;
 if(!is_array($q)||count($q)<1||count($q)>100||array_keys($q)!==range(0,count($q)-1))out(400,['ok'=>false,'error'=>'query-count']);
 $emergencyCount=0;
 foreach($q as $entry){
  if(!is_array($entry))out(400,['ok'=>false,'error'=>'invalid-query']);
  foreach(['name','province','county','stationId','reportScope'] as $k){if(isset($entry[$k])&&!is_string($entry[$k]))out(400,['ok'=>false,'error'=>'invalid-query']);}
  if(($entry['emergencyOnly']??false)===true)$emergencyCount++;
 }
 if($emergencyCount>4)out(400,['ok'=>false,'error'=>'too-many-emergency-queries']);
}
$dir=getenv('METSTAT_STATION_PRIVATE_DIR')?:dirname(__DIR__,2).'/metstat_station_private';
// A private catalog and geometry-matched index are both required.
$path=$dir.'/rainfall_catalog_v1.sqlite';
if(!is_readable($path)||!class_exists('PDO')||!in_array('sqlite',PDO::getAvailableDrivers(),true))out(503,['ok'=>false,'error'=>'unified-catalog-unavailable']);
$real=realpath($path);$docroot=$_SERVER['DOCUMENT_ROOT']??'';$web=$docroot!==''?realpath($docroot):false;
if($real===false||$web===false||!is_file($real)||is_link($path)||is_link($dir)||$real===$web||strpos($real,$web.DIRECTORY_SEPARATOR)===0)out(503,['ok'=>false,'error'=>'invalid-catalog-location']);
try{
 $catalog=new PDO('sqlite:'.$real,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
 $catalog->exec('PRAGMA query_only=ON; PRAGMA busy_timeout=1000');
 if($catalog->query("SELECT value FROM metadata WHERE key='schema'")->fetchColumn()!=='metstat-rainfall-unified-v1'||$catalog->query("SELECT value FROM metadata WHERE key='complete_inputs'")->fetchColumn()!=='yes')out(503,['ok'=>false,'error'=>'catalog-incomplete']);
}catch(PDOException $e){error_log('[MetStat V76] Catalog unavailable: '.get_class($e));out(503,['ok'=>false,'error'=>'unified-catalog-unavailable']);}

define('MS76_RESOLVER_INTERNAL',true);require_once __DIR__.'/rainfall_resolver_v76.php';
try{$idx=ms76_open_index($dir,$web);ms76_check_index($catalog,$idx);}catch(Throwable $e){out(503,['ok'=>false,'error'=>'resolver-index-unavailable']);}
if($isStatus)out(200,['ok'=>true,'version'=>'76-representative','ready'=>true,'private'=>true]);
// V69: separate quota only for an authenticated, unexpired administrator with CSRF.
function ms69_admin_quota_identity(): ?string {
 $token=$_COOKIE['ms_sess']??'';$csrf=$_SERVER['HTTP_X_CSRF']??'';
 if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)||!is_string($csrf)||!preg_match('/^[a-f0-9]{48}$/D',$csrf)||($_SERVER['HTTP_X_REQUESTED_WITH']??'')!=='MetStat')return null;
 $web=realpath($_SERVER['DOCUMENT_ROOT']??'');if($web===false)return null;
 $origin=$_SERVER['HTTP_ORIGIN']??'';$expected='https://'.strtolower($_SERVER['HTTP_HOST']??'');
 if(!is_string($origin)||!hash_equals($expected,strtolower($origin))||($_SERVER['HTTP_SEC_FETCH_SITE']??'')==='cross-site')return null;
 try{
  $private=dirname($web).'/metstat_private';$config=$private.'/auth_config.php';
  $cfg=is_file($config)?include $config:[];if(!is_array($cfg))return null;
  $path=realpath((!empty($cfg['db_dir'])?$cfg['db_dir']:$private).'/users.sqlite');
  if($path===false||strpos($path,$web.DIRECTORY_SEPARATOR)===0||!is_readable($path))return null;
  $db=new PDO('sqlite:'.$path,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);$db->exec('PRAGMA query_only=ON');$db->exec('PRAGMA busy_timeout=1000');
  $q=$db->prepare("SELECT u.id,s.csrf FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND u.role='admin'");$q->execute([hash('sha256',$token),time()]);$row=$q->fetch(PDO::FETCH_ASSOC);
  if(!$row||!hash_equals((string)$row['csrf'],$csrf))return null;return (string)$row['id'];
 }catch(Throwable $e){return null;}
}
function ms69_quota(array $used,int $now,int $cost,bool $admin):array {
 // Authenticated administrators have no daily or minute lookup quota.
 if($admin)return ['ok'=>true,'state'=>$used];
 $day=gmdate('Y-m-d',$now);$minute=intdiv($now,60);
 $n=($used['date']??'')===$day?max(0,(int)($used['n']??0)):0;
 $m=($used['minute']??-1)===$minute?max(0,(int)($used['minute_n']??0)):0;
 if($n+$cost>1200)return ['ok'=>false,'error'=>'daily-limit','retry'=>86400-($now%86400)];
 return ['ok'=>true,'state'=>['date'=>$day,'n'=>$n+$cost,'minute'=>$minute,'minute_n'=>$m+$cost]];
}
$adminId=ms69_admin_quota_identity();
// V72: only a server-verified administrator bypasses the rate-limit storage.
// Invalid/expired sessions or a missing CSRF remain subject to the public quota.
if($adminId===null){
$rateloc=$dir.'/ratelimit';if(!is_dir($rateloc))@mkdir($rateloc,0700,true);
$bucket=hash('sha256',$_SERVER['REMOTE_ADDR']??'unknown');
$fname=$rateloc.'/'.$bucket.'.json';$fp=@fopen($fname,'c+');if(!$fp)out(503,['ok'=>false,'error'=>'ratelimit-unavailable']);
if(!flock($fp,LOCK_EX)){fclose($fp);out(503,['ok'=>false,'error'=>'ratelimit-unavailable']);}
$used=json_decode(stream_get_contents($fp)?:'{}',true);$quota=ms69_quota(is_array($used)?$used:[],time(),count($q),false);
if(!$quota['ok']){flock($fp,LOCK_UN);fclose($fp);header('Retry-After: '.$quota['retry']);out(429,$quota);}
$encoded=json_encode($quota['state']);$ok=ftruncate($fp,0)&&rewind($fp)&&fwrite($fp,$encoded)===strlen($encoded)&&fflush($fp);flock($fp,LOCK_UN);fclose($fp);if(!$ok)out(503,['ok'=>false,'error'=>'ratelimit-unavailable']);
}

try{$hasEdits=ms76_has_edits($catalog);$results=[];foreach($q as $req){$results[]=ms76_resolve($catalog,$idx,$req,$hasEdits);}}catch(PDOException $e){error_log('[MetStat V76] Lookup unavailable: '.get_class($e));out(503,['ok'=>false,'error'=>'lookup-unavailable']);}
out(200,['ok'=>true,'version'=>'76-representative','results'=>$results]);
