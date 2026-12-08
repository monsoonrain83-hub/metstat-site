(function(root){
'use strict';
const rad=Math.PI/180;
function support(point,stations){
 if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lon)||Math.abs(point.lat)>90||Math.abs(point.lon)>180)return null;
 const near=[], seen=new Set();
 for(const s of stations||[]){
  if(!s||!Number.isFinite(s.lat)||!Number.isFinite(s.lon)||Math.abs(s.lat)>90||Math.abs(s.lon)>180)continue;
  const key=s.lat+','+s.lon;if(seen.has(key))continue;seen.add(key);
  const d=(s.lon-point.lon)*rad,a=point.lat*rad,b=s.lat*rad;
  const h=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin(d/2)**2;
  const km=12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
  const bearing=(Math.atan2(Math.sin(d)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d))/rad+360)%360;
  near.push({km,bearing});
 }
 near.sort((a,b)=>a.km-b.km);
 const closest=near.slice(0,4);
 const dirs=near.filter(s=>s.km>=0.05).slice(0,4).map(s=>s.bearing).sort((a,b)=>a-b);
 const gap=dirs.length>=3?Math.max(...dirs.map((a,i)=>(dirs[i+1]??dirs[0]+360)-a)):null;
 return closest.length?{distances:closest.map(s=>s.km),gap}:null;
}
if(typeof module==='object'&&module.exports){module.exports=support;return;}
function init(){
 const anchor=document.getElementById('analysisText'),status=document.getElementById('gridStatus');
 const engine=root.MetStatIsohyetV28;
 if(!anchor||!status||typeof engine?.getState!=='function'||document.getElementById('metstatStationSupport'))return;
 const section=document.createElement('details');section.id='metstatStationSupport';section.hidden=true;section.dir='rtl';
 const summary=document.createElement('summary');summary.textContent='پشتیبانی ایستگاهی برای یک نقطه';section.append(summary);
 const form=document.createElement('form'); const number=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:1});
 const fields=['عرض جغرافیایی','طول جغرافیایی'].map((label,i)=>{
  const l=document.createElement('label'),f=document.createElement('input');l.textContent=label+' (درجه) ';f.type='number';f.step='any';f.required=true;f.min=i?-180:-90;f.max=i?180:90;f.inputMode='decimal';l.append(f);form.append(l);return f;
 });
 const button=document.createElement('button');button.textContent='سنجش پشتیبانی';form.append(button);section.append(form);
 const out=document.createElement('p');out.setAttribute('role','status');section.append(out);
 const note=document.createElement('small');note.textContent='این سنجه توصیف پراکندگی ایستگاه‌هاست، نه برآورد خطای بارش. روی نقشه و خروجی اثری ندارد.';section.append(note);
 anchor.after(section);
 let previous=null;
 const refresh=()=>{const r=engine.getState().result;if(previous!==r){out.textContent='';previous=r;}section.hidden=!(r?.pts?.length);};
 new MutationObserver(refresh).observe(status,{childList:true,subtree:true,characterData:true});refresh();
 form.addEventListener('submit',(e)=>{e.preventDefault();const r=engine.getState().result;
 if(!r?.pts?.length){refresh();return;}
 const lat=fields[0].valueAsNumber,lon=fields[1].valueAsNumber;
 if(!engine.polyInside([lon,lat],r.mask)){out.textContent='نقطه بیرون از محدودهٔ تحلیل این نقشه است.';return;}
 const m=support({lat,lon},r.pts);if(!m){out.textContent='ایستگاه قابل استفاده‌ای پیدا نشد.';return;}
 const gaps=m.gap===null?'ایستگاه کافی برای سنجش جهت‌ها نیست.':('بزرگ‌ترین شکاف جهت‌ها: '+number.format(m.gap)+' درجه'+(m.gap>180?'؛ پراکندگی یک‌طرفه است.':'.'));
 out.textContent='فاصلهٔ نزدیک‌ترین ایستگاه‌ها: '+m.distances.map(x=>number.format(x)).join('، ')+' کیلومتر. '+gaps+(m.distances[0]>r.support?' نقطه بیرون از شعاع پشتیبانی نقشه است.':'');
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window==='undefined'?globalThis:window);
