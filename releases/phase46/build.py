"""Rebuild exact Phase46 admin-only files from the supplied Nov 30 baseline."""
from pathlib import Path
import hashlib
import re
import sys

BASE = {'index.php':'83cd5fbc09b70977e949fba7ab1f5c045f307836a64ab187002f7a49650a50e9','admin_v4.js':'da376329d2fcc27407ff51dd9b44b024ca019e345b49e25d96065d05d9d04825'}
RESULT = {'index.php':'20d3699b3135ca447ef2e086f7e572c969a4755a93a13db36b3986d425a3a23f','admin_v4.js':'8da690e2f82f979e887c57656fd52b9093d8086d67e6a62cc53fe604e2d0cf10','dashboard.css':'5e10f57bdf1912c0fdef261ec7073e3b708e687e10b7a772438a7a509e0c33ea'}

def sha(b): return hashlib.sha256(b).hexdigest()

def build(root,out):
    for name,digest in BASE.items():
        if sha((root/name).read_bytes())!=digest: raise ValueError('wrong host baseline: '+name)
    orig=s=(root/'index.php').read_text(encoding='utf-8')
    old=s[s.index('<?php if(!$auth):?>'):s.index('<?php else: ?>')]
    new='''<?php if(!$auth):?><main class="ms46-login-scene"><section class="ms46-login-card" aria-label="ورود مدیر MetStat"><div class="ms46-login-brand"><span class="ms46-brand-mark" aria-hidden="true">M</span><h1>MetStat</h1><p>مرکز مدیریت و پایش هواشناسی</p><svg class="ms46-circuit" viewBox="0 0 320 180" aria-hidden="true" focusable="false"><path d="M0 30H82L108 56H200L226 30H320M0 90H55L82 117H168L195 90H320M0 150H115L142 123H260L287 150H320" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="108" cy="56" r="5" fill="currentColor"/><circle cx="195" cy="90" r="5" fill="currentColor"/><circle cx="142" cy="123" r="5" fill="currentColor"/></svg></div><div class="ms46-login-form"><h2>ورود مدیر</h2><p>این بخش فقط برای مدیر سایت است.</p><?php if($err):?><p class="ms46-login-error" role="alert"><?=htmlspecialchars($err,ENT_QUOTES,'UTF-8')?></p><?php endif;?><form method="post"><input type="hidden" name="login" value="1"><input type="hidden" name="csrf" value="<?=htmlspecialchars($token,ENT_QUOTES,'UTF-8')?>"><label for="admin-password">رمز مدیر</label><input id="admin-password" type="password" name="password" autocomplete="current-password" required><button class="ms46-login-submit" type="submit">ورود به پنل</button></form><p><a href="../index.html">بازگشت به سایت</a></p></div></section></main>
'''
    s=s.replace(old,new)
    s=s.replace('<link rel="stylesheet" href="style.css?v=12"></head><body>','<link rel="stylesheet" href="style.css?v=12"><link rel="stylesheet" href="dashboard.css?v=46"></head><body class="ms46-admin">')
    start=s.index('<header>'); end=s.index('<main class="shell">',start)
    s=s[:start]+'''<header class="ms46-top"><div><strong>MetStat · مرکز مدیریت</strong><small>پایش عملیاتی، کنترل کیفیت و امنیت</small></div><nav><a href="../index.html">بازگشت به سایت</a><form method="post"><input name="csrf" type="hidden" value="<?=htmlspecialchars($token,ENT_QUOTES,'UTF-8')?>"><button class="quiet" name="logout" value="1">خروج</button></form></nav></header>
'''+s[end:]
    match=re.search(r'<div class="tabs" role="tablist">.*?</div>',s)
    if not match: raise ValueError('missing tab markup')
    nav=match.group(0).replace('<div class="tabs" role="tablist">','<nav class="tabs ms46-side" aria-label="بخش‌های مدیریت"><span class="ms46-side-title">فضای کار مدیریت</span>').replace('</div>','</nav>')
    nav=nav.replace('class="active"','class="active" aria-pressed="true"').replace('<button data-tab=','<button type="button" data-tab=')
    nav=re.sub(r'(<button type="button" data-tab="(?!health)[^"]+")',r'\1 aria-pressed="false"',nav)
    s=s[:match.start()]+s[match.end():]
    s=s.replace('<main class="shell">','<div class="ms46-workspace">'+nav+'<main class="shell ms46-main">',1).replace('</main><script>window.MS_ADMIN_CSRF','</main></div><script>window.MS_ADMIN_CSRF',1)
    s=s.replace('admin_v4.js?v=12','admin_v4.js?v=46')
    if orig.split('?><!doctype',1)[0]!=s.split('?><!doctype',1)[0]: raise ValueError('auth prefix altered')
    j=(root/'admin_v4.js').read_text(encoding='utf-8')
    old="document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===tab));"
    if j.count(old)!=1: raise ValueError('unexpected JS source')
    j=j.replace(old,"document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('active',x===tab);x.setAttribute('aria-pressed',String(x===tab));});")
    files={'index.php':s.encode('utf-8'),'admin_v4.js':j.encode('utf-8'),'dashboard.css':Path(__file__).with_name('dashboard.css').read_bytes()}
    for name,data in files.items():
        if sha(data)!=RESULT[name]: raise ValueError('output hash mismatch: '+name)
    out.mkdir(parents=True,exist_ok=False)
    for name,data in files.items(): (out/name).write_bytes(data)

if __name__=='__main__':
    if len(sys.argv)!=3: raise SystemExit('usage: build.py BASELINE_ADMIN OUTPUT_NEW_DIRECTORY')
    build(Path(sys.argv[1]),Path(sys.argv[2]))
