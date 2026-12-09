#!/usr/bin/env python3
"""Prepare a reversible MetStat Atlas locale overlay from a captured live shell."""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path
import re

BASE = Path(__file__).resolve().parent.parent
SOURCE = BASE / "web/assets/metstat-atlas-locale.js"
ANCHOR = re.compile(
    rb'<script src="/assets/ms_r5_metstat_exclusive_sat_iran_[a-f0-9]{16}\.js" '
    rb'integrity="sha256-[A-Za-z0-9+/]{43}=" crossorigin="anonymous"></script>'
)
MARKER = b'id="metstat-atlas-locale"'


def package(shell: Path, output: Path) -> dict:
    """Write new immutable JS, candidate HTML and exact rollback copy offline."""
    old = shell.read_bytes()
    matches = list(ANCHOR.finditer(old))
    if len(matches) != 1 or MARKER in old or old.count(b'id="caApp"') != 1:
        raise ValueError("Unexpected shell: missing, duplicate or already patched Atlas anchor")
    js = SOURCE.read_bytes()
    raw_sha = hashlib.sha256(js).digest()
    filename = f"metstat_atlas_locale_{raw_sha.hex()[:16]}.js"
    sri = base64.b64encode(raw_sha).decode("ascii")
    new_tag = (
        f'\n<script id="metstat-atlas-locale" src="/assets/{filename}" '
        f'integrity="sha256-{sri}" crossorigin="anonymous"></script>'
    ).encode("ascii")
    end = matches[0].end()
    new = old[:end] + new_tag + old[end:]
    output.mkdir()
    assets = output / "assets"
    assets.mkdir()
    (assets / filename).write_bytes(js)
    (output / "index.html").write_bytes(new)
    (output / "index.rollback.html").write_bytes(old)
    receipt = {
        "baseline_sha256": hashlib.sha256(old).hexdigest(),
        "candidate_sha256": hashlib.sha256(new).hexdigest(),
        "asset": f"assets/{filename}",
        "asset_sha256": raw_sha.hex(),
        "site_written": False,
    }
    (output / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    return receipt


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("shell", type=Path)
    parser.add_argument("output", type=Path, help="new, non-existing directory")
    args = parser.parse_args()
    try:
        print(json.dumps(package(args.shell, args.output), sort_keys=True))
    except (ValueError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
