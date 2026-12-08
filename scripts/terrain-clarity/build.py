from pathlib import Path
from hashlib import sha256
import base64
old=Path('terrain.js').read_bytes()
html=Path('index.html').read_text(encoding='utf-8')
insert=Path('crisp-region.js').read_text(encoding='utf-8')
s=old.decode()
marker='function drawOverlay(ctx,k,x,y,p,image){'
assert s.count(marker)==1
s=s.replace(marker,insert+'function drawOverlay(ctx,k,x,y,p,image,e){')
before='ctx.drawImage(image,(w-x)*k,(y-n)*k,(r-w)*k,(n-s)*k);ctx.restore();'
after="""const dx=(w-x)*k,dy=(y-n)*k,dw=(r-w)*k,dh=(n-s)*k;
 const precise=CRISP_MODELS.has(e.item.m);
 const precip=precise&&/^p(acc|[0-9]+)$/.test(e.item.p),scale=precip?nvEffScale(e):null;
 const dry=scale?nvPal32(scale)[0]>>>0:null;
 if(!precise||!crispTerrainDraw(ctx,image,dx,dy,dw,dh,dry))ctx.drawImage(image,dx,dy,dw,dh);
 ctx.restore();"""
assert s.count(before)==1
s=s.replace(before,after)
call='drawOverlay(ctx,k,x,y,p,image);'
assert s.count(call)==1
s=s.replace(call,'drawOverlay(ctx,k,x,y,p,image,e);')
b=s.encode();digest=sha256(b).digest();name=f'ms_world_iran_terrain_clarity_{digest.hex()[:16]}.js'
oldname='ms_world_iran_terrain_multirun_107b8d356e9edbcb.js'
oldintegrity=base64.b64encode(sha256(old).digest()).decode()
assert html.count(f'{oldname}" integrity="sha256-{oldintegrity}')==1
newhtml=html.replace(f'{oldname}" integrity="sha256-{oldintegrity}',f'{name}" integrity="sha256-{base64.b64encode(digest).decode()}')
assert s.split('const pilots=',1)[1].split(';\n// Overlay',1)[0] == old.decode().split('const pilots=',1)[1].split(';\n// Overlay',1)[0]
Path('candidate.html').write_text(newhtml,encoding='utf-8')
Path(name).write_bytes(b)
Path('asset-name.txt').write_text(name,encoding='utf-8')
print(name,digest.hex(),sha256(newhtml.encode()).hexdigest())
