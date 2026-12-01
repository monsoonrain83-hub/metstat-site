from pathlib import Path
import hashlib,sys
base,out=map(Path,sys.argv[1:3]); assert not out.exists()
b=base.read_bytes();assert hashlib.sha256(b).hexdigest()=='b462c7950bd4b5257e585d662260bd2473e5c56b78ec84899de29eb68d583df1'
s=b.decode()
a='''$body = $content;
if ($gzip && !$notModified && $method !== 'HEAD') {
    $compressed = gzencode($content, 4);
    if ($compressed === false) ms_catalog_error(503);
    $body = $compressed;
}'''
c='''// Optional per-pool, single-slot cache. The source is still read and validated
// on every request; a changed SHA-256 can never reuse an old representation.
function ms_catalog_gzip(string $content, string $hash): string|false {
    $key = 'metstat.catalog.gzip.v21e.' . hash('sha256', __FILE__);
    $enabled = function_exists('apcu_enabled') && function_exists('apcu_fetch') && function_exists('apcu_store') && apcu_enabled();
    if ($enabled) {
        try {
            $entry = @apcu_fetch($key, $hit);
            if ($hit && is_array($entry) && ($entry['hash'] ?? null) === $hash &&
                is_string($entry['body'] ?? null) && strlen($entry['body']) >= 18 &&
                strlen($entry['body']) <= 2 * 1024 * 1024 && str_starts_with($entry['body'], "\\x1f\\x8b\\x08")) {
                return $entry['body'];
            }
        } catch (Throwable $ignored) { /* Optional cache never blocks delivery. */ }
    }
    $compressed = gzencode($content, 5);
    if ($enabled && $compressed !== false && strlen($compressed) <= 2 * 1024 * 1024) {
        try { @apcu_store($key, ['hash' => $hash, 'body' => $compressed], 60); }
        catch (Throwable $ignored) { /* Serve the freshly compressed response. */ }
    }
    return $compressed;
}
$body = $content;
if ($gzip && !$notModified && $method !== 'HEAD') {
    $compressed = ms_catalog_gzip($content, $hash);
    if ($compressed === false) ms_catalog_error(503);
    $body = $compressed;
}'''
assert s.count(a)==1;s=s.replace(a,c)
out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(s.encode());print(hashlib.sha256(out.read_bytes()).hexdigest())
