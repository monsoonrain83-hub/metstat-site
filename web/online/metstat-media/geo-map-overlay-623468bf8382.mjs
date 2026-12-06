import {verifiedWorld,geometries} from './geo-map-data-9ba34bce9fa4.mjs';
const fars='a5a9ce41c4fc5addf15ddeb71f07c7c31419264bb79d2ddd1471e84f5625edb5';
const modes={
 fars:{w:760,h:760,plot:[2,2,758,615],xy:(x,y)=>[-4387.15+89.808*x+.5,3366.55-103.991*y+.5]},
 world:{w:1440,h:721,plot:[0,0,1440,721],xy:(x,y)=>[(x+180)*4+.5,(90-y)*4+.5]}
};
export async function mapCalibration(blob,w,h){
 if(!globalThis.crypto?.subtle||(w!==760||h!==760)&&(w!==1440||h!==721))return null;
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
  if(w===760&&h===760&&hash===fars)return 'fars';
  return w===1440&&h===721&&verifiedWorld.includes(hash)?'world':null;
 }catch{return null}
}
function trim(a,b,s){
 const [l,t,r,f]=s.plot, dx=b[0]-a[0],dy=b[1]-a[1];let lo=0,hi=1;
 for(const [p,q] of [[-dx,a[0]-l],[dx,r-a[0]],[-dy,a[1]-t],[dy,f-a[1]]]){
  if(!p){if(q<0)return null;continue;}const z=q/p;
  if(p<0)lo=Math.max(lo,z);else hi=Math.min(hi,z);if(lo>hi)return null;
 }
 const pt=u=>[a[0]+dx*u,a[1]+dy*u];return [pt(lo),pt(hi)];
}
export function getBoundary(kind,name){
 if(!Object.hasOwn(modes,kind)||!Object.hasOwn(geometries,name))return null;
 const s=modes[kind],parts=[];let total=0;
 for(const polygon of geometries[name])for(const ring of polygon)for(let k=1;k<ring.length;k++){
  const pair=trim(s.xy(...ring[k-1]),s.xy(...ring[k]),s);if(!pair)continue;
  const [a,b]=pair, length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<1e-8)continue;
  parts.push({a:[a[0]/s.w,a[1]/s.h],b:[b[0]/s.w,b[1]/s.h],length,start:total});total+=length;
 }
 return parts.length?{parts,total,plot:[s.plot[0]/s.w,s.plot[1]/s.h,s.plot[2]/s.w,s.plot[3]/s.h]}:null;
}
export function renderBoundary(ctx,shape,rect,frac){
 if(!shape||!Number.isFinite(frac)||frac<=0)return;
 const max=Math.min(1,frac)*shape.total;const [l,t,r,b]=shape.plot, X=x=>rect.x+x*rect.w,Y=y=>rect.y+y*rect.h;
 ctx.save();ctx.beginPath();ctx.rect(X(l),Y(t),X(r)-X(l),Y(b)-Y(t));ctx.clip();ctx.beginPath();
 for(const s of shape.parts){const progress=Math.min(1,(max-s.start)/s.length);if(progress<=0)break;
  ctx.moveTo(X(s.a[0]),Y(s.a[1]));ctx.lineTo(X(s.a[0]+progress*(s.b[0]-s.a[0])),Y(s.a[1]+progress*(s.b[1]-s.a[1])));
 }
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#ffffff';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#7b28d8';ctx.lineWidth=2;ctx.stroke();ctx.restore();
}
