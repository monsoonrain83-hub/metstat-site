/* Exact-run Iran terrain display pilot. The public catalog and native point
 * readouts intentionally remain unchanged. No cross-run fallback. */
(()=>{
const pilots=__PILOTS__, assets=new Map();
// Each decoded 756x613 RGBA layer is about 1.8 MB. Keep only ten layers
// in memory so mobile playback through 60+ leads stays bounded.
const recent=new Map(), maxDecoded=10, maxInFlight=4;
let inFlight=0;
function touch(path,image) {
 recent.delete(path);recent.set(path,image);
 while(recent.size>maxDecoded) {
  const [drop,cached]=recent.entries().next().value;
  recent.delete(drop);assets.delete(drop);cached.close();
 }
}
const original=nvPaintTile, key=(item)=>item&&[item.m,item.r,item.p,item.v].join('|');
function pick(e){
 const it=e?.item,p=pilots[key(it)];
 return p&&it.g?.sha256===p.parent&&it.g?.source_array_sha256===p.native
   &&it.g?.boundary_sha256===p.boundary&&it.g?.corrected===true&&ms31ActualRun(it)===p.run?p:null;
}
function eligible(W,H,k,x,y,p){
 return k>0&&W/k<=28&&H/k<=26&&x<p.bounds[2]&&x+W/k>p.bounds[0]&&y>p.bounds[1]&&y-H/k<p.bounds[3];
}
function label(active){
 const sub=document.getElementById('nvSub');
 if(!sub)return;
 const lang=typeof LANG!=='undefined'&&LANG==='en'?'en':'fa';
 const notes=lang==='en'?' · Iran terrain-adjusted display (trial); point values use the native model grid.'
  :' · نمایش آزمایشی اصلاح ارتفاعی ایران؛ مقدار نقطه‌ای از شبکهٔ اصلی مدل است.';
 for(const el of [sub,document.getElementById('nvOv')]){
  if(!el)continue;let n=el.querySelector('[data-iran-terrain-pilot]');
  if(active){
   if(!n){n=document.createElement('span');n.dataset.iranTerrainPilot='1';el.append(n);}
   if(n.textContent!==notes)n.textContent=notes;
  }else if(n)n.remove();
 }
}
function load(p){
 if(assets.has(p.path)||inFlight>=maxInFlight)return;
 assets.set(p.path,null);inFlight++;
 fetch(p.path,{credentials:'same-origin',redirect:'error'}).then(async r=>{
   if(!r.ok)throw Error('terrain data unavailable');
   const data=await r.arrayBuffer();
   if(data.byteLength!==p.bytes)throw Error('terrain size mismatch');
   const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
   if(h!==p.digest)throw Error('terrain hash mismatch');
   const image=await createImageBitmap(new Blob([data],{type:'image/webp'}));
   if(image.width!==p.size[0]||image.height!==p.size[1]){image.close();throw Error('terrain shape mismatch');}
   assets.set(p.path,image); touch(p.path,image);
 }).catch(()=>{assets.set(p.path,false);}).finally(()=>{
   inFlight--;
   const current=pick(NV.entry);
   // A jump during loading may have reached the in-flight limit; draw once
   // so the most recent choice can queue its file without user interaction.
   if(current&&(current===p||!assets.has(current.path)))nvDraw(false);
 });
}
nvPaintTile=function(ctx,W,H,k,x,y,e,fast){
 original(ctx,W,H,k,x,y,e,fast);
 // The pilot deliberately never changes legacy, multi-model, world-overview,
 // exports or raw point data; full screen reuses the main view canvas.
 if(ctx.canvas.id!=='nvCv')return;
 const p=pick(e),ok=!!p&&eligible(W,H,k,x,y,p);
 const image=ok?assets.get(p.path):null;
 if(!image){label(false);if(ok)load(p);return;}
 touch(p.path,image);
 const [w,s,r,n]=p.bounds;
 // Approved boundary polygon, exactly the geometry used by the terrain
 // calculation. Keep pixel sampling within it even along the coastline.
 ctx.save();ctx.beginPath();
 for(const polygon of NV_CONTOUR_IRAN)for(const ring of polygon){
   for(let i=0;i<ring.length;i++){
     const [a,b]=ring[i];if(i)ctx.lineTo((a-x)*k,(y-b)*k);else ctx.moveTo((a-x)*k,(y-b)*k);
   }ctx.closePath();
 }
 ctx.clip('evenodd');ctx.imageSmoothingEnabled=false;
 ctx.drawImage(image,(w-x)*k,(y-n)*k,(r-w)*k,(n-s)*k);ctx.restore();label(true);
};
})();
