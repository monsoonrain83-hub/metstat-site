#!/usr/bin/env python3
"""Create an OFF-HOST UX candidate from the exact deployed renderer baseline."""
# Do not disable the exact-release input and output checks.
if not __debug__:
    raise SystemExit("Run without -O; release verification is required.")

import argparse
import base64
import hashlib
import json
from pathlib import Path

OLD_ASSET = "ms_r5_perf_core_408ab09ec2c9e685.js"
OLD_JS_SHA = "408ab09ec2c9e6857d483d1690902499846e63235c0a97fe0ecc74da5f35b3da"
OLD_HTML_SHA = "c2d48f33dfc2a3fb4bc4d74a24daeec299cf87f355795fde3eb3e2fffe62fb69"

ANCHOR = '''  const want=NV.s.fr; if(it.some(i=>i.v===want)) $("nvFr").value=want; else if(NV.geoTransition&&/^20\\d{8}$/.test(want)){const unavailable=new Option("زمان انتخابی در این محدوده موجود نیست",want);unavailable.disabled=true;$("nvFr").append(unavailable);$("nvFr").value=want;} else { const f=it.find(i=>i.s>=3)||it[0]; if(f) $("nvFr").value=f.v; }'''

REPLACEMENT = '''  const want=NV.s.fr, selectedRun=nvRunSel(NV.s.m), context=JSON.stringify([NV.s.m,selectedRun,nvPid()]);
  const changed=NV.ms32FrameContext!==undefined&&NV.ms32FrameContext!==context;
  NV.ms32FrameContext=context;
  const exact=it.find(i=>i.v===want);
  // A carried valid time may match an older-run substitute. On a new model/run/product,
  // prefer an available frame of the selected current run rather than opening an older map.
  // An explicit choice in the same context (including an older substitute) remains sticky.
  const prefer=!NV.geoTransition&&run?.run===selectedRun&&((run.info||{}).tclass||"daily")==="daily"&&
    (!exact||(changed&&exact.ms31Previous===true));
  const native=prefer?it.filter(i=>i.run===selectedRun&&i.ms31Previous!==true):[];
  const firstNative=native.find(i=>i.s>=3)||native[0];
  if(firstNative) $("nvFr").value=firstNative.v;
  else if(exact) $("nvFr").value=want;
  else if(NV.geoTransition&&/^20\\d{8}$/.test(want)){const unavailable=new Option("زمان انتخابی در این محدوده موجود نیست",want);unavailable.disabled=true;$("nvFr").append(unavailable);$("nvFr").value=want;}
  else { const f=it.find(i=>i.s>=3)||it[0]; if(f) $("nvFr").value=f.v; }'''

LABEL_EDITS = (
    ('function nvFrLab(i){', 'function nvFrLab(i,control=false){'),
    ('  return `${i.s>=0?(LANG==="en"?String(i.s)+" h — ":FA(i.s)+" ساعت — "):""}${nvDateTimeLabel(onDate(i.v))}',
     '  const lead=control&&tc==="daily"?ms31Lead(i):i.s;\n  return `${lead>=0?(LANG==="en"?String(lead)+" h — ":FA(lead)+" ساعت — "):""}${nvDateTimeLabel(onDate(i.v))}'),
    ('value="${i.v}">${nvFrLab(i)}</option>', 'value="${i.v}">${nvFrLab(i,true)}</option>'),
    ('const button=(i,label)=>{const title=nvFrLab(i);', 'const button=(i,label)=>{const title=nvFrLab(i,true);'),
    ('value="${k}">${nvFrLab(i)}</option>', 'value="${k}">${nvFrLab(i,true)}</option>'),
)


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def integrity(data: bytes) -> bytes:
    return b"sha256-" + base64.b64encode(hashlib.sha256(data).digest())


def build(baseline: Path, output: Path) -> None:
    src_file = baseline / "assets" / OLD_ASSET
    src = src_file.read_bytes()
    html = (baseline / "index.html").read_bytes()
    if sha(src) != OLD_JS_SHA or sha(html) != OLD_HTML_SHA:
        raise SystemExit("Baseline mismatch; this candidate must not overwrite a different release.")
    old, new = ANCHOR.encode(), REPLACEMENT.encode()
    assert src.count(old) == 1, "frame default anchor is not unique"
    changed = src.replace(old, new, 1)
    for a, b in LABEL_EDITS:
        old, new = a.encode(), b.encode()
        assert changed.count(old) == 1, f"control label anchor is not unique: {a}"
        changed = changed.replace(old, new, 1)
    name = f"ms_r5_perf_core_{sha(changed)[:16]}.js"
    assert html.count(OLD_ASSET.encode()) == 2
    assert html.count(integrity(src)) == 2
    updated_html = html.replace(OLD_ASSET.encode(), name.encode()).replace(integrity(src), integrity(changed))
    asset = output / "assets" / name
    asset.parent.mkdir(parents=True, exist_ok=True)
    asset.write_bytes(changed)
    (output / "index.html").write_bytes(updated_html)
    report = {
        "status": "offline_candidate_not_deployed",
        "scope": "automatic initial frame preference and selected-run hour labels for daily frame controls",
        "baseline_index_sha256": OLD_HTML_SHA,
        "baseline_js_sha256": OLD_JS_SHA,
        "candidate_index_sha256": sha(updated_html),
        "candidate_js_sha256": sha(changed),
        "candidate_js_path": "/assets/" + name,
        "candidate_sri": integrity(changed).decode(),
    }
    (output / "evidence.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("baseline", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.baseline, args.output)
