"""Read-only candidate ZIP/host snapshot audit. Never deletes or deploys.
Use a complete merged snapshot, not a partial upload, for dependency verification.
"""
import argparse, hashlib, json, re, zipfile
from pathlib import PurePosixPath
from html.parser import HTMLParser
from urllib.parse import urlsplit
H=lambda b:hashlib.sha256(b).hexdigest()
CORE=re.compile(r'^assets/ms_r5_perf_core_[0-9a-f]{16}\.js$')
ASSET=re.compile(r'assets/[A-Za-z0-9_.-]+\.(?:js|css|bin)\b')
class Tags(HTMLParser):
    def __init__(self):super().__init__();self.paths=set();self.cores=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script':v=a.get('src','')
        elif tag=='link' and a.get('rel') in ('stylesheet','preload'):v=a.get('href','')
        else:return
        u=urlsplit(v)
        if u.scheme or u.netloc:return
        p=u.path.lstrip('/')
        if p.startswith('assets/'):
            self.paths.add(p)
            if tag=='script' and CORE.fullmatch(p):self.cores.add(p)
def inspect(files,previous=None):
    index=files['index.html'];tags=Tags();tags.feed(index.decode())
    if len(tags.cores)!=1:raise ValueError('exactly one active script core required')
    core=next(iter(tags.cores));refs=tags.paths|set(ASSET.findall(index.decode()))
    # Fixed binary asset paths occur in the active engine; other dynamic references are not proven by this scan.
    if core in files:refs|=set(re.findall(r'assets/ms17_[A-Za-z0-9_.-]+\.bin\b',files[core].decode()))
    missing=sorted(refs-files.keys())
    mismatch=[]; hashes={p:H(files[p]) for p in sorted(refs&files.keys())}
    for p,d in hashes.items():
        m=re.search(r'_([0-9a-f]{16})\.(?:js|css|bin)$',p)
        # Only newly managed content-addressed families use this exact hash contract.
        if m and (CORE.fullmatch(p) or p.startswith(('assets/ms17_','assets/ms19_','assets/ms19b_','assets/ms20_'))) and not d.startswith(m[1]):mismatch.append(p)
    protected={core};rollback_refs=set()
    if previous is not None:
        t=Tags();t.feed(previous.decode());protected|=t.cores;rollback_refs=t.paths|set(ASSET.findall(previous.decode()))
    inventory=[]
    for p in sorted(files):
        if not CORE.fullmatch(p):continue
        name=PurePosixPath(p).name.encode();references=[]
        for q,b in files.items():
            if q==p or PurePosixPath(q).suffix.lower() not in ('.html','.htm','.php','.js','.css','.json','.md','.txt','.htaccess'):continue
            if name in b:references.append(q)
        status='active_or_rollback' if p in protected else 'literal_reference_found' if references else 'manual_review_only'
        inventory.append({'path':p,'bytes':len(files[p]),'status':status,'literal_reference_count':len(references)})
    return {'index_sha256':H(index),'active_core':core,'dependencies':hashes,'missing':missing,'hash_name_mismatch':mismatch,'rollback_dependencies_missing':sorted(rollback_refs-files.keys()),'cores':inventory,'automatic_delete':False,'scope':'static literal references only; nested archives, server-generated paths and live clients not verified'}
def read_zip(path):
    out={}
    with zipfile.ZipFile(path) as z:
        for info in z.infolist():
            if info.is_dir():continue
            p=PurePosixPath(info.filename)
            if p.is_absolute() or '..' in p.parts or '\\' in info.filename:raise ValueError('unsafe archive path')
            parts=p.parts[1:] if p.parts[0] in ('public html','public_html') else p.parts
            name='/'.join(parts)
            if name in out:raise ValueError('duplicate archive path')
            out[name]=z.read(info)
    return out
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('snapshot');p.add_argument('--overlay',action='append',default=[]);p.add_argument('--previous-index');a=p.parse_args()
    f=read_zip(a.snapshot)
    for z in a.overlay:f.update(read_zip(z))
    from pathlib import Path
    r=inspect(f,Path(a.previous_index).read_bytes() if a.previous_index else None);print(json.dumps(r,indent=2,ensure_ascii=False));return int(bool(r['missing'] or r['hash_name_mismatch'] or r['rollback_dependencies_missing']))
if __name__=='__main__':raise SystemExit(main())
