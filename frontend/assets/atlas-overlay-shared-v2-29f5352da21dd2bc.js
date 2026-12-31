/* GPCC archive-specific review adapter. Coordinates are geographic lon/lat degrees,
 * no interpolation, DEM changes, station data, or edits to raw native export. */
export const ids=['province','county','city','lake','river','sea'];
const styles={province:{color:'#394656',width:1.55,font:15.5,weight:700},county:{color:'#526170',width:.65,font:14,weight:600},city:{color:'#182a3a',width:1,font:12,weight:600},lake:{color:'#17678e',width:1.15,font:12,weight:600},river:{color:'#34799c',width:.75,font:11,weight:500},sea:{color:'#216e98',width:1.1,font:14,weight:600}};
export const defaults=()=>Object.fromEntries(ids.map(k=>[k,{...styles[k],enabled:false,labels:false}]));
const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
export function normalized(input){const r=defaults();for(const k of ids){const s=input?.[k];if(!s||typeof s!=='object')continue;r[k].enabled=s.enabled===true;r[k].labels=s.labels===true;r[k].width=Number.isFinite(s.width)?limit(s.width,.25,4):r[k].width;r[k].font=Number.isFinite(s.font)?limit(s.font,9,24):r[k].font;r[k].weight=[400,500,600,700].includes(s.weight)?s.weight:r[k].weight;}return r;}
export function viewport(canvas,g){if(!g||!Array.isArray(g.lat)||!Array.isArray(g.lon)||!g.lat.length||!g.lon.length)throw Error('Missing native grid axes');for(let i=1;i<g.lat.length;i++)if(Math.abs(g.lat[i-1]-g.lat[i]-.25)>1e-8)throw Error('Non-canonical latitude axis');for(let i=1;i<g.lon.length;i++)if(Math.abs(g.lon[i]-g.lon[i-1]-.25)>1e-8)throw Error('Non-canonical longitude axis');
 const s=canvas.width/900,H=canvas.height/s,mh=Math.min(H-216,760*g.lat.length/g.lon.length),mw=mh*g.lon.length/g.lat.length,left=(900-mw)/2,top=88+(H-216-mh)/2,right=left+mw,bottom=top+mh;
 if(!(s>0&&mh>0&&mw>0))throw Error('Invalid map bounds');const west=g.lon[0]-.125,east=g.lon.at(-1)+.125,north=g.lat[0]+.125,south=g.lat.at(-1)-.125,kx=mw/(east-west),ky=mh/(north-south);
 const project=(lo,la)=>[left+(lo-west)*kx,top+(north-la)*ky],inverse=(x,y)=>[west+(x-left)/kx,north-(y-top)/ky];return {s,H,mh,mw,left,top,right,bottom,west,east,north,south,kx,ky,project,inverse};}
const visible=(v,x,y)=>x>=v.west&&x<=v.east&&y>=v.south&&y<=v.north;
const inBox=(v,b)=>b[0]>=v.left&&b[1]>=v.top&&b[2]<=v.right&&b[3]<=v.bottom;
const overlap=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
function path(ctx,ring,p,close){if(!Array.isArray(ring)||ring.length<2)return;let q=p(...ring[0]);ctx.moveTo(...q);for(const xy of ring.slice(1))ctx.lineTo(...p(...xy));if(close)ctx.closePath();}
function poly(ctx,g,p){for(const rings of g)for(const ring of rings)path(ctx,ring,p,true);}
// Simple interior test used only to avoid locating area/lake labels outside real rings.
function contains(x,y,r){let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[j],[c,d]=r[i];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;}return yes;}
function inGeom(x,y,polys){return polys.some(p=>contains(x,y,p[0])&&!p.slice(1).some(r=>contains(x,y,r)));}
function extent(ring){let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,y] of ring){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y);}return [a,b,c,d];}
// A representative point from the largest actual polygon, not arbitrary name/seat coords.
function interior(polys){let rings=polys.filter(p=>p?.[0]?.length>3).map(p=>({p,b:extent(p[0])})).sort((a,b)=>(b.b[2]-b.b[0])*(b.b[3]-b.b[1])-(a.b[2]-a.b[0])*(a.b[3]-a.b[1]));for(const {p,b} of rings){const [w,s,e,n]=b;let best=null;for(let i=0;i<9;i++)for(let j=0;j<9;j++){const x=w+(j+.5)*(e-w)/9,y=s+(i+.5)*(n-s)/9;if(inGeom(x,y,[p])){const score=Math.min(x-w,e-x,y-s,n-y);if(!best||score>best[0])best=[score,x,y];}}if(best)return best.slice(1);}return null;}
const nameOf=(x,lang)=>lang==='en'?(x.p?.en||x.en||x.p?.name||x.n):(x.p?.name||x.n||x.en);
export function viewFromTransform(t){if(!t||!Number.isFinite(t.w)||!Number.isFinite(t.h)||t.w<=0||t.h<=0||typeof t.xy!=='function'||typeof t.inv!=='function')throw Error('Explicit native projector required');const [west,north]=t.inv(0,0),[east,south]=t.inv(t.w,t.h);const mid=t.xy((east+west)/2,(north+south)/2);if(![west,north,east,south,...mid].every(Number.isFinite)||west>=east||south>=north||Math.abs(mid[0]-t.w/2)>1e-7||Math.abs(mid[1]-t.h/2)>1e-7)throw Error('Native projector is not affine north-up');return {s:1,left:0,top:0,right:t.w,bottom:t.h,mw:t.w,mh:t.h,west,east,north,south,project:t.xy,inverse:t.inv};}
// Caller owns the existing screen/export Canvas transform. This renderer never
// resets it: native atlas PNG translate/scale, map clip, DPI and projection remain exact.
export function drawProjectedLayers(ctx,v,data,settings,{lang='fa',province=null,skipProvinceStroke=false,detail='auto',focus=null}={}){const S=normalized(settings),report={counts:Object.fromEntries(ids.map(k=>[k,0])),labels:[],viewport:{left:v.left,right:v.right,top:v.top,bottom:v.bottom,west:v.west,east:v.east,north:v.north,south:v.south}};
 if(!ids.some(k=>S[k].enabled))return report;if(!data||data.v!==1||ids.some(k=>!Array.isArray(data[k])))throw Error('Verified geography unavailable');
 ctx.save();ctx.beginPath();ctx.rect(v.left,v.top,v.mw,v.mh);ctx.clip();
 if(province){ctx.beginPath();poly(ctx,province.g,v.project);ctx.clip('evenodd');}
 const admitted=(x,y)=>visible(v,x,y)&&(!province||inGeom(x,y,province.g));
 const wide=detail==='country'||(detail!=='province'&&v.east-v.west>9);const focused=(x,y)=>!focus||inGeom(x,y,focus);const q=[];function label(layer,n,lo,la,rank){if(layer==='county'&&(wide||!focused(lo,la)))return;if(S[layer].labels&&n&&admitted(lo,la))q.push({layer,n,lo,la,rank});}
 // Natural geometry first, administrative lines above; no fill replaces the underlying rainfall cell class.
 for(const k of ['sea','lake','river','county','province']){if(!S[k].enabled)continue;const s=S[k];ctx.lineWidth=s.width;ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=s.color;ctx.setLineDash(k==='river'?[]:[]);
  for(const f of data[k]){if(k==='province'&&province&&f.p.name!==province.p.name)continue;let paths,pg;if(k==='river'){if(!f.l?.length||(wide&&(f.rk>1||f.len<100)))continue;paths=f.l;}else{pg=k==='lake'?[f.r]:f.g;if(!pg?.length)continue;paths=pg.flat();}
   if(!paths.some(r=>{const [w,s,e,n]=extent(r);return w<=v.east&&e>=v.west&&s<=v.north&&n>=v.south;}))continue;ctx.beginPath();if(k==='river'){for(const r of paths)path(ctx,r,v.project,false);}else poly(ctx,pg,v.project);if(!(skipProvinceStroke&&k==='province'))ctx.stroke();report.counts[k]++;
   if(!S[k].labels)continue;if(k==='river'){const r=paths.flat().filter(([x,y])=>admitted(x,y));if(r.length&&f.rk<=2){const [x,y]=r[Math.floor(r.length/2)];label(k,nameOf(f,lang),x,y,5);}}else{const p=interior(pg);if(p)label(k,nameOf(f,lang),...p,k==='province'?1:k==='county'?2:4);}
  }
 }
 if(S.city.enabled){const s=S.city,seen=new Set();for(const f of data.city){const [fa,la,lo,t,pop,kind,en]=f;if(!admitted(lo,la)||!Number.isFinite(pop)||!Number.isFinite(t))continue;const key=[Math.round(la*1000),Math.round(lo*1000),fa].join('|');if(seen.has(key))continue;seen.add(key);if((wide||!focused(lo,la))&&!(t===0||(t===1&&pop>=150000)))continue;if(!wide&&focused(lo,la)&&!(t<=1||(t===2&&pop>=10000)))continue;const [x,y]=v.project(lo,la);ctx.beginPath();ctx.arc(x,y,t===0?2.45:1.55,0,2*Math.PI);ctx.fillStyle=s.color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(.35,s.width*.55);ctx.stroke();report.counts.city++;label('city',lang==='en'?(en||fa):fa,lo,la,t===0?0:3);}}
 // Bounded collision-based placement; higher-priority city/province first, no leaders or clipped text.
 const boxes=[];ctx.direction=lang==='en'?'ltr':'rtl';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const x of q.sort((a,b)=>a.rank-b.rank||a.n.localeCompare(b.n,'fa')||a.lo-b.lo||a.la-b.la)){const s=S[x.layer],[px,py]=v.project(x.lo,x.la);ctx.font=`${s.weight} ${s.font}px sans-serif`;const m=ctx.measureText(x.n),ww=Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)+6,hh=Math.max(s.font*1.35,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)+4;
  // Area/water labels remain at their interior anchor; city labels can move a modest amount.
  const offsets=x.layer==='city'?[[0,-s.font*.82],[0,s.font*.82],[ww*.5+3,0],[-ww*.5-3,0]]:[[0,0]];let mark=null;
  for(const [dx,dy] of offsets){const cx=px+dx,cy=py+dy,b=[cx-ww/2,cy-hh/2,cx+ww/2,cy+hh/2];if(!inBox(v,b)||boxes.some(c=>overlap(b,c)))continue;if(province){const corners=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]];if(corners.some(p=>!inGeom(...v.inverse(...p),province.g)))continue;}mark=[cx,cy,b];break;}
  if(!mark)continue;const [cx,cy,b]=mark;boxes.push(b);ctx.lineJoin='round';ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=2.2;ctx.strokeText(x.n,cx,cy);ctx.fillStyle=s.color;ctx.fillText(x.n,cx,cy);report.labels.push({...x,x:cx,y:cy,box:b,font:s.font});
 }
 ctx.restore();return report;
}
export function drawLayers(canvas,g,data,settings,{lang='fa',clipProvince=true}={}){const S=normalized(settings),v=viewport(canvas,g),ctx=canvas.getContext('2d');const province=clipProvince&&g.province?data?.province?.find(f=>f.p.name===g.province.name):null;if(ids.some(k=>S[k].enabled)&&clipProvince&&g.province&&!province)throw Error('Selected province geometry not found');
 ctx.save();ctx.setTransform(v.s,0,0,v.s,0,0);const report=drawProjectedLayers(ctx,v,data,S,{lang,province});ctx.restore();
 if(!ids.some(k=>S[k].enabled))return report;
 // Add overlay attribution in unused right-hand portion of original header, never in the map or legend.
 ctx.save();ctx.setTransform(v.s,0,0,v.s,0,0);ctx.font='10px sans-serif';ctx.textAlign='right';ctx.textBaseline='alphabetic';ctx.direction='ltr';ctx.fillStyle='#fff';const credit='Geo: MetStat archive · GeoNames CC BY 4.0 · © OpenStreetMap contributors (ODbL)';if(ctx.measureText(credit).width<=510)ctx.fillText(credit,880,54);else {ctx.restore();throw Error('Attribution does not fit');}ctx.restore();return report;
}
export function renderWithLayers(base,canvas,g,palette,data,settings,options={}){const ctx=canvas.getContext('2d');ctx.resetTransform();base(canvas,g,palette);return drawLayers(canvas,g,data,settings,options);}
