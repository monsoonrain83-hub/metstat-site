/* Detached world-data catalog reader, REVIEW/HOLD. Not an R7 map row adapter. */
(function(root,factory){const v=factory();if(typeof module==="object"&&module.exports)module.exports=v;else root.MSWorldCatalogGuard=v;})(typeof globalThis==="object"?globalThis:this,()=>{
 "use strict";
 const MODELS=Object.freeze(["ecmwf","gem","gfs","icon","ukmo"]);
 const UNITS=Object.freeze({t2m:"°C",z500:"dam",mslp:"hPa"});
 const VAR=Object.freeze({t2m:"temperature_2m",z500:"geopotential_height_500hPa",mslp:"pressure_msl"});
 const DOM=Object.freeze({ecmwf:["ecmwf_ifs","ecmwf_ifs025"],gem:["cmc_gem_gdps_15km","cmc_gem_gdps"],gfs:["ncep_gfs013","ncep_gfs025"],icon:["dwd_icon"],ukmo:["ukmo_global_deterministic_10km"]});
 const RES=Object.freeze({ecmwf_ifs:"9 km",ecmwf_ifs025:"28 km",cmc_gem_gdps_15km:"15 km",cmc_gem_gdps:"15 km",ncep_gfs013:"13 km",ncep_gfs025:"28 km",dwd_icon:"13 km",ukmo_global_deterministic_10km:"10 km"});
 const LICENSE=Object.freeze({ecmwf:"CC BY 4.0 with ECMWF/Open-Meteo attribution",gfs:"Open-Meteo data CC BY 4.0; NOAA NCEP attribution",gem:"Open-Meteo data CC BY 4.0; ECCC CMC attribution",icon:"CC BY 4.0 with DWD/Open-Meteo attribution",ukmo:"CC BY-SA 4.0 — UK Met Office; adaptations share alike"});
 const PARAMS=Object.freeze(Object.keys(UNITS).sort()), SHA=/^[a-f0-9]{64}$/, H=3600000, LIMIT=8*1024*1024;
 const eq=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,j)=>x===b[j]);
 const plain=x=>x&&typeof x==="object"&&!Array.isArray(x);
 const exactKeys=(x,allowed)=>plain(x)&&eq(Object.keys(x).sort(),[...allowed].sort());
 const list=(a)=>Array.isArray(a)&&a.length<=PARAMS.length&&a.every(x=>PARAMS.includes(x))&&new Set(a).size===a.length;
 const sameSet=(a,b)=>list(a)&&eq([...a].sort(),[...b].sort());
 const ok=(v,m)=>{if(!v)throw Error(m);};
 function utc(s){if(typeof s!=="string"||!/^20\d\d-\d\d-\d\dT\d\d:\d\d:00Z$/.test(s))return NaN;const n=Date.parse(s);return Number.isFinite(n)&&new Date(n).toISOString().replace(".000Z","Z")===s?n:NaN;}
 function generationTime(s){if(typeof s!=="string"||!/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s))return NaN;const n=Date.parse(s);return Number.isFinite(n)&&new Date(n).toISOString().replace(".000Z","Z")===s?n:NaN;}
 function times(init,valid){const i=utc(init),v=utc(valid),lead=(v-i)/H;ok(Number.isFinite(i)&&Number.isFinite(v)&&Number.isInteger(lead)&&lead>=0&&lead<=384,"invalid forecast interval");return {i,v,lead};}
 function nowTime(t){let n=typeof t==="number"?t:generationTime(t);ok(Number.isFinite(n),"invalid check time");return n;}
 function intervalFresh(t,n){return t.i<=n&&n<t.v&&n-t.i<=48*H;}
 function boundedText(s,max=300){return typeof s==="string"&&s.length>0&&s.length<=max&&!/[\x00-\x1f]/.test(s);}
 function field(m,p,f,b,t){
  ok(plain(f)&&f.file===m+"/"+p+".webp"&&f.logical_model===m&&f.variable===VAR[p]&&f.units===UNITS[p],"field identity");
  ok(f.init_utc===b.init_utc&&f.valid_utc===b.valid_utc&&f.lead_hours===t.lead&&SHA.test(f.sha256),"field cycle or digest");
  ok(DOM[m].includes(f.field_source_domain)&&RES[f.field_source_domain]===f.nominal_resolution,"field source");
  const w=f.width,h=f.height,origin=f.source_grid_origin,s=f.source_grid_spacing;
  ok(Number.isInteger(w)&&w>=720&&w<=7200&&Number.isInteger(h)&&h>=360&&h<=3601&&w*h<=13e6&&eq(f.source_grid,[w,h]),"field dimensions");
  ok(Array.isArray(origin)&&origin.length===2&&Array.isArray(s)&&s.length===2&&[...origin,...s].every(Number.isFinite)&&s.every(x=>x>0),"field grid");
  const [lo,la]=origin,[dx,dy]=s;
  const edge=[lo-dx/2,lo+(w-.5)*dx,la-dy/2,la+(h-.5)*dy];
  ok(edge.every((x,j)=>Math.abs(x-[-180,180,-90,90][j])<=.3),"field coverage");
  const centers=f.source_grid_bbox_centers_wgs84,derived=[lo,la,lo+(w-1)*dx,la+(h-1)*dy];
  ok(Array.isArray(centers)&&centers.length===4&&centers.every((x,j)=>Number.isFinite(x)&&Math.abs(x-derived[j])<=1e-7),"field center geometry");
  ok(f.resampling===(f.field_source_domain==="ecmwf_ifs"?"octahedral-O1280-to-regular-grid":"native-source-grid"),"field resampling");
  ok(Number.isFinite(f.finite_fraction)&&f.finite_fraction>=.90&&f.finite_fraction<=1&&Number.isFinite(f.min)&&Number.isFinite(f.max)&&f.min<=f.max&&boundedText(f.resampling,120),"field coverage metadata");
  return Object.freeze({file:f.file,sha256:f.sha256,w,h,p,m,init_utc:b.init_utc,valid_utc:b.valid_utc,lead:t.lead,units:f.units,resolution:f.nominal_resolution,domain:f.field_source_domain,source_license:b.source_license,source:b.source,grid:Object.freeze({w,h,origin:Object.freeze([...origin]),spacing:Object.freeze([...s]),edge:Object.freeze(edge)}),min:f.min,max:f.max});
 }
 function model(m,b){
  ok(plain(b)&&b.schema===2&&b.model===m&&b.full_globe===true&&b.mock===false&&b.projection==="EPSG:4326 equirectangular"&&eq(b.bbox_wgs84,[-180,-90,180,90])&&b.longitude_orientation==="west_to_east"&&b.latitude_orientation==="north_to_south","model identity and coverage");
  ok(boundedText(b.source)&&b.source_license===LICENSE[m]&&boundedText(b.license),"model attribution");
  const t=times(b.init_utc,b.valid_utc),g=generationTime(b.generated_at_utc);
  ok(Number.isFinite(g)&&g>=t.i,"generation timestamp");
  ok(plain(b.fields)&&Object.keys(b.fields).length>0&&Object.keys(b.fields).every(p=>PARAMS.includes(p)),"model fields");
  const domains=new Set(Object.values(b.fields).map(f=>f?.field_source_domain));
  ok(b.source_domain===(domains.size===1?[...domains][0]:"mixed-per-field"),"model source domain metadata");
  return Object.freeze({times:Object.freeze(t),generated:g,fields:Object.freeze(Object.fromEntries(Object.entries(b.fields).map(([p,f])=>[p,field(m,p,f,b,t)])))});
 }
 function archive(a){
  if(a===null)return null;
  ok(plain(a)&&a.availability==="metadata_only_not_verified_bytes"&&list(a.fields)&&a.fields.length>0,"archive metadata");
  const t=times(a.init_utc,a.valid_utc);
  return Object.freeze({init_utc:a.init_utc,valid_utc:a.valid_utc,fields:Object.freeze([...a.fields]),verified:false,times:Object.freeze(t)});
 }
 function read(c){
  ok(plain(c)&&[1,2].includes(c.schema)&&c.mock===false&&eq(c.world_bounds,[-180,-90,180,90])&&c.image_base==="world/"&&boundedText(c.source)&&boundedText(c.license),"catalog identity");
  const s=c.schema;ok(plain(c.models)&&Object.keys(c.models).every(m=>MODELS.includes(m)),"catalog models");
  if(s===1)ok(c.complete===true&&exactKeys(c.models,MODELS),"legacy catalog completeness");
  if(s===2){
   // The supplied schema2 is a review-only contract; no accidental activation.
   ok(c.publication_authorized===false&&typeof c.complete==="boolean"&&exactKeys(c.availability,MODELS)&&Number.isFinite(utc(c.asof_utc)),"review catalog contract");
   ok(c.complete===(Object.keys(c.models).length===MODELS.length),"catalog complete flag");
  }
  const normalized=Object.create(null),asof=s===2?utc(c.asof_utc):null;
  for(const m of MODELS){
   const b=c.models[m]?model(m,c.models[m]):null;
   if(s===1){normalized[m]=Object.freeze({state:"present",model:b,archive:null});continue;}
   const a=c.availability[m];
   ok(plain(a)&&["current","unavailable"].includes(a.state)&&list(a.current_fields)&&list(a.missing_fields),"availability partition");
   const ar=archive(a.archive);
   ok(!ar||ar.times.i<=asof,"future archive metadata");
   if(a.state==="unavailable"){
    ok(!b&&a.current_fields.length===0&&sameSet(a.missing_fields,PARAMS)&&boundedText(a.reason,120),"unavailable model contradiction");
   }else{
    ok(b&&a.init_utc===c.models[m].init_utc&&a.valid_utc===c.models[m].valid_utc&&b.generated<=asof&&intervalFresh(b.times,asof),"current model contradiction");
    ok(!ar||ar.times.i<=b.times.i,"archive time regresses");
    const present=Object.keys(b.fields);ok(sameSet(a.current_fields,present)&&sameSet(a.missing_fields,PARAMS.filter(p=>!present.includes(p))),"field availability contradiction");
   }
   normalized[m]=Object.freeze({state:a.state,model:b,archive:ar});
  }
  return Object.freeze({schema:s,asof,models:Object.freeze(normalized),reviewOnly:true});
 }
 function resolve(c,m,p,at=Date.now()){
  const n=nowTime(at);ok(c?.reviewOnly===true&&MODELS.includes(m)&&PARAMS.includes(p),"unsupported selection");
  const a=c.models[m];
  if(a.state==="unavailable")return Object.freeze({state:"unavailable",archive:a.archive,file:null});
  const b=a.model;
  if(!intervalFresh(b.times,n)||b.generated>n||(c.schema===2&&c.asof>n))return Object.freeze({state:"expired",init_utc:new Date(b.times.i).toISOString(),valid_utc:new Date(b.times.v).toISOString(),file:null});
  if(!b.fields[p])return Object.freeze({state:"field_unavailable",file:null});
  return Object.freeze({state:"current",...b.fields[p]});
 }
 function checkWebP(buf){
  const u=new Uint8Array(buf);ok(u.length>=20&&u.length<=LIMIT,"raster byte cap");
  ok(String.fromCharCode(...u.slice(0,4))==="RIFF"&&String.fromCharCode(...u.slice(8,12))==="WEBP"&&new DataView(buf).getUint32(4,true)===u.length-8,"malformed WebP");
  return u;
 }
 async function verifiedBytes(row,fetcher,signal,subtle=globalThis.crypto?.subtle){
  ok(row?.state==="current"&&MODELS.includes(row.m)&&PARAMS.includes(row.p)&&row.file===row.m+"/"+row.p+".webp"&&SHA.test(row.sha256)&&subtle,"unverified frame");
  const r=await fetcher(row.file,{cache:"no-store",redirect:"error",signal});
  ok(r.ok&&!r.redirected&&(r.headers.get("content-type")||"").split(";")[0].trim()==="image/webp","missing or invalid raster response");
  const len=r.headers.get("content-length");ok(len===null||(/^\d+$/.test(len)&&Number(len)<=LIMIT),"raster length cap");
  // Bound streaming bytes before allocation, even for an absent/misleading Content-Length.
  ok(r.body&&typeof r.body.getReader==="function","unbounded raster response");
  const rd=r.body.getReader(),parts=[];let total=0;
  try{for(;;){const {value,done}=await rd.read();if(done)break;total+=value.byteLength;ok(total<=LIMIT,"raster stream cap");parts.push(value)}}catch(e){try{await rd.cancel()}catch(_){}throw e;}finally{rd.releaseLock();}
  const u=new Uint8Array(total);let off=0;for(const x of parts){u.set(x,off);off+=x.byteLength;}
  checkWebP(u.buffer);
  const hash=Array.from(new Uint8Array(await subtle.digest("SHA-256",u)),b=>b.toString(16).padStart(2,"0")).join("");
  ok(hash===row.sha256,"raster digest mismatch");
  return u;
 }
 return Object.freeze({MODELS,PARAMS,read,resolve,verifiedBytes,checkWebP,utc});
});

window.MSWorldScalarPalette={"t2m":{"unit":"°C","colors":["#20278f","#244fbc","#317bd1","#53acc9","#8dcac9","#d0e3ce","#f6e7a9","#f2bf72","#e99651","#d75f43","#b8313d","#751b4e"],"edges":[-50.833333333333336,-41.66666666666667,-32.5,-23.333333333333336,-14.166666666666664,-5.0,4.166666666666671,13.333333333333329,22.5,31.66666666666667,40.83333333333333],"missingColor":"#d7d7d7","outerBins":"saturating","sourceCodeBlob":"12c0f02043d138574c0358ca422380891538dd1d","sourceCodeSHA256":"fe88db139bf8e346f06533a0846dc18d99e182e29a6c663cf0e035e5bcad270a"},"z500":{"unit":"dam","colors":["#20278f","#244fbc","#317bd1","#53acc9","#8dcac9","#d0e3ce","#f6e7a9","#f2bf72","#e99651","#d75f43","#b8313d","#751b4e"],"edges":[490.8333333333333,501.6666666666667,512.5,523.3333333333334,534.1666666666666,545.0,555.8333333333334,566.6666666666666,577.5,588.3333333333334,599.1666666666666],"missingColor":"#d7d7d7","outerBins":"saturating","sourceCodeBlob":"12c0f02043d138574c0358ca422380891538dd1d","sourceCodeSHA256":"fe88db139bf8e346f06533a0846dc18d99e182e29a6c663cf0e035e5bcad270a"},"mslp":{"unit":"hPa","colors":["#20278f","#244fbc","#317bd1","#53acc9","#8dcac9","#d0e3ce","#f6e7a9","#f2bf72","#e99651","#d75f43","#b8313d","#751b4e"],"edges":[968.3333333333334,976.6666666666666,985.0,993.3333333333334,1001.6666666666666,1010.0,1018.3333333333334,1026.6666666666667,1035.0,1043.3333333333333,1051.6666666666667],"missingColor":"#d7d7d7","outerBins":"saturating","sourceCodeBlob":"12c0f02043d138574c0358ca422380891538dd1d","sourceCodeSHA256":"fe88db139bf8e346f06533a0846dc18d99e182e29a6c663cf0e035e5bcad270a"}};

/* Optional dedicated immutable forecast archive pane, no native weather-row modifications. */
(()=>{'use strict';
const SELF=document.currentScript; if(!SELF||!SELF.src||!window.MSWorldCatalogGuard||!window.MSWorldScalarPalette)return;
const ROOT=new URL('./',SELF.src);if(ROOT.origin!==location.origin)return;
const G=window.MSWorldCatalogGuard,P=window.MSWorldScalarPalette,DATA=new URL('snapshot/',ROOT);
const REVIEW_ASOF='2026-12-30T22:15:00Z',CATALOG_SHA='77d1549a6415ec658cd40aedea3e0aff3455ed4230aa3170d8480a310d809820';
const style=document.createElement('style');style.id='msWorldScalarArchiveStyle';style.textContent=`#msWorldScalarArchivePane[hidden]{display:none!important}#msWorldScalarArchivePane{border:1px solid #91a7b8;border-radius:8px;padding:8px;margin:.45rem 0;text-align:start;direction:rtl;max-width:100%;overflow:hidden}#msWorldScalarArchivePane summary{font-weight:700;cursor:pointer}#msWorldScalarArchivePane .msWsaControls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:7px 0}#msWorldScalarArchivePane .msWsaControls label{display:flex;align-items:center;gap:4px;font-size:13px}#msWorldScalarArchivePane .msWsaMeta{direction:ltr;text-align:left;white-space:pre-line;overflow-wrap:anywhere;font-size:12px}#msWorldScalarArchivePane .msWsaRaster{width:100%;aspect-ratio:2/1;object-fit:fill;image-rendering:pixelated;display:block;height:auto;max-height:none}#msWorldScalarArchivePane [hidden]{display:none!important}#msWorldScalarArchivePane .msWsaLegend{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));direction:ltr;gap:3px;margin:6px 0}#msWorldScalarArchivePane .msWsaBin{text-align:center;font-size:11px;overflow-wrap:anywhere}#msWorldScalarArchivePane .msWsaSwatch{display:block;height:12px;border:1px solid #657}`;document.head.append(style);
let owner=null,queued=false;
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
const sel=(m)=>{const s=make('select');for(const [k,v] of Object.entries(m)){const e=make('option','',v);e.value=k;s.append(e)}return s};
function install(bar){
 const d=make('details');d.id='msWorldScalarArchivePane';d.hidden=true;d.append(make('summary','','آرشیو آزمایشی نقشه‌های جهانی (مجزا از پیش‌بینی جاری)'));
 const note=make('p','','آرشیو ثابت ران ۳۰ دسامبر ۲۰۲۶؛ پس از اعتبار زمانی نیز فقط به‌عنوان آرشیو مشاهده می‌شود. مقادیر بازهٔ رنگ‌اند و جایگزین نقشه‌های پیش‌بینی جاری نیستند.');const controls=make('div','msWsaControls'),model=sel({ecmwf:'ECMWF',gfs:'GFS',gem:'GEM',ukmo:'UKMO',icon:'ICON'}),param=sel({t2m:'دما ۲ متر — °C',z500:'ژئوپتانسیل خالص ۵۰۰ — dam',mslp:'فشار سطح دریا — hPa'});model.id='msWsaModel';param.id='msWsaParam';for(const [k,v] of [['مدل آرشیو',model],['پارامتر آرشیو',param]]){const q=make('label','',k);q.append(v);controls.append(q)}
 const status=make('p','msWsaStatus','آرشیو هنوز باز نشده است.');status.setAttribute('role','status');status.id='msWsaStatus';const meta=make('p','msWsaMeta');meta.id='msWsaMeta';const img=make('img','msWsaRaster');img.id='msWsaRaster';img.alt='نقشهٔ آرشیوی جهانی با طبقات رنگ واقعی';img.hidden=true;const legend=make('div','msWsaLegend');legend.id='msWsaLegend';legend.hidden=true;d.append(note,controls,status,meta,img,legend);bar.append(d);
 let seq=0,control=null,url=null,cat=null;
 function clear(){img.hidden=true;img.removeAttribute('src');legend.hidden=true;legend.replaceChildren();meta.textContent='';if(url){URL.revokeObjectURL(url);url=null}}
 function stop(){++seq;control?.abort();control=null;clear()}
 function dispose(){stop();d.remove()}
 function legendDraw(row){const s=P[row.p];if(!s||s.unit!==row.units||s.colors.length!==12||s.edges.length!==11)throw Error('palette contract');const fmt=n=>Number(n.toFixed(3)).toString();for(let j=0;j<=12;j++){const q=make('div','msWsaBin'),sw=make('span','msWsaSwatch');sw.style.backgroundColor=j===12?s.missingColor:s.colors[j];const label=j===12?'NoData':j===0?'< '+fmt(s.edges[0]):j===11?'≥ '+fmt(s.edges[10]):fmt(s.edges[j-1])+' – < '+fmt(s.edges[j]);q.append(sw,document.createTextNode(label+(j===12?'':' '+s.unit)));legend.append(q)}legend.hidden=false}
 async function read(signal){if(cat)return cat;const r=await fetch(new URL('catalog.review.json',DATA),{cache:'no-store',redirect:'error',signal});if(!r.ok||r.redirected||!String(r.headers.get('content-type')).includes('application/json'))throw Error('catalog transport');const b=await r.arrayBuffer();if(b.byteLength>200000)throw Error('catalog size');const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==CATALOG_SHA)throw Error('catalog hash');cat=G.read(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b)));return cat}
 async function draw(){if(!d.open||d.hidden||!d.isConnected)return;stop();const n=seq,ctl=new AbortController();control=ctl;status.textContent='در حال بررسی فایل آرشیوی…';let pendingURL=null;try{const c=await read(ctl.signal);if(n!==seq)return;const row=G.resolve(c,model.value,param.value,REVIEW_ASOF);if(row.state!=='current'){status.textContent=row.state==='field_unavailable'?'پارامتر در این ران آرشیوی موجود نیست.':'مدل در این نسل آرشیوی موجود نیست؛ هیچ نقشه‌ای جایگزین نمی‌شود.';if(row.archive)meta.textContent='Older metadata only (not displayed): '+row.archive.init_utc+' → '+row.archive.valid_utc;return}const b=await G.verifiedBytes(row,(f,o)=>fetch(new URL(f,DATA),o),ctl.signal);if(n!==seq)return;pendingURL=URL.createObjectURL(new Blob([b],{type:'image/webp'}));const dec=new Image();dec.src=pendingURL;await dec.decode();if(n!==seq)return;if(dec.naturalWidth!==row.w||dec.naturalHeight!==row.h)throw Error('decoded dimensions');img.src=pendingURL;await img.decode();if(n!==seq)return;legendDraw(row);url=pendingURL;pendingURL=null;img.hidden=false;meta.textContent='ARCHIVE · '+row.init_utc+' → '+row.valid_utc+' (+'+row.lead+'h) · '+row.resolution+' · '+row.units+'\n'+row.domain+' · '+row.source_license+'\n'+row.source;status.textContent='نقشهٔ آرشیوی تأییدشده؛ نه نقشهٔ جاری.'}catch(e){if(n===seq){clear();status.textContent='هویت فایل آرشیوی تأیید نشد؛ نقشه نمایش داده نمی‌شود.'}}finally{if(pendingURL)URL.revokeObjectURL(pendingURL)}}
 d.addEventListener('toggle',()=>{if(d.open&&!d.hidden)draw();else stop()});model.addEventListener('change',draw);param.addEventListener('change',draw);
 return {d,bar,dispose,hide(){if(!d.hidden){d.hidden=true;d.open=false;stop()}},show(){d.hidden=false}};
}
function sync(){queued=false;const top=document.querySelector('#nvRegTop'),bar=top?.closest('.nvCard');if(owner&&(!owner.d.isConnected||owner.bar!==bar)){owner.dispose();owner=null}if(!bar)return;if(!owner)owner=install(bar);const scope=typeof NV!=='undefined'&&NV?.s?.reg?NV.s.reg:top.value;if(scope==='world')owner.show();else owner.hide()}
function schedule(){if(!queued){queued=true;queueMicrotask(sync)}}
// No polling, no native state writes. Exact existing DOM, route and native select events only.
document.addEventListener('change',e=>{if(e.target?.id==='nvRegTop'||e.target?.id==='nvReg'||e.target?.matches?.('select[data-ms9-geo]'))schedule()},true);
document.addEventListener('click',e=>{if(e.target?.closest?.('#nvZi,#nvZo,#nvZr'))schedule()},true);
for(const n of ['metstat:shell-ready','metstat:route-restored','popstate','hashchange','langchange'])window.addEventListener(n,schedule);
new MutationObserver(records=>{if(records.some(r=>r.target.id==='nvRegTop'||r.target.matches?.('select[data-ms9-geo]')||[...r.addedNodes,...r.removedNodes].some(x=>x.nodeType===1&&(x.id==='nvRegTop'||x.querySelector?.('#nvRegTop')))))schedule()}).observe(document.body,{childList:true,subtree:true});sync();
})();
