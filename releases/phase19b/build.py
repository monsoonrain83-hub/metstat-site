"""Offline phase 19B: remove only shadowed identical declarations in the same stylesheet.
Requires tinycss2. No host writes, no font extraction, no scientific data changes.
"""
from pathlib import Path
import hashlib,sys,re,collections
import tinycss2 as t
h=lambda b:hashlib.sha256(b).hexdigest()

def clean(css):
    offsets=[0]+[m.end() for m in re.finditer('\n',css)]
    pos=lambda x:offsets[x.source_line-1]+x.source_column-1
    seen=collections.defaultdict(set); edits=[]; count=0
    rules=t.parse_stylesheet(css,skip_whitespace=True,skip_comments=True)
    assert not any(r.type=='error' for r in rules)
    for r in reversed(rules):
        if r.type!='qualified-rule':continue
        sel=t.serialize(r.prelude).strip()
        d=t.parse_declaration_list(r.content,skip_comments=True,skip_whitespace=True)
        if not d or any(x.type!='declaration' for x in d):continue
        semis=[pos(x) for x in r.content if x.type=='literal' and x.value==';']
        removable=[]
        for x in reversed(d):
            if x.name.startswith('--') or x.lower_name=='all':continue
            key=(x.lower_name,t.serialize(x.value).strip(),x.important)
            if key in seen[sel]:
                a=pos(x); end=next((q+1 for q in semis if q>=a),None)
                if end is not None:
                    assert css[a:end].endswith(';')
                    removable.append((a,end))
            else:seen[sel].add(key)
        if len(removable)==len(d):
            # Entire declaration list was shadowed. Only remove simple, single-line rules.
            a=pos(r); end=max(q for _,q in removable)
            m=re.match(r'[ \t]*\}',css[end:]);
            if m and '\n' not in css[a:end]:removable=[(a,end+m.end())]
        count+=sum(1 for x in d if any(a<=pos(x)<b for a,b in removable));edits.extend(removable)
    for a,b in sorted(edits,reverse=True):css=css[:a]+css[b:]
    assert not any(r.type=='error' for r in t.parse_stylesheet(css,skip_whitespace=True,skip_comments=True))
    return css,count

def build(base,host,out):
    assert not out.exists() and base not in out.parents and host not in out.parents
    ib=(base/'index.html').read_bytes();assert h(ib)=='0ab303e4e58f726fb32678f09d8ed4a07504ff6a9fd1b914c2c0fec4cb06d4aa'
    s=ib.decode(); counts={}
    for ident in ('ms7-structural-css','ms9-desktop-r5-system'):
        pattern=re.compile(r'(<style id="'+ident+r'">)(.*?)(</style>)',re.S);m=pattern.search(s);assert m
        css,n=clean(m[2]);counts[ident]=n;s=s[:m.start(2)]+css+s[m.end(2):]
    old='assets/ms_r5_perf_workspace_bd853c25332d34f5.css'; raw=(host/old).read_bytes();assert h(raw)=='bd853c25332d34f57ef735f47a087d0c75737dea7ba52c024865d59b7fb2349c'
    css,n=clean(raw.decode());counts['workspace']=n;b=css.encode();name='assets/ms19b_workspace_'+h(b)[:16]+'.css'
    assert s.count('/'+old)==1;s=s.replace('/'+old,'/'+name,1)
    assert s.count('r96-phase19-css-1')==1;s=s.replace('r96-phase19-css-1','r96-phase19b-css-1',1)
    assert h(b)=='60a12d58c67866030c12396be04754c2325ee537d9bef70c622e2f2a42f46516'
    assert h(s.encode())=='6ac72eb7259cd0e4034d92dcd70841b460769fb19ae751e069480bc9aefeca35'
    out.mkdir();(out/'assets').mkdir();(out/name).write_bytes(b);(out/'index.html').write_bytes(s.encode())
    print(counts);print('workspace',len(raw),len(b),h(raw),h(b));print('index',len(ib),len(s.encode()),h(s.encode()))
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:4]))
