#!/usr/bin/env python3
"""Rebuild the public, run-bound Iran terrain display asset. Never deploys."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parent

def require(condition, reason):
    if not condition:
        raise SystemExit(reason)

def rebuild(registry, target):
    value=json.loads(registry.read_bytes())
    pilots=value['pilots']
    require(isinstance(pilots,dict) and 1<=len(pilots)<=250, 'Invalid image registry size.')
    for key,p in pilots.items():
        require(re.fullmatch(r'(arpegew|jmag|aifsw|aigfsw)\|world\|(pacc|t2m)\|20\d{8}',key), 'Unexpected model/product/valid time.')
        require(re.fullmatch(r'20\d{8}',p['run']), 'Invalid run ID.')
        require(re.fullmatch(r'/assets/metstat-terrain/(arpege|jmag|aifsw|aigfsw)-(pacc|t2m)-20\d{8}-[0-9a-f]{16}\.webp',p['path']), 'Invalid image path.')
        require(p['size']==[756,613] and 100<=p['bytes']<=2_000_000, 'Unexpected image dimensions or bytes.')
        require(all(re.fullmatch(r'[0-9a-f]{64}',p[x]) for x in ('boundary','parent','digest','native')), 'Invalid provenance.')
        require(p['path'].endswith(p['digest'][:16]+'.webp'), 'Path digest mismatch.')
        x,y,xx,yy=p['bounds']
        require(42< x <44 and 23<y<26 and 63<xx<66 and 38<yy<41, 'Unexpected regional geometry.')
    template=(ROOT/'iran-terrain-layer.template.js').read_bytes()
    require(template.count(b'__PILOTS__')==1, 'Template placeholder must be unique.')
    emitted=template.replace(b'__PILOTS__',json.dumps(pilots,separators=(',',':')).encode())
    digest=sha256(emitted).hexdigest()
    name='ms_world_iran_terrain_'+digest[:16]+'.js'
    require(value['script']=='/assets/'+name and value['script_sha256']==digest, 'The asset does not reproduce exactly.')
    target.mkdir(parents=True,exist_ok=True)
    asset=target/name
    # Don't overwrite a mismatching release or write anything to the web host.
    if asset.exists():
        require(asset.read_bytes()==emitted,'Will not overwrite differing bytes.')
    else:
        with asset.open('xb') as stream:
            stream.write(emitted)
    print(f'{len(pilots)} entries; {name}; SHA-256 {digest}')

if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('target',type=Path)
    cli.add_argument('--registry',type=Path,default=ROOT/'iran-terrain-registry-20261204.json')
    args=cli.parse_args()
    rebuild(args.registry,args.target)
