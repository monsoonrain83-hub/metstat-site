import {bindNativeAtlasOverlays} from '/assets/atlas-native-overlay-adapter-85774c471a387f2e.js';
import {palette, classify, legendRows} from '/online/climate-assets/climate-palette-2000-33d8bb93d0127199.js';
import {licensed} from '/online/climate-assets/grid-export-v11-adapter-e8be3c28db0f4e56.js';
const $=id=>document.getElementById(id), fa=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}), fmt=x=>Number.isFinite(x)?fa.format(x):'—';
const iso=s=>'\u2066'+s+'\u2069';
const referenceRange=iso('۱۹۹۱–۲۰۲۰');
const fy=y=>new Intl.NumberFormat('fa-IR',{useGrouping:false}).format(y);
const months=['','ژانویه','فوریه','مارس','آوریل','مه','ژوئن','ژوئیه','اوت','سپتامبر','اکتبر','نوامبر','دسامبر'];
const preview=document.querySelector('meta[name=archive-mode]').content==='preview', state={year:2025,month:0,region:'IR',mode:'total',palette:'legacy'};
const scales={annual:{breaks:[0,50,100,200,350,500,750,1000,1500],colors:['#fffaf0','#f5e6b5','#e3d397','#92c7a1','#42a99e','#248caa','#2665a1','#533f91','#702976']},monthly:{breaks:[0,1,10,25,50,100,150,250,400],colors:['#fffaf0','#f5e6b5','#e3d397','#92c7a1','#42a99e','#248caa','#2665a1','#533f91','#702976']},diffAnnual:{breaks:[-400,-200,-100,-40,-10,10,40,100,200,400],colors:['#7a2a30','#b34c39','#da8559','#efc4a1','#faf5ec','#e8efea','#b6d6c7','#67afa8','#287f90','#184b7d']},diffMonthly:{breaks:[-100,-60,-30,-10,-2,2,10,30,60,100],colors:['#7a2a30','#b34c39','#da8559','#efc4a1','#faf5ec','#e8efea','#b6d6c7','#67afa8','#287f90','#184b7d']},percent:{breaks:[-100,-70,-40,-20,-5,5,20,40,70,100],colors:['#7a2a30','#b34c39','#da8559','#efc4a1','#faf5ec','#e8efea','#b6d6c7','#67afa8','#287f90','#184b7d']}};
const missing='#b0bbc3', base=new URL('./data/',import.meta.url);
let manifest, boundaries, landCountry, cells, normals, values, stats, countryStats, regLookup={}, viewport, selectedCell=null, viewportBounds, requestId=0, timer=null, drawPending=false;
const dataCache=new Map(),statCache=new Map();
function report(msg,cls=''){ $('notice').className='notice '+cls;$('notice').textContent=msg; }
async function getJSON(path){ const r=await fetch(new URL(path,base));if(!r.ok)throw Error('archive file '+r.status);const b=await r.arrayBuffer(), expected=path==='manifest.json'&&!preview?document.querySelector('meta[name=archive-manifest-sha256]')?.content:manifest?.files?.[path];if(path==='manifest.json'&&!preview&&!validSha(expected))throw Error('production manifest pin missing');if(expected){const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==expected)throw Error('archive checksum mismatch');}else if(path!=='manifest.json'&&!preview)throw Error('production integrity receipt missing');return JSON.parse(new TextDecoder().decode(b));}
async function getFloats(path,sha,expectedBytes){ if(!validSha(sha))throw Error('archive checksum missing');const r=await fetch(new URL(path,base));if(!r.ok)throw Error('archive chunk '+r.status);const ab=await r.arrayBuffer();if(expectedBytes!==undefined&&ab.byteLength!==expectedBytes)throw Error('archive compressed size mismatch');{const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ab)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==sha)throw Error('archive checksum mismatch');}
 const stream=new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'));const b=await new Response(stream).arrayBuffer();const dv=new DataView(b);if(b.byteLength!==manifest.cell_count*13*4)throw Error('archive length mismatch');return Float32Array.from({length:b.byteLength/4},(_,i)=>dv.getFloat32(i*4,true));}
function cache(map,key,make,limit=6){if(map.has(key)){const v=map.get(key);map.delete(key);map.set(key,v);return v;}const p=make();map.set(key,p);p.catch(()=>{if(map.get(key)===p)map.delete(key)});if(map.size>limit)map.delete(map.keys().next().value);return p;}
function getYear(y){const c=manifest.chunks[String(y)];if(!c)throw Error('year not found');return cache(dataCache,y,()=>getFloats(c.path,c.sha256,c.bytes));}
function getStats(id){return cache(statCache,id,()=>getJSON('stats-'+id+'.json').then(x=>{if(x.length!==86*13)throw Error('stats length');return x;}),8);}
function item(rows,y,m){return rows[(y-1940)*13+m];}
function regionName(id=state.region){return regLookup[id]?.properties.name||'ایران'}
function periodName(){return state.month?months[state.month]+' '+fy(state.year):'سال '+fy(state.year);}
function unit(){return state.mode==='percent'?'درصد':'میلی‌متر';}
function nameMode(){return state.mode==='total'?'مجموع بارش':state.mode==='difference'?'اختلاف با نرمال (میلی‌متر)':'اختلاف با نرمال (درصد)';}
function mapTitle(){return nameMode()+' · '+regionName()+' · '+periodName()+(state.mode==='total'?'':' | '+referenceRange);}
function extendedPalette(){return state.mode==='total'&&state.palette!=='legacy'?palette(state.palette):null;}
function scale(){return extendedPalette()||(state.mode==='total'?(state.month?scales.monthly:scales.annual):state.mode==='percent'?scales.percent:state.month?scales.diffMonthly:scales.diffAnnual);}
function val(i,m=state.month){return values?.[m*cells.length+i];}function norm(i,m=state.month){return normals?.[m*cells.length+i];}
function shown(i){const x=val(i),n=norm(i);if(state.mode==='total')return x;if(!Number.isFinite(n)||!Number.isFinite(x))return NaN;if(state.mode==='difference')return x-n;return n>=manifest.normal_min_percent_mm?100*(x-n)/n:NaN;}
function color(v){const p=extendedPalette();if(p)return classify(v,p).color;if(!Number.isFinite(v))return missing;let s=scale(),j=s.breaks.findLastIndex(b=>v>=b);return s.colors[Math.max(0,j)];}
function bounds(f){let a=[180,90,-180,-90];for(const poly of f.geometry.coordinates)for(const ring of poly)for(const [x,y] of ring){a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)];}return a;}
const canvas=$('map'),ctx=canvas.getContext('2d'), cosine=Math.cos(32.5*Math.PI/180);
const atlasOverlay=bindNativeAtlasOverlays({scheduleDraw});
function fit(id=state.region){const [x0,y0,x1,y1]=bounds(regLookup[id]);viewportBounds=[x0-.5,y0-.5,x1+.5,y1+.5];viewport=null;scheduleDraw();}
function transformFor(w,h){if(!viewport){const [x0,y0,x1,y1]=viewportBounds;viewport={x:(x0+x1)/2,y:(y0+y1)/2,zoom:1};}let q=Math.min((w-25)/((viewportBounds[2]-viewportBounds[0])*cosine),(h-25)/(viewportBounds[3]-viewportBounds[1]))*viewport.zoom;return {w,h,q,xy:(x,y)=>[w/2+(x-viewport.x)*q*cosine,h/2-(y-viewport.y)*q],inv:(x,y)=>[viewport.x+(x-w/2)/q/cosine,viewport.y-(y-h/2)/q]};}
function pathFeature(c,f,t){c.beginPath();for(const poly of f.geometry.coordinates)for(const ring of poly){ring.forEach(([x,y],i)=>{let [px,py]=t.xy(x,y);i?c.lineTo(px,py):c.moveTo(px,py)});c.closePath();}}
function mapPaint(c,w,h){const t=transformFor(w,h);c.save();c.beginPath();c.rect(0,0,w,h);c.clip();c.fillStyle='#e8eff2';c.fillRect(0,0,w,h);c.save();pathFeature(c,landCountry||regLookup.IR,t);c.clip('evenodd');for(let i=0;i<cells.length;i++){const [x,y]=cells[i],[l,top]=t.xy(x-.125,y+.125),[r,b]=t.xy(x+.125,y-.125);if(r<0||l>w||b<0||top>h)continue;c.fillStyle=color(shown(i));c.fillRect(l,top,r-l+.3,b-top+.3);if(t.q>=75){c.strokeStyle='#173d4738';c.lineWidth=.5;c.strokeRect(l,top,r-l,b-top)}} c.restore();
 if(atlasOverlay.provinceEnabled())for(const f of boundaries.features){if(f.properties.id==='IR')continue;pathFeature(c,f,t);c.strokeStyle=f.properties.id===state.region?'#162f40':'#436771a0';c.lineWidth=(f.properties.id===state.region?2:0.7)*atlasOverlay.provinceFactor();c.stroke();}
 pathFeature(c,regLookup.IR,t);c.strokeStyle='#1f4857';c.lineWidth=1.6;c.stroke();
 atlasOverlay.paint(c,t,boundaries,state.region);
 if(selectedCell!=null){const [x,y]=cells[selectedCell],[l,top]=t.xy(x-.125,y+.125),[r,b]=t.xy(x+.125,y-.125);c.strokeStyle='#fff';c.lineWidth=3;c.strokeRect(l,top,r-l,b-top);c.strokeStyle='#143748';c.lineWidth=1.4;c.strokeRect(l,top,r-l,b-top);}
 if(preview){c.fillStyle='#fff3d9ee';c.fillRect(w-142,9,132,28);c.fillStyle='#865609';c.font='bold 13px Vazirmatn';c.textAlign='right';c.fillText('دادهٔ نمایشی',w-19,28);}
 c.restore();return t;}
function scheduleDraw(){if(!drawPending){drawPending=true;requestAnimationFrame(()=>{drawPending=false;if(!boundaries||!viewportBounds)return;let r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(r.width<1)return;canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);ctx.setTransform(d,0,0,d,0,0);mapPaint(ctx,r.width,r.height);});}}
function insideRing(x,y,r){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;}
function contains(f,x,y){return f.geometry.coordinates.some(poly=>insideRing(x,y,poly[0])&&!poly.slice(1).some(r=>insideRing(x,y,r)));}
const coordKey=(x,y)=>Math.round(x*4)+':'+Math.round(y*4), cellLookup=new Map();
function popup(){const el=$('cell');if(selectedCell==null){el.hidden=true;return;}const [x,y]=cells[selectedCell],v=val(selectedCell),n=norm(selectedCell);const reg=boundaries.features.slice(1).find(f=>contains(f,...(clickLoc||[x,y])));el.replaceChildren();const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','بستن اطلاعات سلول');close.onclick=()=>{selectedCell=null;popup();scheduleDraw()};el.append(close);const content=document.createElement('div');content.textContent='سلول شبکه · '+(reg?.properties.name||'مرزی')+' · '+fmt(y)+'° شمالی / '+fmt(x)+'° شرقی';el.append(content);for(const s of ['بارش: '+fmt(v)+' میلی‌متر','نرمال دوره: '+fmt(n)+' میلی‌متر','اختلاف: '+fmt(v-n)+' میلی‌متر','آنومالی: '+fmt(n>=manifest.normal_min_percent_mm?100*(v-n)/n:NaN)+(n>=manifest.normal_min_percent_mm?' درصد':'؛ نرمال کمتر از ۱ میلی‌متر یا ناموجود')]){const d=document.createElement('div');d.textContent=s;el.append(d)}el.hidden=false;}
let clickLoc=null;
function locate(x,y){let t=transformFor(canvas.clientWidth,canvas.clientHeight),[lon,lat]=t.inv(x,y);if(!contains(landCountry||regLookup.IR,lon,lat)){selectedCell=null;popup();scheduleDraw();return;}const id=cellLookup.get(coordKey(lon,lat));if(id===undefined)return;selectedCell=id;clickLoc=[lon,lat];const prov=boundaries.features.slice(1).find(f=>contains(f,lon,lat));if(!values)return;if(state.region==='IR'&&prov){changeRegion(prov.properties.id,false);}else{popup();scheduleDraw();}}
let drag=null;canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,ox:viewport.x,oy:viewport.y,moved:false};});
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
function renderSummary(){const row=item(stats,state.year,state.month),ranks=$('ranks'),cards=$('cards');$('summaryTitle').textContent=regionName()+' · '+periodName();$('coverage').textContent=row.complete?'پوشش کامل دادهٔ دوره':'دوره ناقص؛ پوشش مساحتی '+fmt(row.coverage)+'٪؛ خارج از رتبه‌بندی';
 $('mean').replaceChildren(document.createTextNode(fmt(row.mean)));const sm=document.createElement('small');sm.textContent='میلی‌متر';$('mean').append(sm);$('heroNote').textContent='نرمال: '+fmt(row.normal)+' میلی‌متر | اختلاف: '+fmt(row.anom)+' میلی‌متر ('+fmt(row.percent)+'٪)';
 cards.replaceChildren(metric('میانهٔ سلول‌ها',row.median,'میلی‌متر'),metric('پربارش‌ترین سلول',row.max,'میلی‌متر'),metric('کم‌بارش‌ترین سلول',row.min,'میلی‌متر'),metric('رتبهٔ سال از پربارش‌ترین',row.historicalRank,row.rankOf?'از '+fmt(row.rankOf):''));if(!state.month)cards.append(metric('مساحت زیر ۱۰۰ mm',row.dry,'٪'),metric('مساحت بالای ۵۰۰ mm',row.wet,'٪'));
 ranks.replaceChildren();if(state.region==='IR'){$('rankTitle').textContent='سه استان پربارش';for(const [id,n] of row.topProvinces||[])ranks.append(rankrow(regionName(id),fmt(n)+' میلی‌متر'));}else{$('rankTitle').textContent='جایگاه استان و سال';ranks.append(rankrow('رتبهٔ استان از پربارش‌ترین‌ها',fmt(row.provinceRank)),rankrow('رتبهٔ سال در سابقهٔ استان (پربارش‌ترین)',fmt(row.historicalRank)+(row.rankOf?' از '+fmt(row.rankOf):'')));}
 $('tops').replaceChildren();for(const [i,n] of row.top){const [x,y]=cells[i],tr=document.createElement('tr');for(const v of [y,x,n]){let td=document.createElement('td');td.textContent=fmt(v);tr.append(td)}$('tops').append(tr);}
}
const indicators=[['mean','میانگین مساحتی بارش','mm'],['median','میانهٔ سلول‌ها','mm'],['max','پربارش‌ترین سلول','mm'],['dry','مساحت زیر ۱۰۰ میلی‌متر','٪'],['wet','مساحت بالای ۵۰۰ میلی‌متر','٪']];
const ns='http://www.w3.org/2000/svg';function svgEl(tag,attr={},content=''){let e=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attr))e.setAttribute(k,v);if(content)e.textContent=content;return e;}
function renderCharts(){let root=$('charts');root.replaceChildren();$('historyTitle').textContent=regionName()+' | '+(state.month?months[state.month]:'سالانه')+' | '+iso('۱۹۴۰–۲۰۲۵');
 for(const [key,label,units] of indicators.slice(0,state.month?3:5)){const rows=Array.from({length:86},(_,i)=>item(stats,1940+i,state.month));const vals=rows.map(r=>r.complete?r[key]:null);const max=Math.max(1,...vals.filter(Number.isFinite)),sel=state.year-1940;
 let div=document.createElement('div');div.className='chart';let h=document.createElement('h3');h.textContent=label;let subtitle=document.createElement('p');subtitle.textContent=regionName()+' · '+periodName()+' · '+units+' | '+fmt(vals[sel]);div.append(h,subtitle);const svg=svgEl('svg',{viewBox:'0 0 480 172',tabindex:0,role:'slider','aria-label':label+'، انتخاب سال با کلیدهای جهت','aria-valuemin':1940,'aria-valuemax':2025,'aria-valuenow':state.year});const left=35,right=466,top=15,bottom=143,X=i=>left+i*(right-left)/85,Y=v=>bottom-v/max*(bottom-top);
 for(let i=0;i<=3;i++){let v=max*i/3,y=Y(v);svg.append(svgEl('line',{x1:left,x2:right,y1:y,y2:y,stroke:'#e2eaed'}),svgEl('text',{x:left-5,y:y+3,'text-anchor':'end',class:'axis'},fmt(v)));}
 let d='',pen=false;vals.forEach((v,i)=>{if(!Number.isFinite(v)){pen=false;return;}d+=(pen?'L':'M')+X(i)+' '+Y(v)+' ';pen=true});svg.append(svgEl('path',{d,fill:'none',stroke:'#248c97','stroke-width':1.9}),svgEl('line',{x1:X(sel),x2:X(sel),y1:top,y2:bottom,stroke:'#cd9347','stroke-dasharray':'4 3'}));if(Number.isFinite(vals[sel]))svg.append(svgEl('circle',{cx:X(sel),cy:Y(vals[sel]),r:4.5,fill:'#c58a35'}));for(let i of [0,20,40,60,85])svg.append(svgEl('text',{x:X(i),y:159,'text-anchor':'middle',class:'axis'},fy(1940+i)));
 svg.addEventListener('click',e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*480/r.width;setYear(1940+Math.round(Math.max(0,Math.min(85,(x-left)*85/(right-left)))))});svg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setYear(state.year+(e.key==='ArrowLeft'?-1:1))}});div.append(svg);root.append(div);
 }}
function sync(){ $('climatePalette').disabled=state.mode!=='total'; $('year').value=state.year;$('slider').value=state.year;$('currentYear').textContent=fy(state.year);$('mapTitle').textContent=mapTitle();document.title=mapTitle()+' | MetStat';}
async function update(){let id=++requestId,year=state.year,region=state.region;sync();$('png').disabled=true;$('csv').disabled=true;values=null;stats=null;cancelGrid();for(const key of ['mean','heroNote','cards','ranks','tops','charts'])$(key).replaceChildren();$('summaryTitle').textContent=regionName()+' · '+periodName();$('coverage').textContent='در حال بارگیری همین دوره…';$('cell').hidden=true;scheduleDraw();try{let [v,s]=await Promise.all([getYear(year),getStats(region)]);if(id!==requestId)return;values=v;stats=s;renderLegend();renderSummary();renderCharts();popup();scheduleDraw();$('png').disabled=pngBusy;$('csv').disabled=false;syncGridButtons();report(preview?'دادهٔ نمایشی — اعداد این نسخه مشاهدات یا خروجی ERA5 نیستند.':'آرشیو ERA5؛ '+fmt(manifest.periods)+' ماه از '+fmt(manifest.expected_periods)+(manifest.periods===1032?'':'؛ بعضی دوره‌ها ناقص هستند.'),preview?'demo':'');}catch(e){if(id!==requestId)return;values=null;stats=null;cancelGrid();for(const id of ['mean','heroNote','cards','ranks','tops','charts'])$(id).replaceChildren();$('cell').hidden=true;scheduleDraw();report('بارگیری آرشیو ناموفق؛ داده قبلی نمایش داده نمی‌شود.','error');console.error(e);}}
function setYear(y){state.year=Math.max(1940,Math.min(2025,Number(y)));update();}
function play(){if(timer){clearInterval(timer);timer=null;$('play').textContent='▶';$('play').setAttribute('aria-label','پخش');return;}$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','مکث');timer=setInterval(()=>setYear(state.year===2025?1940:state.year+1),Number($('speed').value))}
function downloadBlob(blob,name){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}

let gridWorker=null,pngBusy=false;
const rawGridProduct='era5';
const rawGridManifestPin=()=>document.querySelector('meta[name=archive-manifest-sha256]')?.content;
function syncGridButtons(){
 const ok=!!values&&!!stats&&licensed(rawGridProduct,manifest,rawGridManifestPin(),preview)&&typeof Worker==='function';
 for(const key of ['gridCsv','gridNc']){$(key).hidden=!ok;$(key).disabled=!ok||!!gridWorker||pngBusy;}
}
function cancelGrid(){if(gridWorker){gridWorker.terminate();gridWorker=null;}$('png').disabled=pngBusy||!values||!stats;syncGridButtons();}
function gridExport(format){
 if(gridWorker||pngBusy||!values||!stats||!licensed(rawGridProduct,manifest,rawGridManifestPin(),preview))return;
 const snapshot={...state}, generation=requestId;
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
$('csv').onclick=()=>{if(!stats)return;let lines=['year,month,region,mode,coverage_pct,complete,area_mean_mm,median_cell_mm,max_cell_mm,min_cell_mm,normal_mm,anomaly_mm,anomaly_pct,area_below_100_pct,area_above_500_pct,historical_rank,province_rank,source'];for(let y=1940;y<=2025;y++){const r=item(stats,y,state.month);lines.push([y,state.month,state.region,preview?'DEMO':'ERA5',r.coverage,r.complete,r.mean,r.median,r.max,r.min,r.normal,r.anom,r.percent,r.dry,r.wet,r.historicalRank,r.provinceRank,preview?'SYNTHETIC DEMO ONLY':manifest.source+' | DOI:10.24381/cds.f17050d7 | CC BY 4.0 | Modified C3S information 2026'].map(x=>x??'').join(','));}downloadBlob(new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'}),'MetStat-'+(preview?'DEMO-':'')+state.region+'-'+state.month+'.csv')};

/* Presentation-only: model-style export chrome. No map, palette, stats or archive contract changes. */
const ATLAS_MODEL_LOGO='era5-model-logo-88edf0cc653dd1fe.webp';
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
 const before=atlasExportPose(),exportName='MetStat-'+(preview?'DEMO-':'')+state.region+'-'+state.year+(state.month?'-'+String(state.month).padStart(2,'0'):'')+'.png';
 const status=$('exportStatus');status.textContent='در حال آماده‌سازی خروجی…';
 try{
  const [logo]=await Promise.all([atlasExportLogo(),Promise.allSettled([document.fonts.load('700 80px AtlasModelTitr'),document.fonts.load('400 50px AtlasModelKetab'),document.fonts.load('400 50px AtlasModelLal')]),document.fonts.ready]);
  if(!values||before!==atlasExportPose()){status.textContent='نقشه تغییر کرد؛ دوباره خروجی بگیرید.';return;}
  if(![900,1800,3000,4500,6000].includes(requested))throw Error('invalid export length');
  const cw=canvas.clientWidth,ch=canvas.clientHeight;
  function layout(outer){
   let W=Math.round(outer/1.06);while(W+2*Math.round(W*.03)>outer)W--;while(W+1+2*Math.round((W+1)*.03)<=outer)W++;
   const m=Math.round(W*.03),left=Math.floor((outer-W)/2),q=W/1800,mapH=Math.round(W*ch/cw),lg=Math.round(W/760*(extendedPalette()?200:108))+(extendedPalette()&&W<800?24:0),tb=Math.round(q*250),ft=Math.round(q*208),height=mapH+lg+tb+ft+2*m;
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
  atlasExportText(x,(preview?'دادهٔ نمایشی · ':'بازتحلیل اقلیمی · ')+'Copernicus ERA5',X,ty+Math.round(165*q),54*q,'AtlasModelKetab,Vazirmatn,sans-serif',max);
  atlasExportText(x,regionName()+' · '+periodName()+' میلادی'+(state.mode==='total'?'':' | '+referenceRange),X,ty+Math.round(228*q),54*q,'AtlasModelKetab,Vazirmatn,sans-serif',max);
  const fy0=ty+tb,bx0=left+Math.round(40*q),bh=Math.round(ft*.88),by=fy0+Math.round(ft*.06),bwBrand=Math.round(W*.42);
  const fs=Math.round(58*q),brandText='wtafkik.ir';x.font='700 '+fs+'px AtlasModelLal,Vazirmatn,sans-serif';const uw=x.measureText(brandText).width;
  const logoScale=Math.min(bh/logo.naturalHeight,Math.max(1,bwBrand-uw-12)/logo.naturalWidth),lw=logo.naturalWidth*logoScale,lh=logo.naturalHeight*logoScale,ux=bx0+lw+6,up=by+bh/2+fs*.12;
  x.drawImage(logo,bx0,by+(bh-lh)/2,lw,lh);
  atlasExportText(x,brandText,ux,up,fs,'AtlasModelLal,Vazirmatn,sans-serif',Math.max(10,bwBrand-lw-6),'ltr','left','700','#0a3d8f');
  const refW=W*.51;
  atlasExportText(x,preview?'دادهٔ نمایشی — قابل استناد علمی نیست':'داده: Copernicus ERA5 · CC BY 4.0',X,fy0+Math.round(49*q),37*q,'AtlasModelKetab,Vazirmatn,sans-serif',refW,'rtl','right','400',preview?'#865609':'#222');
  atlasExportText(x,'شبکهٔ ۰٫۲۵° · معادل آب · '+unit(),X,fy0+Math.round(100*q),30*q,'Vazirmatn,sans-serif',refW);
  if(!preview){
   atlasExportText(x,'DOI: 10.24381/cds.f17050d7',X,fy0+Math.round(134*q),20*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
   atlasExportText(x,'Contains modified Copernicus Climate Change Service information 2026',X,fy0+Math.round(163*q),17*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
   atlasExportText(x,'Neither EC nor ECMWF is responsible for use. CC BY: creativecommons.org/licenses/by/4.0/',X,fy0+Math.round(193*q),15*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
  }
  if(atlasOverlay.hasCredit())atlasExportText(x,atlasOverlay.credit,X,fy0+Math.round(181*q),12*q,'Arial,sans-serif',refW,'ltr','right','400','#46616e');
  const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG encoder failed')),'image/png'));
  if(generation!==requestId||before!==atlasExportPose()){status.textContent='نقشه تغییر کرد؛ دوباره خروجی بگیرید.';return;}
  downloadBlob(blob,exportName.replace('.png','-'+requested+'px.png'));status.textContent='PNG '+outer+' × '+height+' px';
 }catch(e){status.textContent='خروجی PNG آماده نشد؛ دوباره تلاش کنید.';console.error('ERA5 export',e);}
 finally{if(outputCanvas){outputCanvas.width=1;outputCanvas.height=1;}pngBusy=false;$('png').disabled=!values||!stats;syncGridButtons();}
};

$('region').onchange=e=>changeRegion(e.target.value);$('period').onchange=e=>{state.month=e.target.value==='1'?Number($('month').value):0;$('monthLabel').hidden=!state.month;update()};$('month').onchange=e=>{state.month=Number(e.target.value);update()};$('year').onchange=e=>setYear(e.target.value);$('slider').oninput=e=>setYear(e.target.value);$('climatePalette').onchange=e=>{state.palette=e.target.value;update()};$('mode').onchange=e=>{state.mode=e.target.value;update()};$('play').onclick=play;$('prev').onclick=()=>setYear(state.year-1);$('next').onclick=()=>setYear(state.year+1);$('speed').onchange=()=>{if(timer){play();play()}};
// A manifest must declare fixed, integrity-bound paths and the CDS receipt contract.
// Hashes detect corruption, not provenance forgery; direct CDS origin still needs operator review.
function validSha(x){return typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);}
function validateManifest(m,isPreview){
 const fail=()=>{throw Error('archive manifest contract invalid')};
 const one=(v,x)=>Array.isArray(v)&&v.length===1&&v[0]===x;
 const ds='reanalysis-era5-single-levels-monthly-means',url='https://cds.climate.copernicus.eu/datasets/'+ds;
 const ids=['IR',...Array.from({length:31},(_,i)=>'P'+String(i).padStart(2,'0'))];
 const years=Array.from({length:86},(_,i)=>String(1940+i));
 const months=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
 if(!m||m.schema!=='metstat-era5-rain-v1'||m.status!==(isPreview?'demo':'validated-real')||m.start!==1940||m.end!==2025||m.grid_degrees!==.25||m.units!=='mm water equivalent'||m.expected_periods!==1032||!Number.isInteger(m.periods)||m.periods<1||m.periods>1032||!Number.isInteger(m.cell_count)||m.cell_count<1000||m.cell_count>6000||!Array.isArray(m.normal_period)||m.normal_period.length!==2||m.normal_period[0]!==1991||m.normal_period[1]!==2020||m.normal_min_percent_mm!==1)fail();
 if(!m.chunks||Object.keys(m.chunks).length!==years.length)fail();
 let sum=0;
 for(const y of years){const c=m.chunks[y];if(!c||c.path!=='y'+y+'.f32z'||!validSha(c.sha256)||!Number.isSafeInteger(c.bytes)||c.bytes<1||c.bytes>m.cell_count*13*4+4096)fail();sum+=c.bytes;}
 if(sum>100_000_000||!validSha(m.normals_sha256)||!validSha(m.boundary_sha256)||!m.files||m.files['normals.f32z']!==m.normals_sha256||m.files['boundaries.geojson']!==m.boundary_sha256)fail();
 const reqFiles=['cells.json','boundaries.geojson','normals.f32z',...ids.map(id=>'stats-'+id+'.json')];
 if(m.land_clip){if(m.land_clip.path!=='land-country.geojson'||!validSha(m.land_clip.sha256)||m.files[m.land_clip.path]!==m.land_clip.sha256)fail();reqFiles.push(m.land_clip.path);}
 if(reqFiles.some(f=>!validSha(m.files[f]))||!Array.isArray(m.regions)||m.regions.length!==ids.length||m.regions.map(r=>r.id).sort().join(',')!==ids.slice().sort().join(','))fail();
 if(isPreview){if(m.source!=='SYNTHETIC DEMO ONLY')fail();return;}
 if(m.source!==ds||m.source_url!==url||m.source_doi!=='10.24381/cds.f17050d7'||m.source_license!=='CC BY 4.0'||!validSha(m.land_sha256)||!m.land_clip||!Array.isArray(m.source_receipts)||!m.source_receipts.length||!Array.isArray(m.retrieved)||!m.retrieved.length||!m.retrieved.every(v=>typeof v==='string'&&Number.isFinite(Date.parse(v))))fail();
 const wanted=new Set();
 for(const r of m.source_receipts){
  const q=r?.request;
  if(!r||r.dataset!==ds||r.source_url!==url||!validSha(r.sha256)||typeof r.retrieved_utc!=='string'||!m.retrieved.includes(r.retrieved_utc)||!q||!one(q.variable,'total_precipitation')||!one(q.product_type,'monthly_averaged_reanalysis')||!one(q.time,'00:00')||!Array.isArray(q.year)||!q.year.length||q.year.some(y=>!years.includes(y))||!Array.isArray(q.month)||!q.month.length||q.month.some(x=>!months.includes(x)))fail();
  for(const y of q.year)for(const x of q.month){const k=y+'-'+x;if(wanted.has(k))fail();wanted.add(k);}
 }
 if(m.periods!==1032||wanted.size!==1032)fail();
 for(let y=1991;y<=2020;y++)for(const x of months)if(!wanted.has(y+'-'+x))fail();
}
(async()=>{try{manifest=await getJSON('manifest.json');validateManifest(manifest,preview);if(preview)$('licenseNote').hidden=true;[boundaries,cells,normals,countryStats]=await Promise.all([getJSON('boundaries.geojson'),getJSON('cells.json'),getFloats('normals.f32z',manifest.normals_sha256),getStats('IR')]);landCountry=manifest.land_clip?await getJSON(manifest.land_clip.path):null;if(cells.length!==manifest.cell_count||boundaries.features.length!==32)throw Error('geometry mismatch');for(let f of boundaries.features)regLookup[f.properties.id]=f;cells.forEach(([x,y],i)=>cellLookup.set(coordKey(x,y),i));for(let f of [boundaries.features[0],...boundaries.features.slice(1).sort((a,b)=>a.properties.name.localeCompare(b.properties.name,'fa'))])addOption($('region'),f.properties.id,f.properties.id==='IR'?'کل ایران':f.properties.name);for(let i=1;i<=12;i++)addOption($('month'),i,months[i]);for(let y=2025;y>=1940;y--)addOption($('year'),y,fy(y));$('provenance').textContent=(preview?'پیش‌نمایش با داده مصنوعی؛ مرزها: ':'آرشیو ERA5؛ دریافت مستقیم CDS: '+manifest.retrieved?.join('، ')+'؛ مجوز CC BY 4.0؛ DOI: 10.24381/cds.f17050d7؛ مرزها: ')+manifest.boundary_source+'؛ ماسک خشکی: '+(manifest.land_clip?.source?.source||'مرز کشور در پیش‌نمایش')+'؛ '+manifest.area_audit.method+'؛ پوشش: '+fmt(manifest.periods)+' ماه.';$('workspace').hidden=false;if(matchMedia('(max-width: 760px)').matches){$('historyDetails').open=false;$('extraDetails').open=false;}fit('IR');new ResizeObserver(scheduleDraw).observe(canvas);await update();}catch(e){report(preview?'پیش‌نمایش ناقص است؛ فایل‌های نمایشی پیدا نشد.':'آرشیو واقعی و اعتبارسنجی‌شدهٔ ERA5 هنوز نصب نشده است؛ هیچ دادهٔ نمایشی یا عدد ساختگی در نسخهٔ انتشار نمایش داده نمی‌شود.','error');console.error(e);}})();
