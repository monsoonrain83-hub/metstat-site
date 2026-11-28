<?php
declare(strict_types=1);
require __DIR__.'/common.php';
if(!authenticated()){header('Location: index.php');exit;}
session_write_close();
?><!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MetStat | پیام‌ها و پیشنهادها</title><link rel="stylesheet" href="style.css"></head><body><main><h1>پیام‌ها و پیشنهادهای قله</h1><p><a href="index.php">بازگشت به مدیریت</a></p><button id="messages" type="button">پیام‌ها</button> <button id="peaks" type="button">پیشنهادهای قله</button><button id="peaksOnline" type="button">پیشنهادهای مسیر آنلاین</button><p id="status" role="status"></p><section id="rows"></section></main><script src="inbox.js" defer></script></body></html>
