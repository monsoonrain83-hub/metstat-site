const CRISP_MODELS=new Set(['aifsw','aigfsw','jmag']);
const crispPixels=new WeakMap();
// Four-cell vote among already classified colors, not interpolation of mm or °C.
// Subpixel antialiasing is confined to a narrow boundary of the two dominant classes.
function crispVote(a,b,c,d,fx,fy,width,dry){
 if(a===b&&a===c&&a===d)return a;
 const center=fy<.5?(fx<.5?a:b):(fx<.5?c:d);
 if(!(center>>>24))return 0;
 if(center===dry)return center;  // Do not extend the terrain footprint or fill nodata.
 let wa=(1-fx)*(1-fy),wb=fx*(1-fy),wc=(1-fx)*fy,wd=fx*fy;
 if(!(a>>>24)||a===dry)wa=0;if(!(b>>>24)||b===dry)wb=0;if(!(c>>>24)||c===dry)wc=0;if(!(d>>>24)||d===dry)wd=0;
 if(a===b){wa+=wb;wb=0;}if(a===c){wa+=wc;wc=0;}if(a===d){wa+=wd;wd=0;}
 if(b===c){wb+=wc;wc=0;}if(b===d){wb+=wd;wd=0;}if(c===d){wc+=wd;wd=0;}
 let hi=wa,lo=0,A=a,B=a;
 if(wb>hi){lo=hi;B=A;hi=wb;A=b;}else if(wb>lo){lo=wb;B=b;}
 if(wc>hi){lo=hi;B=A;hi=wc;A=c;}else if(wc>lo){lo=wc;B=c;}
 if(wd>hi){lo=hi;B=A;hi=wd;A=d;}else if(wd>lo){lo=wd;B=d;}
 // Preserve a source palette color near nodata and avoid interpolation against the transparent mask.
 if(!lo||hi-lo>=width)return A;
 const t=.5*(1-(hi-lo)/width), mix=(x,y)=>Math.round(x+t*(y-x));
 return (0xff000000|(mix((A>>>16)&255,(B>>>16)&255)<<16)|(mix((A>>>8)&255,(B>>>8)&255)<<8)|mix(A&255,B&255))>>>0;
}
function crispTerrainDraw(ctx,image,dx,dy,dw,dh,dry){
 const w=image.width,h=image.height,fxScale=dw/w,fyScale=dh/h;
 if(Math.min(fxScale,fyScale)<1.2||w*h>750000)return false;
 const ax=Math.max(0,Math.floor(dx)),ay=Math.max(0,Math.floor(dy));
 const bx=Math.min(ctx.canvas.width,Math.ceil(dx+dw)),by=Math.min(ctx.canvas.height,Math.ceil(dy+dh));
 const ow=bx-ax,oh=by-ay;
 if(ow<=0||oh<=0||ow*oh>(composing?4000000:2400000))return false;
 try {
  let src=crispPixels.get(image);
  if(!src){
   const scratch=document.createElement('canvas');scratch.width=w;scratch.height=h;
   const reader=scratch.getContext('2d',{willReadFrequently:true});
   reader.drawImage(image,0,0);
   src=new Uint32Array(reader.getImageData(0,0,w,h).data.buffer);
   crispPixels.set(image,src);scratch.width=0;
  }
  const out=new ImageData(ow,oh),dst=new Uint32Array(out.data.buffer);
  const cols=new Uint16Array(ow),frac=new Float32Array(ow), clamp=(v,m)=>Math.max(0,Math.min(m-1,v));
  for(let x=0;x<ow;x++){
   const sx=clamp((ax+x+.5-dx)/fxScale-.5,w);cols[x]=Math.floor(sx);frac[x]=sx-cols[x];
  }
  const width=Math.min(.23,.85/Math.min(fxScale,fyScale));
  for(let y=0;y<oh;y++){
   const sy=clamp((ay+y+.5-dy)/fyScale-.5,h),y0=Math.floor(sy),fy=sy-y0,r0=y0*w,r1=Math.min(h-1,y0+1)*w;
   const dest=y*ow;
   for(let x=0;x<ow;x++){
    const x0=cols[x],x1=Math.min(w-1,x0+1);
    dst[dest+x]=crispVote(src[r0+x0],src[r0+x1],src[r1+x0],src[r1+x1],frac[x],fy,width,dry);
   }
  }
  const layer=document.createElement('canvas');layer.width=ow;layer.height=oh;
  try {layer.getContext('2d').putImageData(out,0,0);ctx.drawImage(layer,ax,ay);}
  finally {layer.width=0;}
  return true;
 }catch(_){return false;} // Original verified render remains the fallback.
}
