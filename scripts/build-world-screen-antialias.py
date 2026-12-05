#!/usr/bin/env python3
"""Rebuild the verified 2026-12-05 screen-only map antialiasing release. Never deploys."""
from argparse import ArgumentParser
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import json, re

BASE_INDEX = 'a9edcbcfb7f32bf7b45d2e62601afbe785b03a56034b4450314f28391bbf66ef'
BASE_TERRAIN = 'f60bac5c2f958ac34ed93cd0e62cc219d5e87e1bee619016b5b9745ad1ea3845'
LIVE_INDEX = 'a327bce6423788758954ddfe531b1938e88776f12d61d8f7b744a9c9b938c9a8'
LIVE_TERRAIN = '5a221aab9d4b8cd8bdc48bf81cd64f2372b2d1cb885eeaeb2be5ae6978bd0e54'
LIVE_ANTIALIAS = '8727ea6208da48b23ec82edb528279eebf36798d2de116218e93719a4508dbcb'

def hash_bytes(value):
    return sha256(value).hexdigest()

def require(ok, reason):
    if not ok:
        raise SystemExit(reason)

def script_tag(name, content):
    sri = b64encode(sha256(content).digest()).decode('ascii')
    return f'<script src="/assets/{name}" integrity="sha256-{sri}" crossorigin="anonymous"></script>'.encode()

def render(index, terrain, shade):
    require(hash_bytes(index) == BASE_INDEX, 'Baseline HTML hash differs; rebase and repeat browser QA.')
    require(hash_bytes(terrain) == BASE_TERRAIN, 'Baseline terrain asset hash differs.')
    require(hash_bytes(shade) == LIVE_ANTIALIAS, 'Screen-only template hash differs.')
    old = b"ctx.clip('evenodd');ctx.imageSmoothingEnabled=false;"
    new = b"ctx.clip('evenodd');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';"
    require(terrain.count(old) == 1, 'Terrain drawing anchor not unique.')
    updated = terrain.replace(old, new)
    require(hash_bytes(updated) == LIVE_TERRAIN, 'Cannot reproduce the terrain display asset.')
    terrain_name = f'ms_world_iran_terrain_soft_{LIVE_TERRAIN[:16]}.js'
    shade_name = f'ms_world_screen_antialias_{LIVE_ANTIALIAS[:16]}.js'
    current = re.compile(br'<script src="/assets/ms_world_iran_terrain_f60bac5c2f958ac3\.js" integrity="sha256-[A-Za-z0-9+/=]+" crossorigin="anonymous"></script>')
    require(len(current.findall(index)) == 1, 'Terrain HTML reference not unique.')
    rendered = current.sub(lambda _: script_tag(terrain_name, updated) + script_tag(shade_name, shade), index)
    require(hash_bytes(rendered) == LIVE_INDEX, 'Cannot reproduce the released HTML.')
    return {'index.html': rendered, terrain_name: updated, shade_name: shade}

def write_checked(path, value):
    if path.exists():
        require(path.read_bytes() == value, f'Refusing to overwrite different bytes: {path.name}')
    else:
        with path.open('xb') as fd:
            fd.write(value)

if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--index-baseline', type=Path, required=True)
    parser.add_argument('--terrain-baseline', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    cli = parser.parse_args()
    template = Path(__file__).with_name('world-screen-antialias.template.js').read_bytes()
    result = render(cli.index_baseline.read_bytes(), cli.terrain_baseline.read_bytes(), template)
    cli.out.mkdir(parents=True, exist_ok=True)
    for name, content in result.items():
        write_checked(cli.out / name, content)
    print(json.dumps({n: hash_bytes(c) for n,c in result.items()}, indent=2))
