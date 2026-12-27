import './gpcc-export-guard.js';
import {palette,classify,legendRows} from './gpcc-palette.mjs';
const API=globalThis.MetStatGPCCExportGuard;
const DOI='10.5676/DWD_GPCC/MONTHLY_V2025_025', URL='https://opendata.dwd.de/climate_environment/GPCC/html/gpcc_precipitation_analysis_monthly_v2025_doi_download.html';
const HASH='5ff213acbedaeafd389dc2e1691ef9f5b44f35f12a35c6e2252ab43346f47eee';
const META='a70698ee54734d17b22d0beadf025ec9228a078875ae89f1734054ff61f29341';
const META_CANONICAL="92c14fa6c9b07a92590d0d9661664b9c9b429fbc51922e5b4e3843432dfb31e5";
const fail=(ok,s)=>{if(!ok)throw Error(s);};
const iso=(y,m)=>String(y)+'-'+String(m).padStart(2,'0')+'-01';
export async function verify(G){
 const M=G.meta,I=G.I; fail(M&&I instanceof Int16Array&&M.v===1&&M.product==='GPCC Precipitation Analysis Monthly V2025 (Full Data + Monitoring)'&&M.res===.25&&M.lat0===24.125&&M.lon0===43.125&&M.dlat===.25&&M.dlon===.25&&M.nlat===68&&M.nlon===84&&M.t0==='1891-01'&&M.nt===1629&&M.nodata===-32768&&M.scale===.1&&M.unit==='mm/month'&&M.ngaps===0&&G.nc===5712&&G.ym0===1891*12&&I.length===1629*5712&&M.built==='2026-12-12T20:28:49.636636Z','Unreviewed GPCC archive; export disabled');
 {
  const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',I))).map(x=>x.toString(16).padStart(2,'0')).join('');
  fail(hex===HASH,'GPCC archive checksum mismatch; export disabled'); const mh=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(M))))).map(x=>x.toString(16).padStart(2,'0')).join(''); fail(mh===META_CANONICAL,'GPCC metadata checksum mismatch; export disabled');
 }
 return G;
}
export async function native(G,{year,month,box}){
 await verify(G); const M=G.meta;
 fail(Number.isInteger(year)&&year>=1891&&year<=2026&&Number.isInteger(month)&&month>=0&&month<=12,'Invalid period');
 const first=(year-1891)*12+(month?month-1:0), count=month?1:12;
 fail(first+count<=M.nt,'Incomplete period: no annual result through September 2026');
 const B=box||[43,64,24,41];fail(Array.isArray(B)&&B.length===4&&B.every(Number.isFinite)&&B[1]>B[0]&&B[3]>B[2],'Invalid bounding box');
 const rows=[],cols=[]; for(let i=M.nlat-1;i>=0;i--){const y=M.lat0+i*.25;if(y>=B[2]&&y<=B[3])rows.push(i);}
 for(let j=0;j<M.nlon;j++){const x=M.lon0+j*.25;if(x>=B[0]&&x<=B[1])cols.push(j);}
 fail(rows.length&&cols.length,'No native centres in selected rectangle');
 const lat=rows.map(i=>M.lat0+i*.25),lon=cols.map(j=>M.lon0+j*.25),values=new Float64Array(rows.length*cols.length).fill(NaN),mask=new Uint8Array(values.length).fill(1);let k=0,valid=0,zero=0;
 for(const i of rows)for(const j of cols){let sum=0,n=0;for(let t=first;t<first+count;t++){const v=G.I[t*G.nc+i*M.nlon+j];if(v===M.nodata)break;fail(v>=0,'Negative precipitation');sum+=v;n++;}if(n===count){values[k]=sum/10;valid++;if(sum===0)zero++;}k++;}
 const start=iso(year,month||1),endExclusive=month&&month<12?iso(year,month+1):iso(year+1,1),coverage='selected='+values.length+'; valid='+valid+'; missing='+(values.length-valid)+'; zero='+zero;
 return {kind:'grid',productId:'gpcc',redistributionApproved:true,mode:'amount',lat,lon,latBounds:lat.flatMap(y=>[y+.125,y-.125]),lonBounds:lon.flatMap(x=>[x-.125,x+.125]),values,amount:values,mask,metadata:{source:'Rustemeier, Finger, Schirmeister & Ziese (2025); GPCC / Deutscher Wetterdienst',product:'GPCC Precipitation Analysis Monthly V2025',title:'GPCC native precipitation amount (precip; not precip_infill)',region:'Archive rectangle; cell centres in '+B.join(', '),start,endExclusive,interval:month?'monthly':'annual',sourceVersion:'V2025 through 2026-09; decoded archive SHA256 '+HASH,sourceUrl:URL,doi:DOI,license:'CC BY 4.0; DWD/GPCC attribution. Open geodata under GeoNutzV; https://www.wettergefahren.de/copyright.html; no original station data redistributed',manifestSha:META,nativeResolution:'0.25 degrees',method:'No extra interpolation or elevation correction; Modified by MetStat: regional subset, source precip rounded to 0.1 mm; annual sum requires all 12 months; no station data',selectionMethod:'Rectangular cell centres, not administrative boundary or station dataset',coverage,missingPolicy:'Zero valid; missing month makes whole cell missing; no infill'},audit:{valid,zero,missing:values.length-valid}};
}
export function render(canvas,g,pid='native'){
 const p=palette(pid),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=w/900;ctx.scale(s,s);const H=h/s;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,900,H);ctx.fillStyle='#185e8b';ctx.fillRect(0,0,900,70);
 ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.fillText('MetStat | GPCC V2025 native precipitation',20,30);
 ctx.font='14px sans-serif';ctx.fillText(g.metadata.start+' to '+g.metadata.endExclusive+' (exclusive) · 0.25° · mm',20,54);
 const mh=Math.min(H-216,820*g.lat.length/g.lon.length),mw=mh*g.lon.length/g.lat.length,left=(900-mw)/2,right=left+mw,top=88+(H-216-mh)/2,bottom=top+mh;
 for(let r=0;r<g.lat.length;r++)for(let c=0;c<g.lon.length;c++){ctx.fillStyle=classify(g.values[r*g.lon.length+c],p).color;const x0=Math.round((left+c*mw/g.lon.length)*s)/s,x1=Math.round((left+(c+1)*mw/g.lon.length)*s)/s,y0=Math.round((top+r*mh/g.lat.length)*s)/s,y1=Math.round((top+(r+1)*mh/g.lat.length)*s)/s;ctx.fillRect(x0,y0,x1-x0,y1-y0);}
 ctx.strokeStyle='#30495b';ctx.strokeRect(left,top,mw,mh);ctx.fillStyle='#26384b';ctx.font='12px sans-serif';
 ctx.fillText((g.lat[0]+.125)+'°N',left-55,top+12);ctx.fillText((g.lat.at(-1)-.125)+'°N',left-55,bottom);ctx.fillText((g.lon[0]-.125)+'°E',left,bottom+14);ctx.textAlign='right';ctx.fillText((g.lon.at(-1)+.125)+'°E',right,bottom+14);ctx.textAlign='left';
 for(const [r,row] of legendRows(p).entries()){let x=20,y=bottom+25+r*23,bw=860/row.colors.length;row.colors.forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(x+i*bw,y,bw,9);});ctx.font='9px sans-serif';ctx.fillStyle='#26384b';row.ticks.forEach((t,i)=>{if(i%3===0||t.overflow)ctx.fillText(t.overflow?'≥2000':t.value===0?'0+':String(t.value),x+i*bw,y+19);});}
 ctx.fillStyle=p.zeroColor;ctx.fillRect(20,H-47,14,10);ctx.strokeRect(20,H-47,14,10);ctx.fillStyle=p.noDataColor;ctx.fillRect(110,H-47,14,10);ctx.fillStyle='#26384b';ctx.font='12px sans-serif';ctx.fillText('Zero',39,H-38);ctx.fillText('Missing',129,H-38);ctx.fillText('Native cells; MetStat subset, rounded to 0.1 mm. '+g.metadata.coverage,20,H-23);
 ctx.fillText('GPCC / DWD · Rustemeier et al. (2025) · DOI '+DOI+' · wtafkik.ir · CC BY 4.0',20,H-8);
}
export const csv=g=>API.csv(g,{blob:true});export const netcdf=g=>API.netcdf(g);
export async function png(g,longEdge,pid){
 const plan=API.pngPlan({width:900,height:700,longEdge,deviceMemoryGB:navigator.deviceMemory,maxPixels:!navigator.deviceMemory||navigator.deviceMemory<=4?16000000:36000000});
 const c=document.createElement('canvas');c.width=plan.width;c.height=plan.height;render(c,g,pid);
 try{return await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed')),'image/png'));}finally{c.width=1;c.height=1;}
}


