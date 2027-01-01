<?php

/* =====================================================================
 * MetStat — دریافت نقشه‌های مدل‌های عددی از nwp_maps.py (GitHub Actions)
 *   POST nwp_upload.php?a=begin&key=…  (JSON: model, run, name, label, params)  → شروع اجرای جدید یک مدل؛
 *        دو اجرای آخر هر مدل نگه داشته می‌شود (اجرای جاری + اجرای قبلی)؛ اجراهای قدیمی‌تر همین حالا پاک می‌شوند. فهرست فایل‌های موجود برگردانده می‌شود.
 *   POST nwp_upload.php?a=put&key=…    (multipart: model, run, file, meta, png)   → ذخیرهٔ یک نقشه
 *   POST nwp_upload.php?a=sync&key=…   (JSON: model, run)                          → بازسازی فهرست کلی
 *   POST nwp_upload.php?a=end&key=…    (JSON: model, run)                          → پایان اجرا
 *   r58 (ادغام همهٔ شاخه‌ها): eu + grid + geo + cmip + gpccput + sfput + rrput + فهرست فشردهٔ webp
 *   POST nwp_upload.php?a=cmipput / gridput / gridend  (r65: CMIP6 JSON؛ بستهٔ شبکهٔ ECMWF)
 *   POST nwp_upload.php?a=clim&key=…                                               → فایل اقلیم (فقط برای اسکریپت، با کلید)
 *   r102o: کلید ترجیحاً در بدنهٔ POST (key) یا هدر X-Upload-Key؛ ?key= فقط برای سازگاری با اسکریپت‌های قدیمی (در لاگ سرور ثبت می‌شود). قفل index.json افزوده شد.
 *   r102j: POST nwp_upload.php?a=onsetput&key=… (multipart: name, f) → data/onset/ (آغاز/پایان فصل CHIRPS)
 *   POST nwp_upload.php?a=idxput&key=… (multipart: id, per, meta, png[, ser])      → نمودار شاخص اقلیمی (تصویر + سری عددی کوچک اختیاری <id>.json)
 *   POST nwp_upload.php?a=idxend&key=…                                             → پایان به‌روزرسانی شاخص‌ها
 * کلید: همان "upload_key" در mx_config.json.
 * پوشه‌ها: data/nwp/<model>/<run>/<region>/<param>_<valid>.png ؛ فهرست کلی: data/manifest.json
 * ===================================================================== */
declare(strict_types=1);
/* r119: خطای مرگبار PHP (حافظه/زمان/…) دیگر «HTTP 500 بی‌پاسخ» نمی‌شود: در data/fetch.log و data/nwp_lasterr.json ثبت می‌شود و بدنهٔ JSON برمی‌گردد */
@ini_set('memory_limit', '512M'); @ini_set('display_errors', '0'); @set_time_limit(110);
register_shutdown_function(function () {
    $e=error_get_last(); if (!$e || !in_array($e['type'],[E_ERROR,E_PARSE,E_CORE_ERROR,E_COMPILE_ERROR,E_USER_ERROR,E_RECOVERABLE_ERROR],true)) return;
    error_log('[MetStat NWP] fatal at '.basename((string)$e['file']).':'.$e['line']);
    if (!empty($GLOBALS['ms14_authorized']) && is_dir(__DIR__.'/data') && !is_link(__DIR__.'/data') && !is_link(__DIR__.'/data/nwp_lasterr.json')) {
        $d=__DIR__.'/data'; $t=$d.'/.ms14-fatal-'.getmypid().'.tmp';
        $h=@fopen($t,'xb'); if ($h) { $msg=json_encode(['t'=>gmdate('c'),'a'=>$GLOBALS['a'],'m'=>'fatal @'.basename((string)$e['file']).':'.$e['line'],'mem'=>memory_get_peak_usage(true)]); $ok=@fwrite($h,$msg)===strlen($msg); fclose($h); if (!$ok||!@rename($t,$d.'/nwp_lasterr.json')) @unlink($t); }
    }
    if (!headers_sent()) { http_response_code(500); header('Content-Type: application/json; charset=utf-8'); echo '{"error":"fatal"}'; }
});
date_default_timezone_set('UTC');
@ini_set('display_errors','0'); header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
$DIR = __DIR__; $DATA = "$DIR/data"; $NWP = "$DATA/nwp";
function jout($v, int $c = 200): void { http_response_code($c); header('Content-Type: application/json; charset=utf-8'); echo json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
/* Phase 14A: bounded ingress and atomic publication; no external dependency. */
function ms14_path(string $path): void {
    global $DIR;
    if (!str_starts_with($path, $DIR.'/')) jout(['error'=>'unsafe path'],409);
    $cur=$DIR;
    foreach (explode('/',substr($path,strlen($DIR)+1)) as $part) {
        if ($part==='' || $part==='.' || $part==='..' || str_contains($part,"\0")) jout(['error'=>'unsafe path'],409);
        $cur.='/'.$part;
        if (is_link($cur)) jout(['error'=>'unsafe path'],409);
    }
}
function ms14_dir(string $path): void {
    ms14_path($path);
    if (!is_dir($path) && !@mkdir($path,0755,true) && !is_dir($path)) jout(['error'=>'disk'],507);
}
function ms14_read(string $path,int $limit,int $code=400): string {
    $h=@fopen($path,'rb'); if ($h===false) jout(['error'=>'read'], $code);
    $b=stream_get_contents($h,$limit+1); fclose($h);
    if ($b===false) jout(['error'=>'read'],$code);
    if (strlen($b)>$limit) jout(['error'=>'too big'],$code===400?413:$code);
    return $b;
}
function ms14_json_body(int $limit=64*1048576): array {
    $b=ms14_read('php://input',$limit);
    if ($b==='') return [];
    $j=json_decode($b,true,128);
    if (!is_array($j) || !str_starts_with(ltrim($b),'{')) jout(['error'=>'bad json'],400);
    return $j;
}
function ms14_upload(string $key,int $limit,?int $index=null): string {
    $f=$_FILES[$key]??null;
    if (!is_array($f)) jout(['error'=>'no file'],400);
    $t=$f['tmp_name']??null; $e=$f['error']??null;
    if ($index!==null) { $t=is_array($t)?($t[$index]??null):null; $e=is_array($e)?($e[$index]??null):null; }
    if ($e===UPLOAD_ERR_INI_SIZE || $e===UPLOAD_ERR_FORM_SIZE) jout(['error'=>'too big'],413);
    if ($e!==UPLOAD_ERR_OK || !is_string($t) || !is_uploaded_file($t)) jout(['error'=>'no file'],400);
    return ms14_read($t,$limit);
}
function ms14_image(string $b,bool $webp=false): bool {
    $len=strlen($b); if ($len>16*1048576) return false;
    $i=@getimagesizefromstring($b);
    if (!$i || $i[0]<1 || $i[1]<1 || $i[0]>12000 || $i[1]>12000 || $i[0]*$i[1]>40000000) return false;
    if ($webp) return $i[2]===IMAGETYPE_WEBP && $len>=30 && substr($b,0,4)==='RIFF' && substr($b,8,4)==='WEBP' && unpack('V',substr($b,4,4))[1]===$len-8;
    if ($i[2]!==IMAGETYPE_PNG || substr($b,0,8)!=="\x89PNG\r\n\x1a\n") return false;
    // Structural chunk and CRC verification, not pixel decoding.
    $off=8; $idat=false; $chunks=0;
    while ($off+12<=$len && ++$chunks<=100000) {
        $n=unpack('N',substr($b,$off,4))[1]; $type=substr($b,$off+4,4);
        if ($n>$len-$off-12 || !preg_match('/^[A-Za-z]{4}$/D',$type)) return false;
        if ($chunks===1 && ($type!=='IHDR'||$n!==13)) return false;
        if ($chunks>1 && $type==='IHDR') return false;
        if (!hash_equals(hash('crc32b',substr($b,$off+4,$n+4),true),substr($b,$off+8+$n,4))) return false;
        $off+=12+$n;
        if ($type==='IDAT') $idat=true;
        if ($type==='IEND') return $n===0 && $idat && $off===$len;
    }
    return false;
}
function jload(string $f,$d) {
    ms14_path($f); if (!file_exists($f)) return $d;
    if (!is_file($f)) jout(['error'=>'state read'],500);
    $b=ms14_read($f,basename($f)==='mx_config.json'?262144:64*1048576,500);
    $j=json_decode($b,true,128);
    if (!is_array($j)) jout(['error'=>'invalid state'],500);
    return $j;
}
function wsafe(string $dst,string $data): bool {
    ms14_path($dst); ms14_path(dirname($dst));
    if (!is_dir(dirname($dst))) return false;
    $t=dirname($dst).'/.ms14-'.bin2hex(random_bytes(16)).'.tmp';
    $h=@fopen($t,'xb'); if ($h===false) return false;
    $n=@fwrite($h,$data); $ok=$n===strlen($data) && @fflush($h); fclose($h);
    if (!$ok || !@rename($t,$dst)) { @unlink($t); return false; }
    return true;
}
function jsave(string $f,$v): void {
    $s=json_encode($v,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
    if ($s===false) jout(['error'=>'json encoding'],500);
    if (!wsafe($f,$s)) jout(['error'=>'disk'],507);
}
function rrmdir(string $d): void {
    ms14_path($d); if (!is_dir($d)) return;
    foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($d,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST) as $f) {
        $p=$f->getPathname();
        if ($f->isLink() || !$f->isDir()) @unlink($p); else @rmdir($p);
    }
    @rmdir($d);
}
function ms14_lock(string $path,int $seconds=20) {
    ms14_path($path); $h=@fopen($path,'c'); if (!$h) jout(['error'=>'lock unavailable','retry'=>1],503);
    $end=microtime(true)+$seconds;
    do { $blocked=0; if (@flock($h,LOCK_EX|LOCK_NB,$blocked)) return $h; if (!$blocked) break; usleep(100000); } while(microtime(true)<$end);
    fclose($h); jout(['error'=>'busy','retry'=>1],503);
}
function ms14_substr(string $s,int $start,int $limit): string {
    if (function_exists('mb_substr')) return mb_substr($s,$start,$limit,'UTF-8');
    if ($start!==0) throw new LogicException('unsupported offset');
    return preg_match('/^.{0,'.$limit.'}/us',$s,$m)?$m[0]:'';
}
function ms14_run($s): bool {
    if (!is_string($s) || !preg_match('~^20\d{8}$~D',$s)) return false;
    $d=DateTimeImmutable::createFromFormat('!YmdH',$s,new DateTimeZone('UTC'));
    return $d!==false && $d->format('YmdH')===$s;
}
function logl(string $s): void { global $DATA; ms14_path("$DATA/fetch.log"); @file_put_contents("$DATA/fetch.log", gmdate('Y-m-d H:i:s') . " [nwp] $s\n", FILE_APPEND); }

if (($_SERVER['REQUEST_METHOD']??'')!=='POST') { header('Allow: POST'); jout(['error'=>'POST only'],405); }
$a=$_GET['a']??'';
$worldRoute=defined('METSTAT_WORLD_RELEASE_ROUTE') && METSTAT_WORLD_RELEASE_ROUTE===true;
if ($a==='worldreviewedfull' && !$worldRoute) jout(['error'=>'bad action'],400);
if ($worldRoute && !in_array($a,['ping','worldrelease','worldreviewedfull'],true)) jout(['error'=>'bad action'],400);
if ($worldRoute || $a==='worldrelease' || $a==='gemSnowStatus' || $a==='gemSnowCommit' || $a==='terrainStatus' || $a==='terrainCommit') {
    if (isset($_GET['key']) || isset($_POST['key']) || !isset($_SERVER['HTTP_X_UPLOAD_KEY'])) jout(['error'=>'release requires header authentication'],403);
}
$C=jload("$DIR/mx_config.json",null); if (!$C) jout(['error'=>'config'],500);
$KEY=$C['upload_key']??null; $given=$_SERVER['HTTP_X_UPLOAD_KEY'] ?? $_POST['key'] ?? $_GET['key'] ?? '';
if (!is_string($KEY)||$KEY===''||$KEY==='CHANGE-ME'||!is_string($given)||!hash_equals($KEY,$given)) jout(['error'=>'forbidden'],403);
if (!is_string($a)||!in_array($a,['ping','diag','clim','cmipput','sndput','geoput','gpccput','onsetput','idxput','idxend','gridput','gridend','sfput','rrput','rrend','begin','put','putm','sync','end','worldput','worldsync','worldbatch','worldrelease','worldreviewedfull','gemSnowStatus','gemSnowCommit','terrainStatus','terrainCommit'],true)) jout(['error'=>'bad action'],400);
foreach ([$_GET,$_POST] as $fields) foreach ($fields as $value) if (!is_string($value)) jout(['error'=>'bad field'],400);

$GLOBALS['ms14_authorized']=true;
// Phase44: the former worldbatch-v1 accepted uncorrected T2m only.
// Keep a clear authenticated rejection for old clients, never write raw maps.
if ($a === 'worldbatch') jout(['error'=>'worldbatch-v1 retired: elevation-corrected publisher required'],409);
/* r114: توان و محدودیت‌های هاست برای آپلود دسته‌ای (چند نقشه در یک درخواست؛ بدون نیاز به افزونهٔ zip) */
function ini_bytes(string $k): int { $v = trim((string)ini_get($k)); if ($v === '') return 0; $n = (int)$v; $u = strtolower(substr($v, -1)); return $u === 'g' ? $n << 30 : ($u === 'm' ? $n << 20 : ($u === 'k' ? $n << 10 : $n)); }
function caps(): array { return ['caps' => ['putm', 'worldput-v1', 'worldsync-v1', 'world-retained-run-v1', 'gem-snow-atomic-v1','terrain-me-t2m-atomic-v1'], 'lim' => ['files' => (int)ini_get('max_file_uploads'), 'post' => ini_bytes('post_max_size'), 'up' => ini_bytes('upload_max_filesize'), 'time' => (int)ini_get('max_execution_time')]]; }
/* P0-01: shared-host diagnostics and bounded lock failure handling. */
function ms_p0_free_probe(string $dir): array {
    // Both names are native PHP aliases of the same filesystem-space function.
    // Do not estimate or bypass the existing reserve if both calls are unavailable.
    $available=[]; $method=null; $mb=null;
    foreach (['disk_free_space','diskfreespace'] as $fn) {
        if (!function_exists($fn)) continue;
        $available[]=$fn;
        if ($method!==null) continue;
        try { $bytes=@$fn($dir); } catch (Throwable $e) { $bytes=false; }
        if ((!is_int($bytes)&&!is_float($bytes))||!is_finite((float)$bytes)||$bytes<0) continue;
        $value=floor($bytes/1048576);
        if ($value>PHP_INT_MAX) continue;
        $mb=(int)$value; $method=$fn;
    }
    return ['mb'=>$mb,'method'=>$method,'available'=>$available];
}
function ms_p0_free_mb(string $dir): ?int {
    return ms_p0_free_probe($dir)['mb'];
}
function ms_p0_lock(string $path, bool $required = true) {
    ms14_path($path); $h = @fopen($path, 'c');
    if ($h === false) {
        if ($required) jout(['error' => 'lock unavailable', 'retry' => 1], 503);
        return null;
    }
    $attempts = $required ? 41 : 1;
    for ($i = 0; $i < $attempts; $i++) {
        $wouldBlock = 0;
        if (@flock($h, LOCK_EX | LOCK_NB, $wouldBlock)) return $h;
        if (!$wouldBlock || $i + 1 === $attempts) break;
        usleep(500000);
    }
    fclose($h);
    if ($required) jout(['error' => 'busy', 'retry' => 1], 503);
    return null;
}
if ($worldRoute || $a==='worldrelease') { define('METSTAT_WORLD_POLICY_INTERNAL',true); require_once __DIR__.'/nwp_world_policy.php'; }
if ($worldRoute && $a==='ping') jout(['ok'=>true,'caps'=>array_merge(['worldrelease-v2','worldreviewedfull-v1'],function_exists('openssl_verify')&&(function_exists('curl_init')||filter_var(ini_get('allow_url_fopen'),FILTER_VALIDATE_BOOLEAN))?['worldrelease-oidc-v1']:[]),'legacy_baseline_verified'=>true,'release_requires_approval'=>true,'catalog_engine'=>'shared-nwp-v1']);
if ($a==='worldrelease' || $a==='worldreviewedfull') ms_world_release($a==='worldreviewedfull');
if ($a === 'ping') jout(['ok' => true, 'v' => 'r119', 'patch' => 'P0-01'] + caps());
if ($a === 'diag') {                       // r119: تشخیص هاست (با کلید): حافظه، فضای دیسک، آخرین خطای مرگبار، ۱۵ خط آخر لاگ
    $tail = []; $lf = "$DATA/fetch.log"; ms14_path($lf);
    if (is_file($lf) && ($fh = @fopen($lf, 'rb')) !== false) {
        $stat = fstat($fh);
        if (is_array($stat) && fseek($fh, max(0, (int)$stat['size'] - 4000)) === 0) {
            $tail = array_slice(explode("\n", trim((string)stream_get_contents($fh, 4000))), -15);
        }
        fclose($fh);
    }
    $free=ms_p0_free_probe($DIR);
    jout(['ok' => true, 'v' => 'r119', 'php' => PHP_VERSION, 'mem' => ini_get('memory_limit'), 'free_mb' => $free['mb'], 'free_check' => ['method'=>$free['method'],'available'=>$free['available']], 'patch' => 'P0-01', 'last_err' => jload("$DATA/nwp_lasterr.json", null), 'tail' => $tail] + caps());
}

if ($a === 'clim') {                       // اقلیم ایستگاهی شبکه‌بندی‌شده (برای انومالی دما)؛ در پوشهٔ عمومی نیست
    $f = "$DIR/clim_tmean.npz"; ms14_path($f); if (!is_file($f)) jout(['error' => 'no clim'], 404);
    header('Content-Type: application/octet-stream'); readfile($f); exit;
}
ms14_dir($DATA); ms14_dir($NWP);
if ($a === 'cmipput') {                    // r55: دادهٔ پیش‌نگری CMIP6 (JSON فشرده ≤ ۱۲ مگابایت) ← data/cmip6/<name>.json
    $CD = "$DATA/cmip6"; ms14_dir($CD); $nm = (string)($_POST['name'] ?? '');
    if (!preg_match('~^cmip6_[a-z0-9_]{2,24}\.json$~D', $nm)) jout(['error' => 'name'], 400);
    $b = ms14_upload('f',12*1048576); $j = json_decode($b, true);
    if (!is_array($j) || ($j['v'] ?? 0) !== 1 || !isset($j['models'], $j['tas'], $j['pr'])) jout(['error' => 'not cmip6 json'], 400);
    if (!wsafe("$CD/$nm", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true, 'bytes' => strlen($b)]);
}
if ($a === 'sndput') {                     // r130: سونداژهای مشاهده‌ایِ وایومینگ (JSON واحد از wyoming_fetch.py) ← data/soundings/{index.json,<id>_<YYYYMMDDHH>.txt}
    $j = ms14_json_body();
    if (!is_array($j) || !isset($j['stations']) || !is_array($j['stations']) || count($j['stations']) > 60) jout(['error' => 'bad json'], 400);
    $SD = "$DATA/soundings"; ms14_dir($SD); $auxlock=ms14_lock("$SD/.lock"); $keep = []; $idx = ['v' => 1, 'generated' => ms14_substr((string)($j['generated'] ?? gmdate('Y-m-d H:i')), 0, 32), 'stations' => []];
    foreach ($j['stations'] as $st) {
        if (!is_array($st) || !preg_match('~^\d{5}$~D', (string)($st['id'] ?? '')) || !is_array($st['runs'] ?? null)) continue;
        $e = ['id' => (string)$st['id'], 'fa' => ms14_substr((string)($st['fa'] ?? $st['id']), 0, 40), 'en' => ms14_substr((string)($st['en'] ?? $st['id']), 0, 40), 'runs' => []];
        foreach (array_slice($st['runs'], 0, 8) as $r) {
            $f = (string)($r['f'] ?? ''); $tx = (string)($r['txt'] ?? '');
            if (!preg_match('~^\d{5}_20\d{8}\.txt$~D', $f) || strlen($tx) < 200 || strlen($tx) > 40000) continue;
            if (!wsafe("$SD/$f", $tx)) jout(['error' => 'disk'], 507); $keep[$f] = 1; $e['runs'][] = ['t' => ms14_substr((string)($r['t'] ?? ''), 0, 20), 'f' => $f];
        }
        if ($e['runs']) $idx['stations'][] = $e;
    }
    if (!$idx['stations']) jout(['error'=>'no valid stations'],400);
    jsave("$SD/index.json",$idx);
    foreach (glob("$SD/*.txt") ?: [] as $f) if (!isset($keep[basename($f)])) @unlink($f);
    jout(['ok' => true, 'stations' => count($idx['stations'])]);
}
if ($a === 'geoput') {                     // r65: لایهٔ جغرافیایی (geo.json از geo_layers.py) ← data/geo.json
    $b = ms14_upload('f',40*1048576); $j = json_decode($b, true);
    if (!is_array($j) || ($j['v'] ?? 0) !== 1 || !isset($j['places'])) jout(['error' => 'not geo json'], 400);
    ms14_dir($DATA); if (!wsafe("$DATA/geo.json", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true, 'bytes' => strlen($b)]);
}
if ($a === 'gpccput') {                    // r101: بارش شبکه‌ای GPCC (برش منطقه‌ای) ← data/gpcc/gpcc_<region>.(json|bin)؛ سقف ۴۰ مگابایت هر فایل و ۶۰ مگابایت کل
    $GD = "$DATA/gpcc"; ms14_dir($GD); $auxlock=ms14_lock("$GD/.lock"); $nm = (string)($_POST['name'] ?? '');
    if (!preg_match('~^gpcc_[a-z0-9_]{2,16}\.(json|bin)$~D', $nm)) jout(['error' => 'name'], 400);
    $b=ms14_upload('f',40*1048576); $sz=strlen($b);
    $tot = 0; foreach (glob("$GD/gpcc_*") ?: [] as $q) { if (basename($q) !== $nm) $tot += filesize($q); } if ($tot + $sz > 60 * 1024 * 1024) jout(['error' => 'quota 60MB'], 400);
    if (substr($nm, -5) === '.json') { $j = json_decode($b, true); if (!is_array($j) || ($j['v'] ?? 0) !== 1 || !isset($j['nlat'], $j['nlon'], $j['nt'], $j['t0'])) jout(['error' => 'not gpcc json'], 400); }
    else { if (substr($b, 0, 2) !== "\x1f\x8b") jout(['error' => 'not gzip'], 400); }
    if (!wsafe("$GD/$nm", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true, 'bytes' => strlen($b)]);
}
if ($a === 'onsetput') {                   // r102j: آغاز/پایان فصل بارش از CHIRPS روزانه ← data/onset/onset_<region>.(json|bin)؛ سقف ۲۰ مگابایت هر فایل و ۴۰ مگابایت کل
    $OD = "$DATA/onset"; ms14_dir($OD); $auxlock=ms14_lock("$OD/.lock"); $nm = (string)($_POST['name'] ?? '');
    if (!preg_match('~^onset_[a-z0-9_]{2,16}\.(json|bin)$~D', $nm)) jout(['error' => 'name'], 400);
    $b=ms14_upload('f',20*1048576); $sz=strlen($b);
    $tot = 0; foreach (glob("$OD/onset_*") ?: [] as $q) { if (basename($q) !== $nm) $tot += filesize($q); } if ($tot + $sz > 40 * 1024 * 1024) jout(['error' => 'quota 40MB'], 400);
    if (substr($nm, -5) === '.json') { $j = json_decode($b, true); if (!is_array($j) || ($j['v'] ?? 0) !== 1 || !isset($j['nlat'], $j['nlon'], $j['y0'], $j['ny'], $j['methods'])) jout(['error' => 'not onset json'], 400); }
    else { if (substr($b, 0, 2) !== "\x1f\x8b") jout(['error' => 'not gzip'], 400); }
    if (!wsafe("$OD/$nm", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true, 'bytes' => strlen($b)]);
}
if ($a === 'idxput' || $a === 'idxend') {      // نمودار شاخص‌های اقلیمی (تصویر)؛ بدون وابستگی به مدل/اجرا
    $ID = "$DATA/idx"; ms14_dir($ID); $F = "$ID/index.json";
    $ilk = ms_p0_lock("$ID/.lock");        // r102o: خواندن→تغییر→نوشتن index.json هم‌زمان با اجرای چند workflow امن شود
    $X = jload($F, ['items' => [], 'updated' => null]);
    if ($a === 'idxend') { $X['updated'] = gmdate('c'); jsave($F, $X); jout(['ok' => true]); }
    $iid = (string)($_POST['id'] ?? ''); $per = (string)($_POST['per'] ?? '');
    if (!preg_match('~^[a-z0-9_]{2,24}$~D', $iid) || !preg_match('~^[a-z0-9]{2,8}$~D', $per)) jout(['error' => 'id'], 400);
    $b = ms14_upload('png',16*1048576);
    if (strlen($b) < 1000 || !ms14_image($b)) jout(['error' => 'not png'], 400);
    $m=json_decode($_POST['meta']??'{}',true); if (!is_array($m)) jout(['error'=>'metadata'],400);
    if (!wsafe("$ID/{$iid}_{$per}.png", $b)) jout(['error' => 'disk'], 507);
    $e = $X['items'][$iid] ?? ['per' => []];
    foreach (['fa', 'en', 'grp', 'src', 'last', 'upd', 'unit', 'kind', 'note', 'mdl', 'since'] as $k) if (isset($m[$k])) $e[$k] = ms14_substr((string)$m[$k], 0, 300);
    foreach (['val', 'prev'] as $k) if (isset($m[$k]) && is_numeric($m[$k])) $e[$k] = round((float)$m[$k], 3);
    if (isset($m['fc']) && is_array($m['fc'])) {                // چند نقطهٔ پیش‌بینی (خلاصه)؛ فقط کلیدهای مجاز
        $fc = []; foreach (array_slice($m['fc'], 0, 12) as $f) { if (!is_array($f)) continue; $o = ['l' => ms14_substr((string)($f['l'] ?? ''), 0, 40)];
            foreach (['v', 'lo', 'hi', 'pp', 'pn'] as $q) if (isset($f[$q]) && is_numeric($f[$q])) $o[$q] = round((float)$f[$q], 3); $fc[] = $o; }
        $e['fc'] = $fc;
    }
    /* r54: سری عددی کوچک برای نمودار تعاملی سایت (<id>.json) */
    if (is_string($_FILES['ser']['tmp_name']??null) && ($_FILES['ser']['error']??null)===UPLOAD_ERR_OK && is_uploaded_file($_FILES['ser']['tmp_name']) && filesize($_FILES['ser']['tmp_name']) < 400000) {
        $sj = ms14_upload('ser',399999); $sd = json_decode($sj, true);
        if (is_array($sd) && isset($sd['kind'])) { if (!wsafe("$ID/{$iid}.json", $sj)) jout(['error' => 'disk'], 507); $e['ser'] = 1; }
    }
    $e['per'][$per] = (string)($m['perfa'] ?? $per); $X['items'][$iid] = $e; jsave($F, $X); jout(['ok' => true]);
}
if ($a === 'gridput' || $a === 'gridend') {   // بستهٔ شبکه‌ای (باینری int16+zlib) برای سینرژی/جبهه؛ data/grid/<model>/<run>/ — فقط دو اجرای آخر نگه داشته می‌شود
    $GD = "$DATA/grid"; ms14_dir($GD); $auxlock=ms14_lock("$GD/.lock");
    if ($a === 'gridput') {
        $gm = (string)($_POST['model'] ?? ''); $gr = (string)($_POST['run'] ?? ''); $gf = (string)($_POST['file'] ?? '');
        if (!preg_match('~^[a-z]{2,10}$~D', $gm) || !ms14_run($gr) || !preg_match('~^[a-z]{2,10}_\d{10}_\d{3}\.bin$~D', $gf)) jout(['error' => 'name'], 400);
            $b = ms14_upload('bin',64*1048576); if (strlen($b) < 1000 || substr($b, 0, 4) !== 'MSG1') jout(['error' => 'not grid'], 400);
        $dd = "$GD/$gm/$gr"; ms14_dir($dd); if (!wsafe("$dd/$gf", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true]);
    }
    $j = ms14_json_body(); $gm = (string)($j['model'] ?? ''); $gr = (string)($j['run'] ?? '');
    if (!preg_match('~^[a-z]{2,10}$~D', $gm) || !ms14_run($gr)) jout(['error' => 'run'], 400);
    jsave("$GD/$gm/$gr/manifest.json", $j); jsave("$GD/$gm/latest.json", ['run' => $gr, 'updated' => gmdate('c')]);
    $runs = array_filter(glob("$GD/$gm/20*", GLOB_ONLYDIR) ?: [],fn($d)=>ms14_run(basename($d))&&!is_link($d)); sort($runs); while (count($runs) > 2) rrmdir(array_shift($runs));
    jout(['ok' => true]);
}
if ($a === 'sfput') {                       // r86: فایل‌های JSON سطحی/ERA5 (sfc.yml) → data/sfc/ ؛ بدنهٔ خام (محدودیت upload_max_filesize ندارد)
    $n = (string)($_GET['name'] ?? '');
    if (!preg_match('~^[a-z0-9_]{1,40}\.json$~D', $n)) jout(['error' => 'name'], 400);
    $b = ms14_read('php://input',64*1048576);
    if (strlen($b) < 10 || json_decode($b, true) === null) jout(['error' => 'not json'], 400);
    $SD = "$DATA/sfc"; ms14_dir($SD); if (!wsafe("$SD/$n", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true, 'bytes' => strlen($b)]);
}
if ($a === 'rrput' || $a === 'rrend') {        // r85: بارش ماهواره‌ای NOAA RRQPE (فریم‌های PNG و manifest.json) → data/rrqpe/
    $RD = "$DATA/rrqpe"; ms14_dir($RD); $auxlock=ms14_lock("$RD/.lock");
    if ($a === 'rrend') {      // JSON: verify every listed frame, publish, then prune safely.
        $m = ms14_json_body();
        if (!is_array($m['frames']??null) || !array_is_list($m['frames']) || !$m['frames']) jout(['error' => 'manifest'], 400);
        $frameName = '~^(rr|nc)_\d{12}\.png$~D';
        $now = time(); $keep = []; $lastObservation = null;
        foreach ($m['frames'] as $f) {
            $n = is_array($f) ? ($f['file']??null) : null;
            if (!is_string($n) || !preg_match($frameName, $n) || isset($keep[$n])) jout(['error'=>'manifest frame'],400);
            $keep[$n] = true;
            if (str_starts_with($n, 'rr_') && ($lastObservation === null || strcmp($n,$lastObservation) > 0)) $lastObservation = $n;
            $path = "$RD/$n";
            if (!is_file($path) || is_link($path)) jout(['error'=>'rr frames unavailable'],409);
            $mtime = @filemtime($path);
            if ($mtime === false || $mtime < $now - 86400 || @filesize($path) < 100
                || @file_get_contents($path,false,null,0,8) !== "\x89PNG\r\n\x1a\n") jout(['error'=>'rr frames unavailable'],409);
        }
        if ($lastObservation === null) jout(['error'=>'rr observation required'],409);
        $manifest = "$RD/manifest.json";
        ms14_path($manifest);
        $before = file_exists($manifest) ? @file_get_contents($manifest,false,null,0,262145) : null;
        $previous = is_string($before) && strlen($before)<=262144 ? json_decode($before,true,32) : null;
        $preserve = $keep; $previousLast = null;
        if (is_array($previous['frames']??null)) foreach ($previous['frames'] as $f) {
            $n = is_array($f) ? ($f['file']??null) : null;
            if (!is_string($n) || !preg_match($frameName,$n)) continue;
            $preserve[$n] = true;
            if (str_starts_with($n, 'rr_') && ($previousLast === null || strcmp($n,$previousLast) > 0)) $previousLast = $n;
        }
        // Compare observations (not forecast horizons or producer's updated timestamp)
        // while still holding the same lock that serializes manifest replacement.
        if ($previousLast !== null) {
            $order = strcmp($lastObservation,$previousLast);
            if ($order < 0) jout(['error'=>'rr older observation'],409);
            if ($order === 0) {
                if ($previous['frames'] === $m['frames']) jout(['ok'=>true,'n'=>count($keep),'unchanged'=>true]);
                jout(['error'=>'rr same observation different manifest'],409);
            }
        }
        // Commit first under the RRQPE lock; a failed write must never prune files.
        jsave($manifest, $m);
        // Prior readers retain their listed files. Leave unreferenced uploads a one-hour grace.
        // If the previous list is unreadable, skip cleanup for this commit.
        if ($before === null || is_array($previous['frames']??null)) foreach (glob("$RD/*.png") ?: [] as $f) {
            $n = basename($f);
            if (isset($preserve[$n]) || !preg_match($frameName,$n) || is_link($f) || !is_file($f)) continue;
            $mtime = @filemtime($f);
            if ($mtime !== false && $mtime < $now - 3600) @unlink($f);
        }
        jout(['ok' => true, 'n' => count($keep)]);
    }
    $n = (string)($_POST['file'] ?? '');
    if (!preg_match('~^(rr|nc)_\d{12}\.png$~D', $n)) jout(['error' => 'name'], 400);
    $b = ms14_upload('png',16*1048576);
    if (strlen($b) < 100 || !ms14_image($b)) jout(['error' => 'not png'], 400);
    if (!wsafe("$RD/$n", $b)) jout(['error' => 'disk'], 507); jout(['ok' => true]);
}
$body = ($a === 'put' || $a === 'putm' || $a === 'worldput' || $a === 'gemSnowCommit' || $a === 'terrainCommit') ? $_POST : (ms14_json_body());
$gemSnowRoute = $a === 'gemSnowStatus' || $a === 'gemSnowCommit';
$terrainRoute=$a==='terrainStatus'||$a==='terrainCommit';
$model = (string)($body['model'] ?? ''); $run = (string)($body['run'] ?? '');
if (!preg_match('~^[a-z][a-z0-9]{1,9}$~D', $model)) jout(['error' => 'model'], 400);
if (!ms14_run($run)) jout(['error' => 'run'], 400);
$MD = "$NWP/$model";
if($terrainRoute){
    if($model!=='ecmwf9')jout(['error'=>'Terrain model'],400);
    foreach([$DATA,$NWP,$MD,"$MD/$run","$MD/.lock","$MD/state.json","$NWP/.mlock"] as $p)ms14_path($p);
    if(!is_dir("$MD/$run")||!is_file("$MD/state.json")||!is_file("$MD/.lock")||!is_file("$NWP/.mlock"))jout(['error'=>'Terrain run absent'],409);
}
if ($gemSnowRoute) {
    if ($model!=='gem') jout(['error'=>'GEM model'],400);
    foreach ([$DATA,$NWP,$MD,"$MD/$run","$MD/.lock","$MD/state.json","$NWP/.mlock"] as $p) ms14_path($p);
    if (!is_dir("$MD/$run")||!is_file("$MD/state.json")||!is_file("$MD/.lock")||!is_file("$NWP/.mlock")) jout(['error'=>'GEM run absent'],409);
}
$newWorldModels=['arpegew','jmag','cmag','aifsw','aigfsw','graphgfs'];
if (in_array($model,$newWorldModels,true)) jout(['error'=>'reserved world model namespace'],409);
if ($a === 'worldput' || $a === 'worldsync') {
    // Append only; never create/advance/purge the active model run.
    if (!in_array($model, ['ecmwf','gfs','icon','ukmo','gem'], true)) jout(['error'=>'world model'],400);
    foreach ([$DATA,$NWP,$MD,"$MD/$run","$MD/$run/world","$MD/.lock","$MD/state.json"] as $path)
        if (is_link($path)) jout(['error'=>'unsafe world path'],409);
    if (!is_dir("$MD/$run") || !is_file("$MD/state.json")) jout(['error'=>'run absent'],409);
}
ms14_dir($MD);
$lock = ms_p0_lock("$MD/.lock");     /* r119: انتظار حداکثر ۲۰ ثانیه ← 503 سریع و قابل‌تکرار (به‌جای صف‌شدن کارگرهای PHP تا سقف منابع هاست) */        // r103: قفل «برای هر مدل» (قبلاً یک قفل سراسری؛ ۴ مدل/۴ رشته همه را در صف می‌گذاشت → HTTP 502)
$SF = "$MD/state.json"; $S = jload($SF, ['run' => null, 'items' => []]);
if (!array_key_exists('run',$S) || ($S['run']!==null&&!ms14_run($S['run'])) || !is_array($S['items']??null)) jout(['error'=>'invalid state'],500);
/* Resolve exact retained cycle under the model lock. GEM strict snow uses
 * the same newest predecessor rule; ordinary regional endpoints unchanged. */
if ($terrainRoute&&(($S['run']??null)!==$run||!is_dir("$MD/$run")))jout(['error'=>'Terrain active run mismatch'],409);
if ($a === 'worldput' || $a === 'worldsync' || $gemSnowRoute) {
    $retainedPaths=[$DATA,$NWP,$MD,"$MD/$run","$MD/.lock",$SF];
    if (!$gemSnowRoute) $retainedPaths[]="$MD/$run/world";
    foreach ($retainedPaths as $path)
        if (is_link($path)) jout(['error'=>'unsafe world path'],409);
    $active = $S['run'] ?? null;
    if (!is_string($active) || !preg_match('~^20\d{8}$~D',$active) || !is_array($S['items'] ?? null)
        || (!is_dir("$MD/$active") && (!$gemSnowRoute || $run===$active || $S['items']!==[])) || is_link("$MD/$active") || !is_dir("$MD/$run")) jout(['error'=>'run absent'],409);
    if ($run !== $active) {
        // Match manifest's newest retained earlier cycle; never select by mtime.
        $previous = null; $previousState = null;
        foreach (glob("$MD/20*/state.json") ?: [] as $candidate) {
            $dir = dirname($candidate); $id = basename($dir);
            if (!preg_match('~^20\d{8}$~D',$id) || $id >= $active || is_link($dir) || is_link($candidate)) continue;
            $state = jload($candidate,null);
            if (!is_array($state) || ($state['run'] ?? null)!==$id || !is_array($state['items'] ?? null)) continue;
            if ($previous === null || $id > $previous) { $previous=$id; $previousState=$state; }
        }
        if ($run !== $previous) jout(['error'=>'run mismatch','run'=>$active],409);
        $SF = "$MD/$run/state.json"; $S = $previousState;
    }
}

function NWP_DROP(): array { global $C; $d = $C['drop_models'] ?? ['access', 'navgem', 'ccsm4', 'ccsmfour']; return is_array($d) ? array_values(array_filter(array_map('strval', $d))) : []; }
function nwp_purge(): int {      // r113: پوشهٔ مدل‌های حذف‌شده را از هاست پاک می‌کند (فضا و تعداد فایل؛ سرعت بازسازی فهرست)
    global $NWP; $n = 0; foreach (NWP_DROP() as $m) { if (!preg_match('~^[a-z][a-z0-9]{1,9}$~D', $m)) continue; $d = "$NWP/$m"; if (is_dir($d) && !is_link($d)) { rrmdir($d); $n++; logl("purge $m"); } } return $n;
}
function ms_wp_height_schema(): array {
    return json_decode('{"key":"z500h","param":{"fa":"ارتفاع مطلق ژئوپتانسیل ۵۰۰ هکتوپاسکال","unit":"dm","cat":"ul","o":34,"sc":"z500h","mu":"dm","alt":"","me":0,"ln":0},"scale":{"c":["#525fa9","#4273b3","#3387bc","#439bb5","#56b0ad","#69c3a5","#81cda5","#99d6a4","#aedea3","#c3e79f","#d8ef9b","#e9f69d","#f2faaa","#fbfdb8","#fffab6","#feefa3","#fee491","#fed481","#fdc372","#fdb163","#fb9d59","#f8864f","#f47044","#ea5e47","#df4e4b","#d43d4f","#c1274a","#ad1246"],"e":[null,470,475,480,485,490,495,500,505,510,515,520,525,530,535,540,545,550,555,560,565,570,575,580,585,590,595,600,null],"lo":465,"hi":605},"basis":"native_ecmwf_aifs_absolute_geopotential_height_500hpa_v1"}',true,12,JSON_THROW_ON_ERROR);
}
function ms_wp_model_height_basis(string $model): ?string {
    return match ($model) {
        'aifsw'=>ms_wp_height_schema()['basis'],
        'jmag'=>'jma_gsm_geopotential_height_500hpa_unit_verified_v1',
        'aigfsw'=>'native_noaa_aigfs_absolute_geopotential_height_500hpa_v1',
        'arpegew'=>'native_meteofrance_arpege_absolute_geopotential_height_500hpa_v1',
        default=>null
    };
}
function ms_wp_height_provenance(string $model, array $row, array $approval): bool {
    $kind=ms_wp_model_height_basis($model);
    if ($model==='jmag') {
        $e=$row['verified_max_reference_error_m']??null;
        if ((!is_int($e)&&!is_float($e)) || !is_finite((float)$e) || $e<0 || $e>4.904
            || ($row['upstream_conversion_sha256']??null)!=='b63c2af719ce02bbffca53edfa54ad15a50f0485c9af338e33c79a4b6681b159') return false;
    }
    if ($model==='aigfsw') {
        $e=$row['verified_max_reference_error_m']??null;
        if ((!is_int($e)&&!is_float($e)) || !is_finite((float)$e) || $e<0 || $e>0.5
            || ($row['native_source']??null)!=='NOAA NCEP NOMADS') return false;
    }
    if ($model==='arpegew') {
        $e=$row['verified_max_reference_error_m']??null;
        if ((!is_int($e)&&!is_float($e)) || !is_finite((float)$e) || $e<0 || $e>0.51
            || ($row['native_source']??null)!=='Météo-France GLOB025 IP1') return false;
    }
    return $kind!==null
        && ($approval['height_basis']??null)===$kind
        && ($row['height_basis']??null)===$kind
        && ($row['pressure_level_hpa']??null)===500
        && ($row['corrected']??null)===false
        && is_string($row['official_height_sha256']??null)
        && preg_match('~^[a-f0-9]{64}$~D',$row['official_height_sha256'])===1;
}
function ms_wp_add_height_schema(array &$params,array &$scales): bool {
    if (isset($params['z500h']) || isset($scales['z500h'])) return false;
    $spec=ms_wp_height_schema();
    $params['z500h']=$spec['param']; $scales['z500h']=$spec['scale'];
    return true;
}
function ms_wp_anomaly_basis(): string {return 'absolute_z500_minus_same_calendar_day_hour_era5_1991_2020_v1';}
function ms_wp_add_anomaly_schema(array &$params,array $scales): bool {
    if (isset($params['z500an']) || !is_array($scales['z500a']??null)) return false;
    $params['z500an']=['fa'=>'آنومالی ارتفاع ژئوپتانسیل ۵۰۰ نسبت به ERA5 (۱۹۹۱–۲۰۲۰)','unit'=>'dm','cat'=>'ul','o'=>36,'sc'=>'z500a','mu'=>'dm','alt'=>'','me'=>0,'ln'=>0];
    return true;
}
function ms_wp_anomaly_provenance(string $model,string $run,array $row,array $approval,array $state,DateTimeImmutable $vt): bool {
    $kind=ms_wp_anomaly_basis();
    if (ms_wp_model_height_basis($model)===null || ($state['run']??null)!==$run
        || ($row['anomaly_basis']??null)!==$kind || ($approval['anomaly_basis']??null)!==$kind
        || ($row['reference_source']??null)!=='ERA5' || ($row['reference_period']??null)!==[1991,2020]
        || ($row['reference_sample_count']??null)!==30 || ($row['pressure_level_hpa']??null)!==500
        || ($row['reference_valid_utc']??null)!==$vt->format('Y-m-d\TH:i:s\Z')
        || ($row['corrected']??null)!==false) return false;
    foreach (['reference_array_sha256','reference_native_mean_sha256','reference_proof_sha256','paired_height_array_sha256','paired_height_image_sha256','official_model_source_sha256'] as $k) {
        if (!is_string($row[$k]??null) || preg_match('~^[a-f0-9]{64}$~D',$row[$k])!==1) return false;
    }
    $p=$state['items']['world/z500h_'.$vt->format('YmdH').'.webp']??null;
    return is_array($p) && ($p['p']??null)==='z500h' && ($p['r']??null)==='world'
        && ($p['g']['height_basis']??null)===ms_wp_model_height_basis($model)
        && ($p['g']['source_array_sha256']??null)===$row['paired_height_array_sha256']
        && ($p['g']['sha256']??null)===$row['paired_height_image_sha256'];
}
function manifest(bool $force = false, $heldManifestLock = null, ?array $override = null, bool $buildOnly = false): ?array {
    global $NWP, $DATA;
    // r103: بازسازی فهرست کل (ده‌ها هزار آیتم) فقط یک نفر در هر لحظه و حداکثر هر ۶۰ ثانیه؛ بقیه رد می‌شوند (put را منتظر نگه نمی‌دارد)
    $ml = $heldManifestLock ?? ms_p0_lock("$NWP/.mlock", $force);
    if ($ml === null) return null;
    if (!$force && is_file("$DATA/manifest.json") && time() - filemtime("$DATA/manifest.json") < 60) return null;
    $P = jload("$NWP/params.json", []);
    $man = ['source' => 'nwp', 'updated' => gmdate('c'), 'status' => 'complete', 'run' => null, 'models' => [], 'regions' => ['iran' => ['fa' => 'ایران'], 'fars' => ['fa' => 'فارس'], 'me' => ['fa' => 'خاورمیانه'], 'eu' => ['fa' => 'اروپا']],
            'params' => [], 'items' => [], 'items_prev' => [], 'done' => 0, 'expected' => 0, 'cats' => jload("$NWP/cats.json", []), 'scales' => jload("$NWP/scales.json", (object)[])];
    $DROP = NWP_DROP();   // r113: مدل‌های حذف‌شده (arpege، access، navgem، ccsm4…) در فهرست و بازسازی‌ها نیایند
    foreach (glob("$NWP/*/state.json") ?: [] as $f) {
        $S = $override[$f] ?? jload($f, null); if (!$S || !$S['run']) continue; $m = basename(dirname($f)); if (in_array($m, $DROP, true)) continue;
        $man['models'][$m] = ['fa' => $S['label'] ?? $m, 'name' => $S['name'] ?? $m, 'run' => $S['run'], 'status' => $S['status'] ?? 'downloading', 'done' => count($S['items']), 'info' => $S['info'] ?? (object)[]];
        if ($man['run'] === null || $S['run'] > $man['run']) $man['run'] = $S['run'];
        if (($S['status'] ?? '') !== 'complete') $man['status'] = 'downloading';
        foreach ($S['items'] as $file => $i) { $it = ['r' => $i['r'], 'm' => $m, 'p' => $i['p'], 's' => (int)$i['s'], 'v' => $i['v']]; if (substr($file, -5) === '.webp') $it['x'] = 'webp'; if (isset($i['w'])) $it['w'] = $i['w']; if ($i['r'] === 'world' && isset($i['g'])) { $it['g'] = $i['g']; $man['regions']['world'] = ['fa'=>'کل جهان']; } if (!gem_snow_catalog_item($m,$S['run'],$file,$i,$it)||!terrain_catalog_item($m,$S['run'],$file,$i,$it)) continue; $man['items'][] = $it; }  /* فشرده: مسیر f و run را صفحه از models بازسازی می‌کند */
        // اجرای قبلی همین مدل (دومین اجرای نگه‌داشته‌شده): جدا از items تا صفحه‌های دیگر دوبار نقشه نبینند
        $best = null; foreach (glob(dirname($f) . '/20*/state.json') ?: [] as $pf) { $q = $override[$pf] ?? jload($pf, null); if ($q && !empty($q['run']) && $q['run'] !== $S['run'] && $q['run'] < $S['run'] && ($best === null || $q['run'] > $best['run'])) $best = $q; }
        if ($best) {
            $man['models'][$m]['prev'] = ['run' => $best['run'], 'status' => $best['status'] ?? 'complete', 'done' => count($best['items'])];
            foreach ($best['items'] as $file => $i) { $it = ['r' => $i['r'], 'm' => $m, 'p' => $i['p'], 's' => (int)$i['s'], 'v' => $i['v']]; if (substr($file, -5) === '.webp') $it['x'] = 'webp'; if (isset($i['w'])) $it['w'] = $i['w']; if ($i['r'] === 'world' && isset($i['g'])) { $it['g'] = $i['g']; $man['regions']['world'] = ['fa'=>'کل جهان']; } if (!gem_snow_catalog_item($m,$best['run'],$file,$i,$it)||!terrain_catalog_item($m,$best['run'],$file,$i,$it)) continue; $man['items_prev'][] = $it; }
        }
    }
    // Virtual world-only descriptor. Never mutates shared params.json or scales.json.
    if (isset($man['models']['aifsw']) || isset($man['models']['jmag']) || isset($man['models']['aigfsw']) || isset($man['models']['arpegew'])) {
        foreach (['items','items_prev'] as $collection) {
            foreach ($man[$collection] as $it) {
                if ($it['r']==='world' && $it['p']==='z500h'
                    && ($heightBasis=ms_wp_model_height_basis($it['m']))!==null
                    && ($it['g']['height_basis']??null)===$heightBasis) {
                    $catalogScales=(array)$man['scales'];
                    if (ms_wp_add_height_schema($P,$catalogScales)) $man['scales']=$catalogScales;
                    break 2;
                }
            }
        }
    }
    foreach (['items','items_prev'] as $collection) foreach ($man[$collection] as $it) {
        if ($it['r']==='world' && $it['p']==='z500an' && ms_wp_model_height_basis($it['m'])!==null
            && ($it['g']['anomaly_basis']??null)===ms_wp_anomaly_basis()) {
            ms_wp_add_anomaly_schema($P,(array)$man['scales']); break 2;
        }
    }
    foreach ($P as $id => $p) $man['params'][] = ['id' => $id, 'fa' => $p['fa'] ?? $id, 'unit' => $p['unit'] ?? '', 'cat' => $p['cat'] ?? '', 'o' => $p['o'] ?? 0, 'sc' => $p['sc'] ?? '', 'mu' => $p['mu'] ?? '', 'alt' => $p['alt'] ?? '', 'me' => $p['me'] ?? 0, 'ln' => $p['ln'] ?? 0];
    $man['done'] = count($man['items']); $man['expected'] = $man['done'];
    if ($buildOnly) return $man;
    jsave("$DATA/manifest.json", $man);
    return null;
}

function ms_wp_snow_provenance(string $model, string $product, array $row, array $approval): bool {
    if (!in_array($product,['snow24','snowacc'],true)) return true;
    $convention=match ($model) {
        'aifsw'=>'native_ecmwf_aifs_snowfall_water_equivalent_v1',
        'arpegew'=>'native_meteofrance_arpege_tsnowp_water_equivalent_v1',
        default=>null
    };
    return $convention!==null
        && ($model!=='arpegew' || ($row['native_source']??null)==='Météo-France GLOB025 SP1')
        && ($approval['snowfall_basis']??null)===$convention
        && ($row['snowfall_basis']??null)===$convention
        && is_string($row['official_cumulative_sha256']??null)
        && preg_match('~^[a-f0-9]{64}$~D',$row['official_cumulative_sha256'])===1;
}
/**
 * Proof validation for a reviewed ARPEGE frame. This does NOT authorize publication.
 * Existing authentication, exact approval, atomic plan, terrain/palette and state
 * checks stay in place. Share a bounded explicit marker list only when the
 * exact reviewed cycle opts in to the paired screen/export viewer contract.
 */
function ms_arpege_protected_nodata_v2(float $lon,float $lat): bool {
    static $protected = [460=>[[963,967]],461=>[[955,967]],462=>[[951,968]],463=>[[937,941],[948,968]],464=>[[937,941],[948,968]],465=>[[937,939],[941,942],[948,970]],466=>[[934,944],[948,973]],467=>[[932,974]],468=>[[931,974]],469=>[[930,974]],470=>[[928,973]],471=>[[925,972]],472=>[[925,972]],473=>[[924,972]],474=>[[924,972]],475=>[[923,969]],476=>[[922,967]],477=>[[922,966]],478=>[[921,966]],479=>[[914,915],[920,965]],480=>[[913,965]],481=>[[912,966]],482=>[[912,967]],483=>[[912,968]],484=>[[910,968]],485=>[[910,968]],486=>[[910,968]],487=>[[910,964]],488=>[[910,964]],489=>[[908,964]],490=>[[907,964]],491=>[[904,964]],492=>[[904,963]],493=>[[903,964]],494=>[[902,964]],495=>[[901,964]],496=>[[901,963]],497=>[[901,964]],498=>[[901,965]],499=>[[902,965]],500=>[[902,965]],501=>[[903,965]],502=>[[904,966]],503=>[[902,966]],504=>[[901,966]],505=>[[900,965]],506=>[[900,965]],507=>[[899,965]],508=>[[899,924],[931,961]],509=>[[898,922],[935,961]],510=>[[898,921],[935,958]],511=>[[896,918],[939,958]],512=>[[896,916],[939,953]],513=>[[897,916],[941,950]],514=>[[897,916],[945,949]],515=>[[896,915]],516=>[[896,914]],517=>[[896,902],[906,914]],518=>[[896,901],[908,914]],519=>[[897,900],[910,913]],520=>[[898,899]]];
    $y=(int)(($lat+90)*4); $x=(int)(($lon+180)*4);
    foreach ($protected[$y]??[] as [$lo,$hi]) if ($x >= $lo && $x <= $hi) return true;
    return false;
}

function ms_arpege_secondary_geometry(array $proof, int $lead, int $start, string $run, string $nodataViewer): bool {
    $validSha=static fn($v): bool => is_string($v) && preg_match('~^[a-f0-9]{64}$~D',$v)===1;
    if (($proof['algorithm']??null)!=='meteofrance_glob025_sp1_sp3_total_with_quality_v1'
        || ($proof['run']??null)!==$run || ($proof['start_h']??null)!==$start
        || ($proof['end_h']??null)!==$lead || ($proof['grid']??null)!==[1440,721]
        || ($proof['units']??null)!=='mm' || ($proof['iran_missing']??null)!==0
        || !$validSha($proof['quality_sha256']??null)
    ) return false;
    $maps=$proof['exact_GRIB']??null;
    if (!is_array($maps) || count($maps)!==3) return false;
    foreach (['apcp','cp','lsp'] as $id) {
        $v=$maps[$id]??null;
        if (!is_array($v)||!array_is_list($v)||count($v)!==2||!$validSha($v[1]??null)) return false;
        if ($start===0) {
            if (($v[0]??null)!=='exact_accumulation_origin') return false;
        } elseif (!$validSha($v[0]??null)||$v[0]===$v[1]) return false;
    }
    $counts=$proof['counts']??null;
    if (!is_array($counts)||!is_int($counts['unresolved_nodes']??null)) return false;
    $missing=$counts['unresolved_nodes']; $points=$proof['unsupported_sample']??null;
    if (!is_array($points)||!array_is_list($points)||$missing<0||$missing>32||count($points)!==$missing) return false;
    $precise=$nodataViewer==='arpege_sparse_world_nodata_v2'
           && ($proof['protected_footprint_sha256']??null)==='9bb0e045beb8b2962010244e27f9c82b69ec34c40200dc83b271dbcfc9d6d6a3';
    $legacy=$nodataViewer==='arpege_sparse_world_nodata_v1';
    if ($missing===0) {
        if (($proof['decision']??null)!=='scientifically_verified_no_gaps') return false;
    } else {
        if ((!$legacy&&!$precise)||($proof['decision']??null)!=='held_needs_public_nodata_contract') return false;
        $seen=[];
        foreach ($points as $q) {
            if (!is_array($q)||count($q)!==2) return false;
            $lon=$q['lon']??null; $lat=$q['lat']??null;
            if ((!is_int($lon)&&!is_float($lon))||(!is_int($lat)&&!is_float($lat))||
                !is_finite((float)$lon)||!is_finite((float)$lat)||
                $lon< -180||$lon>=180||$lat< -90||$lat>90||
                floor($lon*4)!==(float)($lon*4)||floor($lat*4)!==(float)($lat*4)||
                ($precise ? ms_arpege_protected_nodata_v2((float)$lon,(float)$lat)
                          : ($lon>=42&&$lon<=65&&$lat>=23&&$lat<=42))) return false;
            $id=(int)($lon*4).':'.(int)($lat*4);
            if (isset($seen[$id])) return false;
            $seen[$id]=true;
        }
    }
    $n=$missing;
    foreach (['sp1_nodes','sp3_nodes','trace_nodes'] as $key) {
        if (!is_int($counts[$key]??null)||$counts[$key]<0||$counts[$key]>1440*721) return false;
        $n+=$counts[$key];
    }
    return $n===1440*721;
}

/** Reject anything not pinned to this exact model/run/frame in a reviewed atomic plan. */
function ms_arpege_secondary_receipt(array $row, array $approval, int $lead, bool $reviewedAtomic): bool {
    if (!$reviewedAtomic) return false;
    $start=$row['interval_start_hours']??null;
    $end=$row['interval_end_hours']??null;
    $product=$row['product']??null;
    $run=$approval['run']??null;
    if (!is_int($start)||$start<0||$start>=$lead||$end!==$lead||$lead>102||
        !is_string($run)||!preg_match('~^20[0-9]{8}$~D',$run)
        || !is_string($product)||!in_array($product,['p6','p24','p48','pacc'],true)
        || ($row['native_source']??null)!=='Météo-France GLOB025 SP1+SP3'
    ) return false;
    $span=['p6'=>6,'p24'=>24,'p48'=>48,'pacc'=>$lead][$product];
    if ($start!==$lead-$span || ($row['source_message_count']??null)!==($start===0?3:6)) return false;
    $digest=$row['official_precip_sha256']??null;
    $raw=$row['scientific_receipt_json']??null;
    if (!is_string($digest)||!preg_match('~^[a-f0-9]{64}$~D',$digest)||
        !is_string($raw)||strlen($raw)>4096||!hash_equals($digest,hash('sha256',$raw))) return false;
    try {$proof=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}
    catch (JsonException $e) {return false;}
    $viewer=$approval['arpege_quality_display']??'';
    if (!is_string($viewer)) return false;
    if (!is_array($proof)||($proof['product']??null)!==$product||
        !ms_arpege_secondary_geometry($proof,$lead,$start,$run,$viewer)) return false;
    $fraction=$row['finite_fraction']??null;
    $expected=1-$proof['counts']['unresolved_nodes']/(1440*721);
    return (is_int($fraction)||is_float($fraction))&&is_finite((float)$fraction)&&abs($fraction-$expected)<=1e-9;
}

function ms_wp_native_precipitation(string $model, array $row, array $approval, int $lead, bool $fullPlan=false): bool {
    // Optional source method only for France; legacy model release behavior is unchanged.
    $dualBasis='native_meteofrance_arpege_sp1_sp3_cycle_accum_v1';
    if ($model==='arpegew' && (($row['native_water_basis']??null)===$dualBasis ||
                                 ($approval['native_water_basis']??null)===$dualBasis)) {
        return ($row['native_water_basis']??null)===$dualBasis &&
            ($approval['native_water_basis']??null)===$dualBasis &&
            ms_arpege_secondary_receipt($row,$approval,$lead,$fullPlan);
    }
    if (!isset($approval['native_water_basis']) && !isset($row['native_water_basis'])) return !$fullPlan || $model==='jmag';
    $basis=match ($model) {
        'aigfsw'=>'native_noaa_aigfs_apcp_six_hour_windows_v1',
        'arpegew'=>'native_meteofrance_arpege_tp_cycle_accum_v1',
        'aifsw'=>$fullPlan?'native_ecmwf_aifs_tp_cycle_accum_v1':null,
        default=>null
    };
    $p=$row['product']??null;
    if ($basis===null || ($approval['native_water_basis']??null)!==$basis || ($row['native_water_basis']??null)!==$basis
        || !in_array($p,['p6','p24','p48','p120','pacc'],true) || !is_string($row['official_precip_sha256']??null)
        || preg_match('~^[a-f0-9]{64}$~D',$row['official_precip_sha256'])!==1) return false;
    if ($model==='arpegew'||$model==='aifsw') {
        if ($model==='arpegew'&&$p==='p120') return false;
        $source=$model==='arpegew'?'Météo-France GLOB025 SP1':'ECMWF Open Data AIFS Single';
        if (($row['native_source']??null)!==$source) return false;
        $start=$row['interval_start_hours']??null;
        if (!$fullPlan) return $model==='arpegew' && $start===0 && ($row['source_message_count']??null)===1;
        if (!is_int($start)||$start<0||$start>=$lead) return false;
        $endpoints=$row['official_endpoint_sha256']??null;
        $count=$start===0?1:2;
        if (!is_array($endpoints)||!array_is_list($endpoints)||count($endpoints)!==$count||
            ($row['source_message_count']??null)!==$count) return false;
        foreach($endpoints as $native) if (!is_string($native)||!preg_match('~^[a-f0-9]{64}$~D',$native)) return false;
        if ($count===2&&$endpoints[0]===$endpoints[1]) return false;
        $proof=$count===1?$endpoints[0]:hash('sha256',implode('',$endpoints));
        return hash_equals($proof,$row['official_precip_sha256']);
    }
    $count=match ($p) {'p6'=>1,'p24'=>4,'p48'=>8,'p120'=>20,default=>intdiv($lead,6)};
    return ($row['native_source']??null)==='NOAA NCEP NOMADS' && ($row['source_message_count']??null)===$count
        && $count>=1 && ($p!=='pacc' || $lead%6===0);
}
// A JMA cycle is not complete merely because the approval listed a small batch.
function ms_jmag_required_rain_missing(DateTimeImmutable $init, array $frames): array {
    $horizon=in_array((int)$init->format('H'),[0,12],true)?264:132;
    $needed=[];
    foreach (['p6'=>6,'pacc'=>6,'p24'=>24] as $product=>$start) {
        for ($h=$start;$h<=$horizon;$h+=6) {
            $valid=$init->add(new DateInterval('PT'.$h.'H'))->format('YmdH');
            $f='world/'.$product.'_'.$valid.'.webp';
            if (!isset($frames[$f])) $needed[]=$f;
        }
    }
    return $needed;
}

// The existing exact-approval, files and per-model locking checks still apply.
function ms_world_reviewed_full_horizon(string $model): ?int {
    return match($model){'arpegew'=>102,'aifsw'=>360,'aigfsw'=>384,default=>null};
}

function ms_world_reviewed_required(string $model, DateTimeImmutable $init, array $frames): array {
    if ($model==='jmag') return ms_jmag_required_rain_missing($init,$frames);
    $end=ms_world_reviewed_full_horizon($model);
    if ($end===null) return ['unsupported'];
    $missing=[];
    foreach (['p6'=>6,'pacc'=>6,'p24'=>24] as $product=>$start) {
        for ($h=$start;$h<=$end;$h+=6) {
            $v=$init->add(new DateInterval('PT'.$h.'H'))->format('YmdH');
            $key='world/'.$product.'_'.$v.'.webp';
            if (!isset($frames[$key])) $missing[]=$key;
        }
    }
    return $missing;
}

function ms_world_has_full_review(string $model, array $state): bool {
    return ms_world_reviewed_full_horizon($model)!==null && ($state['verified_full_world_rain']??false)===true;
}

function ms_world_release(bool $reviewedOnly=false): void {
    global $C,$NWP;
$model=$_POST['model']??''; $run=$_POST['run']??'';
if ($reviewedOnly && (ms_world_reviewed_full_horizon((string)$model)===null || isset($_POST['review']) || isset($_POST['oidc']))) jout(['error'=>'full release scope'],400);
if (!in_array($model,['aifsw','aigfsw','arpegew','jmag'],true)||!ms14_run($run)) jout(['error'=>'release model or run'],400);
$approval=ms_wp_approval($C,$model,$run);
if (!is_array($approval)||($approval['approved']??null)!==true||($approval['run']??null)!==$run) jout(['error'=>'release not approved'],409);
$MD="$NWP/$model"; $SF="$MD/state.json";
if (!is_dir($NWP)||!is_file("$NWP/params.json")||!is_file("$NWP/scales.json")) jout(['error'=>'missing existing catalog'],409);
ms14_dir($MD); $lock=ms_p0_lock("$MD/.lock");
$S=jload($SF,['run'=>null,'items'=>[]]);
if (!array_key_exists('run',$S)||($S['run']!==null&&!ms14_run($S['run']))||!is_array($S['items']??null)) jout(['error'=>'invalid state'],500);

$registry=[
 'aifsw'=>['ecmwf_aifs025_single','ECMWF AIFS Global','ECMWF',1440,721,-180,-90,.25,.25,'0.25°'],
 'aigfsw'=>['ncep_aigfs025','NOAA AIGFS Global','NOAA NCEP',1440,721,-180,-90,.25,.25,'0.25°'],
 'arpegew'=>['meteofrance_arpege_world025','ARPEGE Global','Météo-France',1440,721,-180,-90,.25,.25,'0.25°'],
 'jmag'=>['jma_gsm','JMA GSM Global','JMA',720,361,-180,-90,.5,.5,'0.5°']
];
if (!isset($registry[$model]) || in_array($model,NWP_DROP(),true)) jout(['error'=>'release model'],400);
[$dom,$name,$producer,$nx,$ny,$lon,$lat,$dx,$dy,$res]=$registry[$model];
if ($S['run']!==null && ($S['publisher']??'')!=='worldrelease-v2') jout(['error'=>'model namespace conflict'],409);
$rt=DateTimeImmutable::createFromFormat('!YmdH',$run,new DateTimeZone('UTC'));
if (!$rt || !in_array((int)$rt->format('H'),[0,6,12,18],true) || $rt->getTimestamp()>time() || time()-$rt->getTimestamp()>36*3600) jout(['error'=>'release cycle'],400);
if ($S['run']!==null && $run<$S['run']) jout(['error'=>'older run'],409);
// This server-side plan narrows existing review authorization; it never grants approval.
// Staged state is NOT a catalog input. Existing unconfigured publishers follow their old path.
$atomic=null;
// Non-JMA plans are explicit, private, and manual. The existing OIDC policy
// remains exactly as it was; a short automated run cannot displace a new
// full-cycle release once the live state carries an independently checked stamp.
if ($model==='jmag' || $reviewedOnly) {
    $atomic=$C['world_atomic_rollovers_v1'][$model][$run]??null;
} elseif (ms_world_reviewed_full_horizon($model)!==null &&
          !isset($_POST['review']) && !isset($_POST['oidc']) &&
          isset($C['world_atomic_rollovers_v1'][$model][$run])) {
    jout(['error'=>'reviewed full cycle requires dedicated action'],409);
}
if ($reviewedOnly && $atomic===null) jout(['error'=>'exact reviewed full plan required'],409);
if ($model==='jmag' && $S['run']!==$run && $atomic===null)
    jout(['error'=>'new JMA cycle requires reviewed atomic release'],409);
if ($atomic===null && ms_world_has_full_review($model,$S))
    jout(['error'=>'current full world forecast requires an equally complete reviewed successor'],409);
$atomicPlanHash=null; $atomicFrames=[];$shadow=null; $shadowPath=null; $lookUp=$S;
if ($atomic!==null) {
    if (!is_array($atomic) || ($atomic['run']??null)!==$run || !ms14_run($atomic['previous_run']??null)
        || ($atomic['previous_run']??null)>=$run)
        jout(['error'=>'atomic rollover plan identity'],409);
    $atomicFrames=$atomic['frames']??null;
    if (!is_array($atomicFrames)||array_is_list($atomicFrames)||count($atomicFrames)<2||count($atomicFrames)>600
        || !is_string($atomic['previous_state_sha256']??null)
        || !preg_match('~^[a-f0-9]{64}$~D',$atomic['previous_state_sha256']))
        jout(['error'=>'atomic rollover plan shape'],409);
    foreach ($atomicFrames as $k=>$v) {
        if (!is_string($k)||!preg_match('~^world/([a-z0-9]{1,10})_(20\d{8})\.webp$~D',$k,$am)
            || !ms14_run($am[2])||!is_string($v)||!preg_match('~^[a-f0-9]{64}$~D',$v))
            jout(['error'=>'atomic rollover plan frame identity'],409);
    }
    $missingRain=ms_world_reviewed_required($model,$rt,$atomicFrames);
    if ($missingRain) jout(['error'=>$model==='jmag'?'JMA atomic plan lacks required rain frames':'world atomic plan lacks required rain frames','missing'=>count($missingRain),'sample'=>$missingRain[0]],409);
    ksort($atomicFrames);
    $atomicPlanHash=hash('sha256',json_encode([$model,$run,$atomic['previous_run'],$atomic['previous_state_sha256'],$atomicFrames],JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR));
    if ($S['run']===$run) {
        if (($S['atomic_plan_sha256']??null)!==$atomicPlanHash) jout(['error'=>'atomic rollover state conflict'],409);
        // A formerly completed exact planned cycle is immutable, including retries.
        foreach ($approval['frames']??[] as $f) {
            if (!is_array($f)||!is_string($f['product']??null)||!is_string($f['valid']??null)||!is_string($f['sha256']??null)
                || ($atomicFrames['world/'.$f['product'].'_'.$f['valid'].'.webp']??null)!==$f['sha256']) jout(['error'=>'atomic rollover already complete'],409);
        }
        jout(['error'=>'atomic rollover already complete'],409);
    }
    if ($S['run']!==$atomic['previous_run'] || !is_file($SF)
        || !hash_equals($atomic['previous_state_sha256'],hash_file('sha256',$SF)))
        jout(['error'=>'atomic rollover previous state moved'],409);
    // Assets can be prepositioned by URL; only trusted live state is visible via the map catalog.
    $shadowPath="$MD/.stage-$run.php";ms14_path($shadowPath);
    $shadowPrefix="<?php http_response_code(404); exit; ?>\n";
    if (is_file($shadowPath)) {
        $encoded=ms14_read($shadowPath,32*1048576,500);
        if (!str_starts_with($encoded,$shadowPrefix)) jout(['error'=>'atomic rollover staging state conflict'],409);
        $shadow=json_decode(substr($encoded,strlen($shadowPrefix)),true,128,JSON_THROW_ON_ERROR);
    } else {
        $shadow=['plan'=>$atomicPlanHash,'items'=>[],'palettes'=>[]];
    }
    if (!is_array($shadow)||($shadow['plan']??null)!==$atomicPlanHash||!is_array($shadow['items']??null)||!is_array($shadow['palettes']??null))
        jout(['error'=>'atomic rollover staging state conflict'],409);
    $lookUp=['run'=>$run,'items'=>$shadow['items']];
}
// The approval comes exclusively from existing server config; no client boolean may authorize a staging file.
// Use the same verified approval; never fetch issuer keys twice.
$shaok=static fn($s)=>is_string($s)&&preg_match('~^[a-f0-9]{64}$~D',$s)===1;
if (!is_array($approval)||($approval['run']??null)!==$run||($approval['domain']??null)!==$dom||($approval['approved']??null)!==true
 || ($approval['geometry_verified']??null)!==true||($approval['units_verified']??null)!==true||($approval['legacy_comparison_verified']??null)!==true
 || ($approval['boundary_approved']??null)!==true||($approval['license_verified']??null)!==true||($approval['terrain_complete']??null)!==true
 || !$shaok($approval['boundary_sha256']??null)||!$shaok($approval['dem_sha256']??null)||!$shaok($approval['orography_sha256']??null)
 || !$shaok($approval['evidence_sha256']??null)||!$shaok($approval['correction_version_sha256']??null)) jout(['error'=>'release not approved'],409);
$approved=$approval['frames']??null;
$files=$_FILES['png']??null;
if (!is_array($approved)||!array_is_list($approved)||count($approved)<1||count($approved)>min(9,(int)ini_get('max_file_uploads'))||!is_array($files['tmp_name']??null)||!array_is_list($files['tmp_name'])||count($files['tmp_name'])!==count($approved)) jout(['error'=>'release batch mismatch'],400);
$allowed=['t2m'=>['temp','°C',0],'p1'=>['pr_h1','mm',1],'p3'=>['pr_h24','mm',3],'p6'=>['pr_h24','mm',6],'p24'=>['pr_h24','mm',24],'p48'=>['pr_h24','mm',48],'p120'=>['pr_h24','mm',120],'pacc'=>['pr_h24','mm',-1]];
// A separate, exact opt-in only for ECMWF's native snowfall water equivalent.
// Never infer snow from total precipitation or surface snow depth.
if (in_array($model,['aifsw','arpegew'],true)) $allowed += ['snow24'=>['pr_h24','mm',24],'snowacc'=>['pr_acc','mm',-1]];
$heightEnabled=ms_wp_model_height_basis($model)!==null;
if ($heightEnabled) {
    $allowed['z500h']=['z500h','dm',0];
    $allowed['z500an']=['z500a','dm',0];
}
$requestsHeight=false;$requestsAnomaly=false;
foreach ($approved as $frame) if (is_array($frame)) {
    if (($frame['product']??null)==='z500h') $requestsHeight=true;
    if (($frame['product']??null)==='z500an') $requestsAnomaly=true;
}
$P=jload("$NWP/params.json",[]); $scales=jload("$NWP/scales.json",[]);
if ($requestsHeight && $heightEnabled && !ms_wp_add_height_schema($P,$scales)) jout(['error'=>'height descriptor conflict'],409);
if ($requestsAnomaly && $heightEnabled && !ms_wp_add_anomaly_schema($P,$scales)) jout(['error'=>'anomaly descriptor conflict'],409);
// Match the AIFS runner's PHP CLI JSON profile for its palette digests only.
// Keep existing approval digests for all other models and restore the host setting.
$canonicalFrenchPalette=$model==='arpegew' &&
    ($approval['native_water_basis']??null)==='native_meteofrance_arpege_sp1_sp3_cycle_accum_v1';
$paletteDigest=static function(array $scale) use ($model,$canonicalFrenchPalette): string {
    if ($model!=='aifsw' && !$canonicalFrenchPalette) return hash('sha256',json_encode($scale,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));
    if (!function_exists('ini_set') || !function_exists('ini_get')) jout(['error'=>'release palette encoding'],500);
    $previous=ini_set('serialize_precision','-1');
    if ($previous===false || ini_get('serialize_precision')!=='-1') jout(['error'=>'release palette encoding'],500);
    try {
        $json=json_encode($scale,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    } finally {
        if (ini_set('serialize_precision',$previous)===false || ini_get('serialize_precision')!==$previous) jout(['error'=>'release palette encoding'],500);
    }
    return hash('sha256',$json);
};
$validated=[];$total=0;
foreach ($approved as $i=>$row) {
 if (!is_array($row)||!is_string($row['product']??null)||!isset($allowed[$row['product']])||!ms14_run($row['valid']??null)||!$shaok($row['sha256']??null)||!$shaok($row['source_array_sha256']??null)) jout(['error'=>'release approved frame'],400);
 $p=$row['product'];$v=$row['valid'];[$palette,$unit,$hours]=$allowed[$p];
 if (!ms_wp_snow_provenance($model,$p,$row,$approval)) jout(['error'=>'release native snowfall provenance'],400);
 if ($p==='z500h' && !ms_wp_height_provenance($model,$row,$approval)) jout(['error'=>'release absolute height provenance'],400);
 $vt=DateTimeImmutable::createFromFormat('!YmdH',$v,new DateTimeZone('UTC'));$lead=(int)(($vt->getTimestamp()-$rt->getTimestamp())/3600);
 if ($lead<0||$lead>384||(in_array($p,['t2m','z500h','z500an'],true)&&$lead%6!==0)||($hours!==0&&$lead<max(1,$hours))) jout(['error'=>'release lead'],400);
 $every=['p1'=>1,'p3'=>3,'p6'=>6,'p24'=>6,'pacc'=>6,'snow24'=>6,'snowacc'=>6];
 if (($p==='p1'&&$lead>72)||($p==='p3'&&$lead>144)||(isset($every[$p])&&$lead%$every[$p]!==0)||(in_array($p,['p48','p120'],true)&&(int)$vt->format('H')!==6)) jout(['error'=>'release window schedule'],400);
 if ($p==='z500an' && !ms_wp_anomaly_provenance($model,$run,$row,$approval,$lookUp,$vt)) jout(['error'=>'release paired ERA5 anomaly provenance'],400);
 $start=$hours===-1?0:$lead-$hours;
 if (in_array($p,['p6','p24','p48','p120','pacc'],true) && !ms_wp_native_precipitation($model,$row,$approval,$lead,$atomic!==null)) jout(['error'=>'release native precipitation provenance'],400);
 if (($row['interval_start_hours']??null)!==$start||($row['interval_end_hours']??null)!==$lead||($row['units']??null)!==$unit||($row['palette']??null)!==$palette||($row['corrected']??null)!==(!in_array($p,['z500h','z500an'],true))) jout(['error'=>'release correction or interval'],400);
 if (($P[$p]['sc']??null)!==$palette||($P[$p]['unit']??null)!==$unit||!isset($scales[$palette]['c'],$scales[$palette]['e'])||!$shaok($row['palette_sha256']??null)||!hash_equals($row['palette_sha256'],$paletteDigest($scales[$palette]))) jout(['error'=>'release palette mismatch'],409);
 $fraction=$row['finite_fraction']??null;if ((!is_int($fraction)&&!is_float($fraction))||!is_finite((float)$fraction)||$fraction<.98||$fraction>1) jout(['error'=>'release coverage'],400);
 $file="world/{$p}_{$v}.webp";if (isset($validated[$file])) jout(['error'=>'duplicate approved frame'],400);
 $b=ms14_upload('png',4*1048576,$i);$total+=strlen($b);if($total>16*1048576) jout(['error'=>'release size'],413);
 $im=@getimagesizefromstring($b);
 if (!ms14_image($b,true)||!$im||$im[0]!==$nx||$im[1]!==$ny||substr($b,12,4)!=='VP8L'||!hash_equals($row['sha256'],hash('sha256',$b))) jout(['error'=>'release image integrity'],400);
 $chunk=unpack('V',substr($b,16,4))[1];if(20+$chunk+($chunk%2)!==strlen($b)) jout(['error'=>'release image chunks'],400);
 $dst="$MD/$run/$file";ms14_path($dst);if(is_file($dst)&&!hash_equals($row['sha256'],hash_file('sha256',$dst))) jout(['error'=>'release immutable frame conflict'],409);
 if ($atomic!==null && ($atomicFrames[$file]??null)!==$row['sha256']) jout(['error'=>'frame not in exact atomic plan'],409);
 $g=['field_source_domain'=>$dom,'nominal_resolution'=>$res,'sha256'=>$row['sha256'],'source_grid'=>[$nx,$ny],'source_grid_origin'=>[$lon,$lat],'source_grid_spacing'=>[$dx,$dy],'projection'=>'EPSG:4326 equirectangular','bbox_wgs84'=>[-180,-90,180,90],'finite_fraction'=>$fraction,'palette'=>$palette,'calculation'=>'approved Iran-only elevation correction; native elsewhere','corrected'=>true,'correction_version_sha256'=>$approval['correction_version_sha256'],'dem_sha256'=>$approval['dem_sha256'],'boundary_sha256'=>$approval['boundary_sha256'],'orography_sha256'=>$approval['orography_sha256'],'evidence_sha256'=>$approval['evidence_sha256'],'source_array_sha256'=>$row['source_array_sha256'],'interval_start_hours'=>$start,'interval_end_hours'=>$lead,'units'=>$unit,'distribution'=>'intermediary','producer'=>$producer,'attribution'=>'Open-Meteo / '.$producer];
 if (in_array($p,['snow24','snowacc'],true)) {
    $g['calculation']='native ECMWF AIFS snowfall water equivalent; approved Iran-only elevation correction';
    $g['snowfall_basis']=$row['snowfall_basis'];
    $g['official_cumulative_sha256']=$row['official_cumulative_sha256'];
    if ($model==='arpegew') {
        $g['calculation']='native Météo-France ARPEGE tsnowp snowfall water equivalent; approved Iran-only elevation correction';
        $g['distribution']='producer';
        $g['attribution']='Météo-France Open Data (Licence Ouverte 2.0)';
    }
 }
 if (in_array($p,['p6','p24','p48','p120','pacc'],true) && isset($row['native_water_basis'])) {
    $g['distribution']='producer';
    $g['native_water_basis']=$row['native_water_basis'];
    $g['official_precip_sha256']=$row['official_precip_sha256'];
    $g['source_message_count']=$row['source_message_count'];
    if ($model==='arpegew') {
        $g['calculation']='native Météo-France ARPEGE TP, exact cycle accumulation or endpoint difference; approved Iran-only elevation correction';
        if (($row['native_water_basis']??null)==='native_meteofrance_arpege_sp1_sp3_cycle_accum_v1') {
            $meta=json_decode($row['scientific_receipt_json'],true,16,JSON_THROW_ON_ERROR);
            $g['calculation']='Météo-France ARPEGE TP cross-checked with independent SP3 accumulation; Iran-only terrain correction';
            $g['quality_grid_sha256']=$meta['quality_sha256'];
            $g['rain_quality_counts']=array_intersect_key($meta['counts'],array_flip(['sp1_nodes','sp3_nodes','trace_nodes','unresolved_nodes']));
            if ($meta['counts']['unresolved_nodes']>0) {
                $g['rain_quality_policy']=$approval['arpege_quality_display'];
                if ($g['rain_quality_policy']==='arpege_sparse_world_nodata_v2')
                    $g['rain_quality_footprint_sha256']=$meta['protected_footprint_sha256'];
                $g['rain_quality_points']=$meta['unsupported_sample'];
            }
        }
        $g['attribution']='Météo-France Open Data (Licence Ouverte 2.0)';
    } elseif ($model==='aifsw') {
        $g['calculation']='native ECMWF AIFS TP, exact cycle accumulation or endpoint difference; approved Iran-only elevation correction';
        $g['attribution']='ECMWF Open Data (CC-BY-4.0)';
    } else {
        $g['calculation']='NOAA AIGFS contiguous native six-hour APCP intervals; approved Iran-only elevation correction';
        $g['attribution']='NOAA NCEP NOMADS';
    }
 }
 if ($p==='z500h') {
    $g['calculation']='native ECMWF AIFS 500 hPa geopotential height, decametres; no RH or terrain correction';
    $g['corrected']=false;
    unset($g['correction_version_sha256'],$g['dem_sha256'],$g['boundary_sha256'],$g['orography_sha256']);
    $g['height_basis']=$row['height_basis'];
    $g['official_height_sha256']=$row['official_height_sha256'];
    $g['pressure_level_hpa']=500;
    if ($model==='aifsw') {
        $g['distribution']='producer';
        $g['attribution']='ECMWF Open Data (CC BY 4.0)';
    } elseif ($model==='jmag') {
        $g['calculation']='JMA GSM absolute 500 hPa height via Open-Meteo; verified original gpm convention restored; no RH or terrain correction';
        $g['verified_max_reference_error_m']=$row['verified_max_reference_error_m'];
        $g['upstream_conversion_sha256']=$row['upstream_conversion_sha256'];
    } elseif ($model==='arpegew') {
        $g['calculation']='native Météo-France ARPEGE 500 hPa geopotential height, decametres; no RH or terrain correction';
        $g['distribution']='producer';
        $g['attribution']='Météo-France Open Data (Licence Ouverte 2.0)';
        $g['verified_max_reference_error_m']=$row['verified_max_reference_error_m'];
    } elseif ($model==='aigfsw') {
        $g['calculation']='native NOAA AIGFS HGT at 500 hPa, geopotential decametres; no RH or terrain correction';
        $g['distribution']='producer';
        $g['attribution']='NOAA NCEP NOMADS';
        $g['verified_max_reference_error_m']=$row['verified_max_reference_error_m'];
    }
 }
 if ($p==='z500an') {
    $g['calculation']='model absolute 500 hPa geopotential height minus ERA5 1991–2020 mean for same calendar day and UTC hour; decametres';
    $g['corrected']=false;$g['distribution']='derived';
    $g['attribution']=($model==='jmag'?'Open-Meteo / JMA':$producer).' + Copernicus ERA5 (ARCO ERA5)';
    unset($g['correction_version_sha256'],$g['dem_sha256'],$g['boundary_sha256'],$g['orography_sha256']);
    foreach (['anomaly_basis','reference_source','reference_period','reference_sample_count','reference_array_sha256','reference_native_mean_sha256','reference_proof_sha256','reference_valid_utc','pressure_level_hpa','paired_height_image_sha256','paired_height_array_sha256','official_model_source_sha256'] as $field)
       $g[$field]=$row[$field];
 }
 $validated[$file]=['bytes'=>$b,'dst'=>$dst,'item'=>['r'=>'world','p'=>$p,'v'=>$v,'s'=>$lead,'g'=>$g]];
}
// Reuse the same existing model -> shared settings -> catalog sequence as begin.
// No new lock files. Recheck palettes after validating the uploaded payloads.
$gl=ms_p0_lock("$NWP/.lock");
$P=jload("$NWP/params.json",[]);$scales=jload("$NWP/scales.json",[]);
if (($requestsHeight || ($atomic!==null && isset($shadow['palettes']['z500h']))) && $heightEnabled && !ms_wp_add_height_schema($P,$scales)) jout(['error'=>'height descriptor changed'],409);
if ($requestsAnomaly && $heightEnabled && !ms_wp_add_anomaly_schema($P,$scales)) jout(['error'=>'anomaly descriptor changed'],409);
foreach ($approved as $row) {
    $p=$row['product'];[$palette,$unit]=$allowed[$p];
    if (($P[$p]['sc']??null)!==$palette||($P[$p]['unit']??null)!==$unit||!isset($scales[$palette]['c'],$scales[$palette]['e'])||!hash_equals($row['palette_sha256'],$paletteDigest($scales[$palette]))) jout(['error'=>'release palette changed'],409);
}
$releaseManifestLock=ms_p0_lock("$NWP/.mlock",true);
// All frames are verified before any raster/state change. Shared params/scales are read-only.
if ($atomic!==null) {
    // Check every staged identity, including original per-frame legend/digest stability.
    foreach ($validated as $file=>$q) {
        $i=$q['item'];
        if (array_key_exists($file,$shadow['items'])&&$shadow['items'][$file]!=$i) jout(['error'=>'staged provenance conflict'],409);
    }
    foreach ($approved as $i) {
        $pal=$i['palette'];$sig=$i['palette_sha256'];
        if (array_key_exists($pal,$shadow['palettes'])&&$shadow['palettes'][$pal]!==$sig) jout(['error'=>'staged palette changed'],409);
        $shadow['palettes'][$pal]=$sig;
    }
    // Any later shared palette edit aborts the entire rollover, even for a different product batch.
    foreach ($shadow['palettes'] as $pal=>$sig) {
        if (!isset($scales[$pal])||!$shaok($sig)||!hash_equals($sig,$paletteDigest($scales[$pal]))) jout(['error'=>'staged palette changed'],409);
    }
    ms14_dir("$MD/$run/world");
    foreach($validated as $file=>$q) {
        if (!is_file($q['dst'])&&!wsafe($q['dst'],$q['bytes'])) jout(['error'=>'release disk'],507);
        $shadow['items'][$file]=$q['item'];
    }
    if (!wsafe($shadowPath,$shadowPrefix.json_encode($shadow,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR))) jout(['error'=>'stage metadata disk'],507);
    if (count($shadow['items'])<count($atomicFrames)) {
        // Do not update live state or force new public manifest, and never prune.
        flock($releaseManifestLock,LOCK_UN);flock($gl,LOCK_UN);flock($lock,LOCK_UN);
        jout(['ok'=>true,'staged'=>true,'accepted'=>count($validated),'ready'=>count($shadow['items']),'expected'=>count($atomicFrames),'run'=>$run]);
    }
    if (count($shadow['items'])!==count($atomicFrames)) jout(['error'=>'atomic exact frame count mismatch'],409);
    foreach ($atomicFrames as $file=>$approvedSha) {
        if (($shadow['items'][$file]['g']['sha256']??null)!==$approvedSha) jout(['error'=>'atomic missing registration'],409);
        $target="$MD/$run/$file";ms14_path($target);
        if (!is_file($target)||!hash_equals($approvedSha,hash_file('sha256',$target))) jout(['error'=>'atomic missing raster'],409);
    }
    // Save the prior full state byte-for-byte. Existing history must not be overwritten.
    $retained="$MD/{$S['run']}/state.json";
    ms14_dir(dirname($retained));
    $original=ms14_read($SF,64*1048576,500);
    if (!hash_equals($atomic['previous_state_sha256'],hash('sha256',$original))) jout(['error'=>'atomic rollover previous state moved'],409);
    if (is_file($retained)) {
        if (!hash_equals($atomic['previous_state_sha256'],hash_file('sha256',$retained))) jout(['error'=>'prior archive already differs'],409);
    } elseif (!wsafe($retained,$original)) jout(['error'=>'archive disk'],507);
    $full=['run'=>$run,'publisher'=>'worldrelease-v2','name'=>$name,'label'=>$name,'started'=>gmdate('c'),
         'status'=>'complete','items'=>$shadow['items'],'info'=>['tclass'=>'daily','res'=>$res,'cyc'=>'00/06/12/18','prov'=>'Open-Meteo / '.$producer,'coverage'=>'approved release frames only'],
         'ended'=>gmdate('c'),'atomic_plan_sha256'=>$atomicPlanHash];
    if (ms_world_reviewed_full_horizon($model)!==null) {
        $full['verified_full_world_rain']=true;
        $full['info']['coverage']='verified complete six-hour precipitation windows';
        if ($model==='arpegew') $full['info']['prov']='Météo-France Open Data';
        if ($model==='aigfsw') $full['info']['prov']='NOAA NCEP NOMADS';
        if ($model==='aifsw') $full['info']['prov']='ECMWF Open Data';
    }
    // All assets already exist; a later manifest rebuild can only see the complete new state.
    jsave($SF,$full);manifest(true,$releaseManifestLock);
    flock($releaseManifestLock,LOCK_UN);flock($gl,LOCK_UN);flock($lock,LOCK_UN);
    // No deletion at all, including older history or the durable staging receipt.
    jout(['ok'=>true,'staged'=>false,'accepted'=>count($validated),'done'=>count($full['items']),'model'=>$model,'run'=>$run]);
}

ms14_dir("$MD/$run/world");
foreach($validated as $q) if(!is_file($q['dst'])&&!wsafe($q['dst'],$q['bytes'])) jout(['error'=>'release disk'],507);
if($S['run']!==$run){
 if($S['run']!==null){ms14_dir("$MD/{$S['run']}");jsave("$MD/{$S['run']}/state.json",$S);}
 $S=['run'=>$run,'publisher'=>'worldrelease-v2','name'=>$name,'label'=>$name,'started'=>gmdate('c'),'status'=>'complete','items'=>[],'info'=>['tclass'=>'daily','res'=>$res,'cyc'=>'00/06/12/18','prov'=>'Open-Meteo / '.$producer,'coverage'=>'approved release frames only']];
}
foreach($validated as $file=>$q)$S['items'][$file]=$q['item'];
$S['status']='complete';$S['ended']=gmdate('c');
jsave($SF,$S);manifest(true,$releaseManifestLock);flock($releaseManifestLock,LOCK_UN);flock($gl,LOCK_UN);
// Same two-cycle retention as legacy. Delete only older, verified publisher-owned runs,
// after the new catalog has been committed. Unknown or orphan folders are never deleted.
$owned=[];
foreach (glob("$MD/20*/state.json")?:[] as $old) {
    $oldRun=basename(dirname($old));
    if (!ms14_run($oldRun)||$oldRun>=$run||is_link(dirname($old))||is_link($old)) continue;
    $oldState=jload($old,null);
    if (($oldState['publisher']??null)==='worldrelease-v2'&&($oldState['run']??null)===$oldRun) $owned[$oldRun]=dirname($old);
}
krsort($owned);array_shift($owned);
foreach ($owned as $oldDir) rrmdir($oldDir);
flock($lock,LOCK_UN);
jout(['ok'=>true,'model'=>$model,'run'=>$run,'accepted'=>count($validated),'done'=>count($S['items']),'coverage'=>'approved release frames only']);

}

/* GEM native snow v1: exact-run and immutable paired assets. The client is the
 * authenticated, scientifically validated producer; this host verifies identity,
 * image structure, hashes, completeness, version and CAS, not meteorology. */
function gem_snow_sha($s): bool { return is_string($s) && preg_match('~^[a-f0-9]{64}$~D',$s)===1; }
function gem_snow_identity(string $run,$region,$pid,$lead): ?array {
    $spec=['s1'=>[1,1,72],'s3'=>[3,3,144],'s6'=>[6,6,240],'snow24'=>[24,6,240],'s48'=>[48,24,240],'s120'=>[120,24,240],'snowacc'=>[0,6,240]];
    if (!ms14_run($run) || !in_array(substr($run,-2),['00','12'],true) || !is_string($region) || !in_array($region,['me','iran','fars'],true) || !is_string($pid)) return null;
    if (is_string($lead) && preg_match('~^[1-9][0-9]{0,2}$~D',$lead)) $lead=(int)$lead;
    if (!is_int($lead)||$lead<=0) return null;
    $raw=str_ends_with($pid,'r'); $base=$raw?substr($pid,0,-1):$pid;
    if (!isset($spec[$base]) || ($raw&&$region!=='me')) return null;
    [$h,$cad,$last]=$spec[$base]; if ($lead<$h||$lead>$last) return null;
    $d=DateTimeImmutable::createFromFormat('!YmdH',$run,new DateTimeZone('UTC'));
    $vt=$d->add(new DateInterval('PT'.$lead.'H'));
    if (($h>=48&&$vt->format('H')!=='06')||($h<48&&$lead%$cad!==0)) return null;
    $v=$vt->format('YmdH'); $raster=$region.'/'.$pid.'_'.$v.($region==='me'?'.webp':'.png');
    $value=$region==='me'?'me/'.$pid.'V_'.$v.'.webp':null;
    return ['run'=>$run,'region'=>$region,'pid'=>$pid,'lead'=>$lead,'valid'=>$v,'raster'=>$raster,'value'=>$value,'leads'=>($h===0||$lead===$h)?[$lead]:[$lead-$h,$lead]];
}
function gem_snow_staged(array $id,$raster,$value=null): ?array {
    if (!gem_snow_sha($raster) || ($id['value']!==null&&!gem_snow_sha($value)) || ($id['value']===null&&$value!==null)) return null;
    $out=[$id['raster']=>$raster]; if ($id['value']!==null) $out[$id['value']]=$value; ksort($out,SORT_STRING); return $out;
}
function gem_snow_proof(array $id,$raw): ?array {
    if (!is_array($raw)||!array_is_list($raw)||count($raw)!==count($id['leads'])) return null;
    $proof=[];
    foreach ($raw as $i=>$p) {
        if (!is_array($p)||count($p)!==3||($p['lead']??null)!==$id['leads'][$i]||!gem_snow_sha($p['snow_sha256']??null)||!gem_snow_sha($p['precip_sha256']??null)) return null;
        $proof[]=[$p['lead'],$p['snow_sha256'],$p['precip_sha256']];
    }
    return $proof;
}
function gem_snow_version(array $id,string $revision,array $staged,array $proof): string {
    $rows=[]; ksort($staged,SORT_STRING); foreach ($staged as $p=>$h) $rows[]=[$p,$h];
    // Python PreparedCommit.version canonical JSON: recursively ordered keys,
    // all values ASCII, non-escaped slash and compact separators.
    $obj=['endpoints'=>$proof,'lead'=>$id['lead'],'model'=>'gem','p'=>$id['pid'],'producer'=>$revision,'r'=>$id['region'],'run'=>$id['run'],'staged'=>$rows];
    return hash('sha256',json_encode($obj,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR));
}
function gem_snow_image(string $b,array $id,bool $companion): bool {
    $webp=$id['region']==='me'; if ($companion&&!$webp) return false;
    if (!ms14_image($b,$webp)) return false;
    $i=@getimagesizefromstring($b); if (!$i) return false;
    if (!$webp) return strlen($b)>=5000&&$i[0]===760&&$i[1]===760;
    // Exact lossless VP8L single-image producer format, bounded point-bank height;
    // reader additionally validates actual CRC and point count before using V.
    if (strlen($b)<25||substr($b,12,4)!=='VP8L') return false;
    $n=unpack('V',substr($b,16,4))[1];
    if ($n<5||20+$n+($n&1)!==strlen($b)||ord($b[20])!==0x2f) return false;
    return $companion ? ($i[0]===64&&$i[1]>=1&&$i[1]<=64&&strlen($b)<=262144) : ($i[0]===1440&&$i[1]===960);
}
function gem_snow_item_matches(array $id,$row): bool {
    return is_array($row)&&($row['r']??null)===$id['region']&&($row['p']??null)===$id['pid']&&($row['v']??null)===$id['valid']&&($row['s']??null)===$id['lead'];
}
function gem_snow_catalog_item(string $model,string $run,string $file,array $row,array &$item): bool {
    if ($model!=='gem'||!array_key_exists('sv',$row)) return true;
    $id=gem_snow_identity($run,$row['r']??null,$row['p']??null,$row['s']??null);
    // Malformed strict state is withheld, never exposed as a legacy URL.
    if (!$id||$file!==$id['raster']||!gem_snow_item_matches($id,$row)||!gem_snow_sha($row['sv'])) return false;
    $item['sv']=$row['sv']; return true;
}
function gem_snow_legacy_collision(string $model,string $file,array $state): bool {
    if ($model!=='gem') return false;
    // Companions are not state rows; normalize the *logical* product/time,
    // including a wrong extension, so legacy put cannot insert a duplicate
    // unversioned catalog row next to an admitted strict row.
    if(!preg_match('~^(me|iran|fars)/([a-zA-Z0-9]{1,11})_(20\d{8})\.(png|webp)$~D',$file,$m)) return false;
    $pid=preg_replace('~[LVWH]$~D','',$m[2]);
    $raster=$m[1].'/'.$pid.'_'.$m[3].($m[1]==='me'?'.webp':'.png');
    $row=$state['items'][$raster]??null;
    return is_array($row)&&array_key_exists('sv',$row);
}
function gem_snow_readback(string $MD,array $id,?string $sv): array {
    $base=$MD.'/'.$id['run'].($sv===null?'':'/snowv/'.$sv);
    $out=[]; foreach (array_filter([$id['raster'],$id['value']]) as $p) {
        $f=$base.'/'.$p; ms14_path($f);
        $sz=is_file($f)?@filesize($f):false;
        $out[$p]=($sz!==false&&$sz>0&&$sz<=16*1048576)?(@hash_file('sha256',$f)?:null):null;
    }
    ksort($out,SORT_STRING); return $out;
}
function gem_snow_public_pointer(array $catalog,array $id): array {
    $bad=['present'=>false,'sv'=>null];
    $m=$catalog['models']['gem']??null; if (!is_array($m)) return $bad;
    if (($m['run']??null)===$id['run']) $items=$catalog['items']??null;
    elseif (($m['prev']['run']??null)===$id['run']) $items=$catalog['items_prev']??null;
    else return $bad;
    if (!is_array($items)) return $bad; $found=0;$sv=null;
    foreach ($items as $i) {
        if (!is_array($i)||($i['m']??null)!=='gem'||($i['r']??null)!==$id['region']||($i['p']??null)!==$id['pid']||($i['v']??null)!==$id['valid']) continue;
        if (++$found!==1||!gem_snow_item_matches($id,$i)) return $bad;
        if(array_key_exists('sv',$i)) {if(!gem_snow_sha($i['sv']))return $bad;$sv=$i['sv'];}
    }
    return $found===1?['present'=>true,'sv'=>$sv]:$bad;
}
function gem_snow_public_row(array $catalog,array $id,?string $sv): bool {
    $found=gem_snow_public_pointer($catalog,$id);return $found['present']&&$found['sv']===$sv;
}
function gem_snow_public_snapshot(array $id,?string $sv): array {
    global $DATA; $path="$DATA/manifest.json"; ms14_path($path);
    if (!is_file($path)) return ['manifest_sha256'=>null,'manifest_sv'=>null,'manifest_verified'=>false];
    $b=ms14_read($path,64*1048576,500); $j=json_decode($b,true,128);
    $found=is_array($j)?gem_snow_public_pointer($j,$id):['present'=>false,'sv'=>null];
    return ['manifest_sha256'=>hash('sha256',$b),'manifest_sv'=>$found['sv'],'manifest_verified'=>$found['present']&&$found['sv']===$sv];
}
function gem_snow_status(string $MD,array $id,array $state,string $raw): array {
    $row=$state['items'][$id['raster']]??null; $exists=array_key_exists($id['raster'],$state['items']);
    if ($exists&&!gem_snow_item_matches($id,$row)) jout(['error'=>'GEM item identity'],409);
    $sv=$exists?($row['sv']??null):null;
    if ($exists&&array_key_exists('sv',$row)&&!gem_snow_sha($sv)) jout(['error'=>'GEM version invalid'],409);
    $read=$exists?gem_snow_readback($MD,$id,$sv):[];
    $expected=$sv===null?null:($row['sg']['staged']??null); if(is_array($expected)) ksort($expected,SORT_STRING);
    $verified=$sv!==null&&is_array($expected)&&$read===$expected&&!in_array(null,$read,true);
    $pub=gem_snow_public_snapshot($id,$sv); if (!$exists) $pub['manifest_verified']=false;
    return ['ok'=>true,'run'=>$id['run'],'region'=>$id['region'],'pid'=>$id['pid'],'lead'=>$id['lead'],'valid'=>$id['valid'],'exists'=>$exists,'sv'=>$sv,'state_sha256'=>hash('sha256',$raw),'readback'=>(object)$read,'readback_verified'=>$verified]+$pub;
}
function gem_snow_stage(string $path,string $bytes): ?string {
    ms14_path($path); $dir=dirname($path); ms14_path($dir);
    if(!is_dir($dir)) return null;
    $tmp=$dir.'/.gemsnow-'.bin2hex(random_bytes(16)).'.tmp';
    $h=@fopen($tmp,'xb'); if($h===false) return null;
    $n=@fwrite($h,$bytes); $ok=$n===strlen($bytes)&&@fflush($h);
    if ($ok&&function_exists('fsync')) $ok=@fsync($h);
    fclose($h); if(!$ok){@unlink($tmp);return null;} return $tmp;
}
function gem_snow_publish(string $SF,array $next,string $oldRaw,array $id,string $sv,$ml,bool $mutate): void {
    global $DATA;
    // Build before changing state, while the model and manifest locks are held.
    $man=manifest(true,$ml,[$SF=>$next],true);
    if (!is_array($man)||!gem_snow_public_row($man,$id,$sv)) jout(['error'=>'GEM catalog candidate mismatch'],409);
    $jsonFlags=JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR;
    $stateBytes=json_encode($next,$jsonFlags); $manBytes=json_encode($man,$jsonFlags);
    $mp="$DATA/manifest.json"; $st=$mutate?gem_snow_stage($SF,$stateBytes):null;
    if($mutate&&$st===null) jout(['error'=>'GEM state stage'],507);
    $mt=gem_snow_stage($mp,$manBytes);
    if($mt===null){if($st!==null)@unlink($st);jout(['error'=>'GEM manifest stage'],507);}
    // A crash after state rename can leave a stale catalog but never half a pair:
    // old and new URLs are immutable. Exact-version retry republishes the catalog.
    if (!hash_equals(hash('sha256',$oldRaw),(@hash_file('sha256',$SF)?:''))) { if($st!==null)@unlink($st);@unlink($mt);jout(['error'=>'GEM state changed','retry'=>1],409); }
    if($mutate&&!@rename($st,$SF)){@unlink($st);@unlink($mt);jout(['error'=>'GEM state commit'],507);}
    if(!@rename($mt,$mp)){
        @unlink($mt); $rolled=!$mutate||wsafe($SF,$oldRaw);
        jout(['error'=>'GEM catalog commit','state_rolled_back'=>$rolled,'retry'=>1],507);
    }
}
function gem_snow_action(string $a,string $model,string $run,string $MD,string $SF,array $state,array $body): void {
    global $NWP;
    if ($model!=='gem'||$state['run']!==$run||!is_dir("$MD/$run")||!is_file($SF)) jout(['error'=>'GEM run mismatch'],409);
    if(in_array('gem',NWP_DROP(),true)) jout(['error'=>'GEM model disabled'],409);
    $id=gem_snow_identity($run,$body['region']??null,$body['pid']??null,$body['lead']??null); if (!$id) jout(['error'=>'GEM product identity'],400);
    $raw=ms14_read($SF,64*1048576,500); if(json_decode($raw,true,128)!==$state) jout(['error'=>'GEM state changed','retry'=>1],409);
    $item=$state['items'][$id['raster']]??null; $exists=array_key_exists($id['raster'],$state['items']);
    if($exists&&!gem_snow_item_matches($id,$item)) jout(['error'=>'GEM item identity'],409);
    $archived=$SF!=="$MD/state.json";
    if ($archived&&!$exists) jout(['error'=>'GEM archive item absent'],409);
    if($a==='gemSnowStatus') { $ml=ms_p0_lock("$NWP/.mlock"); jout(gem_snow_status($MD,$id,$state,$raw)); }
    $cas=$body['expected_state_sha256']??null; $revision=$body['producer_revision_sha']??null; $version=$body['expected_version']??null;
    if(!gem_snow_sha($cas)||!gem_snow_sha($revision)||!gem_snow_sha($version)) jout(['error'=>'GEM commit hashes'],400);
    if(!hash_equals($cas,hash('sha256',$raw))) jout(['error'=>'GEM state CAS','retry'=>1],409);
    $vsha=$body['value_sha256']??null;
    $staged=gem_snow_staged($id,$body['raster_sha256']??null,$vsha); $proofRaw=$body['proof_json']??null;
    if(!is_string($proofRaw)||strlen($proofRaw)>2048) jout(['error'=>'GEM proof'],400);
    $proof=gem_snow_proof($id,json_decode($proofRaw,true,8));
    if(!$staged||!$proof||!hash_equals($version,gem_snow_version($id,$revision,$staged,$proof))) jout(['error'=>'GEM version/proof mismatch'],400);
    $prior=$exists?($item['sv']??null):null;
    if($exists&&array_key_exists('sv',$item)&&!gem_snow_sha($prior)) jout(['error'=>'GEM previous version invalid'],409);
    $expectedExisting=$body['expected_existing_sv']??null; if($expectedExisting==='')$expectedExisting=null;
    if($expectedExisting!==null&&!gem_snow_sha($expectedExisting)) jout(['error'=>'GEM expected existing version'],400);
    if($prior!==$version&&$prior!==$expectedExisting) jout(['error'=>'GEM item CAS','retry'=>1],409);
    if($prior!==null&&$prior!==$version&&gem_snow_sha($item['sv_prev']??null)) jout(['error'=>'GEM version quota'],409);
    if($id['value']===null&&isset($_FILES['value'])) jout(['error'=>'GEM unexpected companion'],400);
    $raster=ms14_upload('raster',16*1048576); $value=$id['value']===null?null:ms14_upload('value',262144);
    $payload=[$id['raster']=>$raster]; if ($value!==null)$payload[$id['value']]=$value;
    foreach($payload as $p=>$bytes) if(!gem_snow_image($bytes,$id,$p===$id['value'])||!hash_equals($staged[$p],hash('sha256',$bytes))) jout(['error'=>'GEM image/hash mismatch'],400);
    $ml=ms_p0_lock("$NWP/.mlock");
    if (!hash_equals($cas,(@hash_file('sha256',$SF)?:''))) jout(['error'=>'GEM state CAS','retry'=>1],409);
    if($prior===$version){
        // Never write or overwrite immutable files on idempotent recovery.
        if(gem_snow_readback($MD,$id,$version)!==$staged) jout(['error'=>'GEM immutable readback mismatch'],409);
        $st=gem_snow_status($MD,$id,$state,$raw);
        if(!$st['readback_verified']) jout(['error'=>'GEM stored proof mismatch'],409);
        if(!$st['manifest_verified']) gem_snow_publish($SF,$state,$raw,$id,$version,$ml,false);
        $out=gem_snow_status($MD,$id,$state,$raw);
        if(!$out['manifest_verified']||!$out['readback_verified']) jout(['error'=>'GEM commit readback'],503);
        jout($out+['expected_state_sha256'=>$cas,'atomic_cas_verified'=>true]);
    }
    $dir="$MD/$run/snowv/$version/".$id['region']; ms14_path($dir);
    // Limit old and orphan immutable versions: at most 2 admitted versions and
    // at most 3 attempted version directories for one product/run/region.
    $attempted=glob("$MD/$run/snowv/*/".$id['raster'])?:[];
    if(count($attempted)>=3&&!is_file("$MD/$run/snowv/$version/".$id['raster'])) jout(['error'=>'GEM staged version quota'],409);
    $free=ms_p0_free_mb($MD); $need=2048+128+(int)ceil(array_sum(array_map('strlen',$payload))/1048576);
    if($free===null||$free<$need) jout(['error'=>'GEM free-space reserve'],507);
    ms14_dir($dir);
    foreach($payload as $p=>$bytes){
        $dst="$MD/$run/snowv/$version/$p"; ms14_path($dst);
        if(is_file($dst)) { if(!hash_equals($staged[$p],@hash_file('sha256',$dst)?:'')) jout(['error'=>'GEM immutable file conflict'],409); }
        elseif(!wsafe($dst,$bytes)) jout(['error'=>'GEM staged disk'],507);
    }
    if(gem_snow_readback($MD,$id,$version)!==$staged) jout(['error'=>'GEM staged readback mismatch'],507);
    // Keep previous pointer and its provenance; no automatic rollback to a
    // known-bad legacy tile. A later authorized rollback may use this evidence.
    $next=$state; $row=$exists?$item:['r'=>$id['region'],'p'=>$id['pid'],'v'=>$id['valid'],'s'=>$id['lead']];
    $row['sv_prev']=$prior;$row['sv_prev_exists']=$exists;
    $row['sv_prev_hashes']=$exists?gem_snow_readback($MD,$id,$prior):[];
    $row['sv_prev_proof']=$prior===null?null:($item['sg']??null);
    $row['sv']=$version;$row['sg']=['producer'=>$revision,'staged'=>$staged,'endpoints'=>$proof,'source'=>'eccc-gdps-snow-swe'];
    $next['items'][$id['raster']]=$row;
    gem_snow_publish($SF,$next,$raw,$id,$version,$ml,true);
    $actual=ms14_read($SF,64*1048576,500);
    if(json_decode($actual,true,128)!==$next) jout(['error'=>'GEM state readback'],503);
    $out=gem_snow_status($MD,$id,$next,$actual);
    if(!$out['manifest_verified']||!$out['readback_verified']) jout(['error'=>'GEM commit readback'],503);
    jout($out+['expected_state_sha256'=>$cas,'atomic_cas_verified'=>true]);
}


function terrain_sha($s): bool { return is_string($s) && preg_match('~^[a-f0-9]{64}$~D',$s)===1; }
function terrain_identity(string $run,$region,$pid,$lead): ?array {
    if(!ms14_run($run)||!in_array(substr($run,-2),['00','06','12','18'],true)||$region!=='me'||$pid!=='t2m') return null;
    if(is_string($lead)&&preg_match('~^(0|[1-9][0-9]{0,2})$~D',$lead))$lead=(int)$lead;
    $max=in_array(substr($run,-2),['00','12'],true)?360:144;
    if(!is_int($lead)||$lead<0||$lead>$max)return null;
    $d=DateTimeImmutable::createFromFormat('!YmdH',$run,new DateTimeZone('UTC'));$v=$d->add(new DateInterval('PT'.$lead.'H'))->format('YmdH');
    return ['run'=>$run,'region'=>'me','pid'=>'t2m','lead'=>$lead,'valid'=>$v,'raster'=>'me/t2m_'.$v.'.webp','value'=>'me/t2mV_'.$v.'.webp'];
}
function terrain_staged(array $id,$raster,$value=null): ?array {
    if (!terrain_sha($raster) || ($id['value']!==null&&!terrain_sha($value)) || ($id['value']===null&&$value!==null)) return null;
    $out=[$id['raster']=>$raster]; if ($id['value']!==null) $out[$id['value']]=$value; ksort($out,SORT_STRING); return $out;
}
function terrain_proof(array $id,$raw): ?array {
    $keys=['guard','static','raw_hsurf','consumed_hsurf','native_t2m','field','legacy_dem','legacy_taper','bank_crc','bank_count'];
    if(!is_array($raw)||count($raw)!==count($keys))return null;
    foreach(array_slice($keys,0,8) as $k)if(!terrain_sha($raw[$k]??null))return null;
    if($raw['guard']!=='6974efaa1ab72ece2f3af3f4fad09b1ce0c272bab01f83de776419ebfa44b33b'||$raw['static']!=='dfc280fb34c1d394f3efbc5c3e4d9f5efd805ea796fa887b7eda263aa66aadb7'||$raw['raw_hsurf']!=='5a7179879c38e9e206eb0ef08bd76065540a55eaa50b6eafa9e38454d84ce174'||$raw['consumed_hsurf']!=='d13bbdff4001877d4761584f08a2774b20a2b520173c2249c1a946ee3272b0c1'||$raw['legacy_dem']!=='1134fe07429b376a0afba555a4dfaa78c778b6f8dd24449d979dc103bc8c6891'||$raw['legacy_taper']!=='a3b16f9d05838c67f62168910b05a9a3b32034c2fe7674d5e8fb1f380c08d3fa'||($raw['bank_crc']??null)!==47174||($raw['bank_count']??null)!==1093)return null;
    ksort($raw,SORT_STRING);return $raw;
}
function terrain_version(array $id,string $revision,array $staged,array $proof): string {
    $rows=[]; ksort($staged,SORT_STRING); foreach ($staged as $p=>$h) $rows[]=[$p,$h];
    // Python PreparedCommit.version canonical JSON: recursively ordered keys,
    // all values ASCII, non-escaped slash and compact separators.
    $obj=['lead'=>$id['lead'],'model'=>'ecmwf9','p'=>$id['pid'],'producer'=>$revision,'proof'=>$proof,'r'=>$id['region'],'run'=>$id['run'],'staged'=>$rows];
    return hash('sha256',json_encode($obj,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR));
}
function terrain_image(string $b,array $id,bool $companion): bool {
    $webp=$id['region']==='me'; if ($companion&&!$webp) return false;
    if (!ms14_image($b,$webp)) return false;
    $i=@getimagesizefromstring($b); if (!$i) return false;
    if (!$webp) return strlen($b)>=5000&&$i[0]===760&&$i[1]===760;
    // Exact lossless VP8L single-image producer format, bounded point-bank height;
    // reader additionally validates actual CRC and point count before using V.
    if (strlen($b)<25||substr($b,12,4)!=='VP8L') return false;
    $n=unpack('V',substr($b,16,4))[1];
    if ($n<5||20+$n+($n&1)!==strlen($b)||ord($b[20])!==0x2f) return false;
    return $companion ? ($i[0]===64&&$i[1]===18&&strlen($b)<=262144) : ($i[0]===1440&&$i[1]===960);
}
function terrain_item_matches(array $id,$row): bool {
    return is_array($row)&&($row['r']??null)===$id['region']&&($row['p']??null)===$id['pid']&&($row['v']??null)===$id['valid']&&($row['s']??null)===$id['lead'];
}
function terrain_catalog_item(string $model,string $run,string $file,array $row,array &$item): bool {
    if (!array_key_exists('tv',$row)) return true; if($model!=='ecmwf9')return false;
    $id=terrain_identity($run,$row['r']??null,$row['p']??null,$row['s']??null);
    // Malformed strict state is withheld, never exposed as a legacy URL.
    if (!$id||$file!==$id['raster']||!terrain_item_matches($id,$row)||!terrain_sha($row['tv'])) return false;
    $staged=$row['tg']['staged']??null; if(!is_array($staged)||count($staged)!==2||!terrain_sha($staged[$id['raster']]??null)||!terrain_sha($staged[$id['value']]??null))return false; $item['tv']=$row['tv']; $item['tr']=$staged[$id['raster']]; $item['tx']=$staged[$id['value']]; return true;
}
function terrain_legacy_collision(string $model,string $file,array $state): bool {
    if($model!=='ecmwf9'||!preg_match('~^me/t2m(?:V)?_(20\d{8})\.(png|webp)$~D',$file,$m))return false;
    $row=$state['items']['me/t2m_'.$m[1].'.webp']??null;
    return is_array($row)&&array_key_exists('tv',$row);
}
function terrain_readback(string $MD,array $id,?string $sv): array {
    $base=$MD.'/'.$id['run'].($sv===null?'':'/terrainv/'.$sv);
    $out=[]; foreach (array_filter([$id['raster'],$id['value']]) as $p) {
        $f=$base.'/'.$p; ms14_path($f);
        $sz=is_file($f)?@filesize($f):false;
        $out[$p]=($sz!==false&&$sz>0&&$sz<=16*1048576)?(@hash_file('sha256',$f)?:null):null;
    }
    ksort($out,SORT_STRING); return $out;
}
function terrain_public_pointer(array $catalog,array $id): array {
    $bad=['present'=>false,'tv'=>null,'hashes'=>null];
    $m=$catalog['models']['ecmwf9']??null; if (!is_array($m)) return $bad;
    if (($m['run']??null)===$id['run']) $items=$catalog['items']??null;
    elseif (($m['prev']['run']??null)===$id['run']) $items=$catalog['items_prev']??null;
    else return $bad;
    if (!is_array($items)) return $bad; $found=0;$sv=null;$hashes=null;
    foreach ($items as $i) {
        if (!is_array($i)||($i['m']??null)!=='ecmwf9'||($i['r']??null)!==$id['region']||($i['p']??null)!==$id['pid']||($i['v']??null)!==$id['valid']) continue;
        if (++$found!==1||!terrain_item_matches($id,$i)) return $bad;
        if(array_key_exists('tv',$i)) {if(!terrain_sha($i['tv'])||!terrain_sha($i['tr']??null)||!terrain_sha($i['tx']??null))return $bad;$sv=$i['tv'];$hashes=[$id['raster']=>$i['tr'],$id['value']=>$i['tx']];ksort($hashes,SORT_STRING);}
    }
    return $found===1?['present'=>true,'tv'=>$sv,'hashes'=>$hashes]:$bad;
}
function terrain_public_row(array $catalog,array $id,?string $sv): bool {
    $found=terrain_public_pointer($catalog,$id);return $found['present']&&$found['tv']===$sv;
}
function terrain_public_snapshot(array $id,?string $sv,?array $expected=null): array {
    global $DATA; $path="$DATA/manifest.json"; ms14_path($path);
    if (!is_file($path)) return ['manifest_sha256'=>null,'manifest_tv'=>null,'manifest_verified'=>false];
    $b=ms14_read($path,64*1048576,500); $j=json_decode($b,true,128);
    $found=is_array($j)?terrain_public_pointer($j,$id):['present'=>false,'tv'=>null];
    return ['manifest_sha256'=>hash('sha256',$b),'manifest_tv'=>$found['tv'],'manifest_verified'=>$found['present']&&$found['tv']===$sv&&($sv===null||$found['hashes']===$expected)];
}
function terrain_status(string $MD,array $id,array $state,string $raw): array {
    $row=$state['items'][$id['raster']]??null; $exists=array_key_exists($id['raster'],$state['items']);
    if ($exists&&!terrain_item_matches($id,$row)) jout(['error'=>'Terrain item identity'],409);
    $sv=$exists?($row['tv']??null):null;
    if ($exists&&array_key_exists('tv',$row)&&!terrain_sha($sv)) jout(['error'=>'Terrain version invalid'],409);
    $read=$exists?terrain_readback($MD,$id,$sv):[];
    $expected=$sv===null?null:($row['tg']['staged']??null); if(is_array($expected)) ksort($expected,SORT_STRING);
    $verified=$sv!==null&&is_array($expected)&&$read===$expected&&!in_array(null,$read,true);
    $pub=terrain_public_snapshot($id,$sv,$expected); if (!$exists) $pub['manifest_verified']=false;
    return ['ok'=>true,'run'=>$id['run'],'region'=>$id['region'],'pid'=>$id['pid'],'lead'=>$id['lead'],'valid'=>$id['valid'],'exists'=>$exists,'tv'=>$sv,'state_sha256'=>hash('sha256',$raw),'readback'=>(object)$read,'readback_verified'=>$verified]+$pub;
}
function terrain_stage(string $path,string $bytes): ?string {
    ms14_path($path); $dir=dirname($path); ms14_path($dir);
    if(!is_dir($dir)) return null;
    $tmp=$dir.'/.terrain-'.bin2hex(random_bytes(16)).'.tmp';
    $h=@fopen($tmp,'xb'); if($h===false) return null;
    $n=@fwrite($h,$bytes); $ok=$n===strlen($bytes)&&@fflush($h);
    if ($ok&&function_exists('fsync')) $ok=@fsync($h);
    fclose($h); if(!$ok){@unlink($tmp);return null;} return $tmp;
}
function terrain_publish(string $SF,array $next,string $oldRaw,array $id,string $sv,$ml,bool $mutate): void {
    global $DATA;
    // Build before changing state, while the model and manifest locks are held.
    $man=manifest(true,$ml,[$SF=>$next],true);
    if (!is_array($man)||!terrain_public_row($man,$id,$sv)) jout(['error'=>'Terrain catalog candidate mismatch'],409);
    $jsonFlags=JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR;
    $stateBytes=json_encode($next,$jsonFlags); $manBytes=json_encode($man,$jsonFlags);
    $mp="$DATA/manifest.json"; $st=$mutate?terrain_stage($SF,$stateBytes):null;
    if($mutate&&$st===null) jout(['error'=>'Terrain state stage'],507);
    $mt=terrain_stage($mp,$manBytes);
    if($mt===null){if($st!==null)@unlink($st);jout(['error'=>'Terrain manifest stage'],507);}
    // A crash after state rename can leave a stale catalog but never half a pair:
    // old and new URLs are immutable. Exact-version retry republishes the catalog.
    if (!hash_equals(hash('sha256',$oldRaw),(@hash_file('sha256',$SF)?:''))) { if($st!==null)@unlink($st);@unlink($mt);jout(['error'=>'Terrain state changed','retry'=>1],409); }
    if($mutate&&!@rename($st,$SF)){@unlink($st);@unlink($mt);jout(['error'=>'Terrain state commit'],507);}
    if(!@rename($mt,$mp)){
        @unlink($mt); $rolled=!$mutate||wsafe($SF,$oldRaw);
        jout(['error'=>'Terrain catalog commit','state_rolled_back'=>$rolled,'retry'=>1],507);
    }
}
function terrain_action(string $a,string $model,string $run,string $MD,string $SF,array $state,array $body): void {
    global $NWP;
    if ($model!=='ecmwf9'||$state['run']!==$run||!is_dir("$MD/$run")||!is_file($SF)) jout(['error'=>'Terrain run mismatch'],409);
    if(in_array('ecmwf9',NWP_DROP(),true)) jout(['error'=>'Terrain model disabled'],409);
    $id=terrain_identity($run,$body['region']??null,$body['pid']??null,$body['lead']??null); if (!$id) jout(['error'=>'Terrain product identity'],400);
    $raw=ms14_read($SF,64*1048576,500); if(json_decode($raw,true,128)!==$state) jout(['error'=>'Terrain state changed','retry'=>1],409);
    $item=$state['items'][$id['raster']]??null; $exists=array_key_exists($id['raster'],$state['items']);
    if($exists&&!terrain_item_matches($id,$item)) jout(['error'=>'Terrain item identity'],409);
    $archived=$SF!=="$MD/state.json";
    if ($archived) jout(['error'=>'Terrain active cycle only'],409);
    if($a==='terrainStatus') { $ml=ms_p0_lock("$NWP/.mlock"); jout(terrain_status($MD,$id,$state,$raw)); }
    $cas=$body['expected_state_sha256']??null; $revision=$body['producer_revision_sha']??null; $version=$body['expected_version']??null;
    if(!terrain_sha($cas)||!terrain_sha($revision)||!terrain_sha($version)) jout(['error'=>'Terrain commit hashes'],400);
    if(!hash_equals($cas,hash('sha256',$raw))) jout(['error'=>'Terrain state CAS','retry'=>1],409);
    $vsha=$body['value_sha256']??null;
    $staged=terrain_staged($id,$body['raster_sha256']??null,$vsha); $proofRaw=$body['proof_json']??null;
    if(!is_string($proofRaw)||strlen($proofRaw)>2048) jout(['error'=>'Terrain proof'],400);
    $proof=terrain_proof($id,json_decode($proofRaw,true,8));
    if(!$staged||!$proof||!hash_equals($version,terrain_version($id,$revision,$staged,$proof))) jout(['error'=>'Terrain version/proof mismatch'],400);
    $prior=$exists?($item['tv']??null):null;
    if($exists&&$prior!==$version)jout(['error'=>'Terrain no existing frame replacement'],409);
    if($exists&&array_key_exists('tv',$item)&&!terrain_sha($prior)) jout(['error'=>'Terrain previous version invalid'],409);
    $expectedExisting=$body['expected_existing_tv']??null; if($expectedExisting==='')$expectedExisting=null;
    if($expectedExisting!==null&&!terrain_sha($expectedExisting)) jout(['error'=>'Terrain expected existing version'],400);
    if($prior!==$version&&$prior!==$expectedExisting) jout(['error'=>'Terrain item CAS','retry'=>1],409);
    if($prior!==null&&$prior!==$version&&terrain_sha($item['tv_prev']??null)) jout(['error'=>'Terrain version quota'],409);
    if($id['value']===null&&isset($_FILES['value'])) jout(['error'=>'Terrain unexpected companion'],400);
    $raster=ms14_upload('raster',16*1048576); $value=$id['value']===null?null:ms14_upload('value',262144);
    $payload=[$id['raster']=>$raster]; if ($value!==null)$payload[$id['value']]=$value;
    foreach($payload as $p=>$bytes) if(!terrain_image($bytes,$id,$p===$id['value'])||!hash_equals($staged[$p],hash('sha256',$bytes))) jout(['error'=>'Terrain image/hash mismatch'],400);
    $ml=ms_p0_lock("$NWP/.mlock");
    if (!hash_equals($cas,(@hash_file('sha256',$SF)?:''))) jout(['error'=>'Terrain state CAS','retry'=>1],409);
    if($prior===$version){
        // Never write or overwrite immutable files on idempotent recovery.
        if(terrain_readback($MD,$id,$version)!==$staged) jout(['error'=>'Terrain immutable readback mismatch'],409);
        $st=terrain_status($MD,$id,$state,$raw);
        if(!$st['readback_verified']) jout(['error'=>'Terrain stored proof mismatch'],409);
        if(!$st['manifest_verified']) terrain_publish($SF,$state,$raw,$id,$version,$ml,false);
        $out=terrain_status($MD,$id,$state,$raw);
        if(!$out['manifest_verified']||!$out['readback_verified']) jout(['error'=>'Terrain commit readback'],503);
        jout($out+['expected_state_sha256'=>$cas,'atomic_cas_verified'=>true]);
    }
    $dir="$MD/$run/terrainv/$version/".$id['region']; ms14_path($dir);
    // Limit old and orphan immutable versions: at most 2 admitted versions and
    // at most 3 attempted version directories for one product/run/region.
    $attempted=glob("$MD/$run/terrainv/*/".$id['raster'])?:[];
    if(count($attempted)>=2&&!is_file("$MD/$run/terrainv/$version/".$id['raster'])) jout(['error'=>'Terrain staged version quota'],409);
    $free=ms_p0_free_mb($MD); $need=2048+128+(int)ceil(array_sum(array_map('strlen',$payload))/1048576);
    if($free===null||$free<$need) jout(['error'=>'Terrain free-space reserve'],507);
    ms14_dir($dir);
    foreach($payload as $p=>$bytes){
        $dst="$MD/$run/terrainv/$version/$p"; ms14_path($dst);
        if(is_file($dst)) { if(!hash_equals($staged[$p],@hash_file('sha256',$dst)?:'')) jout(['error'=>'Terrain immutable file conflict'],409); }
        elseif(!wsafe($dst,$bytes)) jout(['error'=>'Terrain staged disk'],507);
    }
    if(terrain_readback($MD,$id,$version)!==$staged) jout(['error'=>'Terrain staged readback mismatch'],507);
    // Keep previous pointer and its provenance; no automatic rollback to a
    // known-bad legacy tile. A later authorized rollback may use this evidence.
    $next=$state; $row=$exists?$item:['r'=>$id['region'],'p'=>$id['pid'],'v'=>$id['valid'],'s'=>$id['lead']];
    $row['tv_prev']=$prior;$row['tv_prev_exists']=$exists;
    $row['tv_prev_hashes']=$exists?terrain_readback($MD,$id,$prior):[];
    $row['tv_prev_proof']=$prior===null?null:($item['tg']??null);
    $row['tv']=$version;$row['tg']=['producer'=>$revision,'staged'=>$staged,'proof'=>$proof,'source'=>'ecmwf9-dem150-hydro-v2'];
    $next['items'][$id['raster']]=$row;
    terrain_publish($SF,$next,$raw,$id,$version,$ml,true);
    $actual=ms14_read($SF,64*1048576,500);
    if(json_decode($actual,true,128)!==$next) jout(['error'=>'Terrain state readback'],503);
    $out=terrain_status($MD,$id,$next,$actual);
    if(!$out['manifest_verified']||!$out['readback_verified']) jout(['error'=>'Terrain commit readback'],503);
    jout($out+['expected_state_sha256'=>$cas,'atomic_cas_verified'=>true]);
}

if($terrainRoute)terrain_action($a,$model,$run,$MD,$SF,$S,$body);
if ($gemSnowRoute) gem_snow_action($a,$model,$run,$MD,$SF,$S,$body);
if ($a === 'begin') {
    $gl = ms_p0_lock("$NWP/.lock");        // r103: begin روی فایل‌های مشترک (params/cats/scales) می‌نویسد؛ فقط همین‌جا قفل سراسری
    if ($S['run'] !== $run) {
        if ($S['run'] && $run < $S['run']) jout(['error' => 'older run', 'run' => $S['run']], 409);
        $prev = ($S['run'] && is_dir("$MD/{$S['run']}")) ? (string)$S['run'] : null;          // اجرای جاری فعلی ← «اجرای قبلی»
        if ($prev !== null) { $S['status'] = $S['status'] ?? 'downloading'; jsave("$MD/$prev/state.json", $S); }
        // Keep the last completed run on disk across interrupted/empty cycles.
        $previousComplete = $prev !== null && ($S['status'] ?? '') === 'complete' && $S['items'] !== [];
        $S = ['run' => $run, 'name' => (string)($body['name'] ?? $model), 'label' => (string)($body['label'] ?? $model), 'started' => gmdate('c'), 'status' => 'downloading', 'items' => []];
        $inf = is_array($body['info'] ?? null) ? $body['info'] : []; $S['info'] = ['tclass' => preg_match('~^(daily|weekly|monthly|seasonal|ens)$~D', (string)($inf['tclass'] ?? '')) ? $inf['tclass'] : 'daily',
            'res' => ms14_substr((string)($inf['res'] ?? ''), 0, 60), 'cyc' => ms14_substr((string)($inf['cyc'] ?? ''), 0, 30), 'prov' => ms14_substr((string)($inf['prov'] ?? ''), 0, 60)];
        jsave($SF, $S); logl("شروع $model $run");
        if (!empty($body['params']) && is_array($body['params'])) { $P = jload("$NWP/params.json", []); foreach ($body['params'] as $id => $p) if (preg_match('~^[a-z0-9]{1,10}$~D', (string)$id)) $P[$id] = ['fa' => (string)($p['fa'] ?? $id), 'unit' => (string)($p['unit'] ?? ''),
            'cat' => preg_replace('~[^a-z]~', '', (string)($p['cat'] ?? '')), 'o' => (int)($p['o'] ?? 0), 'sc' => preg_replace('~[^a-z0-9_]~', '', (string)($p['sc'] ?? '')), 'mu' => (string)($p['mu'] ?? ($p['unit'] ?? '')),
            'alt' => preg_replace('~[^a-z0-9]~', '', (string)($p['alt'] ?? '')), 'me' => (int)($p['me'] ?? 0), 'ln' => (int)($p['ln'] ?? 0)]; jsave("$NWP/params.json", $P); }
        if (!empty($body['cats']) && is_array($body['cats'])) { $Cc = []; foreach ($body['cats'] as $c) if (isset($c['id'])) $Cc[] = ['id' => preg_replace('~[^a-z]~', '', (string)$c['id']), 'fa' => ms14_substr((string)($c['fa'] ?? ''), 0, 60), 'o' => (int)($c['o'] ?? 0)]; jsave("$NWP/cats.json", $Cc); }
        if (!empty($body['scales']) && is_array($body['scales'])) { $Sc = jload("$NWP/scales.json", []); foreach ($body['scales'] as $k => $v) if (preg_match('~^[a-z0-9_]{2,16}$~D', (string)$k) && is_array($v['c'] ?? null) && is_array($v['e'] ?? null)) $Sc[$k] = $v; jsave("$NWP/scales.json", $Sc); }
        manifest(true);
        // Prune only once the new catalog is committed, under the same model lock.
        // Unknown, future and separately published archives are not cleanup candidates.
        if ($previousComplete && !in_array($model,['gem','mm'],true) && !in_array($model, NWP_DROP(), true)) {
            $archiveMax = 64 * 1048576;
            foreach (glob("$MD/20*/state.json") ?: [] as $old) {
                $dir = dirname($old); $id = basename($dir);
                if (!ms14_run($id) || $id >= $prev || is_link($dir) || is_link($old) || !is_file($old)) continue;
                $raw = @file_get_contents($old, false, null, 0, $archiveMax + 1);
                if ($raw === false || strlen($raw) > $archiveMax) continue;
                $archived = json_decode($raw, true, 128);
                unset($raw);
                $owned = is_array($archived) && ($archived['run'] ?? null) === $id
                    && is_array($archived['items'] ?? null) && !array_key_exists('publisher', $archived);
                unset($archived);
                if (!$owned) continue;
                try {
                    rrmdir($dir);
                } catch (UnexpectedValueException $e) {
                    // Publication already succeeded. Optional cleanup can wait for the next cycle.
                }
                clearstatcache(true, $dir);
                logl(is_dir($dir) ? "deferred archive cleanup $model/$id" : "pruned legacy archive $model/$id");
            }
        }
    }
    jout(['run' => $S['run'], 'have' => array_keys($S['items'])] + caps());
}
if ($a === 'worldsync') {
    if ($S['run'] !== $run) jout(['error'=>'run mismatch','run'=>$S['run']],409);
    manifest(true); flock($lock,LOCK_UN); jout(['ok'=>true,'run'=>$run]);
}
if ($a === 'worldput') {
    if ($S['run'] !== $run || !is_array($S['items'] ?? null)) jout(['error'=>'run mismatch','run'=>$S['run']],409);
    if (in_array($model,NWP_DROP(),true)) jout(['error'=>'model disabled'],409);
    // Initial allowlist contains only products whose regional definitions and
    // palettes match the verified world stage. Basic Z500 is a different product.
    $allowed=['cape'=>'cape','cin'=>'cin','li'=>'li','ki'=>'ki','si'=>'si','tt'=>'tt','gdi'=>'gdi','shw'=>'shw','lr75'=>'lr','lr85'=>'lr','sh85'=>'shr','sh06'=>'shr','ko'=>'ko','swt'=>'swt','refl'=>'refl','sigwx'=>'sigwx'];
    $sources=['ecmwf'=>['ecmwf_ifs'=>'9 km','ecmwf_ifs025'=>'28 km'],'gfs'=>['ncep_gfs013'=>'13 km','ncep_gfs025'=>'28 km'],'icon'=>['dwd_icon'=>'13 km'],'ukmo'=>['ukmo_global_deterministic_10km'=>'10 km'],'gem'=>['cmc_gem_gdps_15km'=>'15 km','cmc_gem_gdps'=>'15 km','msc_gdps_official'=>'15 km']];
    $file=(string)($body['file']??'');
    if (!preg_match('~^world/([a-z0-9]{1,10})_(20\d{8})\.webp$~D',$file,$m) || !isset($allowed[$m[1]])) jout(['error'=>'world file'],400);
    $p=$m[1]; $v=$m[2];
    $parse=function(string $x) { $dt=DateTimeImmutable::createFromFormat('!YmdH',$x,new DateTimeZone('UTC')); return $dt && $dt->format('YmdH')===$x ? $dt : null; };
    $rt=$parse($run); $vt=$parse($v); $lead=$rt&&$vt?($vt->getTimestamp()-$rt->getTimestamp())/3600:-1;
    if (!$rt || !$vt || !in_array((int)$rt->format('H'),[0,6,12,18],true) || $lead<0 || $lead>384 || ((int)$lead)%6!==0) jout(['error'=>'world time'],400);
    $raw=(string)($body['meta']??''); if (strlen($raw)>8192) jout(['error'=>'metadata size'],400);
    $g=json_decode($raw,true); $dom=is_array($g)?($g['field_source_domain']??''):'';
    if (!is_array($g) || !is_string($dom) || !isset($sources[$model][$dom]) || ($g['nominal_resolution']??null)!==$sources[$model][$dom]
        || ($g['logical_model']??null)!==$model || ($g['variable']??null)!==$p || ($g['lead_hours']??null)!==(int)$lead
        || ($g['init_utc']??null)!==$rt->format('Y-m-d\TH:i:s\Z') || ($g['valid_utc']??null)!==$vt->format('Y-m-d\TH:i:s\Z')
        || ($g['palette']??null)!==$allowed[$p] || ($g['projection']??null)!=='EPSG:4326 equirectangular'
        || ($g['bbox_wgs84']??null)!==[-180,-90,180,90] || !is_string($g['calculation']??null) || strlen($g['calculation'])>160
        || !preg_match('~^[a-f0-9]{64}$~D',(string)($g['sha256']??''))) jout(['error'=>'world provenance'],400);
    // V114: official GEM provenance is restricted to validated GDPS inputs.
    if ($dom==='msc_gdps_official') {
        $lic='ECCC Data Services End-use Licence v2.1.1; https://eccc-msc.github.io/open-data/licence/readme_en/';
        $attr='Data Source: Environment and Climate Change Canada';
        $refs=$g['source_fields']??null; $deps=$g['input_variables']??null;
        if ($model!=='gem'||!in_array((int)$rt->format('H'),[0,12],true)||$lead>240||($g['distribution']??null)!=='producer'||($g['source_licence']??null)!==$lic||($g['attribution']??null)!==$attr||($g['producer']??null)!=='Environment and Climate Change Canada'||!is_array($refs)||!is_array($deps)||!$deps||count($deps)>17||count($refs)!==count($deps)||in_array($p,['refl','sigwx','cape','cin'],true)) jout(['error'=>'official GEM provenance'],400);
        $names=['surface_pressure'=>'Pressure_Sfc','pressure_msl'=>'Pressure_MSL','temperature_2m'=>'AirTemp_AGL-2m','relative_humidity_2m'=>'RelativeHumidity_AGL-2m','wind_u_component_10m'=>'WindU_AGL-10m','wind_v_component_10m'=>'WindV_AGL-10m'];
        foreach ([925,850,700,500] as $lev) foreach (['temperature'=>'AirTemp','relative_humidity'=>'RelativeHumidity','wind_u_component'=>'WindU','wind_v_component'=>'WindV','geopotential_height'=>'GeopotentialHeight'] as $k=>$nm) $names[$k.'_'.$lev.'hPa']=$nm.'_IsbL-'.sprintf('%04d',$lev);
        $lead3=sprintf('%03d',(int)$lead);$stem='https://dd.weather.gc.ca/'.$rt->format('Ymd').'/WXO-DD/model_gdps/15km/'.$rt->format('H').'/'.$lead3.'/'.$rt->format('Ymd\TH').'Z_MSC_GDPS_';
        $seen=[];
        foreach ($deps as $dep) {
            if (!is_string($dep)||!isset($names[$dep])||isset($seen[$dep])) jout(['error'=>'official GEM dependency'],400);
            $seen[$dep]=true;$ref=$refs[$dep]??null;
            if (!is_array($ref)||($ref['status']??null)!=='verified'||($ref['source_url']??null)!==$stem.$names[$dep].'_LatLon0.15_PT'.$lead3.'H.grib2'||($ref['grid']??null)!==[2400,1201]||($ref['origin']??null)!==[-180,-90]||($ref['spacing']??null)!==[.15,.15]) jout(['error'=>'official GEM input identity'],400);
        }
    } elseif (($g['distribution']??'intermediary')!=='intermediary') jout(['error'=>'unsupported distribution'],400);
    $P=jload("$NWP/params.json",[]); if (($P[$p]['sc']??null)!==$allowed[$p]) jout(['error'=>'world palette not registered'],409);
    $tmp=$_FILES['png']['tmp_name']??''; if (!is_string($tmp)||!is_uploaded_file($tmp)||filesize($tmp)>16*1024*1024) jout(['error'=>'world image'],400);
    $b=ms14_upload('png',16*1048576); $size=strlen($b); $img=@getimagesizefromstring($b);
    if ($size<100 || substr($b,0,4)!=='RIFF' || substr($b,8,4)!=='WEBP' || unpack('V',substr($b,4,4))[1]!==$size-8
        || !$img || $img[2]!==IMAGETYPE_WEBP || $img[0]<720 || $img[1]<360 || $img[0]>7200 || $img[1]>3601
        || ($g['source_grid']??null)!==[$img[0],$img[1]] || !hash_equals($g['sha256'],hash('sha256',$b))) jout(['error'=>'world image integrity'],400);
    $origin=$g['source_grid_origin']??null; $spacing=$g['source_grid_spacing']??null;
    if (!is_array($origin)||count($origin)!==2||!is_array($spacing)||count($spacing)!==2) jout(['error'=>'world geometry'],400);
    foreach (array_merge($origin,$spacing) as $n) if ((!is_int($n)&&!is_float($n))||!is_finite((float)$n)) jout(['error'=>'world geometry'],400);
    [$lon,$lat]=$origin;[$dx,$dy]=$spacing;
    if ($dx<=0||$dy<=0||abs($lon-$dx/2+180)>.3||abs($lon+($img[0]-.5)*$dx-180)>.3||abs($lat-$dy/2+90)>.3||abs($lat+($img[1]-.5)*$dy-90)>.3) jout(['error'=>'world geometry'],400);
    $fraction=$g['finite_fraction']??null; if ((!is_int($fraction)&&!is_float($fraction))||!is_finite((float)$fraction)||$fraction<0||$fraction>1) jout(['error'=>'world coverage'],400);
    $terrain=['ki'=>850,'si'=>850,'tt'=>850,'shw'=>850,'gdi'=>925,'ko'=>850,'swt'=>850,'lr75'=>700,'lr85'=>850,'sh85'=>850,'sh06'=>500,'li'=>500];
    if (($g['coverage_basis']??null)==='terrain_eligible_cells_v1') {
        $levels=$g['pressure_level_mask']??null; $total=$g['total_cells']??null;$ex=$g['terrain_excluded_cells']??null;$unknown=$g['pressure_unknown_cells']??null;$ok=$g['valid_cells']??null;
        if (!isset($terrain[$p])||!is_array($levels)||!$levels||array_diff($levels,[500,700,850,925])||max($levels)!==$terrain[$p]||empty($g['surface_pressure_basis'])
            || !is_int($total)||!is_int($ex)||!is_int($unknown)||!is_int($ok)||$total!==$img[0]*$img[1]||min($ex,$unknown,$ok)<0||$ex+$unknown+$ok>$total||$ex>.3*$total||abs($fraction-$ok/$total)>.0000051||$ok<.9*($total-$ex)) jout(['error'=>'world terrain coverage'],400);
    } elseif (isset($g['coverage_basis'])||!empty($g['pressure_level_mask'])||$fraction<.9) jout(['error'=>'world coverage'],400);
    if (in_array($p,['refl','sigwx'],true)) {
        $h=$g['interval_hours']??null;
        if (!in_array($h,[1,3,6],true)||($g['interval_end_utc']??null)!==$vt->format('Y-m-d\TH:i:s\Z')||$vt->getTimestamp()-3600*$h<$rt->getTimestamp()
            ||($g['interval_start_utc']??null)!==gmdate('Y-m-d\TH:i:s\Z',$vt->getTimestamp()-3600*$h)||($g['clear_value']??null)!==-1||empty($g['phase_basis'])||($g['precipitation_basis']??null)!=='native backward sum; raw model rate; not DEM corrected') jout(['error'=>'world weather interval'],400);
    }
    $dst="$MD/$run/$file"; if (is_link("$MD/$run")||is_link(dirname($dst))||is_link($dst)) jout(['error'=>'unsafe world path'],409);
    // No alternate copy: a current-run frame is immutable. Retries are safe.
    if (is_file($dst) && !hash_equals($g['sha256'],hash_file('sha256',$dst))) jout(['error'=>'world frame conflict'],409);
    ms14_dir(dirname($dst));
    if (!is_file($dst) && !wsafe($dst,$b)) jout(['error'=>'disk'],507);
    $keep=['field_source_domain','nominal_resolution','sha256','source_grid','source_grid_origin','source_grid_spacing','projection','bbox_wgs84','finite_fraction','coverage_basis','total_cells','terrain_excluded_cells','pressure_unknown_cells','valid_cells','pressure_level_mask','surface_pressure_basis','calculation','interval_hours','interval_start_utc','interval_end_utc','clear_value','phase_basis','precipitation_basis','palette'];
    // Preserve bounded source labels in shared manifest, not full per-input URL lists.
    if ($dom==='msc_gdps_official') $keep=array_merge($keep,['distribution','producer','source_licence','attribution']);
    $S['items'][$file]=['r'=>'world','p'=>$p,'v'=>$v,'s'=>(int)$lead,'g'=>array_intersect_key($g,array_flip($keep))];
    jsave($SF,$S); flock($lock,LOCK_UN);
    jout(['ok'=>true,'file'=>$file,'run'=>$run,'sha256'=>$g['sha256']]);
}
if ($a === 'putm') {      // r114: چند نقشه در یک درخواست؛ state.json فقط یک بار نوشته می‌شود
    if ($run !== $S['run']) jout(['error' => 'run mismatch', 'run' => $S['run']], 409);
    $L = json_decode((string)($_POST['list'] ?? '[]'), true); $F = $_FILES['png'] ?? null;
    if (!is_array($L) || !array_is_list($L) || count($L)>max(1,(int)ini_get('max_file_uploads')) || !$L || !$F || !is_array($F['tmp_name'] ?? null)) jout(['error' => 'no files'], 400);
    $ok = 0; $bad = [];
    foreach ($L as $i => $it) {
        if (!is_array($it) || !is_string($it['file']??null)) { $bad[]='invalid item'; continue; }
        $file = $it['file']; $tmp = $F['tmp_name'][$i] ?? '';
        if (!preg_match('~^(iran|fars|me|eu)/[a-zA-Z0-9]{1,11}_20\d{8}\.(png|webp)$~D', $file) || !is_string($tmp) || $tmp === '' || !is_uploaded_file($tmp)) { $bad[] = $file; continue; }
        if (($F['error'][$i]??null)!==UPLOAD_ERR_OK || ($sz=@filesize($tmp))===false || $sz>16*1048576) { $bad[]=$file; continue; }
        if (terrain_legacy_collision($model,$file,$S)||gem_snow_legacy_collision($model,$file,$S)) { $bad[]=$file; continue; }
        $b = ms14_upload('png',16*1048576,(int)$i); $isw = substr($file, -5) === '.webp';
        if ($isw ? (!ms14_image($b,true)) : (strlen($b) < 5000 || !ms14_image($b))) { $bad[] = $file; continue; }
        [$reg, $nm] = explode('/', $file); [$p, $v] = explode('_', preg_replace('~\.(png|webp)$~D', '', $nm));
        $dst = "$MD/$run/$file"; ms14_dir(dirname($dst)); if (!wsafe($dst, $b)) { jsave($SF, $S); jout(['error' => 'disk', 'n' => $ok], 507); } $ok++;
        if (in_array(substr($p, -1), ['L', 'V', 'W', 'H'], true)) continue;
        $meta = is_array($it['meta'] ?? null) ? $it['meta'] : [];
        $S['items'][$file] = ['r' => $reg, 'p' => $p, 'v' => $v, 's' => (int)($meta['s'] ?? 0)];
        if (isset($meta['w']) && preg_match('~^[a-z0-9:,]{1,90}$~D', (string)$meta['w'])) $S['items'][$file]['w'] = (string)$meta['w'];
    }
    jsave($SF, $S); flock($lock, LOCK_UN); manifest();
    jout(['ok' => true, 'n' => $ok, 'bad' => $bad, 'done' => count($S['items'])]);
}
if ($a === 'put') {
    if ($run !== $S['run']) jout(['error' => 'run mismatch', 'run' => $S['run']], 409);
    $file = (string)($body['file'] ?? '');
    if (!preg_match('~^(iran|fars|me|eu)/[a-zA-Z0-9]{1,11}_20\d{8}\.(png|webp)$~D', $file)) jout(['error' => 'file'], 400);
    if (terrain_legacy_collision($model,$file,$S)) jout(['error'=>'Terrain immutable version'],409);
    if (gem_snow_legacy_collision($model,$file,$S)) jout(['error'=>'GEM immutable version'],409);
    $b = ms14_upload('png',16*1048576);
    $isw = substr($file, -5) === '.webp';
    if ($isw ? (!ms14_image($b,true)) : (strlen($b) < 5000 || !ms14_image($b))) jout(['error' => 'bad image'], 400);
    $meta=json_decode($body['meta']??'{}',true); if (!is_array($meta)) jout(['error'=>'metadata'],400);
    [$reg, $nm] = explode('/', $file); [$p, $v] = explode('_', preg_replace('~\.(png|webp)$~D', '', $nm));
    $dst = "$MD/$run/$file"; ms14_dir(dirname($dst)); if (!wsafe($dst, $b)) jout(['error' => 'disk'], 507);
    if (in_array(substr($p, -1), ['L', 'V', 'W', 'H'], true)) jout(['ok' => true, 'line' => true]);          // لایهٔ خطوطِ کاشی؛ در فهرست جدا نمی‌آید
    $S['items'][$file] = ['r' => $reg, 'p' => $p, 'v' => $v, 's' => (int)($meta['s'] ?? 0)];
    if (isset($meta['w']) && preg_match('~^[a-z0-9:,]{1,90}$~D', (string)$meta['w'])) $S['items'][$file]['w'] = (string)$meta['w'];          // مالتی‌مدل: مدل‌های به‌کاررفته و وزن‌ها
    jsave($SF, $S);
    // فهرست کلی هر ۲۰ نقشه (و در پایان) بازسازی می‌شود تا هاست کند نشود
    flock($lock, LOCK_UN); if (count($S['items']) % 20 === 1) manifest();
    jout(['ok' => true, 'done' => count($S['items'])]);
}
// Retention is based on *published usable* cycles, not a status string which
// may stay "downloading" on interrupted or incremental workers. Caller owns
// the existing model lock; scope deliberately restricted to GEM and MM.
function ms_two_run_state(string $file,string $run): ?array {
    if (!ms14_run($run)||!is_file($file)||is_link($file)||is_link(dirname($file))) return null;
    $raw=@file_get_contents($file,false,null,0,64*1048576+1);
    if ($raw===false||strlen($raw)>64*1048576) return null;
    $s=json_decode($raw,true,128);
    return is_array($s)&&($s['run']??null)===$run&&is_array($s['items']??null)&&!array_key_exists('publisher',$s)?$s:null;
}
function ms_two_run_has_raster(string $dir,string $model,string $run,array $state,array $rows): bool {
    if (!$state['items']||!is_dir($dir)||is_link($dir)||!$rows) return false;
    // Find a real, advertised, non-versioned primary map. Versioned-only
    // cycles are deliberately HOLD rather than guessing an immutable URL.
    foreach ($rows as $r) {
        if (!is_array($r)||($r['m']??null)!==$model||isset($r['sv'])||isset($r['tv'])) continue;
        $rgn=$r['r']??null; $pid=$r['p']??null; $valid=$r['v']??null;
        if (!is_string($rgn)||!in_array($rgn,['me','iran','fars','eu'],true)||!is_string($pid)||!preg_match('~^[a-zA-Z0-9]{1,11}$~D',$pid)||!ms14_run($valid)||$valid<$run) continue;
        $file=$rgn.'/'.$pid.'_'.$valid.(($r['x']??null)==='webp'?'.webp':'.png');
        $item=$state['items'][$file]??null;
        if (!is_array($item)||($item['r']??null)!==$rgn||($item['p']??null)!==$pid||($item['v']??null)!==$valid||(int)($item['s']??-1)!==(int)($r['s']??-2)||array_key_exists('sv',$item)||array_key_exists('tv',$item)) continue;
        $p=$dir.'/'.$file;
        if (!is_file($p)||is_link(dirname($p))||is_link($p)) continue;
        $size=@filesize($p); if ($size===false||$size<30||$size>16*1048576) continue;
        $raw=@file_get_contents($p,false,null,0,16*1048576+1);
        if (is_string($raw)&&strlen($raw)===$size&&ms14_image($raw,($r['x']??null)==='webp')) return true;
    }
    return false;
}
function ms_two_run_plan(string $model,string $MD,string $run,array $catalog): array {
    if (!in_array($model,['gem','mm'],true)||!ms14_run($run)||basename($MD)!==$model||is_link($MD)||!is_dir($MD)) return [];
    if (in_array($model,NWP_DROP(),true)) return [];
    $m=$catalog['models'][$model]??null; $prev=$m['prev']['run']??null;
    if (!is_array($m)||($m['run']??null)!==$run||!ms14_run($prev)||$prev>=$run||!is_array($catalog['items']??null)||!is_array($catalog['items_prev']??null)) return [];
    $dirs=glob("$MD/20*",GLOB_ONLYDIR);
    if ($dirs===false||count($dirs)<3||count($dirs)>256) return [];
    $valid=[];
    foreach($dirs as $dir){$id=basename($dir);if(ms14_run($id)){if(is_link($dir)||$id>$run)return []; $valid[$id]=$dir;}}
    krsort($valid,SORT_STRING); $keys=array_keys($valid);
    if (count($keys)<3||(string)$keys[0]!==$run||(string)$keys[1]!==$prev) return [];
    $s=ms_two_run_state("$MD/state.json",$run); $p=ms_two_run_state("$MD/$prev/state.json",$prev);
    if (!$s||!$p||!ms_two_run_has_raster("$MD/$run",$model,$run,$s,$catalog['items'])||!ms_two_run_has_raster("$MD/$prev",$model,$prev,$p,$catalog['items_prev'])) return [];
    $old=[];
    foreach(array_slice($valid,2,null,true) as $id=>$dir){
        // Leave unknown ownership, orphan/staged runs and independent world
        // publishers untouched. This intentionally does not delete a symlink.
        if(ms_two_run_state("$dir/state.json",(string)$id)!==null) $old[]=$dir;
    }
    return $old;
}
// Delete descendants before the archive ownership marker. An interrupted
// or failed traversal keeps state.json, allowing the next sync to retry it.
// Caller continues to hold the existing model and manifest locks.
function ms_two_run_remove_owned_archive(string $dir): bool {
    $run=basename($dir); $marker=$dir.'/state.json';
    ms14_path($dir);
    if(ms_two_run_state($marker,$run)===null) return false;
    try {
        $files=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
        foreach($files as $f){
            $path=$f->getPathname();
            if($path===$marker) continue;
            // Do not follow directory symlinks; unlink the link itself.
            if($f->isLink()||!$f->isDir()){if(!@unlink($path))return false;}
            elseif(!@rmdir($path)) return false;
        }
    } catch(UnexpectedValueException $e){return false;}
    // Never remove the marker while any payload descendant persists.
    clearstatcache(true,$marker);
    if(@scandir($dir)!==['.','..','state.json']||ms_two_run_state($marker,$run)===null) return false;
    // At this point a crash between unlink and rmdir can only leave an empty
    // directory, not an unowned archive with surviving data.
    if(!@unlink($marker))return false;
    return @rmdir($dir);
}
function ms_two_run_after_sync(string $model,string $MD,string $run): int {
    global $NWP,$DATA;
    // Model lock is already held by sync/end dispatch. Use the existing
    // manifest lock in the same order as atomic terrain/GEM paths.
    $ml=ms_p0_lock("$NWP/.mlock");
    try {
        manifest(true,$ml);
        $catalog=jload("$DATA/manifest.json",null);
        if (!is_array($catalog)) return 0;
        $old=ms_two_run_plan($model,$MD,$run,$catalog);$n=0;
        foreach($old as $dir){
            ms_two_run_remove_owned_archive($dir);
            clearstatcache(true,$dir);
            if(!is_dir($dir)){$n++; logl("pruned two-run archive $model/".basename($dir));}
            else logl("deferred two-run archive $model/".basename($dir));
        }
        return $n;
    } finally { flock($ml,LOCK_UN); fclose($ml); }
}

if ($a === 'sync') { $pg = nwp_purge(); if (in_array($model,['gem','mm'],true)&&$run===$S['run']) { $ret=ms_two_run_after_sync($model,$MD,$run); jout(['ok'=>true,'purged'=>$pg,'retained_pruned'=>$ret]); } manifest(true); jout(['ok' => true, 'purged' => $pg]); }
if ($a === 'end') {
    if ($run === $S['run']) { $S['status'] = 'complete'; $S['ended'] = gmdate('c'); jsave($SF, $S); logl("پایان $model $run — " . count($S['items']) . ' نقشه'); }
    if (in_array($model,['gem','mm'],true)&&$run===$S['run']) { $ret=ms_two_run_after_sync($model,$MD,$run); flock($lock,LOCK_UN); jout(['ok'=>true,'retained_pruned'=>$ret]); }
    flock($lock, LOCK_UN); manifest(true); jout(['ok' => true]);
}
jout(['error' => 'bad action'], 400);
