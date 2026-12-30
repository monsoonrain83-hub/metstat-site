import {viewport,RainViewport} from '../rain_viewport_REVIEW_ONLY.mjs';
const W=1440,H=960,BASE='/online/data/pixel_rain_v2/',COVER=[0,640,640,1440],MAX_IDX=90000,MAX_TILE=300000,MAX_REG=100000;
const MASK_SHA='11a2afec9f7ae1de6c1f8c8d2028232f21a7aafdf8919369b52dbfdb3adcae67',MASK_RAW='7d60c669120c9ec935d185b206a78e9564f44c89b563ca5887b4714cfa7757e0',MASK_N=5950;
const SHA=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(x,m)=>{if(!x)throw Error(m);},key=i=>[i.model,i.run,i.product,i.lead,i.valid,i.region].join('|'),decoder=new TextDecoder('utf-8',{fatal:true});
const models=new Set(['gem','icon','ecmwf9','gfs','ukmo','mm']);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const covers=(a,b)=>a[0]<=b[0]&&a[1]>=b[1]&&a[2]<=b[2]&&a[3]>=b[3];
const bytesOK=(v,n)=>Number.isInteger(v)&&v>0&&v<=n;
function time(s){if(!/^20\d{8}$/.test(s||''))return NaN;const n=Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8),+s.slice(8,10));return new Date(n).toISOString().replace(/[-:T]/g,'').slice(0,10)===s?n:NaN;}
export function eligible(i){return !!i&&models.has(i.model)&&(i.product==='pacc'||(i.model==='gem'&&i.product==='p24'&&i.run==='2026123012'&&i.lead===24&&i.valid==='2026123112'))&&i.region==='me'&&Number.isInteger(i.lead)&&i.lead>=6&&i.lead<=384&&time(i.valid)-time(i.run)===i.lead*3600000;}
const rasterPath=i=>'/online/data/nwp/'+i.model+'/'+i.run+'/me/'+i.product+'_'+i.valid+'.webp';
const valuePath=i=>rasterPath(i).replace('/'+i.product+'_','/'+i.product+'V_');
function b64(x,max){check(typeof x==='string'&&x.length<=max*2&&/^[A-Za-z0-9+/]+=*$/.test(x),'base64');const b=Uint8Array.from(atob(x),x=>x.charCodeAt(0));check(b.length<=max,'base64 cap');return b;}
async function read(stream,max,exact=null){const r=stream.getReader();let n=0,chunks=[];try{while(true){const a=await r.read();if(a.done)break;n+=a.value.length;check(n<=max,'stream cap');chunks.push(a.value);}}catch(e){await r.cancel().catch(()=>{});throw e;}finally{r.releaseLock();}check(exact===null||exact===n,'stream length');let out=new Uint8Array(n),p=0;for(const c of chunks){out.set(c,p);p+=c.length;}return out;}
async function fetchBytes(path,max,exact,expected,signal){const u=new URL(path,location.origin);check(u.origin===location.origin&&u.pathname===path&&!u.search&&!u.hash,'same-origin canonical path');const r=await fetch(u.href,{credentials:'same-origin',signal,cache:'no-store'});check(r.ok&&new URL(r.url).origin===location.origin&&new URL(r.url).pathname===path&&r.body,'same-origin HTTP');const b=await read(r.body,max,exact);if(expected)check(await sha(b)===expected,'SHA mismatch');return b;}
async function inflate(b,n){return read(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate')),n,n);}
function mmOK(s){return s?.weightCatalog==='ecmwf9:53,gfs:35,icon:12'&&eq(s.sources,{ecmwf:'ecmwf9',gfs:'gfs',icon:'icon'})&&Math.abs(s.weights?.ecmwf-45/85)<1e-15&&Math.abs(s.weights?.gfs-30/85)<1e-15&&Math.abs(s.weights?.icon-10/85)<1e-15;}
function validV(v){return v?.count===865&&v.crc===35574&&SHA(v.sha256)&&SHA(v.pointsSha256)&&bytesOK(v.bytes,2_000_000);}
function validRow(r){const i=r?.identity;return eligible(i)&&[r.frame,r.indexSha,r.rasterSha,r.receiptSha,r.plotSha,r.producerSha].every(SHA)&&bytesOK(r.indexBytes,MAX_IDX)&&bytesOK(r.rasterBytes,2_000_000)&&r.variant==='original'&&r.encoding==='f32-lossless'&&(i.model==='mm'?r.valuePolicy==='none-existing-mm'&&r.value===null&&mmOK(r.sourceMeta):r.valuePolicy==='host-original-v'&&validV(r.value));}
async function copyFrame(f,w,h){check(f.displayWidth===w&&f.displayHeight===h&&f.codedWidth===w&&f.codedHeight===h,'decoded shape');const opts={format:'RGBA',colorSpace:'srgb'},n=f.allocationSize(opts);check(n===4*w*h,'decoded layout');const z=new Uint8Array(n),rows=await f.copyTo(z,opts);check(rows.length===1&&rows[0].offset===0&&rows[0].stride===4*w,'decoded stride');return z;}
async function decodeBytes(bytes,w,h,raw){if(raw){const d=new ImageDecoder({data:bytes,type:'image/webp',preferAnimation:false});try{const q=await d.decode({frameIndex:0,completeFramesOnly:true});try{check(q.complete,'partial decode');return await copyFrame(q.image,w,h);}finally{q.image.close();}}finally{d.close();}}const bm=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));try{return readCanvas(bm,w,h);}finally{bm.close();}}
function readCanvas(im,w,h){const cw=im.naturalWidth??im.width,ch=im.naturalHeight??im.height;check(cw===w&&ch===h,'image dimensions');const cv=new OffscreenCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});try{cx.drawImage(im,0,0,w,h);return cx.getImageData(0,0,w,h).data;}finally{cv.width=cv.height=0;}}
async function decodeSelected(im,w,h,raw){check(im.naturalWidth===w&&im.naturalHeight===h,'selected shape');if(!raw)return readCanvas(im,w,h);const bm=await createImageBitmap(im);try{const f=new VideoFrame(bm,{timestamp:0});try{return await copyFrame(f,w,h);}finally{f.close();}}finally{bm.close();}}
export class RainRegistry {
 #rows=new Map();#generation=-1;#commit=null;#expiry=0;#last=0;#pending=null;#mask=null;
 constructor(config={}){this.config=Object.freeze({...config});}
 async refresh(signal){if(this.#expiry>Date.now()&&Date.now()-this.#last<90000)return;if(this.#pending)return this.#pending;
  this.#pending=(async()=>{
   let reg;const mode=this.config.mode;
   if(mode==='immutable-v1'){
    check(location.protocol==='https:'||(this.config.testLocalhost===true&&location.hostname==='127.0.0.1'),'TLS required');
    const pin=this.config.immutable;check(pin&&SHA(pin.sha)&&bytesOK(pin.bytes,MAX_REG)&&pin.path==='registry.immutable.'+pin.sha.slice(0,16)+'.json','immutable registry pin');
    reg=JSON.parse(decoder.decode(await fetchBytes(BASE+pin.path,MAX_REG,pin.bytes,pin.sha,signal)));
    check(reg.protocol==='METSTAT_RAIN_LOSSLESS_IMMUTABLE_V1'&&Array.isArray(reg.rows)&&reg.rows.length>0&&reg.rows.length<=8,'immutable descriptor protocol');
    const next=new Map();for(const r of reg.rows){check(validRow(r)&&!next.has(key(r.identity)),'immutable registry row');next.set(key(r.identity),r);}this.#rows=next;this.#generation=0;this.#commit=pin.sha;this.#expiry=Infinity;this.#last=Date.now();return;
   }else if(mode==='signed-v1'){
    check(typeof this.config.publicKey==='string','registry public key not provisioned');const env=JSON.parse(decoder.decode(await fetchBytes(BASE+'registry.json',MAX_REG,null,null,signal))),payload=b64(env.payload,70000),sig=b64(env.signature,64),pk=b64(this.config.publicKey,32);check(sig.length===64&&pk.length===32,'key/signature sizes');
    const k=await crypto.subtle.importKey('raw',pk,{name:'Ed25519'},false,['verify']);check(await crypto.subtle.verify('Ed25519',k,sig,payload),'registry signature');reg=JSON.parse(decoder.decode(payload));check(reg.protocol==='METSTAT_RAIN_LOSSLESS_REGISTRY_V1','registry protocol');
   }else if(mode==='auth-uploader-v2'){
    check(location.protocol==='https:'||(this.config.testLocalhost===true&&location.hostname==='127.0.0.1'),'TLS required');
    // Explicit distinct same-origin authenticated-uploader contract, never fallback from signed V1.
    reg=JSON.parse(decoder.decode(await fetchBytes(BASE+'registry.auth.json',MAX_REG,null,null,signal)));
    check(reg.protocol==='METSTAT_RAIN_LOSSLESS_REGISTRY_V2_AUTH_UPLOADER'&&reg.issuer==='metstat-authenticated-uploader'&&SHA(reg.manifestSha)&&SHA(reg.commitSha),'authenticated descriptor protocol');
   }else throw Error('rain registry not enabled');
   const now=Date.now();check(Number.isSafeInteger(reg.generation)&&reg.generation>=this.#generation&&Number.isSafeInteger(reg.issuedAt)&&Number.isSafeInteger(reg.expiresAt)&&reg.issuedAt<=now+60000&&reg.expiresAt>now&&reg.expiresAt-reg.issuedAt<=8*3600000&&Array.isArray(reg.rows)&&reg.rows.length<=48,'registry freshness/shape');
   const commit=reg.commitSha||await sha(new TextEncoder().encode(JSON.stringify(reg.rows)));check(reg.generation!==this.#generation||this.#commit===commit,'registry generation conflict');const next=new Map();for(const r of reg.rows){check(validRow(r)&&!next.has(key(r.identity)),'registry row');next.set(key(r.identity),r);}this.#rows=next;this.#generation=reg.generation;this.#commit=commit;this.#expiry=reg.expiresAt;this.#last=now;
  })();try{await this.#pending;}finally{this.#pending=null;}
 }
 async resolve(i,signal){check(eligible(i),'selection');await this.refresh(signal);check(this.#expiry>Date.now(),'registry expired');return this.#rows.get(key(i))||null;}
 async mask(signal){if(this.#mask)return this.#mask;const z=await fetchBytes(BASE+'mask.deflate',MASK_N,MASK_N,MASK_SHA,signal),b=await inflate(z,W*H/8);check(await sha(b)===MASK_RAW,'land mask raw');return this.#mask=b;}
 async load(i,e,pose,signal){
  const row=await this.resolve(i,signal);check(row,'unregistered frame');const p=viewport(pose),b=p.halo;check(covers(COVER,b),'uncovered halo');
  const root=BASE+row.frame+'/',idx=JSON.parse(decoder.decode(await fetchBytes(root+'index.json',MAX_IDX,row.indexBytes,row.indexSha,signal)));
  check(idx.protocol==='METSTAT_SCALAR_DISPLAY_V2'&&idx.frame===row.frame&&eq(idx.identity,row.identity)&&idx.sourceRasterSha256===row.rasterSha&&idx.sourceRasterBytes===row.rasterBytes&&idx.plotSha256===row.plotSha&&idx.analysisSha256===row.plotSha&&idx.producerSha256===row.producerSha&&idx.sourceMeta?.receiptSha===row.receiptSha&&eq(idx.sourceMeta,row.sourceMeta)&&eq(idx.value,row.value),'immutable index binding');
  check(i.model!=='mm'||(mmOK(idx.sourceMeta)&&mmOK(row.sourceMeta)),'multimodel blend');const geom=idx.geometry;
  check(eq(geom.shape,[H,W])&&eq(geom.ext,[20,65,12,42])&&eq(geom.coverage,COVER)&&geom.tileSize===128&&geom.pixelPerDegree===32&&geom.registration==='cell center; north-to-south rows, west-to-east cols','geometry');
  const pal=idx.palette;check(pal.unit==='mm'&&['pr_h24','pr_acc','pr_h1'].includes(pal.scale)&&Array.isArray(pal.colors)&&Array.isArray(pal.edges)&&pal.edges[0]===0&&pal.edges.at(-1)===null&&pal.colors.length===pal.edges.length-1&&pal.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c))&&pal.edges.slice(1,-1).every((v,j)=>Number.isFinite(v)&&v>pal.edges[j]),'palette');
  check(Array.isArray(idx.tiles)&&idx.tiles.length===35,'tile count');const ts=new Map();for(const t of idx.tiles){check(t.encoding==='f32'&&t.maxAbsError===0&&['raw','deltaup-shuffle'].includes(t.codec)&&SHA(t.sha256)&&SHA(t.rawSha256)&&bytesOK(t.bytes,MAX_TILE)&&Number.isInteger(t.x)&&Number.isInteger(t.y)&&t.x>=640&&t.y>=0&&t.x%128===0&&t.y%128===0&&t.x<1440&&t.y<640&&t.w===Math.min(128,W-t.x)&&t.h===128&&!ts.has(t.y+'|'+t.x),'tile lossless/geometry');ts.set(t.y+'|'+t.x,t);}
  const selected=idx.tiles.filter(t=>t.y<b[1]&&t.y+t.h>b[0]&&t.x<b[3]&&t.x+t.w>b[2]);check(selected.length>0&&selected.reduce((s,t)=>s+t.bytes,0)<2_500_000,'tile viewport budget');
  const imageURL=new URL(e.img.src,location.origin);check(imageURL.origin===location.origin&&imageURL.pathname===rasterPath(i)&&e.img.naturalWidth===W&&e.img.naturalHeight===H,'current selected raster');
  if(i.model==='mm'){const r=await fetch(valuePath(i),{credentials:'same-origin',cache:'no-store',signal});check(new URL(r.url).origin===location.origin&&new URL(r.url).pathname===valuePath(i)&&[404,410].includes(r.status),'MM unexpected/missing absence proof');await r.body?.cancel().catch(()=>{});}
  const [raster,rawMask,valueBytes]=await Promise.all([fetchBytes(rasterPath(i),2_000_000,row.rasterBytes,row.rasterSha,signal),this.mask(signal),...(i.model==='mm'?[]:[fetchBytes(valuePath(i),2_000_000,row.value.bytes,row.value.sha256,signal)])]);
  const [j0,j1,i0,i1]=b,w=i1-i0,h=j1-j0,field=new Float32Array(w*h),mask=new Uint8Array(w*h),filled=new Uint8Array(w*h),raw=typeof ImageDecoder==='function'&&typeof VideoFrame==='function'&&await ImageDecoder.isTypeSupported('image/webp');
  const decoded=await decodeBytes(raster,W,H,raw),live=await decodeSelected(e.img,W,H,raw);check(await sha(decoded)===await sha(live),'current image pixels changed');const rgba=new Uint8Array(4*w*h);for(let y=j0;y<j1;y++)rgba.set(decoded.subarray(4*(y*W+i0),4*(y*W+i1)),4*(y-j0)*w);
  if(i.model!=='mm'){const bh=Math.ceil((row.value.count+2)/64),v=await decodeBytes(valueBytes,64,bh,raw);check(v[0]*256+v[1]===row.value.crc&&v[2]===7&&v[3]===255&&v[4]*256+v[5]===row.value.count,'native V header');}
  for(let t0=0;t0<selected.length;t0+=4){await Promise.all(selected.slice(t0,t0+4).map(async t=>{const z=await fetchBytes(root+t.sha256+'.deflate',MAX_TILE,t.bytes,t.sha256,signal),data=await inflate(z,t.w*t.h*4);let raw=data;if(t.codec==='deltaup-shuffle'){const n=t.w*t.h;raw=new Uint8Array(n*4);for(let k=0;k<n;k++)for(let u=0;u<4;u++)raw[4*k+u]=data[u*n+k];const d=new DataView(raw.buffer);for(let y=1;y<t.h;y++)for(let x=0;x<t.w;x++){const j=(y*t.w+x)*4;d.setUint32(j,(d.getUint32(j,true)+d.getUint32(j-t.w*4,true))>>>0,true);}}check(await sha(raw)===t.rawSha256,'decoded scalar tile SHA');const d=new Float32Array(raw.buffer);
    for(let y=Math.max(j0,t.y);y<Math.min(j1,t.y+t.h);y++)for(let x=Math.max(i0,t.x);x<Math.min(i1,t.x+t.w);x++){const p=(y-j0)*w+x-i0,v=d[(y-t.y)*t.w+x-t.x],q=(y*W+x);check(!filled[p]&&Number.isFinite(v)&&v>=0,'invalid/duplicate current scalar');let c=0;while(c<pal.edges.length-2&&pal.edges[c+1]!==null&&v>=pal.edges[c+1])c++;const rgb=parseInt(pal.colors[c].slice(1),16);check(((rgba[p*4]<<16)|(rgba[p*4+1]<<8)|rgba[p*4+2])===rgb&&rgba[p*4+3]===255,'native raster class mismatch');field[p]=v;mask[p]=(rawMask[q>>3]>>(q&7))&1;filled[p]=1;}
   }));}check(filled.every(x=>x===1),'incomplete scalar halo');
   return {frame:row.indexSha+'|'+row.rasterSha+'|'+(row.value?.sha256||row.receiptSha),field:{a:field,mask,bounds:b},sourcePalette:pal,row};
 }
}
