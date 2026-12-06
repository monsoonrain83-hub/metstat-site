/* SPDX-License-Identifier: GPL-3.0-or-later
 * Browser channel-evidence path inspired by LightningLab DayLine.kt at 865aeb3.
 * Approximate translation only, not Android parity, field accuracy, or a trained model.
 * Nominal scan frame: 320x180 luminance, no frame/network retention beyond ~200 ms.
 */
const WINDOW_MS=100, BORDER=9, MAX_QUEUE=32, LIMIT=1800, RESIDUAL=20, MIN_NCC=.62;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const DAYLINE_CONTRACT='metstat-dayline-web/1';
export function rgbaLuma(rgba,w,h) {
 if(!(rgba instanceof Uint8ClampedArray)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length!==w*h*4)throw Error('invalid RGBA');
 const l=new Uint8Array(w*h);
 for(let i=0,j=0;i<l.length;i++,j+=4)l[i]=Math.round(.299*rgba[j]+.587*rgba[j+1]+.114*rgba[j+2]);
 return l;
}
function half(l,w,h) {
 const hw=w/2,hh=h/2,out=new Uint8Array(hw*hh);
 for(let y=0;y<hh;y++)for(let x=0;x<hw;x++){
  const p=2*y*w+2*x;out[y*hw+x]=(l[p]+l[p+1]+l[p+w]+l[p+w+1]+2)>>2;
 }
 return out;
}
function shift(a,b,w,h) {
 const r=5, span=11, stride=3, coords=[];
 let sa=0,saa=0,sb=0,sbb=0;
 for(let y=r;y<h-r;y+=stride)for(let x=r;x<w-r;x+=stride){
  const k=y*w+x, av=a[k],bv=b[k];coords.push(k);sa+=av;saa+=av*av;sb+=bv;sbb+=bv*bv;
 }
 const n=coords.length, va=saa-sa*sa/n, vb=sbb-sb*sb/n;
 if(Math.min(va,vb)<n*12)return {x:0,y:0,cut:Math.max(va,vb)>n*100};
 let peak=-2,bi=-1;
 const cc=new Float64Array(span*span);
 for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
  const offset=dy*w+dx;let sum=0,sq=0,cross=0;
  for(const k of coords){const v=b[k+offset];sum+=v;sq+=v*v;cross+=a[k]*v}
  const v=sq-sum*sum/n, q=v>1?(cross-sa*sum/n)/Math.sqrt(va*v):-2;
  const ix=(dy+r)*span+dx+r;cc[ix]=q;
  // Prefer smaller shifts on equal scores; repeated backgrounds are ambiguous.
  if(q>peak+1e-10||(Math.abs(q-peak)<1e-10&&bi>=0&&Math.hypot(dx,dy)<Math.hypot(bi%span-r,Math.floor(bi/span)-r))){peak=q;bi=ix}
 }
 if(peak<MIN_NCC)return {x:0,y:0,cut:true};
 const ix=bi%span,iy=Math.floor(bi/span);
 const sub=(a,b,c)=>a===c||a+b+c<-3?0:clamp(.5*(a-c)/(a-2*b+c),-.5,.5);
 const dx=ix>0&&ix<span-1?sub(cc[bi-1],cc[bi],cc[bi+1]):0;
 const dy=iy>0&&iy<span-1?sub(cc[bi-span],cc[bi],cc[bi+span]):0;
 return {x:2*(ix-r+(Number.isFinite(dx)?dx:0)),y:2*(iy-r+(Number.isFinite(dy)?dy:0)),cut:false};
}
function neighbours(side,c,w,h){
 return side.map(f=>{
  const dx=f.x-c.x,dy=f.y-c.y,ix=Math.floor(dx),iy=Math.floor(dy),tx=dx-ix,ty=dy-iy;
  const X0=new Int16Array(w),X1=new Int16Array(w),Y0=new Int32Array(h),Y1=new Int32Array(h);
  for(let x=0;x<w;x++){X0[x]=clamp(x+ix,0,w-1);X1[x]=clamp(x+ix+1,0,w-1)}
  for(let y=0;y<h;y++){Y0[y]=clamp(y+iy,0,h-1)*w;Y1[y]=clamp(y+iy+1,0,h-1)*w}
  return (x,y)=>((1-tx)*f.l[Y0[y]+X0[x]]+tx*f.l[Y0[y]+X1[x]])*(1-ty)+
   ((1-tx)*f.l[Y1[y]+X0[x]]+tx*f.l[Y1[y]+X1[x]])*ty;
 });
}
export class DayLineWeb {
 constructor(w,h,sensitivity=.7) {
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<48||h<48||w>320||h>320||w*h>57600||w%2||h%2||!Number.isFinite(sensitivity))throw Error('invalid DayLine frame geometry');
  this.w=w;this.h=h;this.sens=clamp(sensitivity,0,1);this.q=[];this.i=0;this.n=0;this.t=-Infinity;this.finished=false;this.events=[];this.peak=0;this.skipped=0;
  this.mask=new Uint8Array(w*h);this.neg=new Uint8Array(w*h);this.tmp=new Uint8Array(w*h);this.stack=new Uint32Array(w*h);
 }
 push(l,t) {
  if(this.finished||!(l instanceof Uint8Array)||l.length!==this.w*this.h||!Number.isSafeInteger(t)||t<0||t-this.t<30||this.n>=LIMIT)throw Error('invalid DayLine frame/order/budget');
  this.t=t;this.n++;
  const f={l,s:half(l,this.w,this.h),t,x:0,y:0,seg:0};
  const last=this.q.at(-1);
  if(last){
   const motion=shift(last.s,f.s,this.w/2,this.h/2);
   f.seg=last.seg+(motion.cut?1:0);
   if(!motion.cut){f.x=last.x+motion.x;f.y=last.y+motion.y}
  }
  this.q.push(f);
  this.peak=Math.max(this.peak,this.q.length);
  if(this.q.length>MAX_QUEUE)throw Error('DayLine queue budget');
  while(this.i<this.q.length && this.t-this.q[this.i].t>=WINDOW_MS)this.score(this.i++);
  if(this.i<this.q.length){
   let k=0;while(k<this.i&&this.q[k].t<this.q[this.i].t-WINDOW_MS)k++;
   if(k){this.q.splice(0,k);this.i-=k}
  }
 }
 score(i) {
  const c=this.q[i],before=[],after=[], {w,h}=this;
  for(let j=i-1;j>=0&&c.t-this.q[j].t<=WINDOW_MS;j--)if(c.seg===this.q[j].seg)before.push(this.q[j]);
  for(let j=i+1;j<this.q.length&&this.q[j].t-c.t<=WINDOW_MS;j++)if(c.seg===this.q[j].seg)after.push(this.q[j]);
  if(!before.length||!after.length){this.skipped++;return}
  // Work on aligned frames only. Keep independent buffers across concurrent Worker jobs.
  const B=neighbours(before,c,w,h),A=neighbours(after,c,w,h),p=this.mask,n=this.neg,horiz=this.tmp;
  let positives=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let ba=255,aa=255,sb=0,sa=0;
   for(const get of B){const v=get(x,y);ba=Math.min(ba,v);sb+=v}
   for(const get of A){const v=get(x,y);aa=Math.min(aa,v);sa+=v}
   const k=y*w+x,v=c.l[k];
   const inner=x>=BORDER&&y>=BORDER&&x<w-BORDER&&y<h-BORDER;
   p[k]=inner&&v-Math.max(ba,aa)>RESIDUAL?1:0;positives+=p[k];
   n[k]=v-(sb/B.length+sa/A.length)*.5<-RESIDUAL?1:0;
  }
  const areaFrac=positives/(w*h);
  if(positives<12||areaFrac>.2)return; // Diffuse flashes remain the cell branch.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let on=0;for(let xx=Math.max(0,x-3);xx<=Math.min(w-1,x+3)&&!on;xx++)on=n[y*w+xx];
   horiz[y*w+x]=on;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p[y*w+x]){
   for(let yy=Math.max(0,y-3);yy<=Math.min(h-1,y+3);yy++)if(horiz[yy*w+x]){p[y*w+x]=0;break}
  }
  const stack=this.stack;
  const threshold=(16+24*(1-this.sens))*w/320;
  let best;
  for(let k=0;k<p.length;k++)if(p[k]){
   let at=0,count=0,x0=w,y0=h,x1=0,y1=0;p[k]=0;stack[at++]=k;
   while(at){
    const v=stack[--at],x=v%w,y=(v/w)|0;count++;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++){
     if(xx<0||xx>=w||yy<0||yy>=h)continue;
     const q=yy*w+xx;if(p[q]){p[q]=0;stack[at++]=q}
    }
   }
   const longest=Math.max(x1-x0,y1-y0)+1;
   if(count>=12&&longest>=threshold&&count/longest<=Math.max(4,8*w/320)&&(!best||longest>best.longest))
    best={bestMs:c.t,longest,pixels:count,box:[x0,y0,x1,y1],areaFrac,branch:'dayline-thin-shape'};
  }
  if(best){
   const e=this.events.at(-1);
   if(e&&best.bestMs-e.end<=50){
    e.end=best.bestMs; if(best.longest>e.longest)Object.assign(e,best);
   }else this.events.push({start:best.bestMs,end:best.bestMs,...best});
  }
 }
 finish(){
  if(!this.finished){
   while(this.i<this.q.length)this.score(this.i++);
   this.finished=true;this.q=[];this.i=0;
  }
  return {contract:DAYLINE_CONTRACT,frames:this.n,skippedNoBilateralReference:this.skipped,peakQueue:this.peak,events:this.events.map(e=>({...e,box:[...e.box]}))};
 }
}
/** Keep stable existing cells results and avoid duplicate timestamps from the new path. */
export function independentThinCandidates(day,existing,margin=150){
 return day.filter(d=>!existing.some(c=>d.start<=c.end+margin&&d.end>=c.start-margin));
}

