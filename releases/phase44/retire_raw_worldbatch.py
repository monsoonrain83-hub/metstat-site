"""Build Phase44 uploader from the exact Nov 30 host snapshot; never modify input."""
import hashlib
import pathlib
import sys

BASE = 'b826d6c2a3cfecf22eaaee1a9c7f811475f8b73aa894d22f286b5ff5145ee522'
RESULT = '0486a84239021dd2410a96c21a2e91b513e297a4d796ff40d2016c1ab63242d3'

def build(s):
    if hashlib.sha256(s).hexdigest() != BASE:
        raise ValueError('wrong host baseline; no changes made')
    def sub(old, new):
        nonlocal s
        if s.count(old) != 1:
            raise ValueError('ambiguous source')
        s = s.replace(old, new)
    sub(b"$GLOBALS['ms14_authorized']=true;", b"$GLOBALS['ms14_authorized']=true;\n// Phase44: the former worldbatch-v1 accepted uncorrected T2m only.\n// Keep a clear authenticated rejection for old clients, never write raw maps.\nif ($a === 'worldbatch') jout(['error'=>'worldbatch-v1 retired: elevation-corrected publisher required'],409);")
    sub(b"'world-retained-run-v1','worldbatch-v1'", b"'world-retained-run-v1'")
    sub(b" || $a === 'worldbatch') ? $_POST", b") ? $_POST")
    sub(b"if ($a === 'worldbatch' && !in_array($model,$newWorldModels,true)) jout(['error'=>'world batch model'],400);\nif ($a !== 'worldbatch' && in_array($model,$newWorldModels,true))", b"if (in_array($model,$newWorldModels,true))")
    a = s.index(b'/* Phase 28: independent, validated world-only batch.')
    b = s.index(b"if ($a === 'begin') {", a)
    if s[a:b].count(b"if ($a === 'worldbatch')") != 1:
        raise ValueError('unexpected legacy block')
    s = s[:a] + s[b:]
    if hashlib.sha256(s).hexdigest() != RESULT:
        raise ValueError('unexpected output hash')
    return s

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('usage: retire_raw_worldbatch.py INPUT OUTPUT')
    src, dst = map(pathlib.Path, sys.argv[1:])
    if src.resolve() == dst.resolve():
        raise SystemExit('refusing to modify input')
    result = build(src.read_bytes())
    with dst.open('xb') as f:
        f.write(result)
