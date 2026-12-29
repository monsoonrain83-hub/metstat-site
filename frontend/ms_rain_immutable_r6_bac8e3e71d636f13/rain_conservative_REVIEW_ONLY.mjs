// REVIEW ONLY: display-space reconstruction, not scientific forecast downscaling.
// Input field is original corrected pre-palette plot scalar and pinned ME hydro guard.
// Core/halo bounds are in plot-parent pixels. Does not mutate source/analysis/V.
const MAX_OUTPUT=3_000_000;
function mc(a,b) {return a*b>0?Math.sign(a)*Math.min(2*Math.abs(a),2*Math.abs(b),.5*Math.abs(a+b)):0;}
export function reconstructRain({a,mask,w,h,row0=0,col0=0,core=[1,h-1,1,w-1],factor:k=5,palette,edges,keepScalar=false,overlayOnly=false}){
 if(!(a instanceof Float32Array)||!(mask instanceof Uint8Array)||a.length!==w*h||mask.length!==a.length||![3,5,7,9].includes(k)||!Number.isInteger(row0)||row0<0||row0+h>960||!Number.isInteger(col0)||col0<0||col0+w>1440)throw Error('geometry');
 const [j0,j1,i0,i1]=core,W=(i1-i0)*k,H=(j1-j0)*k;
 if(!core.every(Number.isInteger)||j0<1||i0<1||j1>h-1||i1>w-1||W<=0||H<=0||W*H>MAX_OUTPUT)throw Error('budget/halo');
 if(!Array.isArray(edges)||edges[0]!==0||edges.at(-1)!==null||edges.length!==palette.length+1||!edges.slice(1,-1).every((e,i)=>Number.isFinite(e)&&e>edges[i])||!palette.every(c=>Array.isArray(c)&&c.length===3&&c.every(v=>Number.isInteger(v)&&v>=0&&v<=255)))throw Error('palette');
 const offsets=Array.from({length:k},(_,i)=>(i+.5)/k-.5),amp=offsets[k-1],rgba=new Uint8ClampedArray(W*H*4),scalar=keepScalar?new Float64Array(W*H):null;
 const stats={maxMeanError:0,maxCenterError:0,changedColorParents:0,changedColorSubcells:0,dryChanged:0,traceChanged:0,nodataChanged:0,outsideChanged:0,warning10Changed:0,overshoot:0};
 const cls=v=>{if(!Number.isFinite(v))return -1;let lo=0,hi=edges.length-1;while(lo+1<hi){let i=(lo+hi)>>1;if(v>=edges[i])lo=i;else hi=i;}return lo;};
 const eligible=p=>mask[p]!==0&&Number.isFinite(a[p])&&a[p]>=.1;
 for(let j=j0;j<j1;j++){
  const wt=offsets.map(d=>Math.cos((42-(row0+j+.5+d)/32)*Math.PI/180)),ws=wt.reduce((x,y)=>x+y),m1=wt.reduce((s,v,i)=>s+v*offsets[i],0),m2=wt.reduce((s,v,i)=>s+v*offsets[i]**2,0),dy=offsets.map(y=>y-m1/m2*y*y);
  for(let i=i0;i<i1;i++){
   const p=j*w+i,v=a[p],class0=cls(v);let sx=0,sy=0,l=v,u=v;
   if(v<0||(!Number.isFinite(v)&&!Number.isNaN(v)))throw Error('invalid rainfall');
   if(eligible(p)&&[p-1,p+1,p-w,p+w,p-w-1,p-w+1,p+w-1,p+w+1].every(eligible)){
    const L=a[p-1],R=a[p+1],U=a[p-w],D=a[p+w];
    l=Math.max(.1,Math.min(v,L,R,U,D));u=Math.max(v,L,R,U,D);if(v>=10)l=Math.max(l,10);else u=Math.min(u,10-1e-12);
    sx=mc(v-L,R-v);sy=mc(v-U,D-v);
    const up=amp*Math.abs(sx)+Math.max(sy*dy[0],sy*dy[k-1]),dn=amp*Math.abs(sx)-Math.min(sy*dy[0],sy*dy[k-1]);
    const alpha=.999999*Math.max(0,Math.min(1,up>0?(u-v)/up:1,dn>0?(v-l)/dn:1));
    sx*=alpha;sy*=alpha;
   }
   let sum=0,changed=false;
   for(let y=0;y<k;y++)for(let x=0;x<k;x++){
    const z=v+sx*offsets[x]+sy*dy[y],b=((j-j0)*k+y)*W+(i-i0)*k+x,id=cls(z);
    const visible=id!==class0&&id>=0&&class0>=0&&palette[id].some((v,j)=>v!==palette[class0][j]);if(visible){changed=true;stats.changedColorSubcells++;}
    if((v===0)!==(z===0))stats.dryChanged++;if((v>0&&v<.1)!==(z>0&&z<.1))stats.traceChanged++;
    if(Number.isNaN(v)!==Number.isNaN(z))stats.nodataChanged++;if(!mask[p]&&Number.isFinite(v)&&z!==v)stats.outsideChanged++;
    if((v>=10)!==(z>=10))stats.warning10Changed++;if(Number.isFinite(z)&&(z<l-1e-10||z>u+1e-10))stats.overshoot++;
    if(y===k>>1&&x===k>>1&&Number.isFinite(v))stats.maxCenterError=Math.max(stats.maxCenterError,Math.abs(v-z));
    sum+=z*wt[y];if(scalar)scalar[b]=z;if(id>=0&&(!overlayOnly||visible)){const c=palette[id],o=b*4;rgba[o]=c[0];rgba[o+1]=c[1];rgba[o+2]=c[2];rgba[o+3]=255;}
   }
   if(changed)stats.changedColorParents++;if(Number.isFinite(v))stats.maxMeanError=Math.max(stats.maxMeanError,Math.abs(sum/(k*ws)-v));
  }
 }
 if(stats.maxMeanError>1e-9||stats.maxCenterError||stats.dryChanged||stats.traceChanged||stats.nodataChanged||stats.outsideChanged||stats.warning10Changed||stats.overshoot)throw Error('rain science gate');
 return {rgba,scalar,w:W,h:H,stats};
}
