/* Root route activation candidate; exact GP reader functions; no state mutations. */
(function(){
 'use strict';
 const path='/climate-analytics/gpcc';
 const active=()=>location.pathname.replace(/\/+$/,'')===path&&!location.hash&&typeof DR!=='undefined'&&DR.tab==='gp';
 let module, busy=false, selectedProvince='', layoutState=null, guideAnchor=null, styleReady=false, styleLoading=false;
 const txt=(fa,en)=>typeof drT==='function'?drT(fa,en):en;
 const download=(blob,name)=>{let u=URL.createObjectURL(blob);let a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 function ensureStyles(){
  if(styleReady||styleLoading)return;
  styleLoading=true;
  const link=document.createElement('link');link.rel='stylesheet';link.href='/online/climate-gpcc-layout-r2/gpcc-layout.css';
  link.integrity='sha256-H7WIiwsDNLDA0Z1284Xt/HZd4jHBHNFCm6UDuutVdts=';link.crossOrigin='anonymous';
  link.onload=()=>{styleReady=true;refresh();};
  link.onerror=()=>{styleLoading=false;link.remove();console.warn('GPCC route layout CSS unavailable');};
  document.head.append(link);
 }
 function guideOn(){
  const guide=document.getElementById('ms-climate-guide-gpcc'), app=document.getElementById('drApp');
  if(!guide||!app||guide.nextElementSibling===app)return;
  if(!guideAnchor){guideAnchor=document.createComment('GPCC guide original location');guide.before(guideAnchor);}
  app.before(guide);
 }
 function guideOff(){
  const guide=document.getElementById('ms-climate-guide-gpcc');
  if(guide&&guideAnchor?.isConnected){guideAnchor.replaceWith(guide);}
  guideAnchor=null;
 }
 function releaseLayout(main){
  if(layoutState?.output?.isConnected){
   const {panel,hints,info,status,cards,output}=layoutState;
   panel.append(...hints,info);main.append(status,cards);output.remove();
  }
  layoutState=null;main?.classList.remove('ms-gpcc-layout');guideOff();
 }
 function placeLayout(main,root,info,fig,contentHints,attribution){
  const panel=main.querySelector(':scope > .dwPanel'), status=main.querySelector(':scope > #drStatus'), cards=main.querySelector(':scope > #drCards');
  if(!panel||!status||!cards)return false;
  const hints=[...panel.querySelectorAll(':scope > p.hint')], output=document.createElement('div');output.id='msGPCCOutput';
  const mapCard=document.createElement('section');mapCard.id='msGPCCMapCard';mapCard.className='panel';
  const source=document.createElement('footer');source.id='msGPCCSource';source.append(info,attribution);
  mapCard.append(status,cards,fig,source);
  const notes=document.createElement('details');notes.id='msGPCCNotes';notes.className='panel';
  const summary=document.createElement('summary');summary.textContent=txt('راهنمای تکمیلی و محدودیت‌های خروجی','Additional guidance and export limits');notes.append(summary,...contentHints,...hints);
  output.append(root,mapCard,notes);main.append(output);main.classList.add('ms-gpcc-layout');
  layoutState={panel,hints,info,status,cards,output};guideOn();return true;
 }
 function refresh(){
  const main=document.getElementById('drMain'),info=main?.querySelector('#gpInfo'),old=main?.querySelector('#msGPCCNativeExport');
  if(!active()||!info){releaseLayout(main);old?.remove();main?.querySelector('#msGPCCProvinceLabel')?.remove();main?.querySelector('#msGPCCGeoControls')?.remove();return;}
  if(!styleReady){ensureStyles();return;}
  if(old){guideOn();return;}
  const root=document.createElement('section');root.id='msGPCCNativeExport';root.className='panel';
  const title=document.createElement('h3');title.textContent=txt('خروجی شبکهٔ اصلی GPCC (ماه یا سال کامل)','GPCC native grid export (month or complete year)');
  const hint=document.createElement('p');hint.className='hint';hint.textContent=txt('فقط محصول بارش؛ برش مستطیلی مراکز سلول، بدون اصلاح ارتفاعی یا درون‌یابی اضافه. کل ایران یعنی مستطیل آرشیو، نه مرز کشور.','Precipitation only; native cell-centre rectangle, no elevation correction or additional interpolation. All Iran means archive rectangle, not national boundary.');
  const provinceHint=document.createElement('p');provinceHint.className='hint';provinceHint.textContent=txt('استان: فقط مراکز سلول‌های داخل مرز استانی مت‌استت انتخاب می‌شوند؛ این خروجی میانگین مساحتی نیست. حالت مستطیل قبلی همچنان پیش‌فرض است.','Province: selects native cell centres within MetStat province geometry; not area-weighted statistics. Existing rectangle remains the default.');
  const controls=document.createElement('div');controls.id='msGPCCQuickControls';
  const provinceLabel=document.createElement('label');provinceLabel.id='msGPCCProvinceLabel';provinceLabel.append(txt('محدوده خروجی شبکه اصلی (فقط صادرات)','Native grid export area (export only)'));
  const provinceSelect=document.createElement('select');provinceSelect.id='msGPCCProvince';
  provinceSelect.add(new Option(txt('مستطیل انتخابی نقشه (بدون ماسک استان)','Selected map rectangle (no province mask)'), ''));
  const provinces=window.CQC_LAYERS?.ostan;
  if(Array.isArray(provinces)&&provinces.length===31){for(const f of [...provinces].sort((a,b)=>txt(a.p.name,a.p.en).localeCompare(txt(b.p.name,b.p.en))))provinceSelect.add(new Option(txt(f.p.name,f.p.en),f.p.name));}
  else{provinceHint.textContent+=' '+txt('مرز استانی آماده نیست.','Province boundary unavailable.');}
  provinceSelect.value=selectedProvince;
  provinceSelect.onchange=()=>{selectedProvince=provinceSelect.value;fig.replaceChildren();status.textContent='';};
  provinceLabel.append(provinceSelect);const nativeCtl=main.querySelector('.dwPanel > .dwCtl');if(!nativeCtl)return;nativeCtl.insertBefore(provinceLabel,nativeCtl.querySelector('#gpGo'));
  const attribution=document.createElement('p');attribution.className='hint';attribution.append(txt('منبع: مرکز جهانی اقلیم‌شناسی بارش / سازمان هواشناسی آلمان (GPCC / DWD)، Rustemeier و همکاران (2025). تغییرات MetStat: برش شبکه، گرد کردن به ۰٫۱ میلی‌متر و جمع سالانه فقط برای سال کامل. داده‌های ایستگاهی بازنشر نمی‌شوند. ','Source: GPCC / Deutscher Wetterdienst (DWD), Rustemeier et al. (2025). Modified by MetStat: grid subset, rounded to 0.1 mm and complete calendar-year sums. No station data are redistributed. '));const cite=document.createElement('a');cite.href='https://doi.org/10.5676/DWD_GPCC/MONTHLY_V2025_025';cite.textContent='DOI: 10.5676/DWD_GPCC/MONTHLY_V2025_025';cite.rel='noopener noreferrer';cite.target='_blank';attribution.append(cite);const sel=document.createElement('select');sel.setAttribute('aria-label','Palette');for(const [id,name] of [['native','MetStat'],['weatherbell','WeatherBell'],['weather_us','Weather.US']]){let o=new Option(name,id);sel.add(o);}
  const width=document.createElement('select');width.setAttribute('aria-label','PNG size');for(const n of [900,1800,3000,6000]){width.add(new Option(n===6000?'6000 px (RAM 8 GB+)':n+' px',String(n)));}width.value='1800';
  const status=document.createElement('p');status.setAttribute('role','status');status.className='hint';
  const buttons=['CSV','NetCDF','PNG','Preview'].map(q=>{const x=document.createElement('button');x.className='btn';x.type='button';x.textContent=q;x.onclick=()=>run(q);return x;});
  const fig=document.createElement('div');fig.id='msGPCCPreview';controls.append(sel,width,...buttons);root.append(title,controls,status);if(!placeLayout(main,root,info,fig,[hint,provinceHint],attribution)){provinceLabel.remove();return;}
  let overlayCtl=null;const overlayMount=import('/online/climate-gpcc-layout-r2/gpcc-route-overlays-main-review-123af6342557a7d5.js').then(({mountGPCCOverlays})=>{if(active()&&root.isConnected)overlayCtl=mountGPCCOverlays(nativeCtl.parentElement,{txt,onChange:()=>{if(fig.childNodes.length){fig.replaceChildren();if(!busy)run('Preview');}}});}).catch(()=>{console.warn('GPCC optional map layer controls unavailable');});
  window.MS_GPCC_SHARED_MAIN=async show=>{if(!active()||!root.isConnected)return null;await overlayMount;if(!active()||!root.isConnected)return null;return overlayCtl?overlayCtl.prepareMain(show):null;};
  async function run(format){
   if(busy||!active())return;busy=true;buttons.forEach(x=>x.disabled=true);provinceSelect.disabled=true;
   try{
    const q=id=>main.querySelector('#'+id)?.value,per=q('gpPer'),year=Number(q('gpYr')),month=per==='year'?0:/^m(?:[1-9]|1[0-2])$/.test(per)?Number(per.slice(1)):NaN,area=q('gpArea');
    if(q('gpMode')!=='map'||q('gpMT')!=='val'||!Number.isInteger(month)||q('gpMeth')!=='grid'||q('gpElev')!=='none')throw Error(txt('محصول بارش، ماه یا سال، شبکهٔ اصلی و بدون اصلاح ارتفاعی را انتخاب کنید.','Select precipitation, month or year, GPCC grid and no elevation correction.'));
    const province=provinceSelect.value;let box=province?null:area==='all'?null:area==='xy'?['gpBx0','gpBx1','gpBy0','gpBy1'].map(x=>Number(q(x))):GP_AREAS.find(r=>r[0]===area)?.[3];
    if(!province&&area!=='all'&&!box)throw Error('Unknown rectangle');
    status.textContent=txt('در حال بررسی آرشیو…','Verifying archive…');
    module??=import('/online/climate-gpcc-layout-r2/gpcc-native-overlays-43f53e74243100da.mjs');
    const mod=await module,G=await gpLoad(),grid=await mod.native(G,{year,month,box,province:province||undefined,provinces});
    if(!active()||!root.isConnected)return;
    let overlay=null,rev=null;if(format==='PNG'||format==='Preview'){await overlayMount;if(overlayCtl){rev=overlayCtl.revision;overlay=await overlayCtl.prepare(overlayCtl.snapshot(),grid.province);}if(!active()||!root.isConnected||rev!==null&&overlayCtl.revision!==rev)return;}
    const name='gpcc-v2025-native-'+year+'-'+(month||'annual')+(grid.province?'-'+grid.province.en.toLowerCase().replace(/[^a-z0-9]+/g,'-'):'');
    if(format==='CSV')download(mod.csv(grid),name+'.csv');
    else if(format==='NetCDF')download(new Blob([mod.netcdf(grid)],{type:'application/x-netcdf'}),name+'.nc');
    else if(format==='PNG'){const blob=await mod.png(grid,Number(width.value),sel.value,overlay);if(active()&&root.isConnected&&(rev===null||overlayCtl.revision===rev))download(blob,name+'.png');}
    else {const c=document.createElement('canvas');c.width=900;c.height=700;c.style.maxWidth='100%';mod.render(c,grid,sel.value,overlay);fig.replaceChildren(c);}
    status.textContent=grid.metadata.coverage;
   }catch(e){status.textContent='⚠ '+e.message;}
   finally{busy=false;buttons.forEach(x=>x.disabled=false);provinceSelect.disabled=false;}
  }
 }
 const start=()=>{let main=document.getElementById('drMain');if(!main)return;new MutationObserver(refresh).observe(main,{childList:true,subtree:true});window.addEventListener('popstate',refresh);window.addEventListener('metstat:route-restored',refresh);refresh();};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

