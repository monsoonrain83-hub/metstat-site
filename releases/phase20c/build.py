"""Offline CSS structural minification. No scientific or font changes."""
from pathlib import Path
import hashlib,re,subprocess,sys,base64
H=lambda b:hashlib.sha256(b).hexdigest()
root=Path(__file__).resolve().parent
base=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
assert not out.exists() and base not in out.parents
raw=(base/'index.html').read_bytes();assert H(raw)=='e4fa7c4a520ed7f86d3bc46ef0ad4015d6bf550046e4d027ae5bac3e749d3136'
s=raw.decode()
# Pass CSS via stdin so build does not write temporary source files.
def compact(css):
 return subprocess.check_output(['node',str(root/'minify.cjs')],input=css.encode()).decode()
for ident in ('ms7-structural-css','ms9-desktop-r5-system'):
 m=re.search(r'<style id="'+ident+r'">(.*?)</style>',s,re.S);assert m
 css=compact(m[1]);s=s[:m.start(1)]+css+s[m.end(1):]
old='assets/ms19b_workspace_60a12d58c6786603.css';b=(base/old).read_bytes();assert H(b)=='60a12d58c67866030c12396be04754c2325ee537d9bef70c622e2f2a42f46516'
css=compact(b.decode()).encode();name='assets/ms20c_workspace_'+H(css)[:16]+'.css'
assert s.count('/'+old)==1;s=s.replace('/'+old,'/'+name,1)
assert s.count('r96-phase20b-flood-1')==1;s=s.replace('r96-phase20b-flood-1','r96-phase20c-css-1',1)
# CSS stays at its original cascade location. Font and script blocks unchanged.
for p,b in [('index.html',s.encode()),(name,css)]:
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);print(p,len(b),H(b))
