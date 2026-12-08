/* Screen-only antialiasing at contour class transitions. Native fields and exports are unchanged. */
(()=>{
"use strict";
const oldShade=nvWorldSmoothPaint, oldPaint=nvPaintTile;
let painted=false;
function screenColor(pal,v,precip){
 if(v<0)return 0xffffffff;
 if(precip&&v<.5)return pal[0];
 // Do not paint a gradual wet tint into the native dry class.
 if(precip&&v<1)return pal[1];
 const lo=Math.max(0,Math.floor(v)), hi=Math.min(pal.length-1,lo+1);
 if(hi===lo)return pal[lo];
 const a=pal[lo],b=pal[hi];
 // Keep the legend's discrete class interiors and soften only their transition.
 const t=Math.min(1,Math.max(0,(v-lo-.12)/.76));
 const mix=(a,b)=>Math.round(a+t*(b-a));
 return 0xff000000|(mix((a>>>16)&255,(b>>>16)&255)<<16)|(mix((a>>>8)&255,(b>>>8)&255)<<8)|mix(a&255,b&255);
}
function screenClass(idx,mask,gw,gh,x0,x1,y0,y1,fx,fy,displaySide){
  const r0=y0*gw,r1=y1*gw;
  const a=idx[r0+x0],b=idx[r0+x1],c=idx[r1+x0],d=idx[r1+x1];
  const xx=fx>=.5?x1:x0,yy=fy>=.5?y1:y0,side=displaySide??mask(xx,yy);
  if(a===b&&a===c&&a===d&&displaySide===undefined) return a;
  const ma=mask(x0,y0),mb=mask(x1,y0),mc=mask(x0,y1),md=mask(x1,y1);
  if(ma!==side||mb!==side||mc!==side||md!==side){
    // One-sided normalized interpolation. Never let a native exterior cell
    // contribute to a corrected interior cell, or vice versa.
    const u=1-fx,v=1-fy,wa=ma===side?u*v:0,wb=mb===side?fx*v:0,
      wc=mc===side?u*fy:0,wd=md===side?fx*fy:0;
    const sum=wa+wb+wc+wd;
    if(sum>0)return (a*wa+b*wb+c*wc+d*wd)/sum;
    // At sub-grid coasts or islands the four nearest centers may all be on
    // the other side. Look just beyond the quad for same-side display
    // support; if unavailable show the explicit no-data background.
    let best=-1,dist=4.001;
    for(let y=Math.max(0,y0-1);y<=Math.min(gh-1,y1+1);y++)
      for(let x=Math.max(0,x0-1);x<=Math.min(gw-1,x1+1);x++){
        if(mask(x,y)!==side)continue;
        const dd=(x-x0-fx)**2+(y-y0-fy)**2;
        if(dd<dist){dist=dd;best=idx[y*gw+x];}
      }
    return best;
  }
  if(a===b&&a===c&&a===d)return a;
  const xl=Math.max(0,x0-1),xr=Math.min(gw-1,x1+1);
  const top=Math.max(0,y0-1),bot=Math.min(gh-1,y1+1);
  const onRow=(l,r,y)=>{
    const rr=y*gw;
    return nvContour1D(mask(xl,y)===side?idx[rr+xl]:l,l,r,mask(xr,y)===side?idx[rr+xr]:r,fx);
  };
  const aa=onRow(a,b,y0),bb=onRow(c,d,y1),rt=top*gw,rb=bot*gw;
  const pp=mask(x0,top)===side&&mask(x1,top)===side?onRow(idx[rt+x0],idx[rt+x1],top):aa;
  const qq=mask(x0,bot)===side&&mask(x1,bot)===side?onRow(idx[rb+x0],idx[rb+x1],bot):bb;
  return Math.min(Math.max(a,b,c,d),Math.max(Math.min(a,b,c,d),nvContour1D(pp,aa,bb,qq,fy)));
}
function paintScreen(ctx,W,H,e,g,X,Y,w,h){
  const [left,right,bottom,top]=g.b, k=w/(right-left);
  if(!NV_WORLD_PREVIEW_IDS.has(e.item.m)||Math.min(w/g.w,h/g.h)<1.25||W/k>90)return;
  const ax=Math.max(0,Math.ceil(X+(-180-left)*k));
  const ay=Math.max(0,Math.ceil(Y+(top-90)*k));
  const bx=Math.min(W,Math.floor(X+(180-left)*k),Math.floor(X+w));
  const by=Math.min(H,Math.floor(Y+(top+90)*k),Math.floor(Y+h));
  if(ax>=bx||ay>=by)return;
  const src=nvWorldPreviewIndex(e,g); if(!src)return;
  const dw=bx-ax,dh=by-ay,scale=Math.min(1,Math.sqrt(800000/(dw*dh)));
  // Keep memory bounded even on high-DPI full-screen and PNG exports;
  // render the same contour approximation at a safe working size instead
  // of skipping it and falling back to native rectangles.
  const width=Math.max(1,Math.floor(dw*scale)),height=Math.max(1,Math.floor(dh*scale));
  const out=new ImageData(width,height),rgb=new Uint32Array(out.data.buffer);
  const sx=w/g.w,sy=h/g.h,at=(p,offset,s,len)=>Math.max(0,Math.min(len-1,(p-offset)/s-.5));
  const X0=new Uint16Array(width),X1=new Uint16Array(width),FX=new Float64Array(width);
  for(let px=0;px<width;px++){
    const v=at(ax+(px+.5)*dw/width,X,sx,g.w),i=Math.floor(v);
    X0[px]=i;X1[px]=Math.min(g.w-1,i+1);FX[px]=v-i;
  }
  const {idx,mask}=src,pal=nvPal32(nvEffScale(e)),precip=/^(?:p(?:acc|\d+)|snow(?:acc|\d+))$/.test(e.item.p);
  const lonAt=px=>left+(ax+(px+.5)*dw/width-X)/k;
  const coast=e.item.g?.corrected&&lonAt(0)<64&&lonAt(width-1)>43;
  const sideRow=coast?new Uint8Array(width):null;
  for(let py=0;py<height;py++){
    const pyScreen=ay+(py+.5)*dh/height,lat=top-(pyScreen-Y)/k;
    const v=at(pyScreen,Y,sy,g.h),y0=Math.floor(v),y1=Math.min(g.h-1,y0+1),fy=v-y0,row=py*width;
    const geographic=coast&&lat>=24&&lat<=41;
    if(geographic){
      sideRow.fill(0);
      for(const [west,east] of nvContourIranSpans(lat)){
        const i=Math.max(0,Math.ceil(((west-left)*k+X-ax)*width/dw-.5));
        const j=Math.min(width,Math.floor(((east-left)*k+X-ax)*width/dw-.5)+1);
        if(i<j)sideRow.fill(1,i,j);
      }
    }
    for(let px=0;px<width;px++){
      const i=screenClass(idx,mask,g.w,g.h,X0[px],X1[px],y0,y1,FX[px],fy,geographic?sideRow[px]:undefined);
      rgb[row+px]=screenColor(pal,i,precip);
    }
  }
  // Keep the live renderer's geographic clip and exact palette even when
  // working-size pixels must be scaled up to a larger backing canvas.
  const c=document.createElement("canvas");
  try{c.width=width;c.height=height;c.getContext("2d").putImageData(out,0,0);ctx.drawImage(c,ax,ay,dw,dh); painted=true;}
  finally{c.width=0;c.height=0;}
}

nvWorldSmoothPaint=function(ctx,W,H,e,g,X,Y,w,h){
 if(ctx.canvas.id!=="nvCv"||!NV_WORLD_PREVIEW_IDS.has(e?.item?.m))return oldShade(ctx,W,H,e,g,X,Y,w,h);
 return paintScreen(ctx,W,H,e,g,X,Y,w,h);
};
nvPaintTile=function(ctx,W,H,k,x,y,e,fast){
 const screen=ctx.canvas.id==='nvCv';
 if(screen)painted=false;
 const value=oldPaint(ctx,W,H,k,x,y,e,fast);
 if(!screen||fast)return value;
 const sub=document.getElementById('nvSub');if(!sub)return value;
 let n=sub.querySelector('[data-screen-antialias]');
 if(painted){
  if(!n){n=document.createElement('span');n.dataset.screenAntialias='1';sub.append(n);}
  const word=LANG==='en'?' · Smoothed display; native grid and point values unchanged.':' · نمایش نرم؛ شبکه و مقادیر اصلی بدون تغییر.';
  if(n.textContent!==word)n.textContent=word;
 }else if(n)n.remove();
 return value;
};
})();
