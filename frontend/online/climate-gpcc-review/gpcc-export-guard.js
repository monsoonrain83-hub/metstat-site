/* MetStat climate-export v9 candidate, dependency-free ES2020, offline fixture-only.
   No network, source data must be supplied by the selected product adapter.
   NetCDF CDF-1, fixed dimensions and big-endian NC_DOUBLE, CF-1.10 metadata.
*/
(function (root) {
"use strict";
const NC_CHAR=2, NC_DOUBLE=6, NC_DIMENSION=10, NC_VARIABLE=11, NC_ATTRIBUTE=12;
const FILL=9.969209968386869e36, DAY=86400000, HARD_PIXELS=36000000, HARD_CDF_BYTES=256*1024*1024;
const assert=(a,msg)=>{if(!a)throw new Error(msg)};
function utf8(s){
 const out=[]; for(const c of String(s)){let n=c.codePointAt(0);if(n>=0xd800&&n<=0xdfff)n=0xfffd;
 if(n<128)out.push(n);else if(n<2048)out.push(192|(n>>6),128|(n&63));
 else if(n<65536)out.push(224|(n>>12),128|((n>>6)&63),128|(n&63));
 else out.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63));}
 return Uint8Array.from(out);
}
const pad=n=>Math.ceil(n/4)*4;
const nameOk=s=>typeof s==="string"&&/^[A-Za-z_][A-Za-z0-9_]*$/.test(s);
const isArray=a=>Array.isArray(a)||ArrayBuffer.isView(a);
function text(s,key){assert(typeof s==="string"&&s.trim().length>0&&s.length<=4096,key+" required");return s}
function date(s){
 assert(/^\d{4}-\d{2}-\d{2}$/.test(s),"date must be ISO YYYY-MM-DD");
 const t=Date.parse(s+"T00:00:00Z");
 assert(Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s,"invalid date");
 return t/DAY;
}
function period(m){
 const a=date(m.start),b=date(m.endExclusive);assert(b>a,"endExclusive must follow start");
 const i=m.interval;
 assert(["annual","monthly","interval"].includes(i),"interval required");
 if(i==="annual"){
  assert(m.start.slice(5)==="01-01"&&m.endExclusive.slice(5)==="01-01"&&Number(m.endExclusive.slice(0,4))===Number(m.start.slice(0,4))+1,"annual bounds not one Gregorian year");
 } else if(i==="monthly"){
  const d=new Date(a*DAY); d.setUTCMonth(d.getUTCMonth()+1);
  assert(m.start.slice(8)==="01"&&d.toISOString().slice(0,10)===m.endExclusive,"monthly bounds not one Gregorian month");
 }
 return [a,b];
}
function coords(a,key,lo,hi,monotonic){
 assert(isArray(a)&&a.length>0,key+" empty");
 const v=Array.from(a);
 for(let i=0;i<v.length;i++)assert(typeof v[i]==="number"&&Number.isFinite(v[i])&&v[i]>=lo&&v[i]<=hi,key+" invalid");
 if(monotonic&&v.length>1){
  const s=Math.sign(v[1]-v[0]);assert(s!==0,key+" duplicate coordinate");
  for(let i=2;i<v.length;i++)assert(Math.sign(v[i]-v[i-1])===s,key+" not strictly monotonic");
 }
 return v;
}
function values(a,n,key,nonnegative){
 assert(isArray(a)&&a.length===n,key+" count mismatch");
 const v=new Float64Array(n);
 for(let i=0;i<n;i++){
  const x=a[i];
  if(x===null||Number.isNaN(x))v[i]=FILL;
  else{assert(typeof x==="number"&&Number.isFinite(x)&&x!==FILL,key+" invalid value at "+i);
  assert(!nonnegative||x>=0,key+" negative precipitation");
  v[i]=x;}
 }
 return v;
}
function bounds(a,axis,key,lo,hi){
 if(a===undefined)return null;
 assert(isArray(a)&&a.length===axis.length*2,key+" bounds shape");
 const v=Array.from(a);
 for(let i=0;i<axis.length;i++){
  const x=v[2*i],y=v[2*i+1];
  assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=lo&&x<=hi&&y>=lo&&y<=hi&&x!==y&&axis[i]>=Math.min(x,y)&&axis[i]<=Math.max(x,y),key+" invalid bounds");
  assert(key==="latitude"?x>y:x<y,key+" bounds must follow coordinate order");
 }
 return v;
}
const GRID_EXPORT_PRODUCTS=Object.freeze(["gpcc"]);
function canExportRaw(input){
 return !!input&&input.kind==="grid"&&GRID_EXPORT_PRODUCTS.includes(input.productId)&&input.redistributionApproved===true;
}
function normalize(input){
 assert(canExportRaw(input),"Raw export disabled: only approved licensed gridded products are eligible");
 const m=input.metadata||{},p=period(m);
 const source=text(m.source,"source"),product=text(m.product,"product"),title=text(m.title,"title"),region=text(m.region,"region");
 assert(["amount","difference","percentage"].includes(input.mode),"unknown product mode");
 const mode=input.mode,grid=input.kind==="grid";
 assert(grid||input.kind==="station","kind must be grid or station");
 if(mode!=="amount")text(m.referencePeriod,"anomaly reference period");
 const lat=coords(input.lat,"latitude",-90,90,grid),lon=coords(input.lon,"longitude",-180,360,grid);
 assert(grid||lat.length===lon.length,"station coordinate counts differ");
 const n=grid?lat.length*lon.length:lat.length;assert(Number.isSafeInteger(n)&&n>0&&n<=(grid?5000000:100000),"grid/station export cell limit");
 const selected=values(input.values,n,"selected",mode==="amount");
 const mask=Array.from(input.mask||[]);assert(mask.length===n&&mask.every(v=>v===0||v===1),"grid mask shape");for(let i=0;i<n;i++)if(!mask[i])assert(selected[i]===FILL,"outside cell has a value");
 const normal=input.normal===undefined?null:values(input.normal,n,"normal",true);
 const amount=input.amount===undefined?null:values(input.amount,n,"amount",true);
 if(mode==="percentage"){
  assert(normal,"percentage requires native reference array");
  for(let i=0;i<n;i++)assert((normal[i]!==0&&normal[i]!==FILL)||selected[i]===FILL,"percentage with zero/missing normal at "+i);
 }
 if(mode!=="amount"&&normal&&amount){
  for(let i=0;i<n;i++){
   if(selected[i]===FILL)continue;
   assert(normal[i]!==FILL&&amount[i]!==FILL,"anomaly component missing");
   const expected=mode==="difference"?amount[i]-normal[i]:100*(amount[i]-normal[i])/normal[i];
   assert(Number.isFinite(expected)&&Math.abs(selected[i]-expected)<=Math.max(0.011,Math.abs(expected)*1e-6),"anomaly inconsistent at "+i);
  }
 }
 let ids=null,names=null;
 if(!grid){
  assert(Array.isArray(input.stationIds)&&input.stationIds.length===n,"station IDs required");
  ids=input.stationIds.map((x,i)=>text(x,"station ID "+i));
  assert(new Set(ids).size===n,"duplicate station IDs");
  if(input.stationNames!==undefined){
   assert(Array.isArray(input.stationNames)&&input.stationNames.length===n,"station names shape");
   names=input.stationNames.map((x,i)=>text(x,"station name "+i));
  }
 }
 return {grid,lat,lon,n,selected,normal,amount,mask,ids,names,mode,p,metadata:{...m,source,product,title,region},latBounds:grid?bounds(input.latBounds,lat,"latitude",-90,90):null,lonBounds:grid?bounds(input.lonBounds,lon,"longitude",-180,360):null,units:mode==="percentage"?"%":"mm"};
}
class H{
 constructor(){this.parts=[];this.length=0}
 add(b){this.parts.push(b);this.length+=b.length}
 u(n){assert(Number.isInteger(n)&&n>=0&&n<=0xffffffff,"CDF u32 overflow");const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n,false);this.add(b)}
 padBytes(b){this.add(b);if(pad(b.length)>b.length)this.add(new Uint8Array(pad(b.length)-b.length))}
 name(s){assert(nameOk(s),"invalid NetCDF name: "+s);const b=utf8(s);this.u(b.length);this.padBytes(b)}
 finish(){const b=new Uint8Array(this.length);let i=0;for(const p of this.parts){b.set(p,i);i+=p.length}return b}
}
function attrList(h,attrs){
 const entries=Object.entries(attrs||{}).filter(([k,v])=>v!==undefined&&v!==null);
 if(!entries.length){h.u(0);h.u(0);return}
 h.u(NC_ATTRIBUTE);h.u(entries.length);
 for(const [k,v] of entries){
  h.name(k);
  if(typeof v==="number"){
   assert(Number.isFinite(v),"invalid numeric attr "+k);h.u(NC_DOUBLE);h.u(1);
   const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,v,false);h.add(b);
  }else{
   const b=utf8(String(v));h.u(NC_CHAR);h.u(b.length);h.padBytes(b);
  }
 }
}
function chars(a){
 const bytes=a.map(utf8),width=bytes.reduce((m,v)=>Math.max(m,v.length),1);
 assert(width<=4096&&a.length*width<=HARD_CDF_BYTES,"station text memory limit");
 const b=new Uint8Array(a.length*width);
 bytes.forEach((v,i)=>b.set(v,i*width));return {b,width};
}
function dataset(input){
 const x=normalize(input),m=x.metadata,dims=[],vars=[];
 const dim=(name,size)=>{assert(nameOk(name)&&Number.isInteger(size)&&size>0,"bad dimension");dims.push({name,size});return dims.length-1};
 const variable=(name,di,data,attrs,type=NC_DOUBLE)=>{assert(nameOk(name),"bad variable name");const n=di.reduce((a,i)=>a*dims[i].size,1);assert(data.length===n,"variable shape mismatch "+name);vars.push({name,di,data,attrs,type,size:pad(n*(type===NC_DOUBLE?8:1))})};
 const b=dim("bnds",2);
 let vd,tdata,tb;
 const timeAttr={standard_name:"time",long_name:"midpoint of accumulation period",units:"days since 1970-01-01 00:00:00",calendar:"proleptic_gregorian",bounds:"time_bnds"};
 if(x.grid){
  const t=dim("time",1),la=dim("lat",x.lat.length),lo=dim("lon",x.lon.length);vd=[t,la,lo];
  variable("time",[t],[(x.p[0]+x.p[1])/2],timeAttr);variable("time_bnds",[t,b],x.p,{});
  variable("lat",[la],x.lat,{standard_name:"latitude",units:"degrees_north",axis:"Y",bounds:x.latBounds?"lat_bnds":undefined});
  variable("lon",[lo],x.lon,{standard_name:"longitude",units:"degrees_east",axis:"X",bounds:x.lonBounds?"lon_bnds":undefined});
  if(x.latBounds)variable("lat_bnds",[la,b],x.latBounds,{});
  if(x.lonBounds)variable("lon_bnds",[lo,b],x.lonBounds,{});
 }else{
  const o=dim("obs",x.n);vd=[o];
  tdata=new Float64Array(x.n).fill((x.p[0]+x.p[1])/2);tb=new Float64Array(2*x.n);
  for(let i=0;i<x.n;i++){tb[2*i]=x.p[0];tb[2*i+1]=x.p[1]}
  variable("time",[o],tdata,timeAttr);variable("time_bnds",[o,b],tb,{});
  variable("lat",[o],x.lat,{standard_name:"latitude",units:"degrees_north"});
  variable("lon",[o],x.lon,{standard_name:"longitude",units:"degrees_east"});
  const id=chars(x.ids),idWidth=dim("station_id_strlen",id.width);
  variable("station_id",[o,idWidth],id.b,{long_name:"station identifier",_Encoding:"UTF-8"},NC_CHAR);
  if(x.names){const n=chars(x.names),w=dim("station_name_strlen",n.width);variable("station_name",[o,w],n.b,{long_name:"station name",_Encoding:"UTF-8"},NC_CHAR)}
 }
 let selectedName=x.mode==="amount"?"precipitation_amount":x.mode==="difference"?"precipitation_anomaly":"precipitation_anomaly_percent";
 const attrs={long_name:x.mode==="amount"?"Precipitation water-equivalent accumulation":x.mode==="difference"?"Precipitation anomaly relative to reference normal":"Precipitation anomaly relative to reference normal (percent)",standard_name:x.mode==="amount"?"lwe_thickness_of_precipitation_amount":undefined,units:x.units,_FillValue:FILL,coordinates:x.grid?"time lat lon":"time lat lon station_id",cell_methods:x.mode==="amount"?"time: sum":undefined,reference_period:x.mode!=="amount"?m.referencePeriod:undefined};
 variable(selectedName,vd,x.selected,attrs);
 variable("selected_grid_mask",vd,x.mask,{long_name:"1 native archive cell selected, 0 outside selection or outside archive",units:"1"});
 if(x.normal)variable("reference_precipitation_amount",vd,x.normal,{long_name:"Reference-period mean precipitation accumulation",units:"mm",_FillValue:FILL,reference_period:m.referencePeriod,coordinates:attrs.coordinates});
 if(x.amount&&x.mode!=="amount")variable("precipitation_amount",vd,x.amount,{standard_name:"lwe_thickness_of_precipitation_amount",long_name:"Precipitation water-equivalent accumulation",units:"mm",_FillValue:FILL,cell_methods:"time: sum",coordinates:attrs.coordinates});
 const global={Conventions:"CF-1.10",title:m.title,source:m.source,product:m.product,region:m.region,history:"Exported from native selected MetStat values without interpolation",source_version:m.sourceVersion,source_url:m.sourceUrl,license:m.license,source_doi:m.doi,archive_manifest_sha256:m.manifestSha,reference_period:m.referencePeriod,grid_resolution:m.nativeResolution,processing_method:m.method,selection_method:m.selectionMethod,coverage:m.coverage,coverage_basis:"selected archive cell counts, not area fraction",normal_min_percent_mm:m.percentMin,missing_value_policy:m.missingPolicy,period_start:m.start,period_end_exclusive:m.endExclusive,selected_period:m.interval,selected_variable:selectedName,featureType:x.grid?undefined:"point",data_geometry:x.grid?"native_rectilinear_grid":"observed_station_locations"};
 return {dims,vars,global};
}
function header(ds,begins){
 const h=new H();h.add(Uint8Array.from([67,68,70,1]));h.u(0);
 h.u(NC_DIMENSION);h.u(ds.dims.length);
 for(const d of ds.dims){h.name(d.name);h.u(d.size)}
 attrList(h,ds.global);h.u(NC_VARIABLE);h.u(ds.vars.length);
 for(let k=0;k<ds.vars.length;k++){
  const v=ds.vars[k];h.name(v.name);h.u(v.di.length);for(const d of v.di)h.u(d);
  attrList(h,v.attrs);h.u(v.type);h.u(v.size);h.u(begins?begins[k]:0);
 }
 return h.finish();
}
function netcdf(input){
 const ds=dataset(input),prototype=header(ds),begins=[];let size=pad(prototype.byteLength);
 for(const v of ds.vars){begins.push(size);size+=v.size;assert(size<=HARD_CDF_BYTES&&size<0x7fffffff,"CDF export memory limit")}
 const h=header(ds,begins);assert(h.length===prototype.length,"unstable CDF header");
 const out=new Uint8Array(size),dv=new DataView(out.buffer);out.set(h);
 ds.vars.forEach((v,k)=>{
  const pos=begins[k];
  if(v.type===NC_CHAR)out.set(v.data,pos);
  else for(let i=0;i<v.data.length;i++)dv.setFloat64(pos+i*8,v.data[i],false);
 });
 return out;
}
function csv(input,{spreadsheetSafe=true,bom=true,blob=false}={}){
 const x=normalize(input),m=x.metadata;
 const col=["product","source","source_url","source_doi","source_version","archive_manifest_sha256","license","native_resolution","region","start","end_exclusive","interval","mode","unit","reference_period","selection_method","processing_method","coverage_counts","normal_min_percent_mm","missing_zero_policy","latitude","longitude","selected_grid_mask","value","valid","normal_mm","amount_mm"];
 const safe=s=>{s=String(s??"");if(spreadsheetSafe&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const num=v=>v===undefined||v===FILL?"":String(v);
 const base=[m.product,m.source,m.sourceUrl,m.doi,m.sourceVersion,m.manifestSha,m.license,m.nativeResolution,m.region,m.start,m.endExclusive,m.interval,x.mode,x.units,m.referencePeriod||"",m.selectionMethod,m.method,m.coverage,m.percentMin,m.missingPolicy].map(safe).join(",");
 const parts=[],encoder=new TextEncoder();let batch=(bom?"\ufeff":"")+col.join(",")+"\r\n",totalBytes=0;
 const flush=()=>{if(!batch)return;const bytes=encoder.encode(batch);totalBytes+=bytes.byteLength;assert(totalBytes<=128*1024*1024,"CSV byte budget exceeded; choose a smaller native area");parts.push(blob?bytes:batch);batch="";};
 assert(x.n<=1000000,"CSV row budget exceeded; choose a smaller native area");
 for(let i=0;i<x.n;i++){
  if(!x.mask[i])continue;
  const la=x.lat[Math.floor(i/x.lon.length)],lo=x.lon[i%x.lon.length];
  batch+=[base,la,lo,x.mask[i],num(x.selected[i]),x.selected[i]===FILL?0:1,num(x.normal?.[i]),num(x.amount?.[i])].join(",")+"\r\n";
  if(batch.length>=262144)flush();
 }
 flush();return blob?new Blob(parts,{type:"text/csv;charset=utf-8"}):parts.join("");
}
function pngPlan({width,height,longEdge=2400,deviceMemoryGB,maxPixels}={}){
 assert(Number.isFinite(width)&&width>0&&Number.isFinite(height)&&height>0,"invalid source aspect");
 assert(Number.isSafeInteger(longEdge)&&longEdge>=256&&longEdge<=6000,"PNG longest edge must be 256–6000 pixels");
 const scale=longEdge/Math.max(width,height),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
 const budget=Math.min(HARD_PIXELS,Number.isFinite(deviceMemoryGB)&&deviceMemoryGB<=4?16000000:HARD_PIXELS,maxPixels===undefined?HARD_PIXELS:maxPixels);
 assert(Number.isSafeInteger(budget)&&budget>0,"invalid pixel budget");assert(w*h<=budget,"PNG pixel budget exceeded; use lower output resolution");
 return Object.freeze({width:w,height:h,pixels:w*h,rgbaBytes:w*h*4,longEdge,scale,scientificResolutionUnchanged:true});
}
async function renderPng({state,width,height,longEdge,deviceMemoryGB,maxPixels,render,canvasFactory}){
 const plan=pngPlan({width,height,longEdge,deviceMemoryGB,maxPixels});
 assert(typeof render==="function","shared screen/export renderer required");
 // Deep JSON clone: state is explicitly serializable controls/legend/viewport, not gridded arrays.
 const snapshot=JSON.parse(JSON.stringify(state));assert(snapshot&&typeof snapshot==="object","snapshot state required");
 const canvas=canvasFactory?canvasFactory(plan.width,plan.height):typeof OffscreenCanvas==="function"?new OffscreenCanvas(plan.width,plan.height):Object.assign(document.createElement("canvas"),{width:plan.width,height:plan.height});
 assert(canvas.width===plan.width&&canvas.height===plan.height,"canvas dimensions differ");
 try{
  await render(canvas,snapshot,plan); // same map renderer; it must draw title, unit, legend, attribution and selected overlays.
  assert(canvas.width===plan.width&&canvas.height===plan.height,"renderer changed requested dimensions");
  const blob=canvas.convertToBlob?await canvas.convertToBlob({type:"image/png"}):await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(new Error("PNG encoder failed")),"image/png"));
  assert(blob&&blob.size>0&&blob.type==="image/png","PNG output invalid");return {blob,plan};
 }finally{canvas.width=1;canvas.height=1}
}
const API=Object.freeze({netcdf,csv,pngPlan,renderPng,normalize,canExportRaw,FILL});
root.MetStatGPCCExportGuard=API;
})(typeof globalThis==="object"?globalThis:this);

