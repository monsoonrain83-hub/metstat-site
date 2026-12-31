/* MetStat climate atlas integration; computes derived station normals only. */
(function(){'use strict';
const ISO_FIELDS={
 rain:{fa:'همبارش',en:'Rainfall',unit:'mm',min:0,max:10000,headers:[],hint:'مجموع بارش یک بازه یکسان؛ صفر معتبر است.'},
 temperature:{fa:'همدما',en:'Temperature',unit:'°C',min:-90,max:65,headers:['temperature','temp','temperature_c','t2m','دما'],edges:[-60,-40,-30,-20,-10,0,5,10,15,20,25,30,35,40,45,55,65],colors:['#421772','#613ba6','#2648a9','#176dc4','#28a3d3','#90d5ed','#cee9ea','#f4f4d5','#fff2a6','#f9cb64','#f9a13e','#e86d31','#d4452c','#be2530','#8f1748','#5a123d'],hint:'یک نوع دما و بازه یکسان (کمینه، بیشینه یا میانگین)؛ مقادیر منفی معتبرند.'},
 rain_anomaly:{fa:'آنومالی بارش',en:'Precipitation anomaly',unit:'mm',min:-10000,max:10000,headers:['rain_anomaly','precip_anomaly','precipitation_anomaly','آنومالی بارش','اختلاف بارش'],edges:[-1000,-500,-250,-100,-50,-25,-10,-2,2,10,25,50,100,250,500,1000],colors:['#762a08','#a44916','#bb6537','#ce9152','#e0bd81','#efdab5','#f7ecd8','#f3f3f3','#d8ecd8','#a9d9a8','#72bd87','#359765','#19764f','#0b533a','#063322'],hint:'بارش واقعی منهای نرمال همان ایستگاه و همان بازه؛ منفی یعنی کمبود.'},
 rain_anomaly_pct:{fa:'آنومالی درصدی بارش',en:'Precipitation anomaly',unit:'%',min:-100,max:10000,headers:['rain_anomaly_pct','precip_anomaly_pct','آنومالی درصدی بارش','درصد اختلاف بارش'],edges:[-100,-80,-60,-40,-20,-10,-2,2,10,20,40,60,80,100,200,500],colors:['#762a08','#a44916','#bb6537','#ce9152','#e0bd81','#efdab5','#f7ecd8','#f3f3f3','#d8ecd8','#a9d9a8','#72bd87','#359765','#19764f','#0b533a','#063322'],hint:'۱۰۰×(واقعی−نرمال)/نرمال؛ صفر یعنی نرمال، نرمال صفر تعریف ندارد.'},
 temperature_anomaly:{fa:'آنومالی دما',en:'Temperature anomaly',unit:'°C',min:-80,max:80,headers:['temperature_anomaly','temp_anomaly','آنومالی دما','اختلاف دما'],edges:[-20,-12,-8,-6,-4,-2,-1,-.25,.25,1,2,4,6,8,12,20],colors:['#16285a','#203a87','#355da9','#568ac6','#81b4da','#b7d8ed','#e0edf5','#f4f4f4','#f9e0d2','#f6bca1','#ed9170','#df6650','#c63d3e','#9e2435','#641529'],hint:'دمای واقعی منهای نرمال هم‌نوع و هم‌بازه؛ منفی یعنی سردتر.'},
 pressure:{fa:'همفشار',en:'Pressure',unit:'hPa',min:300,max:1100,headers:['pressure','pressure_hpa','slp','qff','فشار'],edges:[300,500,700,800,850,900,950,980,990,1000,1010,1020,1030,1040,1060,1100],colors:['#36246a','#49499a','#326ab3','#337ec0','#56a5cf','#8bcddd','#c1e6e5','#e2f0d5','#f4f0b4','#f3d784','#e9b065','#d68c4c','#c96b39','#ad462d','#863124'],hint:'همه مقادیر باید یک نوع فشار باشند؛ QFF یا QFE را با هم مخلوط نکنید.'},
 humidity_anomaly:{fa:'آنومالی رطوبت نسبی',en:'Relative humidity anomaly',unit:'pp',min:-100,max:100,headers:['humidity_anomaly','rh_anomaly','آنومالی رطوبت نسبی'],edges:[-100,-60,-40,-25,-15,-10,-5,-2,2,5,10,15,25,40,60,100],colors:['#762a08','#a44916','#bb6537','#ce9152','#e0bd81','#efdab5','#f7ecd8','#f3f3f3','#d8ecd8','#a9d9a8','#72bd87','#359765','#19764f','#0b533a','#063322'],hint:'رطوبت نسبی واقعی منهای نرمال هم‌بازه؛ واحد درصد (pp)، نه درصد تغییر نسبی.'},
 humidity:{fa:'همرطوبت',en:'Relative humidity',unit:'%',min:0,max:100,headers:['humidity','relative_humidity','rh','رطوبت','رطوبت نسبی'],edges:[0,10,20,30,40,50,60,70,80,90,100],colors:['#944017','#c36a2c','#e6a35d','#f3d699','#f2f0c8','#d7ead1','#a0d5bc','#56b6ad','#21899d','#185884'],hint:'رطوبت نسبی، فقط ۰ تا ۱۰۰ درصد و یک نوع آمار زمانی.'}
};
function isoFineScale(field,edges){
 const orig=field.edges,colors=field.colors;function color(v){let i=0;while(i<colors.length-1&&v>=orig[i+1])i++;const c0=colors[i],c1=colors[Math.min(i+1,colors.length-1)],t=Math.max(0,Math.min(1,(v-orig[i])/(orig[i+1]-orig[i])));return '#'+[1,3,5].map(k=>Math.round(parseInt(c0.slice(k,k+2),16)*(1-t)+parseInt(c1.slice(k,k+2),16)*t).toString(16).padStart(2,'0')).join('');}
 field.colors=edges.slice(0,-1).map((v,i)=>color((v+edges[i+1])/2));field.edges=edges;
}
isoFineScale(ISO_FIELDS.temperature,[-60,-40,-30,-20,-15,-10,-8,-6,-4,-2,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,45,50,55,65]);
isoFineScale(ISO_FIELDS.pressure,[300,500,700,800,850,900,950,960,970,980,985,990,992,994,996,998,1000,1002,1004,1006,1008,1010,1012,1014,1016,1018,1020,1022,1024,1026,1028,1030,1035,1040,1050,1060,1100]);
function create(deps){const {$,isoType,isoField,isoUseArchive,getRegion,coverageRegions,polyInside,key,PROV_FIX,hav}=deps;
const ISO_NORM_MONTHS=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
let isoNormDb=null,isoNormPromise=null,isoNormInfo='';
function isoNormMonths(a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||a>12||b<1||b>12)throw Error('ماه آغاز و پایان نامعتبر است.');const out=[];for(let m=a;out.length<12;m++){out.push(m);if((m-1)%12+1===b)break;}return out;}
function isoNormDecode(s){
 const AL="8i4dGJKUHSIxYlQrgVX9N2va537zF1TmPWERuLjqDfOytwospkZ/h+nBC60AecMb",m=new Int16Array(128).fill(-1);for(let i=0;i<64;i++)m[AL.charCodeAt(i)]=i;
 const o=new Uint8Array((s.length*6)>>3);let acc=0,bits=0,n=0;for(let i=0;i<s.length;i++){const v=m[s.charCodeAt(i)];if(v<0||v===undefined)throw Error('ساختار آرشیو اطلس نامعتبر است.');acc=(acc<<6)|v;bits+=6;if(bits>=8){bits-=8;o[n++]=(acc>>bits)&255;acc&=(1<<bits)-1;}}
 const L=n;let a=0x243F6A88>>>0,b=0x85A308D3>>>0,c=(0x13198A2E^L)>>>0,d=0x03707344>>>0;for(let i=0;i<L;i++){const t=(a^(a<<11))>>>0;a=b;b=c;c=d;d=((d^(d>>>19))^(t^(t>>>8)))>>>0;o[i]^=d&255;}
 const BS=512,nb=Math.floor(L/BS);let rr=0xC0FFEE17>>>0;const rnd=()=>{rr=(rr+0x6D2B79F5)>>>0;let t=rr;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};const idx=Array.from({length:nb},(_,i)=>i);for(let i=nb-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]];}
 const u=new Uint8Array(L);for(let k=0;k<nb;k++)u.set(o.subarray(k*BS,(k+1)*BS),idx[k]*BS);u.set(o.subarray(nb*BS,L),nb*BS);let q=0x9E3779B9>>>0;for(let i=0;i<L;i++){q=(q^(q<<13))>>>0;q=(q^(q>>>17))>>>0;q=(q^(q<<5))>>>0;u[i]^=q&255;}return u;
}
async function isoNormPack(raw){
 if(typeof DecompressionStream==='undefined')throw Error('مرورگر قابلیت خواندن بسته اطلس را ندارد.');
 const u=isoNormDecode(raw),all=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
 const ml=new DataView(all.buffer,all.byteOffset,4).getUint32(0,true);
 if(ml<8||ml>all.length-4||(all.length-4-ml)%2)throw Error('سرآیند آرشیو اطلس نامعتبر است.');
 const M=JSON.parse(new TextDecoder().decode(all.subarray(4,4+ml))),rawData=all.slice(4+ml);
 if(!Array.isArray(M.st)||!Number.isInteger(M.jy0)||!M.scale)throw Error('ساختار بانک اقلیمی نامعتبر است.');
 return {M,I16:new Int16Array(rawData.buffer)};
}
async function isoNormLoad(){
 if(isoNormDb)return isoNormDb;
 if(!isoNormPromise)isoNormPromise=(async()=>{
  // Direct read of the site's existing monthly Atlas asset. It is parsed as data, not executed.
  const resp=await fetch('/assets/atlas_pack.js?v=079c38e8',{cache:'force-cache',credentials:'same-origin'});if(!resp.ok)throw Error('بسته اطلس در دسترس نیست ('+resp.status+').');
  const text=await resp.text(),match=text.match(/const\s+CLIM_PACK\s*=\s*"([A-Za-z0-9+/]+)"/);
  if(!match)throw Error('بسته معتبر اطلس پیدا نشد.');
  return isoNormPack(match[1]);
 })().catch(e=>{isoNormPromise=null;throw e;});
 isoNormDb=await isoNormPromise;return isoNormDb;
}
function isoNormStation(p,meta){
 if(p.foreign||p.approximate||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))return null;
 // Preserve physical station identities. A verified atlas ID wins only with consistent coordinates.
 const network=String(p.network||'').toLowerCase();if(/moe|وزارت|road|reference|approved|geographic|pollution/.test(network))return null;
 const canon=t=>{const v=String(t||'').toLowerCase();if(/synoptic|سینوپتیک/.test(v))return 'synoptic';if(/climatology|اقلیم/.test(v))return 'climatology';if(/raingauge|rain.?gauge|باران.?سنج/.test(v))return 'raingauge';if(/automatic|aws|خودکار/.test(v))return 'automatic';return '';};
 const kind=canon(network),valid=st=>st.lat!=null&&st.lon!=null&&Number.isFinite(+st.lat)&&Number.isFinite(+st.lon)&&(!p.province||PROV_FIX(st.ostan||'')===PROV_FIX(p.province))&&hav(p,{lat:+st.lat,lon:+st.lon})<=1&&st.vs!=='unverified'&&(!kind||!canon(st.type)||kind===canon(st.type));
 const raw=String(p.selectedId||''),id=raw.startsWith('atlas-st-')?raw.slice(9):raw,explicit=meta.st.filter(st=>String(st.id)===id);
 if(explicit.length)return explicit.length===1&&valid(explicit[0])?explicit[0]:null;
 const names=new Set([p.name,p.matchedName].filter(Boolean).map(key)),matched=meta.st.filter(st=>valid(st)&&(names.has(key(st.fa||''))||names.has(key(st.en||''))));
 if(matched.length!==1)return null;return matched[0];
}
/* Temperature archive seasons: exact complete Persian month day weights; each season gets equal weight. */
const isoTempLeapCache=new Map();
let isoTempCalendar=null;
function isoTempMonthDays(y,month){
 if(!Number.isInteger(y)||!Number.isInteger(month)||month<1||month>23)throw Error('Invalid Persian season');
 const yy=y+Math.floor((month-1)/12),m=(month-1)%12+1;
 if(m<=6)return 31;if(m<=11)return 30;
 if(isoTempLeapCache.has(yy))return isoTempLeapCache.get(yy);
 const fmt=isoTempCalendar||(isoTempCalendar=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{calendar:'persian',timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'}));
 if(fmt.resolvedOptions().calendar!=='persian')throw Error('Persian calendar unavailable');
 const parts=t=>Object.fromEntries(fmt.formatToParts(new Date(t)).filter(p=>['year','month','day'].includes(p.type)).map(p=>[p.type,+p.value]));
 const a=Date.UTC(yy+622,2,15),b=Date.UTC(yy+622,2,26);
 for(let t=a;t<b;t+=86400000){const p=parts(t);if(p.year===yy&&p.month===12&&p.day===29){const q=parts(t+86400000),z=parts(t+2*86400000);let days;
 if(q.year===yy+1&&q.month===1&&q.day===1)days=29;
 else if(q.year===yy&&q.month===12&&q.day===30&&z.year===yy+1&&z.month===1&&z.day===1)days=30;
 if(days){isoTempLeapCache.set(yy,days);return days;}throw Error('Inconsistent Persian leap month');}}
 throw Error('Persian month boundary not found');
}
function isoNormValue(st,db,par,months,base){
 const span=st?.d?.[par],scale=db.M.scale[par];if(!Array.isArray(span)||span.length<3||!span.every(Number.isInteger)||span.some(v=>v<0)||span[0]+span[2]>db.I16.length||!Number.isFinite(scale)||scale<=0)return null;
 const years=[];for(let y=base;y<base+30;y++){let total=0,weight=0,valid=true;for(const m of months){const t=(y-db.M.jy0)*12+m-1-span[1];if(t<0||t>=span[2]){valid=false;break;}const v=db.I16[span[0]+t];if(v===-32768||(par==='rh'&&(v/scale<0||v/scale>100))){valid=false;break;}if(par==='prcp')total+=v/scale;else{const days=isoTempMonthDays(y,m);total+=(v/scale)*days;weight+=days;}}if(valid)years.push(par==='prcp'?total:total/weight);}
 if(years.length<24)return null;return {normal:years.reduce((a,b)=>a+b,0)/years.length,n:years.length};
}
function isoNormApply(arr){
 if(!isoUseArchive())return arr;if(!isoNormDb)throw Error('ابتدا آرشیو اطلس را بارگذاری کنید.');
 const region=getRegion();if(region.id==='free')throw Error('نرمال اطلس تنها برای ایستگاه‌های تأییدشده ایران قابل محاسبه است.');
 const a=+$('isoNormStart').value,b=+$('isoNormEnd').value,base=+$('isoNormBase').value,par=isoType()==='temperature_anomaly'?$('isoNormTemp').value:isoType()==='humidity_anomaly'?'rh':'prcp',months=isoNormMonths(a,b);
 if(![1370,1340].includes(base)||!['prcp','tmean','tmax','tmin','rh'].includes(par))throw Error('پارامتر یا دوره مرجع نامعتبر است.');
 const core=arr.filter(p=>polyInside([p.lon,p.lat],region.poly)),scopes=coverageRegions(core),counts=scopes.map(r=>({r,total:0,matched:0})),out=[],skipped=[];
 for(const p of arr){
  const groups=counts.filter(c=>polyInside([p.lon,p.lat],c.r.poly));if(!groups.length)continue;for(const c of groups)c.total++;
  const st=isoNormStation(p,isoNormDb.M),v=isoNormValue(st,isoNormDb,par,months,base);
  if(!v||!Number.isFinite(v.normal)||(isoType()==='rain_anomaly_pct'&&v.normal<=0)){skipped.push({name:p.name,reason:!st?'شناسه یا مختصات همخوان نیست':!v?'کمبود آمار معتبر ۲۴ ساله':'نرمال صفر یا نامعتبر'});continue;}
  const d=isoType()==='rain_anomaly_pct'?100*(p.p-v.normal)/v.normal:p.p-v.normal;
  if(!Number.isFinite(d)||d<isoField().min||d>isoField().max){skipped.push({name:p.name,reason:'مقدار خارج از محدوده معتبر'});continue;}
  for(const c of groups)c.matched++;out.push({...p,p:d,actual:p.p,normal:v.normal,normalYears:v.n,atlasId:st.id});
 }
 const bad=counts.filter(c=>c.total===0||c.matched/c.total<.8),stats=counts.map(c=>c.r.name+': '+c.matched+'/'+c.total).join(' | ');
 const label=ISO_NORM_MONTHS[a-1]+' تا '+ISO_NORM_MONTHS[b-1]+'؛ مرجع '+base+'–'+(base+29);
 $('isoNormStatus').textContent='پوشش نرمال اطلس: '+stats+'؛ '+label+(skipped.length?'؛ فاقد نرمال ('+skipped.length+'): '+skipped.slice(0,12).map(x=>x.name+' — '+x.reason).join('، ')+(skipped.length>12?' و موارد دیگر':''):'');
 if(bad.length)throw Error('پوشش نرمال اطلس در این استان‌ها کمتر از ۸۰٪ است: '+bad.map(c=>c.r.name+' ('+c.matched+'/'+c.total+')').join('، '));
 isoNormInfo=label+' | '+stats;return out;
}

return {load:isoNormLoad,apply:isoNormApply,months:ISO_NORM_MONTHS,get info(){return isoNormInfo},reset(){isoNormInfo='';}};}
// Exact source-report identities, based on the supplied official Fars list and station IDs in the bank.
const EXTRA_FARS=[["اقلیم شناسی اوز","اوز","excel-st-1568","اقلیم شناسی اوز",false,null,false,false],["اوز","اوز","atlas-st-GEVAZ","باران سنجی اوز",false,[27.7666667,54.0],true,false],["اقلیم شناسی گراش","گراش","excel-st-1570","اقلیم شناسی گراش",false,null,false,false],["گراش","گراش","excel-st-1601","باران سنجی گراش",false,null,true,false],["اقلیم شناسی جویم","جویم","excel-st-1590","اقلیم شناسی جویم",false,null,false,false],["جویم","جویم",null,"جویم",false,[28.1833333,53.8666667],true,false],["اقلیم شناسی خسروشیرین","آباده","excel-st-1591","اقلیم شناسی خسروشیرین",false,null,false,false],["خسروشیرین","آباده","atlas-st-NKHOSROSHIRIN","خسروشیرین",false,[30.898,52.003],true,false],["اقلیم شناسی خشت","کازرون","excel-st-1576","اقلیم شناسی خشت",false,null,false,false],["خشت","کازرون","excel-st-1669","باران سنجی خشت",false,null,true,false],["اقلیم شناسی کوهچنار","کوهچنار","excel-st-1575","اقلیم شناسی کوهچنار",false,null,false,false],["قائمیه","کوهچنار","excel-st-1656","باران سنجی قائمیه",false,null,false,false],["حاجی آباد","مهر","excel-st-1609","حاجی اباد مهر",false,null,false,false],["محمد آباد","مرودشت","excel-st-1706","محمدآباد مرودشت",false,null,false,false],["محمد آباد","استهبان","excel-st-1726","محمداباد خیر استهبان",false,null,false,false],["میشان","ممسنی","excel-st-1654","میشان",false,null,false,false],["دلی مورزیان","ممسنی",null,"دلی مورزیان",false,[30.301276,51.720315],false,true],["دلی مرزیان","ممسنی",null,"دلی مورزیان",false,[30.301276,51.720315],false,true],["میمند","فیروزآباد",null,"میمند",false,[28.8666667,52.7666667],true,false],["امامزاده شهید","فراشبند",null,"امامزاده شهید",false,[28.5975,52.2258333],false,false],["کارزین","قیر و کارزین",null,"کارزین",false,[28.409,53.109],false,false],["جنت شهر","داراب",null,"جنت شهر",false,[28.6527778,54.6805556],false,false],["چهارقلات","ارسنجان","atlas-st-FN011","چهارقلات",false,[29.8113889,53.4947222],false,false],["شول بزی","مرودشت","excel-st-1638","شول بزی کامفیروز",false,null,false,false],["چهار طاق پشتکوه","رستم","excel-st-1632","چهارطاق- پشتکوه رستم",false,null,false,false],["دریس","کازرون","excel-st-1664","دریس شاپور",false,null,false,false],["خرم مکان","مرودشت","excel-st-1637","خرم مکان- کامفیروز جنوبی",false,null,false,false],["انارستان","کازرون","excel-st-1663","انارستان شاپور",false,null,false,false],["نرگس زار","کازرون","excel-st-1671","نرگس زار فامور",false,null,false,false],["میان جنگل","فسا","excel-st-1730","میان جنگل - بیدک",false,null,false,false],["لپویی","زرقان","excel-st-1659","لپوئی",false,null,false,false],["سیمکان","بوانات","excel-st-1692","سیمکان بوانات",false,null,false,false],["جهاد کشاورزی فسا","فسا","excel-st-1744","اداره کشاورزی فسا",false,null,false,false],["کوشکک","بختگان","excel-st-1713","کوشکک نی ریز",false,null,false,false],["باغشاد","استهبان","excel-st-1741","باغشاد ایج",false,null,false,false],["انجیرک","استهبان","excel-st-1742","انجیرک ایج",false,null,false,false],["حاج طاهره","زرین دشت","excel-st-1778","حاجی طاهره",false,null,false,false],["قاسم آباد","بختگان","excel-st-1719","قاسم اباد تنگ حنا",false,null,false,false],["جهاد کشاورزی لار","لارستان","excel-st-1602","جهاد کشاورزی لارستان",false,null,false,false],["خبریز","ارسنجان","atlas-st-FN009","خبریز",false,[29.7783333333333,53.2455555555556],false,false],["کتک","ارسنجان","atlas-st-FN010","کتک",false,[29.741,53.31],false,false],["احمدآباد","اقلید","atlas-st-FN022","احمداباد",false,[30.3888888888889,52.6833333333333],false,false],["چاتیز","جهرم","atlas-st-FN044","چاتیز",false,[28.3897222222222,53.8497222222222],false,false],["بانوج","داراب","atlas-st-FN060","بانوج",false,[28.6544444444444,54.5266666666667],false,false],["نوایگان","داراب","atlas-st-FN067","نوایگان",false,[28.6272222222222,54.8933333333333],false,false],["طالب بیگی","سروستان","atlas-st-FN093","طالب بیگی",false,[29.2141666666667,53.1330555555556],false,false],["دشت وحدت","فیروزآباد","atlas-st-FN106","دشت وحدت",false,[29.1681,52.406],false,false],["نجف آباد","فیروزآباد","atlas-st-FN107","نجف اباد",false,[28.8167,52.4356],false,false],["دادنجان","فیروزآباد","atlas-st-FN110","دادنجان",false,[29.1141666666667,52.23],false,false],["پرزیتون","فیروزآباد","atlas-st-FN111","پرزیتون",false,[28.8583,52.8497],false,false],["موک","فیروزآباد","atlas-st-FN112","موک",false,[29.1019,52.6478],false,false],["خانیمن","مرودشت","atlas-st-FN140","خانیمن",false,[30.3533333333333,52.2411111111111],false,false],["بنی یکه","مرودشت","atlas-st-FN142","بنی یکه",false,[30.0925,52.7047222222222],false,false],["قنات انجیره","رستم","atlas-st-FN161","قنات انجیره",false,[30.3416666666667,51.5141666666667],false,false],["باچون","فراشبند","atlas-st-GBACHOON","باچون",false,[28.916666666666668,52.266666666666666],false,false],["خانیک","فراشبند","atlas-st-GKHANIYEK","خانیک",false,[29.066666666666666,52.03333333333333],false,false],["کوهنجان","سروستان","atlas-st-GKOOHANJAN","کوهنجان",false,[29.2,52.983333333333334],false,false],["سیوند","مرودشت","atlas-st-GSIVAND","سیوند",false,[30.083333333333332,52.93333333333333],false,false],["رودبال","فیروزآباد","atlas-st-NROUDBAL_287_526","رودبال",false,[28.72,52.621],false,false]];
function reportRule(r,key,prov,county){
 if(prov(r.province||r.reportProvince||'')!==prov('فارس') )return null;
 const list=[
 ['اقلیم شناسی دژگاه دهرم','فراشبند','reviewed-registry-FB007','اقلیم شناسی دژگاه دهرم',false,[28.1436111,52.26777],false,false,'climatology'],
 ['اقلیم شناسی دهرم','فراشبند','reviewed-registry-FB007','اقلیم شناسی دژگاه دهرم',false,[28.1436111,52.26777],false,false,'climatology'],
 ['سپیدان','سپیدان','excel-st-1816','سپیدان (سینوپتیک تکمیلی)'],
 ['فراشبند','فراشبند','excel-st-1806','فراشبند (سینوپتیک اصلی)'],
 ['مشکان','خرمبید','excel-st-1688','مشکان خرمبید'],
 ['مشکان','نی ریز','excel-st-1721','مشکان نی ریز'],
 ['مزایجان','بوانات','excel-st-1696','مزایجان بوانات'],
 ['مزایجان','زرین دشت','excel-st-1787','مزایجان زرین دشت'],
 ['سروستان','بوانات','excel-st-1694','سروستان'],
 ['سروستان','سروستان','excel-st-1824','سروستان (سینوپتیک تکمیلی)'],
 ['کربنات سدیم کاوه','فیروزآباد','excel-st-1578','فیروزاباد(کربنات سدیم کاوه)',true],
 ['کربنات سدیم','فیروزآباد','excel-st-1578','فیروزاباد(کربنات سدیم کاوه)',true]
 ];
 list.push(...EXTRA_FARS);
 const n=key(r.name),c=county(r.county||'');
 const hit=list.find(x=>{const k=key(x[0]),gauge=!!x[6]&&key('باران سنجی '+x[0])===n; if((k!==n&&!gauge)||((c!==county(x[1]))&&!((x[4]||x[7])&&!c)))return false;
 if(x[6]&&!gauge&&!r.pairedGauge)return false;
 return true});
 return hit?{id:hit[2],lookup:hit[3],reportCounty:hit[1],sourceCountyException:!!hit[4],coords:hit[5]||null,network:hit[8]||'raingauge'}:null;
}
function reportCandidate(q,c,agency){
 if(!q||!c)return false;
 if(q.id&&q.id!==c.id)return false;
 if(!q.coords)return !!q.id;
 return c.type===(q.network||'raingauge')&&agency!=='moe'&&Math.abs(Number(c.lat)-q.coords[0])<0.000001&&Math.abs(Number(c.lon)-q.coords[1])<0.000001;
}
const extraPairs={'اوز':['excel-st-1568','atlas-st-GEVAZ'],'گراش':['excel-st-1570','excel-st-1601'],'خسروشیرین':['excel-st-1591','atlas-st-NKHOSROSHIRIN'],'خشت':['excel-st-1576','excel-st-1669'],'کوهچنار':['excel-st-1575','excel-st-1656']};
function pairedGauge(r,data,key,county){const p=key(r.province||r.reportProvince||''); if(p!==key('فارس'))return false;
 return data.some(o=>o!==r&&key(o.province||o.reportProvince||'')===p&&county(o.county||'')===county(r.county||'')&&['اقلیم شناسی ','اقلیم شناسی خودکار ','کشاورزی اهداف خاص ','کشاورزی با اهداف خاص '].some(prefix=>key(o.name)===key(prefix+r.name)));
}
window.MSIsoAtlasArchive=Object.freeze({fields:ISO_FIELDS,create,reportRule,reportCandidate,extraPairs,pairedGauge});
})();