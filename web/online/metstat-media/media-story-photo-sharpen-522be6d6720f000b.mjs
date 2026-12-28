/* SPDX-License-Identifier: GPL-3.0-or-later */
import {toneLut,grid,flashCandidates,skyEvidence} from './metstat-core.mjs';
const $=id=>document.getElementById(id),ctrl=$('controls'),preview=$('preview'),result=$('results'),status=$('status');
const mode=new URLSearchParams(location.search).get('mode')||'photo';
const titles={photo:'ویرایشگر عکس',video:'ویرایشگر ویدئو',phenomena:'تحلیل شواهد تصویری پدیده‌های هواشناسی',lightning:'تشخیص نامزدهای فلاش رعدوبرق'};
$('title').textContent=titles[mode]||'ابزار ناشناخته';
const el=(tag,txt,parent=ctrl)=>{const x=document.createElement(tag);if(txt)x.textContent=txt;parent.append(x);return x};
const say=t=>status.textContent=t;
const btn=(text,fn,parent=ctrl)=>{const b=el('button',text,parent);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){say(e.message||'خطا در پردازش')}};return b};
const field=(name,type,val,min,max,step)=>{const l=el('label',name);const x=el('input','',l);x.type=type;if(val!==undefined)x.value=val;if(min!==undefined)x.min=min;if(max!==undefined)x.max=max;if(step!==undefined)x.step=step;return x};
let url='',generation=0,busy=false,recorder=null;
const choose=(accept,limit)=>{const f=field('فایل ورودی','file');f.accept=accept;return [f,()=>{const file=f.files[0];if(!file||!accept.split(',').includes(file.type)||file.size>limit)throw Error('نوع یا حجم فایل پشتیبانی نمی‌شود.');return file}]};
const setURL=f=>{if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);return url};
const save=(blob,name)=>{if(!blob)throw Error('خروجی ایجاد نشد');const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000)};
const png=canvas=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('ساخت PNG ناموفق بود')),'image/png'));
const wait=(target,event,action,ms=12000)=>new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);target.removeEventListener(event,ok);target.removeEventListener('error',bad)};const ok=()=>{clean();resolve()};const bad=()=>{clean();reject(Error('خواندن یا پردازش رسانه ناموفق بود'))};target.addEventListener(event,ok,{once:true});target.addEventListener('error',bad,{once:true});timer=setTimeout(bad,ms);try{action()}catch(e){clean();reject(e)}});
const scaled=(w,h,max)=>{const r=Math.min(1,max/Math.max(w,h));return [Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r))]};
const canvas=el('canvas','',preview),ctx=canvas.getContext('2d',{willReadFrequently:true});canvas.hidden=true;
function draw(source,w,h,max=2048){[canvas.width,canvas.height]=scaled(w,h,max);ctx.drawImage(source,0,0,canvas.width,canvas.height);canvas.hidden=false}
async function bitmap(file){const b=await createImageBitmap(file);if(b.width*b.height>32e6){b.close();throw Error('ابعاد عکس بیش از ۳۲ مگاپیکسل است')}return b}
function sky(){const x=skyEvidence(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);result.textContent=`پوشش تقریبی ابر: ${x.cover===null?'نامعتبر':(100*x.cover).toFixed(1)+'٪'}\nاوکتا: ${x.oktas??'نامعتبر'}\nپیکسل اشباع: ${x.clipped}٪ · تاریک: ${x.dark}٪ · سوگیری قرمز: ${x.warm}٪\nکنترل کیفیت: ${x.flags.join('، ')||'بدون هشدار ساده RGB'}\nروش RGB فقط برای تصویر عمدتاً آسمان در نور روز است؛ تشخیص جنس ابر یا پدیده قطعی نیست.`;return x}
function buildCssFilter(adj, effect, intensity) {
  const b = 1 + adj.brightness / 100 + adj.exposure / 160;
  const c = Math.max(0.1, 1 + adj.contrast / 100 + adj.dehaze / 220);
  const s = Math.max(0, 1 + (adj.saturation + adj.vibrance * 0.5) / 100);
  const hue = adj.temperature * 0.45 + adj.tint * 0.25;
  const blurPx = adj.blur + (effect === 'gaussian-blur' ? (intensity / 100) * 14 : 0);
  const parts = [
    `brightness(${Math.max(0.1, b).toFixed(2)})`,
    `contrast(${c.toFixed(2)})`,
    `saturate(${s.toFixed(2)})`,
  ];
  if (Math.abs(hue) > 0.5) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  if (blurPx > 0.2) parts.push(`blur(${blurPx.toFixed(1)}px)`);
  return parts.join(' ');
}

/** Calibrated scientific rasters keep their original palette in preview and export. */
function rasterStyle(
  verifiedCalibration,
  scientificGuard,
  beforeAfter,
  effect
) {
  const protectedPalette = verifiedCalibration || scientificGuard;
  return {
    applyFilter: !protectedPalette && !beforeAfter,
    drawVignette: !protectedPalette && !beforeAfter && effect === 'vignette',
  };
}

// Local, display-resolution detail enhancement for explicitly ordinary photos only.
// A bounded 4-neighbour high-pass preserves alpha and skips the edge/transparent halo.
function sharpenOrdinaryRGBA(d,w,h,strength){
  if(strength===0||w<3||h<3)return;
  const step=w*4,gain=.8*strength/100;
  const rows=[new Uint8ClampedArray(step),new Uint8ClampedArray(step),new Uint8ClampedArray(step)];
  for(let i=0;i<3;i++)rows[i].set(d.subarray(i*step,(i+1)*step));
  for(let y=1;y<h-1;y++){
    const [top,mid,bot]=rows;
    for(let x=1;x<w-1;x++){
      const i=x*4;
      if(mid[i+3]!==255||mid[i-1]!==255||mid[i+7]!==255||top[i+3]!==255||bot[i+3]!==255)continue;
      for(let c=0;c<3;c++){
        const j=i+c,v=mid[j],avg=(mid[j-4]+mid[j+4]+top[j]+bot[j])/4;
        d[y*step+j]=Math.min(255,Math.max(0,Math.round(v+gain*(v-avg))));
      }
    }
    if(y+2<h){const prior=rows.shift();prior.set(d.subarray((y+2)*step,(y+3)*step));rows.push(prior);}
  }
}

const limits=Object.freeze({
 brightness:[-100,100], exposure:[-100,100], contrast:[-100,100], dehaze:[0,100],
 saturation:[-100,100], vibrance:[-100,100], temperature:[-100,100], tint:[-100,100], blur:[0,30], sharpen:[0,100]
});
function finiteWithin(value,min,max,key){
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)
    throw new Error('Invalid adjustment: '+key);
  return value;
}
function photoRasterStyle({adjustments={}, effect='none', intensity=0, verifiedCalibration=false, scientificGuard=false, beforeAfter=false}={}){
  if([verifiedCalibration,scientificGuard,beforeAfter].some(v=>typeof v!=='boolean'))
    throw new Error('Invalid scientific palette guard');
  if(!['none','gaussian-blur','vignette'].includes(effect)) throw new Error('Unsupported effect');
  finiteWithin(intensity,0,100,'intensity');
  if(!adjustments||typeof adjustments!=='object'||Array.isArray(adjustments)) throw new Error('Invalid adjustments');
  const adj={};
  for(const [key,[min,max]] of Object.entries(limits))
    adj[key]=finiteWithin(Object.prototype.hasOwnProperty.call(adjustments,key)?adjustments[key]:0,min,max,key);
  const style=rasterStyle(verifiedCalibration,scientificGuard,beforeAfter,effect);
  return Object.freeze({filter:style.applyFilter?buildCssFilter(adj,effect,intensity):'none',drawVignette:style.drawVignette,
                         sourcePixelsProtected:verifiedCalibration||scientificGuard});
}


if(mode==='photo'||mode==='phenomena'){
 if(mode==='photo')document.body.classList.add('photo-guard-mode');
 $('note').textContent=mode==='photo'?'تنظیم رنگ عکس معمولی و منحنی RGB؛ برای نقشه یا فایل نامطمئن، رنگ اصلی حفظ و فایل اصلی قابل دریافت است. خروجی PNG عکس حداکثر ضلع ۲۰۴۸ پیکسل.':'برآورد پوشش ابر از تصویر روزِ عمدتاً آسمان، همراه کنترل کیفیت RGB؛ بدون مدل طبقه‌بندی پدیده.';
 const [f,file]=choose('image/jpeg,image/png,image/webp',20e6);let source=null,sourceFile=null,loadingPhoto=false;
 const wantsHist=mode==='photo'; let histLib=null;
 // A PNG encoder callback may run after the photo or edit intent changes.
 // Commit only an export request belonging to the currently selected photo and edit revision.
 let photoRevision=0,photoExport=null;
 let photoTurns=0,photoFlipX=false,photoFlipY=false,photoCrop=null;
 const orientationButtons=[],cropFields={},cropButtons=[];
 let cropFullSize=null;
 // Crop coordinates are always integer pixels in the scaled, fully oriented preview, before any crop.
 function fullOrientedSize(){const [w,h]=source?scaled(source.width,source.height,2048):[1,1];return photoTurns%2?[h,w]:[w,h];}
 function cropRectForOrientation(op){
   if(!photoCrop)return;
   const [W,H]=fullOrientedSize(),{x,y,w,h}=photoCrop;
   if(op==='cw')photoCrop={x:H-y-h,y:x,w:h,h:w};
   else if(op==='ccw')photoCrop={x:y,y:W-x-w,w:h,h:w};
   else if(op==='flip-x')photoCrop={x:W-x-w,y,w,h};
   else if(op==='flip-y')photoCrop={x,y:H-y-h,w,h};
 }
 function syncCropFields(){
   if(!cropFullSize)return;
   const [W,H]=fullOrientedSize(),r=photoCrop||{x:0,y:0,w:W,h:H};
   cropFullSize.textContent=W+' × '+H;
   const max={x:W-1,y:H-1,w:W,h:H};
   for(const [k,f] of Object.entries(cropFields)){f.max=String(max[k]);f.value=String(r[k]);}
 }
 function resetCrop(){photoCrop=null;syncCropFields();}
 function turnOrientation(delta,updateFields=true){
   cropRectForOrientation(delta===1?'cw':'ccw');photoTurns=(photoTurns+delta+4)%4;[photoFlipX,photoFlipY]=[photoFlipY,photoFlipX];
   if(updateFields)syncCropFields();
 }
 function flipOrientation(axis,updateFields=true){
   cropRectForOrientation(axis==='x'?'flip-x':'flip-y');if(axis==='x')photoFlipX=!photoFlipX;else photoFlipY=!photoFlipY;
   if(updateFields)syncCropFields();
 }
 function resetOrientation(){
   // Preserve the selected source area while reversing the display transform.
   if(photoFlipX)flipOrientation('x',false);if(photoFlipY)flipOrientation('y',false);
   while(photoTurns)turnOrientation(-1,false);
   syncCropFields();
 }
 function applyCrop(){
   if(!orientationAllowed())return;
   const val=Object.fromEntries(Object.entries(cropFields).map(([k,f])=>[k,/^\d+$/.test(f.value)?Number(f.value):NaN]));
   const [W,H]=fullOrientedSize(),{x,y,w,h}=val;
   if(![x,y,w,h].every(Number.isSafeInteger)||x<0||y<0||w<1||h<1||x+w>W||y+h>H)
     throw Error('محدوده برش معتبر نیست؛ مختصات و ابعاد باید داخل تصویر کامل باشند.');
   photoCrop=x===0&&y===0&&w===W&&h===H?null:{x,y,w,h};
   syncCropFields();photoEditChange();
 }
 function orientationAllowed(){return wantsHist&&Boolean(source&&!loadingPhoto&&ordinary.checked&&!compare.checked);}
 function orientationChange(fn){if(!orientationAllowed())return;fn();photoEditChange();}
 function invalidatePhotoExport(){const cancelled=photoExport!==null;photoRevision++;photoExport=null;return cancelled;}
 function photoSignature(){return JSON.stringify([ordinary.checked,compare.checked,photoTurns,photoFlipX,photoFlipY,photoCrop,...Object.values(adjustmentFields).map(x=>x.value),...sliders.flat().map(x=>x.value)]);}
 function photoExportCurrent(ticket){return photoExport===ticket&&ticket.generation===generation&&ticket.revision===photoRevision&&ticket.source===source&&ticket.file===sourceFile&&!loadingPhoto&&ordinary.checked&&!compare.checked&&ticket.signature===photoSignature();}
 function photoEditChange(){const cancelled=invalidatePhotoExport();syncPhotoControls();const rendered=renderSafe();if(cancelled&&rendered)say(document.documentElement.lang==='en'?'Previous save canceled; latest edit applied.':'ذخیره قبلی لغو شد؛ تغییر جدید اعمال شد.');}
 const hist=wantsHist?el('canvas','',preview):null;
 if(hist){hist.width=320;hist.height=90;hist.hidden=true;hist.style.maxWidth='100%';hist.setAttribute('role','img');hist.setAttribute('aria-label','هیستوگرام روشنایی و کانال‌های قرمز، سبز و آبی پیش‌نمایش');}
 // No trusted calibration metadata is available for local uploads. Keep all files protected until explicitly classified as ordinary photos.
 const ordinary=wantsHist?field('این فایل عکس معمولی است؛ اجازه تغییر رنگ','checkbox'):null;
 const compare=wantsHist?field('مقایسه با تصویر اصلی (قبل)','checkbox'):null;
 const adjustmentFields={};
 let resetCurves=null,resetAdjustments=null,saveOriginal=null,saveEdited=null;
 if(wantsHist){
   ordinary.checked=false;
   const group=el('details','',ctrl);el('summary','تنظیمات رنگ و نور',group);
   const definitions=[
     ['brightness','روشنایی',-100,100],['exposure','نوردهی',-100,100],
     ['contrast','کنتراست',-100,100],['dehaze','کاهش مه (کنتراست)',0,100],
     ['saturation','اشباع رنگ',-100,100],['vibrance','شادابی رنگ',-100,100],
     ['temperature','تن گرم و سرد (چرخش رنگ)',-100,100],['tint','ته‌رنگ (چرخش رنگ)',-100,100],
     ['blur','محوکردن عکس (پیکسل)',0,30],['sharpen','وضوح‌افزایی (عکس معمولی)',0,100]
   ];
   for(const [key,label,min,max] of definitions){const l=el('label',label,group),x=el('input','',l);x.type='range';x.value=0;x.min=min;x.max=max;x.step=1;if(key==='sharpen')x.dataset.photoSharpen='1';adjustmentFields[key]=x;}
   const orient=el('details','',ctrl);el('summary','چرخش و قرینه عکس',orient);
   el('p','فقط عکس معمولی؛ فایل اصلی و نقشه بدون تغییر می‌مانند.',orient);
   const addOrientation=(key,label,action)=>{const b=btn(label,()=>orientationChange(action),orient);b.dataset.photoOrientation=key;orientationButtons.push(b);return b};
   addOrientation('cw','چرخش ۹۰ درجه ساعت‌گرد',()=>turnOrientation(1));
   addOrientation('ccw','چرخش ۹۰ درجه پادساعت‌گرد',()=>turnOrientation(-1));
   addOrientation('flip-x','قرینه افقی',()=>flipOrientation('x'));
   addOrientation('flip-y','قرینه عمودی',()=>flipOrientation('y'));
   addOrientation('reset','بازنشانی جهت عکس',resetOrientation);
   const cropGroup=el('details','',ctrl);el('summary','برش عکس',cropGroup);
   el('p','مختصات برش بر اساس تصویر کاملِ چرخیده و حداکثر ضلع ۲۰۴۸ پیکسل است. فقط با اعمال برش تغییر می‌کند؛ اصل فایل دست‌نخورده می‌ماند.',cropGroup);
   const sizeLabel=el('label','ابعاد کامل تصویر (پیکسل)',cropGroup);cropFullSize=el('output','1 × 1',sizeLabel);cropFullSize.dir='ltr';cropFullSize.setAttribute('aria-label','ابعاد کامل تصویر (پیکسل)');
   for(const [k,label,min] of [['x','فاصله از چپ (پیکسل)',0],['y','فاصله از بالا (پیکسل)',0],['w','عرض برش (پیکسل)',1],['h','ارتفاع برش (پیکسل)',1]]){
     const l=el('label',label,cropGroup),f=el('input','',l);f.type='number';f.dir='ltr';f.step='1';f.min=String(min);f.value=String(min);f.dataset.photoCrop=k;cropFields[k]=f;
   }
   const apply=btn('اعمال برش',applyCrop,cropGroup);apply.dataset.photoCropAction='apply';cropButtons.push(apply);
   const reset=btn('بازنشانی برش',()=>orientationChange(resetCrop),cropGroup);reset.dataset.photoCropAction='reset';cropButtons.push(reset);
   syncCropFields();
 }
 const sliders=wantsHist?['قرمز','سبز','آبی'].map(c=>[0,.25,.5,.75,1].map((v,i)=>field(`${c} · نقطه ${i+1}`,'range',v,0,1,.01))):[];
 let curveGroup=null;
 if(wantsHist){
   ordinary.parentElement.classList.add('photo-guard-choice');
   curveGroup=el('details','',ctrl);el('summary','\u0645\u0646\u062d\u0646\u06cc\u200c\u0647\u0627\u06cc RGB',curveGroup);
   for(const a of sliders)for(const x of a)curveGroup.append(x.parentElement);
 }
 function syncPhotoControls(){
   if(!wantsHist)return;
   const edit=Boolean(source&&!loadingPhoto&&ordinary.checked);
   ordinary.disabled=!source||loadingPhoto;
   compare.disabled=!edit;
   if(!edit)compare.checked=false;
   for(const x of [...Object.values(adjustmentFields),...sliders.flat()])x.disabled=!edit;
   for(const b of orientationButtons){b.disabled=!edit||compare.checked;
     if(b.dataset.photoOrientation==='flip-x')b.setAttribute('aria-pressed',String(photoFlipX));
     if(b.dataset.photoOrientation==='flip-y')b.setAttribute('aria-pressed',String(photoFlipY));
   }
   for(const f of Object.values(cropFields))f.disabled=!edit||compare.checked;
   for(const b of cropButtons)b.disabled=!edit||compare.checked;
   if(resetCurves)resetCurves.disabled=!edit;
   if(resetAdjustments)resetAdjustments.disabled=!edit;
   if(saveEdited)saveEdited.disabled=!edit||compare.checked||photoExport!==null;
   if(saveOriginal)saveOriginal.disabled=!sourceFile||loadingPhoto;
 }
 function resetAllPhoto(){
   if(!wantsHist)return;
   ordinary.checked=false;
   compare.checked=false;
   photoCrop=null;resetOrientation();
   for(const group of ctrl.querySelectorAll('details'))group.open=false;
   for(const x of Object.values(adjustmentFields))x.value=0;
   for(const a of sliders)a.forEach((x,i)=>x.value=i/4);
 }
 // A changed file input never represents the previously selected photo.
 // Clear the old pixels and export source before awaiting a replacement decode.
 function clearPhotoSource(){
   source?.close();source=null;sourceFile=null;
   resetAllPhoto();
   canvas.width=canvas.height=1;canvas.hidden=true;
   if(hist){hist.getContext('2d')?.clearRect(0,0,hist.width,hist.height);hist.hidden=true;}
 }
 function render(){
   if(!source)return;
   if(!wantsHist){draw(source,source.width,source.height);return;}
   const allow=ordinary.checked;
   const before=allow&&compare.checked;
   const adjustments=Object.fromEntries(Object.entries(adjustmentFields).map(([k,x])=>[k,+x.value]));
   const style=photoRasterStyle({adjustments,scientificGuard:!allow,beforeAfter:before});
   const [baseW,baseH]=scaled(source.width,source.height,2048);
   const geometricEdit=allow&&!before&&(photoTurns!==0||photoFlipX||photoFlipY||photoCrop!==null);
   const [fullW,fullH]=geometricEdit&&photoTurns%2===1?[baseH,baseW]:[baseW,baseH];
   const crop=geometricEdit?photoCrop:null;
   [canvas.width,canvas.height]=crop?[crop.w,crop.h]:[fullW,fullH];
   ctx.save();
   try {
     ctx.imageSmoothingEnabled=allow;
     // Unsupported browser filters must fail rather than quietly export a mismatching photo.
     if(allow&&!before&&Object.entries(adjustments).some(([k,v])=>k!=='sharpen'&&v!==0)){
       if(!('filter' in ctx))throw Error('مرورگر از تنظیمات جدید رنگ پشتیبانی نمی‌کند');
       ctx.filter=style.filter;
       if(ctx.filter==='none')throw Error('مرورگر از تنظیمات جدید رنگ پشتیبانی نمی‌کند');
     }
     if(geometricEdit){
       // Integer affine matrices avoid trigonometric drift and keep exact right-angle pixels.
       if(crop)ctx.translate(-crop.x,-crop.y);
       ctx.translate(photoFlipX?fullW:0,photoFlipY?fullH:0);
       ctx.scale(photoFlipX?-1:1,photoFlipY?-1:1);
       if(photoTurns===1)ctx.transform(0,1,-1,0,baseH,0);
       else if(photoTurns===2)ctx.transform(-1,0,0,-1,baseW,baseH);
       else if(photoTurns===3)ctx.transform(0,-1,1,0,0,baseW);
       ctx.drawImage(source,0,0,baseW,baseH);
     }else ctx.drawImage(source,0,0,canvas.width,canvas.height);
   } finally {ctx.restore();}
   canvas.hidden=false;
   if(allow&&!before){
     const lut=sliders.map(a=>toneLut(a.map(i=>+i.value))),d=ctx.getImageData(0,0,canvas.width,canvas.height);
     for(let i=0;i<d.data.length;i+=4)for(let c=0;c<3;c++)d.data[i+c]=lut[c][d.data[i+c]];
     sharpenOrdinaryRGBA(d.data,canvas.width,canvas.height,adjustments.sharpen);
     ctx.putImageData(d,0,0);
   }
   if(histLib)histLib.showHistogram(hist,histLib.histogram(ctx.getImageData(0,0,canvas.width,canvas.height)));
 }
 function renderSafe(){try{render();return true}catch(e){say(e.message||'خطا در پردازش');return false}}
 f.onchange=async()=>{
   const token=++generation;if(wantsHist){invalidatePhotoExport();loadingPhoto=true;clearPhotoSource();syncPhotoControls();}
   try {
     const selected=file(),b=await bitmap(selected);
     if(token!==generation){b.close();return;}
     source?.close();source=b;sourceFile=selected;resetAllPhoto();render();
     if(mode==='phenomena')sky();
     else if(!histLib){import('./photo-histogram-d65d0b5ec787.mjs').then(m=>{histLib=m;if(token===generation)renderSafe()}).catch(()=>{});}
     say('تصویر آماده است');
   } catch(e){
     if(!wantsHist)say(e.message);
     else if(token===generation){clearPhotoSource();say(e.message);}
   }
   finally {if(wantsHist&&token===generation){loadingPhoto=false;syncPhotoControls();}}
 };
 if(wantsHist){
   ordinary.onchange=photoEditChange;
   compare.onchange=photoEditChange;
   for(const x of [...Object.values(adjustmentFields),...sliders.flat()])x.onchange=photoEditChange;
   resetAdjustments=btn('بازنشانی تنظیمات رنگ',()=>{for(const x of Object.values(adjustmentFields))x.value=0;photoEditChange()});
   resetCurves=btn('بازنشانی منحنی‌ها',()=>{for(const a of sliders)a.forEach((x,i)=>x.value=i/4);photoEditChange()});
   saveOriginal=btn('دریافت اصل فایل بدون تغییر',()=>{if(!sourceFile||loadingPhoto)throw Error('ابتدا عکس انتخاب کنید');save(sourceFile,sourceFile.name)});
   saveEdited=btn('ذخیره PNG',async()=>{
     if(!source||loadingPhoto)throw Error('ابتدا عکس انتخاب کنید');
     if(!ordinary.checked)throw Error('برای حفظ رنگ و ابعاد نقشه، اصل فایل را دریافت کنید');
     if(compare.checked)throw Error('برای ذخیره PNG، به نمای ویرایش‌شده برگردید');
     if(photoExport!==null)return; // one pending export for this edit intent
     const ticket={generation,revision:photoRevision,source,file:sourceFile,signature:photoSignature()};
     photoExport=ticket;syncPhotoControls();
     try{
       render();
       const blob=await png(canvas);
       if(!photoExportCurrent(ticket))return;
       save(blob,'metstat-photo.png');
     }catch(e){if(photoExportCurrent(ticket))throw e;}
     finally{if(photoExport===ticket){photoExport=null;syncPhotoControls();}}
   });
   syncPhotoControls();
 } else btn('تحلیل مجدد',()=>{if(!source)throw Error('ابتدا عکس انتخاب کنید');sky()});
 addEventListener('pagehide',()=>{if(wantsHist)invalidatePhotoExport();source?.close()});
}else if(mode==='video'||mode==='lightning'){
 const video=el('video','',preview);video.controls=true;video.playsInline=true;video.preload='metadata';
 $('note').textContent=mode==='video'?'برش زمانی و خروجی WebM/MP4 در صورت پشتیبانی MediaRecorder؛ برداشت فریم PNG.':'تشخیص محلی نامزدهای فلاش: تغییر روشنایی سراسری و مسیرهای باریک DayLine. بدون هوش مصنوعی؛ بازبینی انسانی لازم است.';
 const [f,file]=choose('video/mp4,video/webm,video/ogg,video/quicktime',180e6),start=field('شروع (ثانیه)','number',0,0,undefined,.01),end=field('پایان (ثانیه)','number',10,0,undefined,.01);
 let ready=false;const seek=async t=>{if(Math.abs(video.currentTime-t)<.0001&&video.readyState>=2)return;await wait(video,'seeked',()=>video.currentTime=t)};
 f.onchange=async()=>{if(busy)return;ready=false;const token=++generation;try{await wait(video,'loadeddata',()=>{video.src=setURL(file());video.load()});if(token!==generation)return;if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('مدت ویدئو معتبر نیست');end.value=Math.min(video.duration,mode==='lightning'?30:60);start.max=end.max=video.duration;ready=true;result.textContent='';say('ویدئو آماده است')}catch(e){say(e.message)}};
 const range=max=>{if(!ready)throw Error('ابتدا ویدئو را انتخاب کنید');const a=+start.value,b=+end.value;if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||b>video.duration+.001||b-a>max)throw Error(`بازه زمانی معتبر حداکثر ${max} ثانیه انتخاب کنید`);return [a,Math.min(b,video.duration)]};
 btn('ذخیره فریم فعلی PNG',async()=>{if(!ready||busy)throw Error('ویدئو آماده نیست یا پردازش فعال است');draw(video,video.videoWidth,video.videoHeight,4096);save(await png(canvas),'metstat-frame.png')});
 if(mode==='lightning'){
 const fps=field('نرخ نمونه‌برداری (فریم بر ثانیه)','number',25,5,30,1),sens=field('حساسیت','range',.7,0,1,.05);
 const thin=field('بررسی مسیرهای باریک (DayLine محلی)','checkbox');thin.checked=typeof Worker==='function';thin.disabled=!thin.checked;
 let abortScan;
 const stopScan=()=>{if(busy){generation++;abortScan?.abort()}};
 addEventListener('pagehide',stopScan);
 btn('اسکن بازه',async()=>{
  if(busy)return;
  const [a,b]=range(60),rate=+fps.value;
  if(!Number.isInteger(rate)||rate<5||rate>30)throw Error('نرخ نمونه‌برداری ۵ تا ۳۰');
  const sensitivity=+sens.value,want=thin.checked,total=Math.ceil((b-a)*rate);
  // DayLine compares past and future samples no more than 100 ms away.
  const dayEligibility=!want?'disabled':rate<10?'sample-rate-too-low':total<3?'insufficient-reference':'eligible';
  const frozen=[f,fps,sens,start,end,thin].map(x=>[x,x.disabled]);
  for(const [x] of frozen)x.disabled=true;
  busy=true;video.pause();result.textContent='';say('در حال آغاز اسکن محلی…');
  const token=++generation,samples=[],ac=new AbortController();
  abortScan=ac;
  let day=null,live=false,bridge=null,deadline;
  const check=()=>{if(token!==generation||ac.signal.aborted)throw Error('اسکن متوقف شد')};
  try{
   if(dayEligibility==='eligible')try{
    bridge=await Promise.race([import('./metstat-lightning-bridge-18499eb1b802.mjs'),new Promise(r=>deadline=setTimeout(()=>r(null),2200))]);
    clearTimeout(deadline);
    check();
    day=bridge?.openThinScan({id:token,w:320,h:180,sensitivity,signal:ac.signal,timeout:1800});
    live=Boolean(day&&await day.ready);
   }catch{day?.close();day=null;live=false}
   for(let i=0;i<total;i++){
    check();
    const t=a+i/rate;await seek(Math.min(t,b));check();
    canvas.width=320;canvas.height=180;ctx.drawImage(video,0,0,320,180);
    const rgba=ctx.getImageData(0,0,320,180).data,tMs=Math.round(t*1000);
    samples.push({t:tMs,cells:grid(rgba,320,180)});
    if(live)try{live=await day.push(tMs,bridge.rgbaLuma(rgba,320,180).buffer)}catch{live=false;day.close()}
    if(i%10===0){say(`اسکن: ${i+1} / ${total}`);await new Promise(r=>setTimeout(r,0))}
   }
   check();
   let detail=null;
   if(live)try{detail=await day.finish()}catch{}
   check();
   const ordinary=flashCandidates(samples,sensitivity);
   const skipped=detail?.skippedNoBilateralReference;
   const validCoverage=Number.isSafeInteger(skipped)&&skipped>=0&&skipped<=samples.length;
   const coverage=validCoverage?{sampled:samples.length,withBilateralReference:samples.length-skipped,withoutBilateralReference:skipped}:null;
   const detailState=dayEligibility!=='eligible'?dayEligibility:
    !coverage?'unavailable':coverage.withBilateralReference===0?'insufficient-reference':'completed';
   const thinRows=detailState==='completed'?bridge.independentThinCandidates(detail.events,ordinary):[];
   const rows=[...ordinary.map(r=>({...r,branch:'flash-cell'})),...thinRows].sort((x,y)=>x.bestMs-y.bestMs);
   const summary={
    completed:'اسکن دوگانه پایان یافت؛ بازبینی انسانی لازم است',
    'sample-rate-too-low':'اسکن سلولی پایان یافت. برای بررسی مسیر باریک، نرخ را دست‌کم روی ۱۰ فریم بر ثانیه بگذارید.',
    'insufficient-reference':'برای بررسی مسیر باریک، فریمِ قبل و بعد در دسترس نبود. بازهٔ بلندتری انتخاب کنید.',
    unavailable:'مسیر باریک در دسترس نبود؛ تحلیل سلولی کامل شد.',
    disabled:'اسکن سلولی پایان یافت؛ بازبینی انسانی لازم است'
   }[detailState];
   result.textContent=`${rows.length} نامزد فلاش در ${samples.length} نمونه. زمان‌ها تقریبی‌اند؛ بازبینی لازم است.\n`;
   for(const r of rows)btn(`بازبینی ${(r.bestMs/1000).toFixed(3)} ثانیه${r.branch==='dayline-thin-shape'?' · مسیر باریک':''}`,async()=>{if(busy)return;await seek(r.bestMs/1000);draw(video,video.videoWidth,video.videoHeight,4096)},result);
   btn('گزارش JSON',()=>save(new Blob([JSON.stringify({method:detailState==='completed'?'FlashAnalyzer-cell+DayLine':'FlashAnalyzer-cell-only',dayLine:detailState,dayLineCoverage:coverage,rate,events:rows},null,2)],{type:'application/json'}),'metstat-flash-candidates.json'),result);
   say(summary);
  }finally{
   clearTimeout(deadline);day?.close();abortScan=null;busy=false;
   for(const [x,disabled] of frozen)x.disabled=disabled;
  }
 });
 btn('توقف اسکن',stopScan);
 }else{
 const sound=field('حفظ صدا (در صورت پشتیبانی captureStream)','checkbox');sound.checked=true;
 const mimeTypes=['video/webm;codecs=vp8,opus','video/webm','video/mp4'];
 btn('خروجی برش زمانی',async()=>{if(busy)return;const [a,b]=range(60);if(!window.MediaRecorder||!canvas.captureStream)throw Error('مرورگر از خروجی ویدئو پشتیبانی نمی‌کند');const mime=mimeTypes.find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw Error('کدک خروجی پشتیبانی نمی‌شود');busy=true;f.disabled=true;let stream,sourceStream,raf,stopTimer,timedOut=false;const chunks=[];try{video.pause();await seek(a);draw(video,video.videoWidth,video.videoHeight,1280);stream=canvas.captureStream(30);if(sound.checked){const cap=video.captureStream||video.mozCaptureStream;if(!cap)throw Error('حفظ صدا در این مرورگر ممکن نیست؛ برای خروجی بی‌صدا گزینه را خاموش کنید');sourceStream=cap.call(video);const tracks=sourceStream.getAudioTracks();if(!tracks.length)throw Error('مسیر صوتی قابل دریافت نیست؛ برای خروجی بی‌صدا گزینه را خاموش کنید');for(const t of tracks)stream.addTrack(t)}recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3500000});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const done=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(Error('رندر ویدئو ناموفق بود'))});const tick=()=>{if(video.currentTime>=b||video.ended){if(recorder?.state==='recording')recorder.stop();video.pause();return}ctx.drawImage(video,0,0,canvas.width,canvas.height);raf=requestAnimationFrame(tick)};await video.play();recorder.start(250);tick();stopTimer=setTimeout(()=>{timedOut=true;if(recorder?.state==='recording')recorder.stop()},(b-a+5)*1000);await done;if(timedOut)throw Error('رندر در زمان مقرر کامل نشد؛ فایل ناقص ذخیره نشد');save(new Blob(chunks,{type:mime.split(';')[0]}),'metstat-trim.'+(mime.includes('mp4')?'mp4':'webm'));say('فایل برش‌یافته آماده شد؛ دقت برش وابسته به زمان‌بندی مرورگر است')}finally{clearTimeout(stopTimer);cancelAnimationFrame(raf);video.pause();if(recorder?.state==='recording')recorder.stop();recorder=null;stream?.getTracks().forEach(t=>t.stop());sourceStream?.getTracks().forEach(t=>t.stop());busy=false;f.disabled=false}});
 }
 addEventListener('pagehide',()=>{generation++;video.pause();if(recorder?.state==='recording')recorder.stop()});
}else say('مسیر نامعتبر است');
addEventListener('pagehide',()=>{if(url)URL.revokeObjectURL(url)});

if(mode==='video'){
 document.body.classList.add('pro-video-mode');
 import('./pro-edit-srt-f3691ff619a7.mjs').then(m=>m.mountProEditor(ctrl,preview)).catch(()=>say('ابزار تدوین آماده نشد؛ برش زمانی قبلی در دسترس است.'))
   .then(()=>import('./clip-builder-easy-1e09029f25c8.mjs')).then(m=>m.mountClipBuilder(ctrl,preview)).catch(()=>say('ابزار ساخت کلیپ آماده نشد.'));
}
