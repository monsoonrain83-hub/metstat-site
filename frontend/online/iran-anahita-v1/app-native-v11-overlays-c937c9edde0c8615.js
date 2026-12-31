import {bindNativeAtlasOverlays} from '/assets/atlas-native-overlay-adapter-85774c471a387f2e.js';
import {palette, classify, legendRows} from '/online/climate-assets/climate-palette-2000-33d8bb93d0127199.js';
import {licensed} from '/online/climate-assets/grid-export-v11-adapter-e8be3c28db0f4e56.js';
const $=id=>document.getElementById(id), fa=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}), fmt=x=>Number.isFinite(x)?fa.format(x):'—';
const iso=s=>'\u2066'+s+'\u2069';
const referenceRange=iso('۱۹۹۱–۲۰۲۰');
const fy=y=>new Intl.NumberFormat('fa-IR',{useGrouping:false}).format(y);
const months=['','ژانویه','فوریه','مارس','آوریل','مه','ژوئن','ژوئیه','اوت','سپتامبر','اکتبر','نوامبر','دسامبر'];
const preview=false,START=1985,END=2020,YEARS=36,STEP=.04,SOURCE='ANAHITA-Obs',state={year:END,month:0,region:'IR',mode:'total',palette:'legacy'};
const scales={annual:{breaks:[0,50,100,200,350,500,750,1000,1500],colors:['#fffaf0','#f5e6b5','#e3d397','#92c7a1','#42a99e','#248caa','#2665a1','#533f91','#702976']},monthly:{breaks:[0,1,10,25,50,100,150,250,400],colors:['#fffaf0','#f5e6b5','#e3d397','#92c7a1','#42a99e','#248caa','#2665a1','#533f91','#702976']},diffAnnual:{breaks:[-400,-200,-100,-40,-10,10,40,100,200,400],colors:['#7a2a30','#b34c39','#da8559','#efc4a1','#faf5ec','#e8efea','#b6d6c7','#67afa8','#287f90','#184b7d']},diffMonthly:{breaks:[-100,-60,-30,-10,-2,2,10,30,60,100],colors:['#7a2a30','#b34c39','#da8559','#efc4a1','#faf5ec','#e8efea','#b6d6c7','#67afa8','#287f90','#184b7d']},percent:{breaks:[-100,-70,-40,-20,-5,5,20,40,70,100],colors:['#7a2a30','#b34c39','#da8559','#efc4a1','#faf5ec','#e8efea','#b6d6c7','#67afa8','#287f90','#184b7d']}};
const missing='#b0bbc3', base=new URL('./data/',import.meta.url);
let manifest, boundaries, landCountry, cells, normals, values, stats, countryStats,nativeRaster=null,nativeLookup,gridMask,regLookup={}, viewport, selectedCell=null, viewportBounds, requestId=0, timer=null, drawPending=false;
const dataCache=new Map(),statCache=new Map();
function report(msg,cls=''){ $('notice').className='notice '+cls;$('notice').textContent=msg; }
async function getJSON(path){ const r=await fetch(new URL(path,base));if(!r.ok)throw Error('archive file '+r.status);const b=await r.arrayBuffer(), expected=path==='manifest.json'&&!preview?document.querySelector('meta[name=archive-manifest-sha256]')?.content:manifest?.files?.[path];if(path==='manifest.json'&&!preview&&!validSha(expected))throw Error('production manifest pin missing');if(expected){const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==expected)throw Error('archive checksum mismatch');}else if(path!=='manifest.json'&&!preview)throw Error('production integrity receipt missing');return JSON.parse(new TextDecoder().decode(b));}
async function checkedBytes(path,sha,expectedBytes){if(!validSha(sha))throw Error('archive checksum missing');const r=await fetch(new URL(path,base));if(!r.ok)throw Error('archive chunk '+r.status);const ab=await r.arrayBuffer();if(expectedBytes!==undefined&&ab.byteLength!==expectedBytes)throw Error('archive compressed size mismatch');const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ab)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==sha)throw Error('archive checksum mismatch');return ab;}
async function getPacked(c){const ab=await checkedBytes(c.path,c.sha256,c.bytes);const stream=new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'));const b=new Uint8Array(await new Response(stream).arrayBuffer()),n=manifest.cell_count;if(b.byteLength!==12*n*4)throw Error('archive length mismatch');const a=new Uint32Array(13*n);for(let m=0;m<12;m++){const p=m*4*n;for(let i=0;i<n;i++){const v=(b[p+i]|b[p+n+i]<<8|b[p+2*n+i]<<16|b[p+3*n+i]<<24)>>>0;a[(m+1)*n+i]=v;const k=a[i]+v;if(k>0xffffffff)throw Error('annual total overflow');a[i]=k;}}return a;}
function cache(map,key,make,limit=6){if(map.has(key)){const v=map.get(key);map.delete(key);map.set(key,v);return v;}const p=make();map.set(key,p);p.catch(()=>{if(map.get(key)===p)map.delete(key)});if(map.size>limit)map.delete(map.keys().next().value);return p;}
function getYear(y){const c=manifest.chunks[String(y)];if(!c)throw Error('year not found');return cache(dataCache,y,()=>getPacked(c));}
function getStats(id){return cache(statCache,id,()=>getJSON('stats-'+id+'.json').then(x=>{if(x.length!==YEARS*13)throw Error('stats length');return x;}),8);}
function item(rows,y,m){return rows[(y-START)*13+m];}
function regionName(id=state.region){return regLookup[id]?.properties.name||'ایران'}
function periodName(){return state.month?months[state.month]+' '+fy(state.year):'سال '+fy(state.year);}
function unit(){return state.mode==='percent'?'درصد':'میلی‌متر';}
function nameMode(){return state.mode==='total'?'مجموع بارش':state.mode==='difference'?'اختلاف با نرمال (میلی‌متر)':'اختلاف با نرمال (درصد)';}
function mapTitle(){return nameMode()+' · '+regionName()+' · '+periodName()+(state.mode==='total'?'':' | '+referenceRange);}
function extendedPalette(){return state.mode==='total'&&state.palette!=='legacy'?palette(state.palette):null;}
function scale(){return extendedPalette()||(state.mode==='total'?(state.month?scales.monthly:scales.annual):state.mode==='percent'?scales.percent:state.month?scales.diffMonthly:scales.diffAnnual);}
function val(i,m=state.month){return values?values[m*cells.length+i]/manifest.year_divisor:NaN;}function norm(i,m=state.month){return normals?normals[m*cells.length+i]/manifest.normal_divisor:NaN;}
function shown(i){const x=val(i),n=norm(i);if(state.mode==='total')return x;if(!Number.isFinite(n)||!Number.isFinite(x))return NaN;if(state.mode==='difference')return x-n;return n>=manifest.normal_min_percent_mm?100*(x-n)/n:NaN;}
function color(v){const p=extendedPalette();if(p)return classify(v,p).color;if(!Number.isFinite(v))return missing;let s=scale(),j=s.breaks.findLastIndex(b=>v>=b);return s.colors[Math.max(0,j)];}
function bounds(f){let a=[180,90,-180,-90];for(const poly of f.geometry.coordinates)for(const ring of poly)for(const [x,y] of ring){a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)];}return a;}
const canvas=$('map'),ctx=canvas.getContext('2d'), cosine=Math.cos(32.5*Math.PI/180);
const atlasOverlay=bindNativeAtlasOverlays({scheduleDraw});
function fit(id=state.region){const [x0,y0,x1,y1]=bounds(regLookup[id]);viewportBounds=[x0-.5,y0-.5,x1+.5,y1+.5];viewport=null;scheduleDraw();}
function transformFor(w,h){if(!viewport){const [x0,y0,x1,y1]=viewportBounds;viewport={x:(x0+x1)/2,y:(y0+y1)/2,zoom:1};}let q=Math.min((w-25)/((viewportBounds[2]-viewportBounds[0])*cosine),(h-25)/(viewportBounds[3]-viewportBounds[1]))*viewport.zoom;return {w,h,q,xy:(x,y)=>[w/2+(x-viewport.x)*q*cosine,h/2-(y-viewport.y)*q],inv:(x,y)=>[viewport.x+(x-w/2)/q/cosine,viewport.y-(y-h/2)/q]};}
function pathFeature(c,f,t){c.beginPath();for(const poly of f.geometry.coordinates)for(const ring of poly){ring.forEach(([x,y],i)=>{let [px,py]=t.xy(x,y);i?c.lineTo(px,py):c.moveTo(px,py)});c.closePath();}}
function rebuildNativeRaster(){if(!values){nativeRaster=null;return;}const c=document.createElement('canvas');c.width=manifest.cols;c.height=manifest.rows;const x=c.getContext('2d'),img=x.createImageData(c.width,c.height);const rgb=new Map([...scale().colors,missing,...(extendedPalette()?[extendedPalette().zeroColor]:[])].map(h=>[h,[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]]));for(let p=0;p<nativeLookup.length;p++){const i=nativeLookup[p];if(i<0)continue;const q=rgb.get(color(shown(i)));img.data.set([q[0],q[1],q[2],255],p*4);}x.putImageData(img,0,0);nativeRaster=c;}
function mapPaint(c,w,h){const t=transformFor(w,h);c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.fillStyle='#e8eff2';c.fillRect(0,0,w,h);c.save();pathFeature(c,landCountry||regLookup.IR,t);c.clip('evenodd');c.fillStyle=missing;c.fillRect(0,0,w,h);if(nativeRaster){const [l,top]=t.xy(manifest.lon0-STEP/2,manifest.lat0+STEP/2),[r,b]=t.xy(manifest.lon0+(manifest.cols-.5)*STEP,manifest.lat0-(manifest.rows-.5)*STEP);c.imageSmoothingEnabled=false;c.drawImage(nativeRaster,l,top,r-l,b-top);if(t.q>=200){c.strokeStyle='#173d4738';c.lineWidth=.45;c.beginPath();const sx=(r-l)/manifest.cols,sy=(b-top)/manifest.rows;for(let j=Math.max(0,Math.ceil(-l/sx));j<=Math.min(manifest.cols,Math.floor((w-l)/sx));j++){const X=l+j*sx;c.moveTo(X,Math.max(0,top));c.lineTo(X,Math.min(h,b));}for(let i=Math.max(0,Math.ceil(-top/sy));i<=Math.min(manifest.rows,Math.floor((h-top)/sy));i++){const Y=top+i*sy;c.moveTo(Math.max(0,l),Y);c.lineTo(Math.min(w,r),Y);}c.stroke();}}c.restore();
 if(atlasOverlay.provinceEnabled())for(const f of boundaries.features){if(f.properties.id==='IR')continue;pathFeature(c,f,t);c.strokeStyle=f.properties.id===state.region?'#162f40':'#436771a0';c.lineWidth=(f.properties.id===state.region?2:0.7)*atlasOverlay.provinceFactor();c.stroke();}
 pathFeature(c,regLookup.IR,t);c.strokeStyle='#1f4857';c.lineWidth=1.6;c.stroke();
 atlasOverlay.paint(c,t,boundaries,state.region);
 if(selectedCell!=null){const [x,y]=cells[selectedCell],[l,top]=t.xy(x-STEP/2,y+STEP/2),[r,b]=t.xy(x+STEP/2,y-STEP/2);c.strokeStyle='#fff';c.lineWidth=3;c.strokeRect(l,top,r-l,b-top);c.strokeStyle='#143748';c.lineWidth=1.4;c.strokeRect(l,top,r-l,b-top);}
 c.restore();return t;}
function scheduleDraw(){if(!drawPending){drawPending=true;requestAnimationFrame(()=>{drawPending=false;if(!boundaries||!viewportBounds)return;let r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(r.width<1)return;canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);ctx.setTransform(d,0,0,d,0,0);mapPaint(ctx,r.width,r.height);});}}
function insideRing(x,y,r){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;}
function contains(f,x,y){return f.geometry.coordinates.some(poly=>insideRing(x,y,poly[0])&&!poly.slice(1).some(r=>insideRing(x,y,r)));}
function lookupCell(x,y){const j=Math.floor((x-manifest.lon0)/STEP+.5),i=Math.floor((manifest.lat0-y)/STEP+.5);return i>=0&&j>=0&&i<manifest.rows&&j<manifest.cols?nativeLookup[i*manifest.cols+j]:-1;}
function makeCells(mask){const n=manifest.rows*manifest.cols;if(mask.byteLength!==Math.ceil(n/8))throw Error('grid mask length');nativeLookup=new Int32Array(n).fill(-1);const cells=[];for(let p=0;p<n;p++){if(!((mask[p>>3]>>(p&7))&1))continue;nativeLookup[p]=cells.length;cells.push([manifest.lon0+(p%manifest.cols)*STEP,manifest.lat0-Math.floor(p/manifest.cols)*STEP]);}if(cells.length!==manifest.cell_count)throw Error('grid mask count');return cells;}
function popup(){const el=$('cell');if(selectedCell==null){el.hidden=true;return;}const [x,y]=cells[selectedCell],v=val(selectedCell),n=norm(selectedCell);const reg=boundaries.features.slice(1).find(f=>contains(f,...(clickLoc||[x,y])));el.replaceChildren();const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','بستن اطلاعات سلول');close.onclick=()=>{selectedCell=null;popup();scheduleDraw()};el.append(close);const content=document.createElement('div');content.textContent='سلول شبکه · '+(reg?.properties.name||'مرزی')+' · '+fmt(y)+'° شمالی / '+fmt(x)+'° شرقی';el.append(content);for(const s of ['بارش: '+fmt(v)+' میلی‌متر','نرمال دوره: '+fmt(n)+' میلی‌متر','اختلاف: '+fmt(v-n)+' میلی‌متر','آنومالی: '+fmt(n>=manifest.normal_min_percent_mm?100*(v-n)/n:NaN)+(n>=manifest.normal_min_percent_mm?' درصد':'؛ نرمال کمتر از ۱ میلی‌متر یا ناموجود')]){const d=document.createElement('div');d.textContent=s;el.append(d)}el.hidden=false;}
let clickLoc=null;
function locate(x,y){let t=transformFor(canvas.clientWidth,canvas.clientHeight),[lon,lat]=t.inv(x,y);if(!contains(landCountry||regLookup.IR,lon,lat)){selectedCell=null;popup();scheduleDraw();return;}const id=lookupCell(lon,lat);if(id<0){selectedCell=null;popup();scheduleDraw();const el=$('cell');el.textContent='این محل در ماسک اصلی ANAHITA-Obs داده ندارد؛ بدون داده به معنی صفر بارش نیست.';el.hidden=false;return;}selectedCell=id;clickLoc=[lon,lat];const prov=boundaries.features.slice(1).find(f=>contains(f,lon,lat));if(!values)return;if(state.region==='IR'&&prov){changeRegion(prov.properties.id,false);}else{popup();scheduleDraw();}}
let drag=null;canvas.addEventListener('pointerdown',e=>{if(!viewport)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,ox:viewport.x,oy:viewport.y,moved:false};});
canvas.addEventListener('pointermove',e=>{if(!drag)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;if(drag.moved){let t=transformFor(canvas.clientWidth,canvas.clientHeight);viewport.x=drag.ox-dx/(t.q*cosine);viewport.y=drag.oy+dy/t.q;scheduleDraw();}});
canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=drag.moved;drag=null;if(!moved){let r=canvas.getBoundingClientRect();locate(e.clientX-r.left,e.clientY-r.top);}});canvas.addEventListener('pointercancel',()=>drag=null);
function zoom(k){if(!viewport)return;viewport.zoom=Math.max(.65,Math.min(14,viewport.zoom*k));scheduleDraw();}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.15:1/1.15);},{passive:false});canvas.addEventListener('keydown',e=>{if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='+'||e.key==='=')zoom(1.25);else if(e.key==='-')zoom(.8);else{viewport.x+=(e.key==='ArrowRight'?.5:e.key==='ArrowLeft'?-.5:0);viewport.y+=(e.key==='ArrowUp'?.5:e.key==='ArrowDown'?-.5:0);scheduleDraw();}}});
$('plus').onclick=()=>zoom(1.3);$('minus').onclick=()=>zoom(1/1.3);$('home').onclick=()=>changeRegion('IR',true);
function addOption(el,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;el.append(o);}
function changeRegion(id,clear=true){state.region=id;$('region').value=id;if(clear){selectedCell=null;clickLoc=null;}fit(id);update();}
function metric(label,value,suffix){const e=document.createElement('div');e.className='metric';const a=document.createElement('small');a.textContent=label;const b=document.createElement('strong');b.textContent=fmt(value)+(Number.isFinite(value)?' '+suffix:'');e.append(a,b);return e;}
function rankrow(label,val){const e=document.createElement('div');e.className='rankrow';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=val;e.append(a,b);return e;}
// One source of truth for boundary ticks. Numeric palette thresholds and colors remain unchanged.
function atlasLegendTicks(s){
 const n=s.colors.length,ticks=s.breaks.map((value,i)=>({value,at:i/n,last:i===n-1}));
 // Zero is the midpoint of the symmetric neutral class, not an added color boundary.
 if(s.breaks[0]<0&&!s.breaks.includes(0)){const i=s.breaks.findIndex(v=>v>0)-1;ticks.push({value:0,at:(i+.5)/n,center:true});}
 return ticks.sort((a,b)=>a.at-b.at);
}
function atlasLegendLabel(t){return (t.last?'≥ ':'')+(extendedPalette()?new Intl.NumberFormat('fa-IR',{useGrouping:false}).format(t.value):fmt(t.value));}
function paletteRows(s){return extendedPalette()?legendRows(s).map(r=>({colors:r.colors,ticks:r.ticks.map(t=>({...t,last:t.overflow}))})):[{colors:s.colors,ticks:atlasLegendTicks(s)}];}
function paletteTitle(p){return ({native:'MetStat native',weatherbell:'WeatherBell / MetStat',weather_us:'Weather.US / MetStat',deepseek_blue_experimental:'MetStat experimental blue'})[state.palette]+' | 2000 mm';}
function renderLegend(){
 const el=$('legend'),s=scale();el.replaceChildren();el.classList.add('atlas-boundary-legend');
 const scroller=document.createElement('div');scroller.className='atlas-legend-scroll';
 for(const row of paletteRows(s)){const track=document.createElement('div');track.className='atlas-legend-track';track.dir='ltr';if(extendedPalette())track.style.minWidth='1120px';
 track.style.setProperty('--atlas-classes',row.colors.length);
 const bar=document.createElement('div');bar.className='atlas-legend-colors';bar.setAttribute('aria-hidden','true');
 for(const c of row.colors){const sw=document.createElement('span');sw.style.backgroundColor=c;bar.append(sw);}
 track.append(bar);
 for(const t of row.ticks){const tick=document.createElement('span');tick.className='atlas-legend-tick'+(t.center?' atlas-legend-center':'')+(t.at===0&&!extendedPalette()?' atlas-legend-first':'');tick.style.left=(t.at*100)+'%';const number=document.createElement('bdi');number.textContent=atlasLegendLabel(t);if(extendedPalette())number.style.fontSize='11px';tick.append(number);track.append(tick);}
 scroller.append(track);}el.append(scroller);
 const note=document.createElement('div');note.className='atlas-legend-notes';
 for(const [bg,label] of [[missing,'بدون داده / درصد نامعتبر'],['#e8eff2','آب و خارج از محدوده']]){const d=document.createElement('span');d.className='legenditem';const sw=document.createElement('span');sw.className='swatch';sw.style.backgroundColor=bg;d.append(sw,document.createTextNode(label));note.append(d);}
 if(extendedPalette()){const p=extendedPalette(),d=document.createElement('span'),sw=document.createElement('span');d.className='legenditem';sw.className='swatch';sw.style.backgroundColor=p.zeroColor;d.append(sw,document.createTextNode('0 mm'));note.append(d,document.createTextNode('0 < P < 3 mm | '+paletteTitle(p)+' | '));}
 note.append(document.createTextNode(unit()+(s.breaks[0]<0?' | انتهای کمینه و بیشینه باز است':'')));el.append(note);
}
function renderSummary(){const row=item(stats,state.year,state.month),ranks=$('ranks'),cards=$('cards');$('summaryTitle').textContent=regionName()+' · '+periodName();$('coverage').textContent=row.complete?'پوشش کامل روزهای دوره؛ پوشش خشکی '+fmt(row.coverage)+'٪':'دوره ناقص؛ پوشش مساحتی '+fmt(row.coverage)+'٪؛ خارج از رتبه‌بندی';
 $('mean').replaceChildren(document.createTextNode(fmt(row.mean)));const sm=document.createElement('small');sm.textContent='میلی‌متر';$('mean').append(sm);$('heroNote').textContent='نرمال: '+fmt(row.normal)+' میلی‌متر | اختلاف: '+fmt(row.anom)+' میلی‌متر ('+fmt(row.percent)+'٪)';
 cards.replaceChildren(metric('میانهٔ سلول‌ها',row.median,'میلی‌متر'),metric('پربارش‌ترین سلول',row.max,'میلی‌متر'),metric('کم‌بارش‌ترین سلول',row.min,'میلی‌متر'),metric('رتبهٔ سال از پربارش‌ترین',row.historicalRank,row.rankOf?'از '+fmt(row.rankOf):''));if(!state.month)cards.append(metric('مساحت زیر ۱۰۰ mm',row.dry,'٪'),metric('مساحت بالای ۵۰۰ mm',row.wet,'٪'));
 ranks.replaceChildren();if(state.region==='IR'){$('rankTitle').textContent='سه استان پربارش';for(const [id,n] of row.topProvinces||[])ranks.append(rankrow(regionName(id),fmt(n)+' میلی‌متر'));}else{$('rankTitle').textContent='جایگاه استان و سال';ranks.append(rankrow('رتبهٔ استان از پربارش‌ترین‌ها',fmt(row.provinceRank)),rankrow('رتبهٔ سال در سابقهٔ استان (پربارش‌ترین)',fmt(row.historicalRank)+(row.rankOf?' از '+fmt(row.rankOf):'')));}
 $('tops').replaceChildren();for(const [i,n] of row.top){const [x,y]=cells[i],tr=document.createElement('tr');for(const v of [y,x,n]){let td=document.createElement('td');td.textContent=fmt(v);tr.append(td)}$('tops').append(tr);}
 const dd=$('dailyMax'),cell=cells[row.dailyCell];dd.textContent=fmt(row.maxDaily)+' میلی‌متر · '+iso(row.dailyDate)+(cell?' · '+fmt(cell[1])+'° شمالی / '+fmt(cell[0])+'° شرقی':'');
}
const indicators=[['mean','میانگین مساحتی بارش','mm'],['median','میانهٔ سلول‌ها','mm'],['max','پربارش‌ترین سلول','mm'],['dry','مساحت زیر ۱۰۰ میلی‌متر','٪'],['wet','مساحت بالای ۵۰۰ میلی‌متر','٪']];
const ns='http://www.w3.org/2000/svg';function svgEl(tag,attr={},content=''){let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attr))e.setAttribute(k,v);if(content)e.textContent=content;return e;}
function renderCharts(){let root=$('charts');root.replaceChildren();$('historyTitle').textContent=regionName()+' | '+(state.month?months[state.month]:'سالانه')+' | '+iso('۱۹۸۵–۲۰۲۰');
 for(const [key,label,units] of indicators.slice(0,state.month?3:5)){const rows=Array.from({length:YEARS},(_,i)=>item(stats,START+i,state.month));const vals=rows.map(r=>r.complete?r[key]:null);const max=Math.max(1,...vals.filter(Number.isFinite)),sel=state.year-START;
 let div=document.createElement('div');div.className='chart';let h=document.createElement('h3');h.textContent=label;let subtitle=document.createElement('p');subtitle.textContent=regionName()+' · '+periodName()+' · '+units+' | '+fmt(vals[sel]);div.append(h,subtitle);const svg=svgEl('svg',{viewBox:'0 0 480 172',tabindex:0,role:'slider','aria-label':label+'، انتخاب سال با کلیدهای جهت','aria-valuemin':START,'aria-valuemax':END,'aria-valuenow':state.year});const left=35,right=466,top=15,bottom=143,X=i=>left+i*(right-left)/(YEARS-1),Y=v=>bottom-v/max*(bottom-top);
 for(let i=0;i<=3;i++){let v=max*i/3,y=Y(v);svg.append(svgEl('line',{x1:left,x2:right,y1:y,y2:y,stroke:'#e2eaed'}),svgEl('text',{x:left-5,y:y+3,'text-anchor':'end',class:'axis'},fmt(v)));}
 let d='',pen=false;vals.forEach((v,i)=>{if(!Number.isFinite(v)){pen=false;return;}d+=(pen?'L':'M')+X(i)+' '+Y(v)+' ';pen=true});svg.append(svgEl('path',{d,fill:'none',stroke:'#248c97','stroke-width':1.9}),svgEl('line',{x1:X(sel),x2:X(sel),y1:top,y2:bottom,stroke:'#cd9347','stroke-dasharray':'4 3'}));if(Number.isFinite(vals[sel]))svg.append(svgEl('circle',{cx:X(sel),cy:Y(vals[sel]),r:4.5,fill:'#c58a35'}));for(let i of [0,7,14,21,28,35])svg.append(svgEl('text',{x:X(i),y:159,'text-anchor':'middle',class:'axis'},fy(START+i)));
 svg.addEventListener('click',e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*480/r.width;setYear(START+Math.round(Math.max(0,Math.min(YEARS-1,(x-left)*(YEARS-1)/(right-left)))))});svg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setYear(state.year+(e.key==='ArrowLeft'?-1:1))}});div.append(svg);root.append(div);
 }}
function sync(){ $('climatePalette').disabled=state.mode!=='total'; $('year').value=state.year;$('slider').value=state.year;$('currentYear').textContent=fy(state.year);$('mapTitle').textContent=mapTitle();document.title='اطلس بارش ایران با ANAHITA-Obs؛ ۱۹۸۵ تا ۲۰۲۰ | MetStat';}
async function update(){let id=++requestId,year=state.year,region=state.region;sync();$('png').disabled=true;$('csv').disabled=true;values=null;nativeRaster=null;stats=null;cancelGrid();for(const key of ['mean','heroNote','cards','ranks','tops','charts','dailyMax'])$(key).replaceChildren();$('summaryTitle').textContent=regionName()+' · '+periodName();$('coverage').textContent='در حال بارگیری همین دوره…';$('cell').hidden=true;scheduleDraw();try{let [v,s]=await Promise.all([getYear(year),getStats(region)]);if(id!==requestId)return;values=v;stats=s;rebuildNativeRaster();renderLegend();renderSummary();renderCharts();popup();scheduleDraw();$('png').disabled=pngBusy;$('csv').disabled=false;syncGridButtons();report('آرشیو واقعی ANAHITA-Obs؛ '+fmt(manifest.periods)+' ماه؛ مجموع روزهای گزارش‌شده، بدون اصلاح ارتفاعی اضافه.');}catch(e){if(id!==requestId)return;values=null;nativeRaster=null;stats=null;cancelGrid();for(const id of ['mean','heroNote','cards','ranks','tops','charts','dailyMax'])$(id).replaceChildren();$('cell').hidden=true;scheduleDraw();report('بارگیری آرشیو ناموفق؛ داده قبلی نمایش داده نمی‌شود.','error');console.error(e);}}
function setYear(y){state.year=Math.max(START,Math.min(END,Number(y)));update();}
function play(){if(timer){clearInterval(timer);timer=null;$('play').textContent='▶';$('play').setAttribute('aria-label','پخش');return;}$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','مکث');timer=setInterval(()=>setYear(state.year===END?START:state.year+1),Number($('speed').value))}
function downloadBlob(blob,name){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}

let gridWorker=null,pngBusy=false;
const rawGridProduct='anahita';
const rawGridManifestPin=()=>document.querySelector('meta[name=archive-manifest-sha256]')?.content;
function syncGridButtons(){
 const ok=!!values&&!!stats&&licensed(rawGridProduct,manifest,rawGridManifestPin(),preview)&&typeof Worker==='function';
 for(const key of ['gridCsv','gridNc']){$(key).hidden=!ok;$(key).disabled=!ok||!!gridWorker||pngBusy;}
}
function cancelGrid(){if(gridWorker){gridWorker.terminate();gridWorker=null;}$('png').disabled=pngBusy||!values||!stats;syncGridButtons();}
function gridExport(format){
 if(gridWorker||pngBusy||!values||!stats||!licensed(rawGridProduct,manifest,rawGridManifestPin(),preview))return;
 const snapshot={...state}, generation=requestId;
 const largeCsv=format==='csv'&&snapshot.region==='IR',reportedMemory=Number(navigator.deviceMemory||0);
 if(largeCsv&&reportedMemory>0&&reportedMemory<=4){report('حجم CSV سراسری حدود ۷۵ مگابایت است؛ در حافظه محدود، NetCDF یا CSV استان را انتخاب کنید.','error');return;}
 if(largeCsv)report('در حال آماده‌سازی CSV سراسری (~75 MB)؛ اگر حافظه محدود است NetCDF کم‌حجم‌تر است.');

 const finish=(worker)=>{worker.terminate();if(gridWorker===worker){gridWorker=null;$('png').disabled=pngBusy||!values||!stats;syncGridButtons();}};
 try{
  const worker=new Worker('/online/climate-assets/grid-export-v11-worker-e4eba2e6e0e604e5.js',{type:'module'});gridWorker=worker;$('png').disabled=true;syncGridButtons();
  worker.onmessage=event=>{if(gridWorker!==worker)return;finish(worker);if(generation!==requestId)return;
   if(!event.data?.ok){report('خروجی شبکه آماده نشد: '+(event.data?.error||'unknown error'),'error');return;}
   const type=format==='netcdf'?'application/x-netcdf':'text/csv;charset=utf-8';
   if(!(event.data.data instanceof Blob)||event.data.data.type!==type){report('Export MIME mismatch','error');return;}
   downloadBlob(event.data.data,'MetStat-'+rawGridProduct+'-'+snapshot.region+'-'+snapshot.year+'-'+snapshot.month+'-'+snapshot.mode+(format==='netcdf'?'.nc':'.csv'));
  };
  worker.onerror=()=>{finish(worker);if(generation===requestId)report('خروجی شبکه میسر نیست؛ دوباره امتحان کنید.','error');};
  worker.postMessage({format,args:{productId:rawGridProduct,manifest,verifiedManifestSha:rawGridManifestPin(),preview,cells,values,normals,selection:snapshot,feature:regLookup[snapshot.region]}});
 }catch(err){cancelGrid();report('خروجی شبکه میسر نیست.','error');}
}
$('gridCsv').onclick=()=>gridExport('csv');$('gridNc').onclick=()=>gridExport('netcdf');
$('csv').onclick=()=>{if(!stats)return;const quote=v=>{const t=String(v??'');return /[",\r\n]/.test(t)?'"'+t.replaceAll('"','""')+'"':t};let lines=['year,month,region,source,coverage_pct,complete,area_mean_mm,median_cell_mm,max_cell_mm,min_cell_mm,normal_mm,anomaly_mm,anomaly_pct,area_below_100_pct,area_above_500_pct,historical_rank,province_rank,max_reported_daily_grid_mm,reported_day_iso,max_daily_lat,max_daily_lon,credit'];for(let y=START;y<=END;y++){const r=item(stats,y,state.month),p=cells[r.dailyCell];lines.push([y,state.month,state.region,SOURCE,r.coverage,r.complete,r.mean,r.median,r.max,r.min,r.normal,r.anom,r.percent,r.dry,r.wet,r.historicalRank,r.provinceRank,r.maxDaily,r.dailyDate,p?.[1].toFixed(2),p?.[0].toFixed(2),'Salehi et al. (2026) | DOI:10.5281/zenodo.24401198 | CC BY 4.0 | monthly aggregate by MetStat'].map(quote).join(','));}downloadBlob(new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),'MetStat-ANAHITA-'+state.region+'-'+state.month+'.csv')};

/* Presentation-only: model-style export chrome. No map, palette, stats or archive contract changes. */
const ATLAS_MODEL_LOGO='anahita-model-logo-88edf0cc653dd1fe.webp';
let atlasLogoPromise=null;
function atlasExportLogo(){
 if(!atlasLogoPromise){
  atlasLogoPromise=(async()=>{const image=new Image();image.src=new URL(ATLAS_MODEL_LOGO,import.meta.url).href;await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw Error('brand asset invalid');return image;})().catch(e=>{atlasLogoPromise=null;throw e});
 }return atlasLogoPromise;
}
function atlasExportPose(){return JSON.stringify([requestId,state.year,state.month,state.region,state.mode,state.palette,viewport?.x,viewport?.y,viewport?.zoom,viewportBounds,selectedCell,canvas.clientWidth,canvas.clientHeight,atlasOverlay.pose()]);}
function atlasExportText(x,value,X,Y,sz,family,maxW,direction='rtl',align='right',weight='400',color='#111'){
 x.direction=direction;x.textAlign=align;x.textBaseline='alphabetic';x.fillStyle=color;
 const text=String(value);let px=Math.max(10,Math.round(sz));x.font=weight+' '+px+'px '+family;
 while(px>10&&x.measureText(text).width>maxW){px--;x.font=weight+' '+px+'px '+family}
 x.fillText(text,X,Y,maxW);
}

$('png').onclick=async()=>{
 if(pngBusy||gridWorker||!values||!viewportBounds||!canvas.clientWidth||!canvas.clientHeight)return;
 if(!atlasOverlay.canExport()){$('exportStatus').textContent='لایه‌ها هنوز آماده نیستند؛ بعد از بارگذاری خروجی بگیرید.';return;}
 pngBusy=true;$('png').disabled=true;syncGridButtons();let outputCanvas=null;const generation=requestId;const requested=Number($('pngWidth').value);
 const before=atlasExportPose(),exportName='MetStat-ANAHITA-'+state.region+'-'+state.year+(state.month?'-'+String(state.month).padStart(2,'0'):'')+'.png';
 const status=$('exportStatus');status.textContent='در حال آماده‌سازی خروجی…';
 try{
  const [logo]=await Promise.all([atlasExportLogo(),Promise.allSettled([document.fonts.load('700 80px AtlasModelTitr'),document.fonts.load('400 50px AtlasModelKetab'),document.fonts.load('400 50px AtlasModelLal')]),document.fonts.ready]);
  if(!values||before!==atlasExportPose()){status.textContent='نقشه تغییر کرد؛ دوباره خروجی بگیرید.';return;}
  if(![900,1800,3000,4500,6000].includes(requested))throw Error('invalid export length');
  const cw=canvas.clientWidth,ch=canvas.clientHeight;
  function layout(outer){
   let W=Math.round(outer/1.06);while(W+2*Math.round(W*.03)>outer)W--;while(W+1+2*Math.round((W+1)*.03)<=outer)W++;
   const m=Math.round(W*.03),left=Math.floor((outer-W)/2),q=W/1800,mapH=Math.round(W*ch/cw),lg=Math.round(W/760*(extendedPalette()?200:108))+(extendedPalette()&&W<800?24:0),tb=Math.round(q*250),ft=Math.round(q*185),height=mapH+lg+tb+ft+2*m;
   return {outer,W,m,left,q,mapH,lg,tb,ft,height};
  }
  let plan=layout(requested);if(plan.height>requested)plan=layout(Math.max(1,Math.floor(requested*requested/plan.height)));
  while(plan.height>requested)plan=layout(plan.outer-1);
  while(plan.outer<requested&&layout(plan.outer+1).height<=requested)plan=layout(plan.outer+1);
  if(extendedPalette()&&plan.outer<requested&&requested-plan.height<=2)plan.height=requested;
   const {outer,W,m,left,q,mapH,lg,tb,ft,height}=plan;
  const deviceGB=Number(navigator.deviceMemory||0),pixelBudget=deviceGB>4?36000000:16000000;
  if(!Number.isFinite(mapH)||mapH<1||outer*height>pixelBudget||height>8192){status.textContent='این ابعاد برای حافظه دستگاه ایمن نیست؛ ابعاد کوچک‌تر انتخاب کنید.';return;}
  const c=outputCanvas=document.createElement('canvas');c.width=outer;c.height=height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,outer,height);
  x.save();x.translate(left,m);x.beginPath();x.rect(0,0,W,mapH);x.clip();x.scale(W/cw,mapH/ch);mapPaint(x,cw,ch);x.restore();
  const bw=Math.max(5,Math.round(q*7)),g=x.createLinearGradient(left,m,left+W,m+mapH);g.addColorStop(0,'#2fa8e8');g.addColorStop(.5,'#1565c0');g.addColorStop(1,'#0a3d8f');x.strokeStyle=g;x.lineWidth=bw;x.strokeRect(left+bw/2,m+bw/2,W-bw,mapH-bw);
  const legendY=m+mapH,s=scale(),legendScale=W/760*1.5;
  const bx=left+Math.round(16*legendScale),barW=W-2*Math.round(16*legendScale),barH=Math.round(23*legendScale),baseBarY=legendY+Math.round(6*legendScale);
   for(const [ri,row] of paletteRows(s).entries()){const n=row.colors.length,barY=baseBarY+Math.round(ri*48*legendScale);
  for(let i=0;i<n;i++){const a=bx+Math.round(barW*i/n),b=bx+Math.round(barW*(i+1)/n);x.fillStyle=row.colors[i];x.fillRect(a,barY,b-a,barH);}
  x.strokeStyle='#000';x.lineWidth=Math.max(1,legendScale);x.strokeRect(bx,barY,barW,barH);
  for(const t of row.ticks){const tx=bx+Math.round(barW*t.at),tickH=Math.round((t.center?6:4)*legendScale);x.strokeStyle='#333';x.beginPath();x.moveTo(tx,barY+barH);x.lineTo(tx,barY+barH+tickH);x.stroke();atlasExportText(x,atlasLegendLabel(t),tx,barY+barH+Math.round((t.center?32:18)*legendScale),(extendedPalette()?9:14)*legendScale,'Vazirmatn,sans-serif',extendedPalette()&&W<800?barW/n*.78:Math.max(24,barW/n*(extendedPalette()?.85:.95)),'ltr',t.at===0&&!extendedPalette()?'left':'center','700','#111');}
  }
   const narrowLegend=extendedPalette()&&W<800;const noteY=legendY+lg-(narrowLegend?Math.max(24,Math.round(37*q)):Math.round((extendedPalette()?37:9)*q)),noteFont=22*q,sw=Math.round(13*legendScale);
  const noteLeft=left+Math.round(16*legendScale);
  const notes=[[missing,'بدون داده / درصد نامعتبر'],['#e8eff2','آب و خارج از محدوده']];
  if(narrowLegend){notes[0][1]='بدون داده';notes[1][1]='آب / بیرون محدوده';}if(extendedPalette())notes.push([extendedPalette().zeroColor,narrowLegend?'بارش صفر':'0 mm']);
   for(let i=0;i<notes.length;i++){const nx=noteLeft+i*W*.29;x.fillStyle=notes[i][0];x.fillRect(nx,noteY-sw,sw,sw);x.strokeStyle='#91a1aa';x.lineWidth=1;x.strokeRect(nx,noteY-sw,sw,sw);atlasExportText(x,notes[i][1],nx+sw+Math.round(4*legendScale),noteY,noteFont,'Vazirmatn,sans-serif',W*.26,'rtl','left');}
  atlasExportText(x,unit()+(s.breaks[0]<0?' | انتهای کمینه و بیشینه باز است':''),left+W-Math.round(16*legendScale),noteY,noteFont,'Vazirmatn,sans-serif',W*(extendedPalette()?.10:.38),'rtl','right','700','#111');
  if(extendedPalette())atlasExportText(x,'0 < P < 3 mm | '+paletteTitle(extendedPalette()),left+W-Math.round(16*legendScale),noteY+(narrowLegend?Math.max(14,Math.round(25*q)):Math.round(25*q)),noteFont,'Arial,sans-serif',W*.94,'ltr','right','700','#111');
   const ty=legendY+lg,X=left+W-Math.round(52*q),max=W-Math.round(104*q);
  atlasExportText(x,nameMode(),X,ty+Math.round(88*q),88*q,'AtlasModelTitr,Vazirmatn,sans-serif',max,'rtl','right','700','#000');
  atlasExportText(x,'بارش شبکه‌ای مشاهده‌مبنا · ANAHITA-Obs',X,ty+Math.round(165*q),54*q,'AtlasModelKetab,Vazirmatn,sans-serif',max);
  atlasExportText(x,regionName()+' · '+periodName()+' میلادی'+(state.mode==='total'?'':' | '+referenceRange),X,ty+Math.round(228*q),54*q,'AtlasModelKetab,Vazirmatn,sans-serif',max);
  const fy0=ty+tb,bx0=left+Math.round(40*q),bh=Math.round(ft*.88),by=fy0+Math.round(ft*.06),bwBrand=Math.round(W*.42);
  const fs=Math.round(58*q),brandText='wtafkik.ir';x.font='700 '+fs+'px AtlasModelLal,Vazirmatn,sans-serif';const uw=x.measureText(brandText).width;
  const logoScale=Math.min(bh/logo.naturalHeight,Math.max(1,bwBrand-uw-12)/logo.naturalWidth),lw=logo.naturalWidth*logoScale,lh=logo.naturalHeight*logoScale,ux=bx0+lw+6,up=by+bh/2+fs*.12;
  x.drawImage(logo,bx0,by+(bh-lh)/2,lw,lh);
  atlasExportText(x,brandText,ux,up,fs,'AtlasModelLal,Vazirmatn,sans-serif',Math.max(10,bwBrand-lw-6),'ltr','left','700','#0a3d8f');
  const refW=W*.51;
  atlasExportText(x,'داده: ANAHITA-Obs · CC BY 4.0',X,fy0+Math.round(49*q),37*q,'AtlasModelKetab,Vazirmatn,sans-serif',refW,'rtl','right','400',preview?'#865609':'#222');
  atlasExportText(x,'شبکهٔ اصلی ۰٫۰۴° · '+unit(),X,fy0+Math.round(100*q),30*q,'Vazirmatn,sans-serif',refW);
  if(!preview){
   atlasExportText(x,'DOI: 10.5281/zenodo.24401198',X,fy0+Math.round(134*q),20*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
   atlasExportText(x,'Salehi et al. (2026); aggregated by MetStat; creativecommons.org/licenses/by/4.0/',X,fy0+Math.round(163*q),17*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
  }
  if(atlasOverlay.hasCredit())atlasExportText(x,atlasOverlay.credit,X,fy0+Math.round(181*q),12*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
  const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG encoder failed')),'image/png'));
  if(generation!==requestId||before!==atlasExportPose()){status.textContent='نقشه تغییر کرد؛ دوباره خروجی بگیرید.';return;}
  downloadBlob(blob,exportName.replace('.png','-'+requested+'px.png'));status.textContent='PNG '+outer+' × '+height+' px';
 }catch(e){status.textContent='خروجی PNG آماده نشد؛ دوباره تلاش کنید.';console.error('ANAHITA export',e);}
 finally{if(outputCanvas){outputCanvas.width=1;outputCanvas.height=1;}pngBusy=false;$('png').disabled=!values||!stats;syncGridButtons();}
};

$('region').onchange=e=>changeRegion(e.target.value);$('period').onchange=e=>{state.month=e.target.value==='1'?Number($('month').value):0;$('monthLabel').hidden=!state.month;update()};$('month').onchange=e=>{state.month=Number(e.target.value);update()};$('year').onchange=e=>setYear(e.target.value);$('slider').oninput=e=>setYear(e.target.value);$('climatePalette').onchange=e=>{state.palette=e.target.value;update()};$('mode').onchange=e=>{state.mode=e.target.value;update()};$('play').onclick=play;$('prev').onclick=()=>setYear(state.year-1);$('next').onclick=()=>setYear(state.year+1);$('speed').onchange=()=>{if(timer){play();play()}};
// A manifest must declare fixed, integrity-bound paths and the CDS receipt contract.
// Hashes detect corruption, not provenance forgery; direct CDS origin still needs operator review.
function validSha(x){return typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);}
function validateManifest(m){const fail=()=>{throw Error('ANAHITA manifest contract invalid')};const ids=['IR',...Array.from({length:31},(_,i)=>'P'+String(i).padStart(2,'0'))],years=Array.from({length:YEARS},(_,i)=>String(START+i));if(!m||m.schema!=='metstat-anahita-rain-v1'||m.status!=='validated-real'||m.start!==START||m.end!==END||m.grid_degrees!==STEP||m.rows!==370||m.cols!==484||m.cell_count!==97569||m.lat0!==39.82||m.lon0!==44.02||m.dlat!==-.04||m.dlon!==.04||m.units!=='mm'||m.normal_period?.join(',')!=='1991,2020'||m.normal_min_percent_mm!==1||m.year_divisor!==100||m.normal_divisor!==3000||m.periods!==432||m.expected_periods!==432||m.encoding!=='u32le-month-major-byteplanes-gzip-v1'||m.source!=='ANAHITA-Obs'||m.source_doi!=='10.5281/zenodo.24401198'||m.source_url!=='https://zenodo.org/records/24401198'||m.source_license!=='CC BY 4.0')fail();
 const req=['mask.bin','boundaries.geojson','land-country.geojson','normals.u32bp',...ids.map(x=>'stats-'+x+'.json')];if(!m.files||req.some(x=>!validSha(m.files[x]))||m.files['boundaries.geojson']!==m.boundary_sha256||m.files['land-country.geojson']!==m.land_sha256||m.land_clip?.path!=='land-country.geojson'||m.land_clip?.sha256!==m.land_sha256||m.regions?.length!==32||m.regions.map(x=>x.id).sort().join(',')!==ids.sort().join(','))fail();
 const okChunk=(c,p)=>c&&c.path===p&&validSha(c.sha256)&&Number.isSafeInteger(c.bytes)&&c.bytes>0&&c.bytes<12*m.cell_count*4+65536;let sum=0;if(Object.keys(m.chunks||{}).length!==YEARS)fail();for(const y of years){const c=m.chunks[y];if(!okChunk(c,'y'+y+'.u32bp'))fail();sum+=c.bytes;}if(!okChunk(m.normals,'normals.u32bp')||m.normals.sha256!==m.files['normals.u32bp']||sum+m.normals.bytes>95e6)fail();
 if(m.source_receipts?.length!==YEARS)fail();const found=new Set();for(const r of m.source_receipts){const y=String(r.year),name='ANAHITA-Obs_precipitation_0p04deg_'+y+'.nc';if(!years.includes(y)||found.has(y)||r.name!==name||!validSha(r.sha256)||!/^[a-f0-9]{32}$/.test(r.md5||'')||!Number.isSafeInteger(r.size)||r.size<=0||r.url!=='https://zenodo.org/api/records/24401198/files/'+name+'/content')fail();found.add(y);}}
(async()=>{try{manifest=await getJSON('manifest.json');validateManifest(manifest);const [b,mask,n,cs,lc]=await Promise.all([getJSON('boundaries.geojson'),checkedBytes('mask.bin',manifest.files['mask.bin'],22385),getPacked(manifest.normals),getStats('IR'),getJSON('land-country.geojson')]);boundaries=b;gridMask=new Uint8Array(mask);cells=makeCells(gridMask);normals=n;countryStats=cs;landCountry=lc;if(boundaries.features.length!==32)throw Error('geometry mismatch');for(let f of boundaries.features)regLookup[f.properties.id]=f;for(let f of [boundaries.features[0],...boundaries.features.slice(1).sort((a,b)=>a.properties.name.localeCompare(b.properties.name,'fa'))])addOption($('region'),f.properties.id,f.properties.id==='IR'?'کل ایران':f.properties.name);for(let i=1;i<=12;i++)addOption($('month'),i,months[i]);for(let y=END;y>=START;y--)addOption($('year'),y,fy(y));$('provenance').textContent='آرشیو واقعی ANAHITA-Obs؛ دریافت از Zenodo؛ DOI: 10.5281/zenodo.24401198؛ CC BY 4.0؛ ۳۶ فایل روزانه و '+fmt(manifest.periods)+' ماه؛ شبکهٔ اصلی ۰٫۰۴ درجه؛ مساحت خشکی مشترک با مرزهای مت‌استت؛ پوشش کشور '+fmt(manifest.area_audit.country_coverage_pct)+'٪.';$('workspace').hidden=false;if(matchMedia('(max-width: 760px)').matches){$('historyDetails').open=false;$('extraDetails').open=false;}fit('IR');new ResizeObserver(scheduleDraw).observe(canvas);await update();}catch(e){report('آرشیو واقعی و اعتبارسنجی‌شدهٔ ANAHITA-Obs هنوز نصب نشده یا ناسازگار است؛ هیچ داده ساختگی نمایش داده نمی‌شود.','error');console.error(e);}})();
