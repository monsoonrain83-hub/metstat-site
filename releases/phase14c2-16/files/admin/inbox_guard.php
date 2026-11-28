<?php
declare(strict_types=1);
if (realpath($_SERVER['SCRIPT_FILENAME']??'')===__FILE__) {http_response_code(404);exit;}
require_once __DIR__.'/common.php';
function ms_inbox_guard(bool $write): string {
    require_admin();
    $token=csrf();
    if ($write) {
        $given=$_SERVER['HTTP_X_CSRF_TOKEN']??'';
        if (!is_string($given)||!hash_equals($token,$given)) {
            http_response_code(403); echo json_encode(['error'=>'csrf']); exit;
        }
    }
    session_write_close();
    return $token;
}
