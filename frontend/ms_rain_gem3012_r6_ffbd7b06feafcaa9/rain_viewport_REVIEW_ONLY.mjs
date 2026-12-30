// Isolated R5-compatible renderer adapter. Host registry/fetch layer must independently
// verify frame/raster/value/plot identities before calling prepare. No production auto-enable.
const W=1440,H=960,FACTOR=5,MAX_PIXELS=3_000_000,MAX_PARENTS=MAX_PIXELS/(FACTOR*FACTOR);
const equal=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), cover=(a,b)=>a[0]<=b[0]&&a[1]>=b[1]&&a[2]<=b[2]&&a[3]>=b[3];
export const displayNote=lang=>lang==='en'?'Conservative display smoothing; original forecast values unchanged':'صاف‌سازی محافظه‌کارانهٔ نمایش؛ مقادیر اصلی پیش‌بینی بدون تغییر';
export function viewport({Wd,Hd,k,x0,y0}){
 if(![Wd,Hd,k,x0,y0].every(Number.isFinite)||![Wd,Hd].every(Number.isInteger)||Wd<=0||Hd<=0||k<64||Wd*Hd>36_000_000)throw Error('viewport geometry/budget');
 // Core uses actual parent footprints. One parent halo is mathematically sufficient;
 // a four-cell padding if available absorbs tiny pan while reusing the cached overlay.
 const core=[clamp(Math.floor((42-y0)*32),1,H-1),clamp(Math.ceil((42-y0+Hd/k)*32),1,H-1),clamp(Math.floor((x0-20)*32),1,W-1),clamp(Math.ceil((x0+Wd/k-20)*32),1,W-1)];
 if(core[1]<=core[0]||core[3]<=core[2]||(core[1]-core[0])*(core[3]-core[2])>MAX_PARENTS)throw Error('viewport not eligible');
 let expanded=[Math.max(1,core[0]-4), Math.min(H-1,core[1]+4),Math.max(1,core[2]-4),Math.min(W-1,core[3]+4)];
 if((expanded[1]-expanded[0])*(expanded[3]-expanded[2])>MAX_PARENTS)expanded=core;
 const halo=[expanded[0]-1,expanded[1]+1,expanded[2]-1,expanded[3]+1];
 return{core,expanded,halo};
}
function selected(scale,source){
 if(!equal(scale.e,source.edges)||!scale.c?.every(c=>/^#[a-f0-9]{6}$/i.test(c))||scale.c.length!==scale.e.length-1||[...(scale.__dry||[])].some(i=>!Number.isInteger(i)||i<0||i>=scale.c.length||scale.e[i+1]===null||scale.e[i+1]>.1))throw Error('palette thresholds/dry mask unsupported');
 return {palette:scale.c.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))),edges:[...scale.e],key:JSON.stringify([scale.e,scale.c,[...(scale.__dry||[])]])};
}
function validField(field){
 const [y0,y1,x0,x1]=field.bounds;
 if(![y0,y1,x0,x1].every(Number.isInteger)||y0<0||y1>H||x0<0||x1>W||y1<=y0||x1<=x0||field.a?.length!==(y1-y0)*(x1-x0)||field.mask?.length!==field.a.length||!(field.a instanceof Float32Array)||!(field.mask instanceof Uint8Array))throw Error('verified field geometry');
}
export class RainViewport{
 #worker=null;#token=0;#pending=null;#ready=null;
 constructor(url=new URL('./rain_worker_REVIEW_ONLY.mjs',import.meta.url)){this.url=url;}
 reset(){this.#token++;this.#worker?.terminate();this.#worker=null;this.#ready=null;this.#pending?.reject(Error('stale/aborted'));this.#pending=null;}
 async prepare({frame,field,pose,scale,sourcePalette}){
  // frame MUST bind to immutable signed index + source raster + original V, never name alone.
  if(typeof frame!=='string'||!/^([a-f0-9]{64}\|){2}[a-f0-9]{64}$/.test(frame))throw Error('external verified frame pin required');
  validField(field);const p=viewport(pose),pal=selected(scale,sourcePalette),key=frame+'|'+pal.key;
  if(this.#ready?.key===key&&cover(this.#ready.bounds,p.core))return this.#ready;
  if(this.#pending?.key===key&&cover(this.#pending.bounds,p.core))return this.#pending.promise;
  if(!cover(field.bounds,p.halo))throw Error('missing verified halo');
  this.reset();const token=this.#token,[y0,y1,x0,x1]=p.halo,w=x1-x0,h=y1-y0,a=new Float32Array(w*h),mask=new Uint8Array(w*h);
  const srcW=field.bounds[3]-field.bounds[2];
  for(let j=y0;j<y1;j++){const start=(j-field.bounds[0])*srcW+x0-field.bounds[2],dest=(j-y0)*w;a.set(field.a.subarray(start,start+w),dest);mask.set(field.mask.subarray(start,start+w),dest);}
  let reject;
  const promise=new Promise((resolve,rej)=>{
   reject=rej;const wr=new Worker(this.url,{type:'module'});this.#worker=wr;let timer=setTimeout(()=>{if(token===this.#token){this.reset();}},6000);
   const fail=e=>{clearTimeout(timer);if(token===this.#token){this.#worker?.terminate();this.#worker=null;this.#pending=null;rej(Error(e));}};
   wr.onerror=e=>fail(e.message||'worker failed');
   wr.onmessage=e=>{
    if(token!==this.#token||e.data.token!==token)return;
    clearTimeout(timer);this.#worker?.terminate();this.#worker=null;this.#pending=null;
    if(!e.data.ok){rej(Error(e.data.error));return;}
    const {w:ww,h:hh,rgba,stats}=e.data,b=p.expanded;
    if(ww!==(b[3]-b[2])*FACTOR||hh!==(b[1]-b[0])*FACTOR||rgba.length!==ww*hh*4){rej(Error('worker geometry'));return;}
    const result={key,bounds:b,pixels:new Uint32Array(rgba.buffer,rgba.byteOffset,rgba.byteLength/4),w:ww,h:hh,stats};this.#ready=result;resolve(result);
   };
   wr.postMessage({token,job:{a,mask,w,h,row0:y0,col0:x0,core:[p.expanded[0]-y0,p.expanded[1]-y0,p.expanded[2]-x0,p.expanded[3]-x0],factor:FACTOR,palette:pal.palette,edges:pal.edges}},[a.buffer,mask.buffer]);
  });
  this.#pending={promise,reject,key,bounds:p.expanded};return promise;
 }
 draw(ctx,{frame,pose,scale,sourcePalette,tracker={}}){
  const p=viewport(pose),pal=selected(scale,sourcePalette),q=this.#ready;
  if(!q||q.key!==frame+'|'+pal.key||!cover(q.bounds,p.core)){tracker.scalarApplied=false;tracker.scalarStatus='rain preview unavailable';return false;}
  const [j0,j1,i0,i1]=q.bounds,{x0,y0,k,Wd,Hd}=pose;
  // EXACT geographic pixel-center sampling. Canvas drawImage fractional nearest
  // sampling is not a trustworthy parent-cell boundary classifier; use the same
  // floor(native coordinate) as map inspection and test mask. Stripe memory bounded.
  const cols=new Int32Array(Wd),rows=new Int32Array(Hd);
  const sub=(u,base)=>{const n=Math.floor(u);return (n-base)*FACTOR+Math.min(FACTOR-1,Math.max(0,Math.floor((u-n)*FACTOR)));};
  for(let i=0;i<Wd;i++)cols[i]=sub((x0-20+(i+.5)/k)*32,i0);
  for(let j=0;j<Hd;j++)rows[j]=sub((42-y0+(j+.5)/k)*32,j0);
  const stripeH=Math.min(Hd,Math.max(1,Math.floor(1_000_000/Wd))),overlay=new OffscreenCanvas(Wd,stripeH),ox=overlay.getContext('2d');
  let changed=0;ctx.save();ctx.imageSmoothingEnabled=false;
  try{for(let row=0;row<Hd;row+=stripeH){const hh=Math.min(stripeH,Hd-row),im=new ImageData(Wd,hh),z=new Uint32Array(im.data.buffer);let n=0;
   for(let y=0;y<hh;y++){const sy=rows[row+y];if(sy<0||sy>=q.h)continue;const source=sy*q.w,off=y*Wd;
    for(let x=0;x<Wd;x++){const sx=cols[x];if(sx<0||sx>=q.w)continue;const v=q.pixels[source+sx];if(v>>>24){z[off+x]=v;n++;}}
   }
   if(n){ox.clearRect(0,0,Wd,stripeH);ox.putImageData(im,0,0);ctx.drawImage(overlay,0,0,Wd,hh,0,row,Wd,hh);changed+=n;}
  }}finally{ctx.restore();}
  tracker.scalarApplied=changed>0;tracker.scalarStatus=changed?'rain conservative ready':'no visible change';tracker.scalarChanged=changed;
  return changed>0;
 }
}
