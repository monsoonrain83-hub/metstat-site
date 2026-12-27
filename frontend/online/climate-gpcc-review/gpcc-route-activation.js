/* Root route activation candidate; exact GP reader functions; no state mutations. */
(function(){
 'use strict';
 const path='/climate-analytics/gpcc';
 const active=()=>location.pathname.replace(/\/+$/,'')===path&&!location.hash&&typeof DR!=='undefined'&&DR.tab==='gp';
 let module, busy=false;
 const txt=(fa,en)=>typeof drT==='function'?drT(fa,en):en;
 const download=(blob,name)=>{let u=URL.createObjectURL(blob);let a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 function refresh(){
  const main=document.getElementById('drMain'),info=main?.querySelector('#gpInfo'),old=main?.querySelector('#msGPCCNativeExport');
  if(!active()||!info){old?.remove();return;}
  if(old)return;
  const root=document.createElement('section');root.id='msGPCCNativeExport';root.className='panel';
  const title=document.createElement('h3');title.textContent=txt('خروجی شبکهٔ اصلی GPCC (ماه یا سال کامل)','GPCC native grid export (month or complete year)');
  const hint=document.createElement('p');hint.className='hint';hint.textContent=txt('فقط محصول بارش؛ برش مستطیلی مراکز سلول، بدون اصلاح ارتفاعی یا درون‌یابی اضافه. کل ایران یعنی مستطیل آرشیو، نه مرز کشور.','Precipitation only; native cell-centre rectangle, no elevation correction or additional interpolation. All Iran means archive rectangle, not national boundary.');
  const attribution=document.createElement('p');attribution.className='hint';attribution.append(txt('منبع: مرکز جهانی اقلیم‌شناسی بارش / سازمان هواشناسی آلمان (GPCC / DWD)، Rustemeier و همکاران (2025). تغییرات MetStat: برش شبکه، گرد کردن به ۰٫۱ میلی‌متر و جمع سالانه فقط برای سال کامل. داده‌های ایستگاهی بازنشر نمی‌شوند. ','Source: GPCC / Deutscher Wetterdienst (DWD), Rustemeier et al. (2025). Modified by MetStat: grid subset, rounded to 0.1 mm and complete calendar-year sums. No station data are redistributed. '));const cite=document.createElement('a');cite.href='https://doi.org/10.5676/DWD_GPCC/MONTHLY_V2025_025';cite.textContent='DOI: 10.5676/DWD_GPCC/MONTHLY_V2025_025';cite.rel='noopener noreferrer';cite.target='_blank';attribution.append(cite);const sel=document.createElement('select');sel.setAttribute('aria-label','Palette');for(const [id,name] of [['native','MetStat'],['weatherbell','WeatherBell'],['weather_us','Weather.US']]){let o=new Option(name,id);sel.add(o);}
  const width=document.createElement('select');width.setAttribute('aria-label','PNG size');for(const n of [900,1800,3000,6000]){width.add(new Option(n===6000?'6000 px (RAM 8 GB+)':n+' px',String(n)));}width.value='1800';
  const status=document.createElement('p');status.setAttribute('role','status');status.className='hint';
  const buttons=['CSV','NetCDF','PNG','Preview'].map(q=>{const x=document.createElement('button');x.className='btn';x.type='button';x.textContent=q;x.onclick=()=>run(q);return x;});
  const fig=document.createElement('div');root.append(title,hint,attribution,sel,width,...buttons,status,fig);info.after(root);
  async function run(format){
   if(busy||!active())return;busy=true;buttons.forEach(x=>x.disabled=true);
   try{
    const q=id=>main.querySelector('#'+id)?.value,per=q('gpPer'),year=Number(q('gpYr')),month=per==='year'?0:/^m(?:[1-9]|1[0-2])$/.test(per)?Number(per.slice(1)):NaN,area=q('gpArea');
    if(q('gpMode')!=='map'||q('gpMT')!=='val'||!Number.isInteger(month)||q('gpMeth')!=='grid'||q('gpElev')!=='none')throw Error(txt('محصول بارش، ماه یا سال، شبکهٔ اصلی و بدون اصلاح ارتفاعی را انتخاب کنید.','Select precipitation, month or year, GPCC grid and no elevation correction.'));
    let box=area==='all'?null:area==='xy'?['gpBx0','gpBx1','gpBy0','gpBy1'].map(x=>Number(q(x))):GP_AREAS.find(r=>r[0]===area)?.[3];
    if(area!=='all'&&!box)throw Error('Unknown rectangle');
    status.textContent=txt('در حال بررسی آرشیو…','Verifying archive…');
    module??=import('/online/climate-gpcc-review/gpcc-native-export.mjs');
    const mod=await module,G=await gpLoad(),grid=await mod.native(G,{year,month,box});
    if(!active()||!root.isConnected)return;
    const name='gpcc-v2025-native-'+year+'-'+(month||'annual');
    if(format==='CSV')download(mod.csv(grid),name+'.csv');
    else if(format==='NetCDF')download(new Blob([mod.netcdf(grid)],{type:'application/x-netcdf'}),name+'.nc');
    else if(format==='PNG'){const blob=await mod.png(grid,Number(width.value),sel.value);if(active()&&root.isConnected)download(blob,name+'.png');}
    else {const c=document.createElement('canvas');c.width=900;c.height=700;c.style.maxWidth='100%';mod.render(c,grid,sel.value);fig.replaceChildren(c);}
    status.textContent=grid.metadata.coverage;
   }catch(e){status.textContent='⚠ '+e.message;}
   finally{busy=false;buttons.forEach(x=>x.disabled=false);}
  }
 }
 const start=()=>{let main=document.getElementById('drMain');if(!main)return;new MutationObserver(refresh).observe(main,{childList:true,subtree:true});window.addEventListener('popstate',refresh);window.addEventListener('metstat:route-restored',refresh);refresh();};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

