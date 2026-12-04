"""Rebuild MetStat's verified live four-model zoom palette release.

Usage: python scripts/build-world-zoom-palette.py BASELINE_SITE_DIR OUT_DIR
Read only in BASELINE_SITE_DIR. Writes only OUT_DIR/index.html and one hashed
asset, with exact expected SHA-256 checks. Never publishes or modifies data.
"""
# The release builders rely on assertion checks for exact input and output hashes.
if not __debug__:
    raise SystemExit("Run without -O; release verification is required.")

from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import sys

CODE = r'''// Display only: preserve discrete legend colors, native data, and exact source
// identification. Never mix two source cells across the Iran correction mask.
const NV_WORLD_PREVIEW_IDS=new Set(["arpegew","jmag","aifsw","aigfsw"]);
const NV_WORLD_PREVIEW_MASK_SOURCE={"1440":[721,892,196,85,69,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAADgAAAAAAAAAAD/AAAAAAAAAAAOCDPwAAAAAAAAAA+P8DAAAAAAAAAAD//wEAAAAAAAAA4P9/AAAAYAAAAAD8/w8AAMA/AAAAAP//AQAA/j8AAADg//8AAMD//wAAAPj//wGA//8fAAAA//9/AOD//x8AAMD//z/g////BwAA+P////////8HAAD+/////////wAAgP////////8fAACA/////////wMAAPz/////////AAAA/////////w8AAPD/////////AQAA/////////z8AAOD/////////AwAA/P///////z8AAMD/////////BwAA8P////////8AAAD4////////PwAAAP////////8DAADg////////fwAAAOD///////8PAAAA+P///////wMAAAD8//////9/AAAAgP///////w8AAADg////////AQAAAP7//////z8AAADA////////fwAAAOD///////8PAAAA/P///////wAAAID7//////8PAAAAYP///////wAAAAAM/v////8fAAAAAID//////wEAAAAA4P////9/AAAAAAD8/////x8AAAAAAP//////BwAAAADA//////8AAAAAAPj/////fwAAAAAA/v////9/AAAAAMD//////w8AAAAAwP//////AQAAAADg/////z8AAAAAAPj/////BwAAAAAA/A////8DAAAAAAA9w///PwAAAAAAQAD4//8AAAAAAAAAAP//BwAAAAAAAADg//8AAAAAAAAAAPD/HwAAAAAAAAAAwP8BAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="],"720":[361,446,98,43,35,"AAAAAAAAAAAAAAAAAAAAABAIAAAAgHEAAAAA/AcAAADgPwB4AAD+A+A/APD/gP8HAP////8A8P///weA////PwD8////AeD///8HgP///z8A8P///wGA////DwDw//9/AAD///8DAPj//x8AgP///wMA9P//DwAg/v9/AADg//8DAAD//z8AAPD//wMAgP//PwAA4P//AQAAPv8fAAAg8D8AAACA/wAAAADgBwAAAAAAAAAAAAAAAAAAAAAA"]};
let nvWorldPreviewCache;
function nvWorldPreviewMask(g,e){
  if(!e.item.g?.corrected)return ()=>0;
  const d=NV_WORLD_PREVIEW_MASK_SOURCE[g.w];
  if(!d||d[0]!==g.h||e.item.g.boundary_sha256!=="f5baf7608cfd306ab1ccbcf982ab0664f7a3b854b441d4d78c5d9ebe630b2264")return null;
  const step=g.w===1440?.25:.5, b=g.b;
  if(!Array.isArray(b)||b[0]!==-180-step/2||b[3]!==90+step/2)return null;
  const [_,x0,y0,w,h,data]=d, bytes=atob(data);
  return (x,y)=>{const i=x-x0,j=y-y0;if(i<0||j<0||i>=w||j>=h)return 0;const n=j*w+i;return (bytes.charCodeAt(n>>3)>>(n&7))&1;};
}
function nvWorldPreviewIndex(e,g){
  if(nvWorldPreviewCache?.e===e)return nvWorldPreviewCache.state;
  let state=null;
  try {
    if(e.img&&e.sc&&!e.sc.lab&&Array.isArray(e.sc.c)&&e.sc.c.length>1&&e.sc.c.length<=128&&g.w*g.h<=1100000&&e.sc.c.every(c=>/^#[a-f0-9]{6}$/i.test(c))){
      const d=nvReadTilePixels(e.img,g.w,g.h),lookup=new Map(e.sc.c.map((s,i)=>[parseInt(s.slice(1),16),i]));
      if(lookup.size===e.sc.c.length){
        const idx=new Int16Array(g.w*g.h);let good=true;
        for(let p=0,j=0;p<idx.length;p++,j+=4){
          if(d[j+3]!==255){good=false;break;}
          const n=lookup.get((d[j]<<16)|(d[j+1]<<8)|d[j+2]);
          if(n===undefined){good=false;break;} idx[p]=n;
        }
        const mask=nvWorldPreviewMask(g,e);
        if(good&&mask)state={idx,mask,pal:nvPal32(e.sc)};
      }
    }
  } catch {}
  nvWorldPreviewCache={e,state};
  return state;
}
function nvWorldSmoothPaint(ctx,W,H,e,g,X,Y,w,h){
  const [left,right,bottom,top]=g.b, k=w/(right-left);
  if(!NV_WORLD_PREVIEW_IDS.has(e.item.m)||Math.min(w/g.w,h/g.h)<1.25||W/k>90)return;
  // Keep partly clipped globe-edge pixels identical to the current renderer.
  const ax=Math.max(0,Math.ceil(X+(-180-left)*k));
  const ay=Math.max(0,Math.ceil(Y+(top-90)*k));
  const bx=Math.min(W,Math.floor(X+(180-left)*k),Math.floor(X+w));
  const by=Math.min(H,Math.floor(Y+(top+90)*k),Math.floor(Y+h));
  if(ax>=bx||ay>=by||(bx-ax)*(by-ay)>2500000)return;
  const src=nvWorldPreviewIndex(e,g); if(!src)return;
  const width=bx-ax,height=by-ay,out=new ImageData(width,height),rgb=new Uint32Array(out.data.buffer);
  const sx=w/g.w,sy=h/g.h, at=(p,offset,s,len)=>Math.max(0,Math.min(len-1,(p+.5-offset)/s-.5));
  const xs=Array.from({length:width},(_,i)=>at(ax+i,X,sx,g.w));
  const {idx,mask,pal}=src;
  for(let py=0;py<height;py++){
    const v=at(ay+py,Y,sy,g.h), y0=Math.floor(v),y1=Math.min(g.h-1,y0+1),fy=v-y0,r0=y0*g.w,r1=y1*g.w;
    for(let px=0;px<width;px++){
      const u=xs[px], x0=Math.floor(u),x1=Math.min(g.w-1,x0+1),fx=u-x0;
      const a=idx[r0+x0],b=idx[r0+x1],c=idx[r1+x0],d=idx[r1+x1];
      let j=a;
      if(a!==b||a!==c||a!==d){
        const m=mask(x0,y0);
        j=(m!==mask(x1,y0)||m!==mask(x0,y1)||m!==mask(x1,y1))
          ?idx[(fy>=.5?r1:r0)+(fx>=.5?x1:x0)]
          :Math.round((a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy);
      }
      rgb[py*width+px]=pal[j];
    }
  }
  // putImageData ignores canvas clips: copy the checked rectangular result
  // through a scratch canvas so world bounds and original projection still apply.
  const c=document.createElement("canvas");
  try{c.width=width;c.height=height;c.getContext("2d").putImageData(out,0,0);ctx.drawImage(c,ax,ay);}
  finally{c.width=0;c.height=0;}
}'''

def main():
    b, out = map(Path, sys.argv[1:])
    old = "/assets/ms_r5_perf_core_b420ba01f10dfe58.js"
    new = "/assets/ms_r5_perf_core_408ab09ec2c9e685.js"
    js = (b / old[1:]).read_bytes()
    html = (b / "index.html").read_bytes()
    assert sha256(js).hexdigest() == "b420ba01f10dfe585f7b16a9ae9f89d6a8ed2bd19732a73a24d7709c63cc8e39"
    assert sha256(html).hexdigest() == "d1c6d2f78a877655a18f049ee4fef29811f1c7be99e295e4441c860ab2ae66e6"
    text = js.decode()
    anchor = "function nvPaintTile(x, W, H, k, x0, y0, e, fast){"
    old_call = "x.imageSmoothingEnabled=false;x.drawImage(e.img,(l-x0)*k,(y0-t)*k,(r-l)*k,(t-b)*k);"
    new_call = "x.imageSmoothingEnabled=false; const X=(l-x0)*k,Y=(y0-t)*k,ww=(r-l)*k,hh=(t-b)*k; x.drawImage(e.img,X,Y,ww,hh); if(!fast)nvWorldSmoothPaint(x,W,H,e,g,X,Y,ww,hh);"
    assert text.count(anchor) == text.count(old_call) == 1
    js_new = text.replace(anchor, CODE + "\n\n" + anchor).replace(old_call, new_call).encode()
    sig = lambda payload: b"sha256-" + b64encode(sha256(payload).digest())
    assert html.count(old.encode()) == html.count(sig(js)) == 2
    page = html.replace(old.encode(), new.encode()).replace(sig(js), sig(js_new))
    assert sha256(js_new).hexdigest() == "408ab09ec2c9e6857d483d1690902499846e63235c0a97fe0ecc74da5f35b3da"
    assert sha256(page).hexdigest() == "c2d48f33dfc2a3fb4bc4d74a24daeec299cf87f355795fde3eb3e2fffe62fb69"
    out_asset = out / new[1:]
    out_asset.parent.mkdir(parents=True, exist_ok=True)
    out_asset.write_bytes(js_new)
    (out / "index.html").write_bytes(page)
if __name__ == "__main__":
    main()
