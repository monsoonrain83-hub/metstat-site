/* SPDX-License-Identifier: GPL-3.0-or-later */
import {mapCalibration,getBoundary,renderBoundary} from './geo-map-overlay-623468bf8382.mjs';
import {paintMarks,validatePlan} from './mark-render-4b06f23d985e.mjs';
import {cleanTitle,autoCamera,paintTitle,paintCaption} from './easy-motion-dbaad5e5152b.mjs';
import {parse,active} from './subtitle-timeline-e543b9729722.mjs';
import {putKeyframe,motionAt,cameraGeometry,rulerTicks,presetKeyframes,adjacentKeyframe} from './camera-motion-preset-ba306d36c8b2.mjs';
const ui=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e};
const msCaption=t=>Math.floor(t+1e-6);
const isKind=(a)=>{
 const txt=(start,end)=>String.fromCharCode(...a.slice(start,end));
 if(a[0]===137&&txt(1,4)==='PNG')return 'png';
 if(a[0]===255&&a[1]===216&&a[2]===255)return 'jpeg';
 if(txt(0,4)==='RIFF'&&txt(8,12)==='WEBP')return 'webp';
 if(txt(4,8)==='ftyp'&&/(heic|heix|hevc|hevx|mif1|msf1|avif)/.test(txt(8,40)))return 'heif';
 return '';
};
async function readPhoto(file){
 if(!file.size||file.size>25_000_000)throw Error('حجم عکس بیشتر از ۲۵ مگابایت است یا فایل خالی است.');
 const kind=isKind(new Uint8Array(await file.slice(0,40).arrayBuffer()));
 if(!kind)throw Error('فرمت عکس قابل خواندن نیست؛ JPEG، PNG یا WebP انتخاب کنید.');
 let source=null,url='';
 try{
  if(globalThis.createImageBitmap){try{source=await createImageBitmap(file)}catch{}}
  if(!source){
   const im=new Image();url=URL.createObjectURL(file);im.src=url;
   try{await im.decode();source=im;}catch{throw Error(kind==='heif'?'این مرورگر HEIC/AVIF را باز نکرد؛ نسخهٔ JPEG یا PNG را انتخاب کنید.':'مرورگر نتوانست عکس را باز کند؛ نسخهٔ JPEG یا PNG را انتخاب کنید.');}
  }
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  if(!(w>0&&h>0)||w*h>55_000_000)throw Error('ابعاد عکس بیش از حد است.');
  const k=Math.min(1,1200/Math.max(w,h)), thumb=document.createElement('canvas');
  thumb.width=Math.max(1,Math.round(w*k));thumb.height=Math.max(1,Math.round(h*k));const ctx=thumb.getContext('2d');if(!ctx)throw Error('پیش‌نمایش در این مرورگر فعال نیست.');
  ctx.drawImage(source,0,0,thumb.width,thumb.height);return {bitmap:thumb,geo:await mapCalibration(file,w,h)};
 }finally{source?.close?.();if(url)URL.revokeObjectURL(url);}
}
const LIMIT=90_000, MAX=20;
// Return partial successes in input order. Decoders own failed allocations;
 // a decodable clip rejected by duration is disposed here before continuing.
export async function acceptVideoBatch(files,{existing,elapsed,decode,dispose,onRead=()=>{}}){
 const accepted=[],rejected=[];
 let duration=elapsed;
 for(const file of files.slice(0,MAX)){
  if(accepted.length+existing>=MAX){rejected.push([file,'ظرفیت پروژه پر است (حداکثر ۲۰ قطعه).']);continue;}
  if(duration+500>LIMIT){rejected.push([file,'زمان باقی‌مانده برای قطعهٔ دیگری کافی نیست.']);continue;}
  onRead(file);
  try{
   const clip=await decode(file);
   if(!Number.isSafeInteger(clip.ms)||clip.ms<500||duration+clip.ms>LIMIT){
    dispose(clip);rejected.push([file,'این ویدئو در زمان باقی‌مانده جا نمی‌شود (حداکثر ۹۰ ثانیه).']);continue;
   }
   accepted.push(clip);duration+=clip.ms;
  }catch(e){rejected.push([file,e.message||'ویدئو در مرورگر باز نشد.']);}
 }
 return {accepted,rejected,omitted:Math.max(0,files.length-MAX)};
}
export function mountClipBuilder(host, view){
 const box=ui('details','',host), name=ui('summary','ساخت کلیپ از عکس و نقشه',box);
 host.prepend(box); box.open=true;
 const now=ui('output','',box);now.setAttribute('aria-live','polite');now.className='story-status';
 const fileResults=ui('ul','',box);fileResults.className='story-import-results';fileResults.setAttribute('aria-label','جزئیات فایل‌های بازنشده');fileResults.hidden=true;
 const makeFile=(text,accept,multiple=false)=>{
  const l=ui('label',text,box), e=ui('input','',l);e.type='file';e.accept=accept;e.multiple=multiple;e.style.width="100%";return e;
 };
 const pics=makeFile('افزودن عکس‌ها یا نقشه‌ها','image/*,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif',true);
 const mic=makeFile('صدای گوینده','audio/*');
 const vids=makeFile('افزودن ویدئو به کلیپ','video/*,.mp4,.webm',true);
 const subtitles=makeFile('زیرنویس SRT','.srt');
 ui('p','عکس‌ها و صدا در مرورگر می‌مانند.',box);
 const list=ui('ol','',box);list.setAttribute('aria-label','ترتیب عکس‌ها');

 const toolbar=ui('div','',box);toolbar.className='story-export-actions';
 const button=(text,parent,fn)=>{const e=ui('button',text,parent);e.type='button';e.addEventListener('click',fn);return e};
 const plot=ui('section','',view);plot.className='story-video-panel';plot.hidden=true;view.prepend(plot);plot.setAttribute('aria-label','پیش‌نمایش ساخت کلیپ');
 const empty=ui('p','یک عکس یا ویدئو اضافه کنید تا اینجا پیش‌نمایش و زیر آن تایم‌لاین را ببینید.',plot);empty.className='story-empty';
 const cv=ui('canvas','',plot);cv.width=540;cv.height=960;cv.style.maxWidth='100%';cv.style.height='auto';
 const ctx=cv.getContext('2d',{alpha:false});
 const tl=ui('section','',view.parentElement);tl.className='story-timeline story-full-timeline';tl.setAttribute('aria-label','تایم‌لاین کلیپ');
 const transport=ui('div','',plot);transport.className='story-video-transport';
 const readout=ui('output','',transport);readout.dir='ltr';ui('h2','تایم‌لاین پروژه',tl);
 const ruler=ui('div','',tl);ruler.className='story-time-ruler';ruler.dir='ltr';ruler.setAttribute('aria-hidden','true');
 const stageSelection=ui('p','',tl);stageSelection.className='story-selection';
 const clock=ui('input','',tl);clock.dir='ltr';
 clock.type='range';clock.min='0';clock.max='0';clock.step='1';clock.setAttribute('aria-label','زمان ساخت کلیپ');
 const seekHelp=ui('p','کلیدهای جهت: ۰٫۱ ثانیه؛ با Shift: یک ثانیه. Page Down و Page Up: مرز قبلی و بعدی قطعه. Home و End: ابتدا و انتها.',tl);
 seekHelp.className='story-selection';seekHelp.id='story-timeline-keyboard-help';
 clock.setAttribute('aria-describedby',seekHelp.id);
 clock.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowDown ArrowUp Shift+ArrowLeft Shift+ArrowRight Shift+ArrowDown Shift+ArrowUp PageDown PageUp Home End');
 const formatSeekTime=ms=>((ms/1000).toFixed(3)+' ثانیه');
 const speakSeekTime=()=>clock.setAttribute('aria-valuetext',formatSeekTime(Number(clock.value))+' از '+formatSeekTime(total()));

 const pictureRow=ui('div','',tl);pictureRow.className='story-lane';pictureRow.setAttribute('aria-label','نوار عکس و ویدئو');
 const voiceRow=ui('div','',tl);voiceRow.className='story-lane story-audio';voiceRow.setAttribute('aria-label','نوار صدا');
 const captionTrack=ui('section','',tl);captionTrack.className='story-caption-track';captionTrack.setAttribute('aria-label','مسیر زیرنویس کلیپ');captionTrack.hidden=true;
 ui('h3','زیرنویس',captionTrack);
 const captionRow=ui('div','',captionTrack);captionRow.className='story-caption-row';
 const motionLane=ui('div','',tl);motionLane.className='story-motion-lane';motionLane.setAttribute('aria-label','مسیر حرکت دوربین');
 const captionWarning=ui('p','',captionTrack);captionWarning.className='story-selection';captionWarning.hidden=true;
 const inspector=ui('section','',box);inspector.className='story-inspector';ui('h2','تنظیمات قطعه',inspector);
 const clipEdit=ui('fieldset','',inspector);ui('legend','ویرایش قطعهٔ انتخابی',clipEdit);
 const number=(parent,label)=>{const wrap=ui('label',label,parent), n=ui('input','',wrap);n.type='number';n.step='0.1';n.min='0';return n};
 const widthEdit=number(clipEdit,'مدت قطعه (ثانیه)');widthEdit.min='0.5';
 const startEdit=number(clipEdit,'شروع از داخل ویدئو (ثانیه)');
 const tools=ui('fieldset','',inspector);ui('legend','موشن روی عکس یا نقشه',tools);
 const typ=ui('select','',tools);typ.setAttribute('aria-label','نوع علامت روی نقشه');
 for(const [key,label] of [['arrow','فلش'],['route','مسیر'],['warm','جبههٔ گرم'],['cold','جبههٔ سرد']]){const option=ui('option',label,typ);option.value=key}
 const beginMark=ui('button','ترسیم روی نقشه',tools), saveMark=ui('button','ثبت علامت',tools), undoMark=ui('button','برداشتن آخرین علامت',tools);
 for(const e of [beginMark,saveMark,undoMark])e.type='button';
 const markHelp=ui('output','',tools);markHelp.setAttribute('aria-live','polite');
 const easy=ui('fieldset','',inspector);ui('legend','قالب آمادهٔ پیش‌بینی',easy);
 const easyLabel=ui('label','فعال‌سازی قالب بدون هوش مصنوعی',easy), easyEnabled=ui('input','',easyLabel);easyEnabled.type='checkbox';easyEnabled.id='metstat-easy-motion';
 const headLabel=ui('label','تیتر فارسی کلیپ',easy),headline=ui('input','',headLabel);headline.type='text';headline.maxLength=72;headline.id='metstat-easy-headline';headline.disabled=true;
 const gloss=ui('p','تیتر در هدر، حرکت آرام فقط روی عکس‌های بدون حرکت دستی، و ورود نرم زیرنویس. زمان‌بندی SRT و صدا تغییر نمی‌کند.',easy);gloss.className='story-selection';
 function easyChange(){if(busy||working)return;headline.disabled=!easyEnabled.checked;stopPlay();cleanupDownload();paint(at);}
 easyEnabled.onchange=easyChange;headline.oninput=easyChange;
 const geoTools=ui('fieldset','',inspector);ui('legend','مرز جغرافیایی واقعی',geoTools);
 const geoHint=ui('p','',geoTools);geoHint.className='story-selection';
 const geoType=ui('select','',geoTools);geoType.setAttribute('aria-label','مرز واقعی نقشه');
 for(const [key,label] of [['none','بدون مرز'],['iran','مرز ایران'],['fars','مرز استان فارس'],['shiraz','مرز شهرستان شیراز']]){const o=ui('option',label,geoType);o.value=key}
 const voiceEdit=ui('fieldset','',inspector);ui('legend','ویرایش مسیر صدا',voiceEdit);
 const voiceIn=number(voiceEdit,'تأخیر شروع صدا (ثانیه)'), voiceCut=number(voiceEdit,'حذف از ابتدای صدا (ثانیه)'), voiceLen=number(voiceEdit,'مدت صدا (ثانیه)');
 const audio=ui('audio','',plot);audio.preload='metadata';
 const play=button('پخش پیش‌نمایش کلیپ',transport,previewPlay);
 const exp=button('خروجی ویدئو',toolbar,render);exp.className='story-export-primary';
 const stop=button('توقف خروجی',toolbar,()=>abort?.abort());
 const link=ui('a','دریافت کلیپ',toolbar);link.hidden=true;link.download='metstat-weather-clip.webm';
 let frames=[], narration=null, soundURL=null, subs=[], audioEpoch=0, srtEpoch=0, at=0, playing=false, raf=0, busy=false, working=false, abort=null, clipURL=null;
 let draft=null;
 const pool=ui('section','',box);pool.className='story-media-bin';ui('h2','رسانه‌های پروژه',pool);pool.append(...[pics,vids,mic,subtitles].map(input=>input.parentElement),fileResults);
 box.insertBefore(pool,toolbar);pool.append(list);
 const camera=ui('fieldset','',inspector);ui('legend','حرکت دوربین روی عکس یا نقشه',camera);
 const kb=ui('p','نشانگر را روی زمان دلخواه بگذارید. تغییرات فقط با ثبت نقطه وارد کلیپ می‌شوند.',camera);kb.className='story-selection';
 const controls={};for(const [name,label,min,max] of [['zoom','بزرگ‌نمایی (٪)',100,250],['x','افقی (٪)',-50,50],['y','عمودی (٪)',-50,50],['angle','چرخش (درجه)',-180,180]]){const n=number(camera,label);n.min=min;n.max=max;n.step=1;controls[name]=n;}
 const presets=ui('div','',camera);presets.className='story-keyframe-group';
 const presetLabel=ui('label','الگوی آمادهٔ حرکت',presets), preset=ui('select','',presetLabel);
 for(const [key,label] of [['zoom-in','نزدیک‌شدن'],['zoom-out','دورشدن'],['move-left','حرکت افقی به چپ'],['move-right','حرکت افقی به راست'],['move-up','حرکت عمودی به بالا'],['move-down','حرکت عمودی به پایین'],['drift','زوم و چرخش آرام']]){
  const o=ui('option',label,preset);o.value=key;
 }
 const applyPreset=button('اعمال الگو به قطعه',presets,()=>{
  const f=selection;if(!f?.bitmap||busy||playing||working)return;
  const frames=presetKeyframes(preset.value,f.ms);if(!frames.length)return;
  updateCamera(f,frames);
  seek(offsetOf(f));say('الگوی آماده روی همین قطعه اعمال شد.');
 });
 const clearCamera=button('پاک کردن حرکت این قطعه',presets,()=>{
  const f=selection;if(!f?.cameraFrames?.length||busy||playing||working)return;
  updateCamera(f,[]);say('حرکت همین قطعه پاک شد؛ قابل واگرد است.');
 });
 function goCameraPoint(step){
  const f=selection;if(!f?.bitmap||busy||playing||working)return;
  const t=adjacentKeyframe(visibleKeys(f),at-offsetOf(f),step);
  if(t!==null)seek(offsetOf(f)+t);
 }
 const navMotion=ui('div','',camera);navMotion.className='story-keyframe-group';
 const prevMotion=button('نقطهٔ حرکت قبلی',navMotion,()=>goCameraPoint(-1));
 const nextMotion=button('نقطهٔ حرکت بعدی',navMotion,()=>goCameraPoint(1));
 const kbar=ui('div','',camera);kbar.className='story-keyframe-group';
 const storeKey=button('◇ ثبت نقطهٔ حرکت',kbar,()=>{
  if(busy||working||!selection?.bitmap||frameAt(at)!==selection)return;
  const f=selection,values=Object.fromEntries(Object.entries(controls).map(([k,n])=>[k,n.value.trim()===''?NaN:Number(n.value)]));
  const list=f.cameraFrames||[],next=putKeyframe(list,at-offsetOf(f),values,f.ms);
  if(next===list){say('عدد تنظیمات معتبر نیست یا ظرفیت ۲۴ نقطه کامل شده است.');return;}
  updateCamera(f,next);say('نقطهٔ حرکت ثبت شد.');
 });
 const deleteKey=button('حذف نقطهٔ این زمان',kbar,()=>{const f=selection;if(!f||busy||working)return;updateCamera(f,(f.cameraFrames||[]).filter(x=>x.at!==Math.round(at-offsetOf(f))));});
 const undoCamera=button('↶ واگرد حرکت',kbar,()=>goCameraHistory('undo')),redoCamera=button('↷ تکرار حرکت',kbar,()=>goCameraHistory('redo'));
 const klist=ui('div','',camera);klist.className='story-keyframe-group';klist.setAttribute('aria-label','نقاط حرکت در زمان');
 function updateCamera(f,frames){if(!f.cameraUndo)f.cameraUndo=[];f.cameraUndo.push(f.cameraFrames||[]);if(f.cameraUndo.length>24)f.cameraUndo.shift();f.cameraRedo=[];f.cameraFrames=frames;edit();redrawTimeline();}
 function goCameraHistory(name){const f=selection,from=name==='undo'?'cameraUndo':'cameraRedo',to=name==='undo'?'cameraRedo':'cameraUndo';if(!f?.[from]?.length||busy||working)return;if(!f[to])f[to]=[];f[to].push(f.cameraFrames||[]);f.cameraFrames=f[from].pop();edit();redrawTimeline();}
 function visibleKeys(f){return f?.cameraFrames?.filter(k=>k.at<f.ms)||[];}
 const easyCache=new WeakMap();
 function renderKeys(f){
  const manual=visibleKeys(f);
  if(!easyEnabled.checked||!f?.bitmap||f.cameraFrames?.length)return manual;
  const cached=easyCache.get(f);
  if(cached?.ms===f.ms)return cached.keys;
  const keys=autoCamera(manual,f.ms,presetKeyframes);
  easyCache.set(f,{ms:f.ms,keys});return keys;
 }
 function syncCamera(playhead=true){const f=selection,local=f?at-offsetOf(f):0,disabled=busy||working||playing, keys=visibleKeys(f);camera.hidden=!f?.bitmap;camera.disabled=disabled;storeKey.disabled=disabled||frameAt(at)!==f;deleteKey.disabled=storeKey.disabled||!keys.some(k=>k.at===Math.round(local));undoCamera.disabled=disabled||!f?.cameraUndo?.length;redoCamera.disabled=disabled||!f?.cameraRedo?.length;
  applyPreset.disabled=disabled||!f?.bitmap;
  applyPreset.textContent=f?.cameraFrames?.length?'جایگزینی حرکت با الگو':'اعمال الگو به قطعه';
  clearCamera.disabled=disabled||!f?.cameraFrames?.length;
  prevMotion.disabled=disabled||adjacentKeyframe(keys,local,-1)===null;
  nextMotion.disabled=disabled||adjacentKeyframe(keys,local,1)===null;

  if(playhead&&f?.bitmap&&!playing){const v=motionAt(keys,local);for(const [k,n] of Object.entries(controls))n.value=String(Math.round(v[k]*10)/10);}
 }
 function renderKeyButtons(){klist.replaceChildren();for(const k of visibleKeys(selection)){const n=button('◆ '+(k.at/1000).toFixed(2)+' ثانیه',klist,()=>{stopPlay();seek(offsetOf(selection)+k.at);});n.setAttribute('aria-label','برو به نقطهٔ حرکت '+(k.at/1000).toFixed(2)+' ثانیه');}syncCamera();}
 geoType.onchange=()=>{
  const f=selection;if(!f?.geo||busy||working)return;
  if(draft){draft=null;drawInfo();}
  const kind=geoType.value;f.geoLayer=kind==='none'?null:{kind,shape:getBoundary(f.geo,kind)};
  stopPlay();cleanupDownload();seek(offsetOf(f));redrawTimeline();
 };
 const photoRect=f=>{if(!f?.bitmap)return null;const b=f.bitmap,z=Math.min(540/b.width,764/b.height),w=b.width*z,h=b.height*z;return {x:(540-w)/2,y:65+(764-h)/2,w,h}};
 function drawInfo(message=''){
  const p=selection?.bitmap?selection:null;tools.hidden=!p;
  beginMark.textContent=draft?'لغو ترسیم':'ترسیم روی نقشه';beginMark.disabled=!p||busy||working||(p.marks||[]).length>=12&&!draft;
  saveMark.disabled=!draft||draft.points.length<2||busy;
  undoMark.disabled=busy||(draft?!draft.points.length:!(p?.marks||[]).length);
  markHelp.value=message||(draft?draft.points.length+' نقطه؛ داخل خود تصویر بزنید.':'مختص همین تصویر؛ مرز جغرافیایی خودکار نیست.');
 }
 beginMark.onclick=()=>{
  if(draft){draft=null;drawInfo();paint(at);return;}
  if(!selection?.bitmap||busy||working)return;
  stopPlay();const start=offsetOf(selection);
  if(frameAt(at)!==selection||at-start>=selection.ms-100)seek(start);
  draft={f:selection,type:typ.value,at:Math.floor(at-start),points:[]};drawInfo();paint(at);
 };
 cv.addEventListener('click',e=>{
  if(!draft||frameAt(at)!==draft.f||draft.points.length>=40)return;
  const r=cv.getBoundingClientRect(),p=photoRect(draft.f),xx=(e.clientX-r.left)*cv.width/r.width,yy=(e.clientY-r.top)*cv.height/r.height;
  const [x,y]=cameraGeometry(p,motionAt(renderKeys(draft.f),at-offsetOf(draft.f))).inverse(xx,yy);
  if(yy<65||yy>829||x<0||y<0||x>1||y>1){drawInfo('روی خود عکس بزنید، نه حاشیهٔ آن.');return;}
  const last=draft.points.at(-1);if(last&&Math.hypot(last[0]-x,last[1]-y)<.005)return;
  draft.points.push([x,y]);drawInfo();paint(at);
 });
 saveMark.onclick=()=>{
  if(!draft||draft.points.length<2||busy)return;
  const {f,type,at:begin,points}=draft;
  f.marks=validatePlan([...(f.marks||[]),{type,at:begin,end:Math.max(begin+1,Math.min(f.ms,begin+900)),points}]);
  draft=null;cleanupDownload();drawInfo('علامت ثبت شد؛ برای دیدن حرکت، پیش‌نمایش را پخش کنید.');paint(at);
 };
 undoMark.onclick=()=>{
  if(busy)return;
  if(draft)draft.points.pop();else if(selection?.marks?.length){selection.marks.pop();cleanupDownload()}
  drawInfo();paint(at);
 };
 let soundMs=0,soundOffset=0,soundTrim=0,soundLength=0,selection=null,activeVid=null,drawing=false;
 const shiftSelected=(d)=>{const i=frames.indexOf(selection);if(i<0||i+d<0||i+d>=frames.length)return;[frames[i],frames[i+d]]=[frames[i+d],frames[i]];edit();refresh()};
 const left=button('قطعهٔ قبلی',clipEdit,()=>shiftSelected(-1)),right=button('قطعهٔ بعدی',clipEdit,()=>shiftSelected(1));
 let splitBookmark=null;
 const undoSplitButton=button('واگردِ تقسیم ویدئو',tl,()=>{
  const i=undoSplitIndex();if(i<0||busy||working)return;
  const {before}=splitBookmark;splitBookmark=null;
  frames.splice(i,2,before);selection=before;edit();refresh();
  say('آخرین تقسیم ویدئو برگردانده شد؛ صدا و زیرنویس دست نخورده‌اند.');
 });
 function undoSplitIndex(){
  if(!splitBookmark)return -1;
  const {before,start,end,cut}=splitBookmark,i=frames.indexOf(start);
  return i>=0&&frames[i+1]===end&&start.in===before.in&&start.ms===cut&&end.in===before.in+cut&&end.ms===before.ms-cut?i:-1;
 }
 const splitVideo=button('تقسیم ویدئو در نشانگر',clipEdit,()=>{
  if(busy||working||frames.length>=MAX)return;
  const i=frames.indexOf(selection), f=frames[i], p=splitRange(f,at,offsetOf(f));
  if(!p){say('نشانگر باید دست‌کم نیم ثانیه از هر لبهٔ ویدئو فاصله داشته باشد.');return;}
  const cut=Math.floor(at);const start={...f,ms:p[0]}, end={...f,in:f.in+p[0],ms:p[1]};
  splitBookmark={before:f,start,end,cut:p[0]};
  frames.splice(i,1,start,end);selection=end;edit();refresh();seek(cut);
  say('ویدئو تقسیم شد؛ صدا و زیرنویس روی زمان قبلی باقی ماندند.');
 });
 const del=button('حذف قطعه',clipEdit,()=>{const i=frames.indexOf(selection);if(i<0||busy||working)return;
  const [removed]=frames.splice(i,1);selection=null;
  if(!removed.video||!frames.some(f=>f.video===removed.video))release(removed);
  edit();refresh();
 });
 const mute=button('حذف مسیر صدا',voiceEdit,()=>{++audioEpoch;edit();audio.removeAttribute('src');audio.load();if(soundURL)URL.revokeObjectURL(soundURL);soundURL=null;narration=null;soundMs=soundOffset=soundTrim=soundLength=0;mic.value='';refresh()});
 const retiredVideos=new WeakSet();
 function release(x){if(x.bitmap)x.bitmap.close?.();if(x.video&&!retiredVideos.has(x.video)){retiredVideos.add(x.video);x.video.pause();x.video.removeAttribute('src');x.video.load();URL.revokeObjectURL(x.url)}} 
 function splitRange(f,t,offset){
  if(!f?.video||!Number.isFinite(t))return null;
  const d=Math.floor(t-offset);
  return d>=500&&f.ms-d>=500?[d,f.ms-d]:null;
 }
 function syncSplit(){
  undoSplitButton.hidden=undoSplitIndex()<0;
  undoSplitButton.disabled=busy||working||undoSplitButton.hidden;
  splitVideo.hidden=!selection?.video;
  splitVideo.disabled=busy||working||frames.length>=MAX||!selection||!splitRange(selection,at,offsetOf(selection));
 }
 const offsetOf=x=>frames.slice(0,Math.max(0,frames.indexOf(x))).reduce((n,f)=>n+f.ms,0);
 const total=()=>frames.reduce((s,f)=>s+f.ms,0);
 const say=text=>{now.value=text};
 function cleanupDownload(){if(clipURL)URL.revokeObjectURL(clipURL);clipURL=null;link.hidden=true;link.removeAttribute('href');}
 function enabled(){syncSplit();syncCamera(false);const disabled=busy||working;pics.disabled=vids.disabled=mic.disabled=subtitles.disabled=clock.disabled=disabled;clipEdit.disabled=voiceEdit.disabled=easy.disabled=disabled;for(const x of tl.querySelectorAll('.story-lane button,.story-caption-row button,.story-motion-lane button'))x.disabled=disabled;play.disabled=exp.disabled=disabled||!frames.length;stop.disabled=!busy; for(const e of list.querySelectorAll('button,input'))e.disabled=disabled||e.dataset.boundary==='1';}
 function frameAt(t){let n=Math.max(0,Math.min(Math.max(0,total()-1),t));for(const f of frames){if(n<f.ms)return f;n-=f.ms;}return null;}
 function redrawTimeline(){
  pictureRow.replaceChildren();voiceRow.replaceChildren();ruler.replaceChildren();motionLane.replaceChildren();
  const timecode=t=>{const q=Math.round(t/100)/10,n=Math.floor(q/60);return String(n).padStart(2,'0')+':'+(q-n*60).toFixed(1).padStart(4,'0');};
  for(const t of rulerTicks(total())){const n=ui('span',timecode(t),ruler);n.style.left=100*t/total()+'%';if(t===0)n.className='first';if(t===total())n.className='last';}
  const end=Math.max(1,total()||soundOffset+soundLength);
  tl.style.setProperty('--story-progress',Math.min(100,100*at/end)+'%');
  readout.value=(at/1000).toFixed(3)+' / '+(total()/1000).toFixed(3)+' s';
  frames.forEach((f,i)=>{const label=(f.video?'ویدئو ':'عکس ')+(i+1);const z=button('',pictureRow,()=>{draft=null;selection=f;stopPlay();seek(offsetOf(f));redrawTimeline()});z.setAttribute('aria-label',label);z.title=f.name;z.setAttribute('aria-pressed',String(f===selection));z.style.flexBasis=(100*f.ms/end)+'%';
   if(f.bitmap){const mini=ui('canvas','',z);mini.width=64;mini.height=36;mini.setAttribute('aria-hidden','true');mini.getContext('2d')?.drawImage(f.bitmap,0,0,64,36);}
   ui('span',label,z);
  });
  let lead=0,points=0;
  for(const f of frames){const start=lead;for(const k of visibleKeys(f)){const marker=button('◆',motionLane,()=>{draft=null;selection=f;stopPlay();seek(start+k.at);redrawTimeline();});marker.style.left=100*(start+k.at)/end+'%';marker.setAttribute('aria-label',f.name+'، حرکت در '+timecode(start+k.at));marker.disabled=busy||working;points++;}lead+=f.ms;}
  motionLane.hidden=!points;
  stageSelection.textContent=selection?selection.name:'';stageSelection.hidden=!selection;
  empty.hidden=Boolean(frames.length);cv.hidden=!frames.length;tl.hidden=!box.open||!(frames.length||soundLength);
  if(narration&&soundLength>0&&soundOffset<end){const gap=ui('span','',voiceRow);gap.style.flexBasis=(100*soundOffset/end)+'%';const x=button('صدا',voiceRow,()=>{stopPlay();seek(soundOffset);voiceIn.focus()});x.style.flexBasis=(100*soundLength/end)+'%';}
  pictureRow.hidden=!frames.length;voiceRow.hidden=!soundLength||soundOffset>=end;
  const duration=total(), shown=subs.filter(c=>c.a<duration), absent=subs.length-shown.length;
  captionTrack.hidden=!subs.length||!duration;
  captionRow.replaceChildren();
  const maxVisible=300, omitted=Math.max(0,shown.length-maxVisible);
  captionWarning.hidden=!(absent||omitted);
  captionWarning.textContent=[absent?absent+' بند بعد از پایان کلیپ است و در خروجی نمی‌آید.':'',omitted?omitted+' بند دیگر در نوار نمایش داده نمی‌شود؛ خروجی تغییری نمی‌کند.':''].filter(Boolean).join(' ');
  for(const [i,c] of shown.slice(0,maxVisible).entries()){
   const t=Math.min(duration,c.b), stamp=n=>(n/1000).toFixed(3)+' ثانیه';
   const q=button('',captionRow,()=>{stopPlay();seek(c.a);});
   q.setAttribute('aria-label','بند '+(i+1)+'، '+stamp(c.a)+' تا '+stamp(t)+': '+c.text);
   q.title=c.text;const bar=ui('span','',q);bar.style.setProperty('--cue-start',100*c.a/end+'%');bar.style.setProperty('--cue-width',100*(t-c.a)/end+'%');
  }
  clipEdit.hidden=!selection;voiceEdit.hidden=!soundLength;syncSplit();drawInfo();
  geoTools.hidden=!selection?.bitmap;
  geoType.hidden=!selection?.geo;geoType.disabled=busy||working||!selection?.geo;
  geoType.value=selection?.geoLayer?.kind||'none';
  geoHint.textContent=selection?.geo?'این نقشهٔ مت‌استت با مختصات تأییدشده شناخته شد؛ مرز از ابتدای همین عکس رسم می‌شود.':'مختصات این عکس تأیید نشد. برای ترسیم دستی، از ابزار موشن استفاده کنید.';
  if(selection){widthEdit.value=selection.ms/1000;startEdit.parentElement.hidden=!selection.video;startEdit.value=(selection.in||0)/1000;left.disabled=frames.indexOf(selection)===0;right.disabled=frames.indexOf(selection)===frames.length-1;}
  voiceIn.value=soundOffset/1000;voiceCut.value=soundTrim/1000;voiceLen.value=soundLength/1000;renderKeyButtons();
 }
 function msInput(node){return node.value.trim()===''?NaN:Math.round(Number(node.value)*1000);}
 const changeClip=()=>{if(!selection)return;const n=msInput(widthEdit),s=selection.video?msInput(startEdit):0;
  if(!Number.isFinite(n)||!Number.isFinite(s)||n<500||n>30000||s<0||total()-selection.ms+n>LIMIT||(selection.video&&s+n>selection.srcMs)){say('مدت یا نقطهٔ شروع قطعه مجاز نیست.');redrawTimeline();return;}
  selection.ms=n;selection.in=s;edit();refresh();
 };
 widthEdit.onchange=startEdit.onchange=changeClip;
 voiceIn.onchange=voiceCut.onchange=voiceLen.onchange=()=>{const a=msInput(voiceIn),b=msInput(voiceCut),l=msInput(voiceLen);
  if(![a,b,l].every(Number.isFinite)||a<0||b<0||l<100||a+l>LIMIT||b+l>soundMs){say('بازهٔ صدا معتبر نیست.');redrawTimeline();return;}
  soundOffset=a;soundTrim=b;soundLength=l;edit();refresh();
 };
 function pauseVid(){activeVid?.pause();activeVid=null;}
 function paint(t){
  ctx.fillStyle='#10182b';ctx.fillRect(0,0,540,960);ctx.direction='rtl';ctx.textAlign='center';ctx.font='25px sans-serif';ctx.fillStyle='#fff';if(easyEnabled.checked)paintTitle(ctx,cleanTitle(headline.value));else ctx.fillText('مت‌استت',270,39);
  const f=frameAt(t);
  if(!f?.video)pauseVid();
  if(f){
   const b=f.video||f.bitmap, w=f.video?b.videoWidth:b.width,h=f.video?b.videoHeight:b.height;
   if(f.video){
    if(activeVid!==b){pauseVid();activeVid=b;}
    const pos=(f.in+Math.max(0,Math.min(f.ms-1,t-offsetOf(f))))/1000;
    if((!playing&&!drawing)||Math.abs(b.currentTime-pos)>.15){if(!b.seeking&&Math.abs(b.currentTime-pos)>.012)b.currentTime=pos;}
    if((playing||drawing)&&b.paused&&!b.seeking)b.play().catch(()=>{});
    if(w&&h&&b.readyState>=2){const z=Math.min(540/w,764/h);ctx.drawImage(b,(540-w*z)/2,65+(764-h*z)/2,w*z,h*z);}
   }else if(w&&h){
    const p=photoRect(f), cast=([u,v])=>[p.x+u*p.w,p.y+v*p.h];
    const local=Math.max(0,t-offsetOf(f)), g=cameraGeometry(p,motionAt(renderKeys(f),local));
    ctx.save();ctx.beginPath();ctx.rect(0,65,540,764);ctx.clip();ctx.transform(...g.matrix);
    ctx.drawImage(b,p.x,p.y,p.w,p.h);ctx.beginPath();ctx.rect(p.x,p.y,p.w,p.h);ctx.clip();
    if(f.geoLayer?.shape)renderBoundary(ctx,f.geoLayer.shape,p,local/Math.min(1000,Math.max(100,f.ms-60)));
    if(f.marks?.length)paintMarks(ctx,f.marks,local,cast);
    if(draft?.f===f&&!drawing&&!playing){
     for(const u of draft.points){const [x,y]=cast(u);ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle='#ffb445';ctx.fill();}
    }
    ctx.restore();
   }
  }
  if(easyEnabled.checked){paintCaption(ctx,subs,msCaption(t));return;}
  const cap=active(subs,msCaption(t));
  if(cap){ctx.font='25px sans-serif';cap.split('\n').slice(0,3).forEach((line,i)=>ctx.fillText(line,270,865+i*31,515));}
 }
 function seek(t){at=Math.max(0,Math.min(t,total()));clock.value=String(Math.floor(at));speakSeekTime();readout.value=(at/1000).toFixed(3)+' / '+(total()/1000).toFixed(3)+' s';syncSplit();syncCamera();tl.style.setProperty('--story-progress',Math.min(100,100*at/Math.max(1,total()||soundOffset+soundLength))+'%');paint(at);}
 function stopPlay(){playing=false;cancelAnimationFrame(raf);audio.pause();pauseVid();play.textContent='پخش پیش‌نمایش کلیپ';syncCamera(false);}
 function edit(){draft=null;stopPlay();seek(Math.min(at,total()));cleanupDownload();}
 function refresh(){
  list.replaceChildren();
  frames.forEach((f,i)=>{
   if(f.video)return;const item=ui('li','',list); const title=ui('span',f.name,item);
   const l=ui('label',' مدت (ثانیه) ',item), n=ui('input','',l);n.type='number';n.min='.5';n.max='30';n.step='.25';n.value=String(f.ms/1000);n.setAttribute('aria-label','مدت عکس '+(i+1));
   n.onchange=()=>{const v=Math.round(1000*Number(n.value));if(v<500||v>30000||!Number.isFinite(v)||total()-f.ms+v>LIMIT){n.value=String(f.ms/1000);say('مدت هر عکس باید ۰٫۵ تا ۳۰ ثانیه، و کل کلیپ تا ۹۰ ثانیه باشد.');return;}f.ms=v;edit();refresh();};
   const mv=(d)=>()=>{[frames[i],frames[i+d]]=[frames[i+d],frames[i]];edit();refresh();};
   for(const [label,d] of [['جلوتر',-1],['عقب‌تر',1]]){const b=button(label,item,mv(d));b.setAttribute('aria-label',label+' عکس '+(i+1));if(i+d<0||i+d>=frames.length)b.dataset.boundary='1';}
   const rm=button('حذف عکس',item,()=>{release(f);if(selection===f)selection=null;frames.splice(i,1);edit();refresh();});rm.setAttribute('aria-label','حذف عکس '+(i+1));
  });
  clock.max=String(total());speakSeekTime();plot.hidden=!box.open;redrawTimeline();enabled();paint(at);
 }
 box.addEventListener('toggle',()=>{plot.hidden=!box.open;tl.hidden=!box.open||!(frames.length||soundLength);if(!box.open)stopPlay();});
 pics.onchange=async()=>{
  const files=[...pics.files];pics.value='';if(!files.length)return;
  working=true;enabled();fileResults.replaceChildren();fileResults.hidden=true;
  let added=0,errors=0;
  try{
   for(const file of files.slice(0,MAX)){
    if(frames.length>=MAX||total()+3000>LIMIT){ui('li','ظرفیت پروژه پر شد: حداکثر ۲۰ قطعه یا ۹۰ ثانیه.',fileResults);errors++;break;}
    say('در حال باز کردن عکس '+(added+errors+1)+'…');
    try{
     const data=await readPhoto(file); const f={...data,ms:3000,name:file.name};
     frames.push(f);selection=f;added++;edit();plot.hidden=false;refresh();seek(offsetOf(f));
    }catch(e){errors++;ui('li',file.name+' : '+(e.message||'این عکس باز نشد.'),fileResults);}
   }
   if(files.length>MAX&&errors===0){errors++;ui('li','بیشتر از ۲۰ فایل در یک انتخاب بررسی نمی‌شود.',fileResults);}
   fileResults.hidden=errors===0;
   say(added?(added+' عکس اضافه شد'+(errors?'؛ جزئیات فایل‌های بازنشده پایین است.':'.')):'هیچ عکسی باز نشد. دلیل را پایین ببینید.');
   if(added){plot.scrollIntoView({block:'nearest'});}
  }finally{working=false;refresh();}
 };
 async function decodeVideo(file){
  if(!file.size||file.size>60_000_000||!(/\.(mp4|webm)$/i.test(file.name)||file.type.startsWith('video/')))throw Error('ویدئو: MP4 یا WebM تا ۶۰ مگابایت.');
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';
  const url=URL.createObjectURL(file), f={video,url,name:file.name,in:0};
  try{
   await new Promise((ok,no)=>{const timer=setTimeout(()=>finish(false),7000);
    function finish(yes){clearTimeout(timer);video.onloadeddata=video.onerror=null;yes?ok():no(Error('ویدئو در این مرورگر خوانده نشد.'))}
    video.onloadeddata=()=>finish(true);video.onerror=()=>finish(false);video.src=url;
   });
   f.srcMs=Math.floor(video.duration*1000);f.ms=Math.min(30_000,f.srcMs);
   if(!Number.isFinite(f.ms)||f.ms<500||!video.videoWidth||!video.videoHeight||video.videoWidth*video.videoHeight>9_000_000)throw Error('مدت یا ابعاد ویدئو پشتیبانی نمی‌شود.');
   video.addEventListener('seeked',()=>{if(!playing&&!drawing&&frameAt(at)?.video===video)paint(at)});
   return f;
  }catch(e){release(f);throw e}
 }
 vids.onchange=async()=>{
  const files=[...vids.files];vids.value='';if(!files.length||working||busy)return;
  working=true;enabled();fileResults.replaceChildren();fileResults.hidden=true;
  try{
   const {accepted,rejected,omitted}=await acceptVideoBatch(files,{existing:frames.length,elapsed:total(),decode:decodeVideo,dispose:release,
    onRead:(file)=>say('در حال خواندن '+file.name+'…')});
   for(const [file,why] of rejected)ui('li',file.name+' : '+why,fileResults);
   if(omitted)ui('li',omitted+' فایل بررسی نشد؛ حداکثر ۲۰ ویدئو در هر انتخاب.',fileResults);
   fileResults.hidden=!(rejected.length||omitted);
   if(!accepted.length){
    say('هیچ ویدئویی اضافه نشد. جزئیات فایل‌های ردشده را پایین ببینید.');
    return;
   }
   frames.push(...accepted);selection=accepted[0];edit();seek(offsetOf(selection));
   say(accepted.length+' ویدئو اضافه شد.'+(rejected.length||omitted?' جزئیات فایل‌های ردشده پایین است.':'')+' صدای اصلی ویدئو در این حالت استفاده نمی‌شود.');
  }finally{working=false;refresh()}
 };
 mic.onchange=()=>{
  const f=mic.files[0], epoch=++audioEpoch;if(!f)return;
  if(f.size>35_000_000||(f.type&&!f.type.startsWith('audio/')&&f.type!=='application/octet-stream')){say('یک فایل صوتی معتبر تا ۳۵ مگابایت انتخاب کنید.');return;}
  edit();if(soundURL)URL.revokeObjectURL(soundURL);
  soundURL=URL.createObjectURL(f);narration=f;audio.src=soundURL;
  soundMs=soundOffset=soundTrim=soundLength=0;refresh();
  audio.onloadedmetadata=()=>{if(epoch===audioEpoch&&Number.isFinite(audio.duration)){soundMs=Math.floor(1000*audio.duration);soundLength=Math.min(LIMIT,soundMs);refresh();say('صدا اضافه شد.');}};
  audio.onerror=()=>{if(epoch===audioEpoch){narration=null;soundMs=soundLength=0;refresh();say('مرورگر نتوانست صدا را بخواند.');}};
 };
 subtitles.onchange=async()=>{
  const f=subtitles.files[0],epoch=++srtEpoch;if(!f)return;
  try{if(f.size>2_000_000)throw Error('فایل زیرنویس بیش از حد بزرگ است.');
   const x=parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(epoch!==srtEpoch||busy)return;subs=x;edit();refresh();say('زیرنویس اضافه شد.');
  }catch(e){if(epoch===srtEpoch)say(e.message);}
 };
 clock.oninput=()=>{stopPlay();seek(Number(clock.value));};
 clock.addEventListener('keydown',e=>{
  if(clock.disabled||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!frames.length)return;
  const length=total(),t=Math.floor(at),step=e.shiftKey?1000:100;
  let target;
  switch(e.key){
   case 'ArrowLeft':case 'ArrowDown':target=t-step;break;
   case 'ArrowRight':case 'ArrowUp':target=t+step;break;
   case 'Home':target=0;break;
   case 'End':target=length;break;
   case 'PageUp':case 'PageDown':{
    let sum=0;const boundaries=[0,...frames.map(f=>sum+=f.ms)];
    target=e.key==='PageUp'?(boundaries.find(n=>n>t)??length):(boundaries.findLast(n=>n<t)??0);
    break;
   }
   default:return;
  }
  e.preventDefault();stopPlay();seek(Math.min(length,Math.max(0,target)));
 });

 async function previewPlay(){
  if(draft){drawInfo('اول علامت را ثبت یا لغو کنید.');return;}
  if(playing){stopPlay();return;} if(!frames.length||busy)return;
  if(at>=total())seek(0);const origin=at, t0=performance.now();
  playing=true;syncCamera(false);play.textContent='توقف پیش‌نمایش کلیپ';
  let soundStarted=false;
  const align=()=>{const p=at-soundOffset;if(narration&&soundLength&&p>=0&&p<soundLength){
    if(!soundStarted){soundStarted=true;audio.currentTime=(soundTrim+p)/1000;audio.play().catch(()=>say('پخش صوت در این مرورگر ممکن نیست.'))}
   }else audio.pause();};
  align();
  const tick=t=>{if(!playing)return;const end=total();seek(Math.min(end,origin+t-t0));align();if(at>=end){stopPlay();return;}raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);
 }
 async function render(){
  if(draft){drawInfo('اول علامت را ثبت یا لغو کنید.');return;}
  if(busy||!frames.length)return;
  const options=['video/webm;codecs=vp8,opus','video/webm','video/mp4'];
  const mime=globalThis.MediaRecorder&&options.find(v=>MediaRecorder.isTypeSupported(v));
  if(!mime||!cv.captureStream){say('این مرورگر خروجی ویدئو ندارد. صفحه را در Chrome یا Firefox مستقل باز کنید.');return;}
  const extension=mime.startsWith('video/mp4')?'mp4':'webm';
  stopPlay();cleanupDownload(); ++srtEpoch; const controller=abort=new AbortController();
  busy=true;enabled();drawInfo();say('در حال ساخت آفلاین کلیپ…');
  let ac=null,destination=null,sound=null,stream=null,record=null,timer=0,frame=0,err=null;
  const stopRecord=e=>{if(e)err=e;if(record?.state==='recording')record.stop();};
  const cancel=()=>stopRecord(Error('ساخت کلیپ متوقف شد.'));
  const visibility=()=>{if(document.hidden)controller.abort();};
  try{
   const length=total(),chunks=[];
   if(narration&&soundLength&&soundOffset<length){
    ac=new AudioContext({sampleRate:48000});await ac.resume();
    const buf=await ac.decodeAudioData(await narration.arrayBuffer());
    sound=ac.createBufferSource();sound.buffer=buf;destination=ac.createMediaStreamDestination();sound.connect(destination);
   }
   if(controller.signal.aborted||document.hidden)throw Error('ساخت کلیپ متوقف شد.');
   drawing=true;paint(0);stream=cv.captureStream(24);
   if(destination)for(const t of destination.stream.getAudioTracks())stream.addTrack(t);
   if(stream.getVideoTracks().length!==1)throw Error('تصویر خروجی در دسترس نیست.');
   record=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1800000,audioBitsPerSecond:96000});
   const done=new Promise((resolve,reject)=>{
    record.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    record.onerror=()=>stopRecord(Error('ساخت کلیپ ناموفق بود.'));
    record.onstop=()=>{if(err||!chunks.length)reject(err||Error('فایل خروجی خالی است.'));else resolve(new Blob(chunks,{type:mime.split(';')[0]}));};
   });
   controller.signal.addEventListener('abort',cancel,{once:true});document.addEventListener('visibilitychange',visibility);
   const start=performance.now(), acStart=ac?.currentTime;
   record.start(250);if(sound)sound.start(acStart+soundOffset/1000,soundTrim/1000,Math.min(soundLength,length-soundOffset)/1000);
   const draw=t=>{if(record?.state!=='recording')return;const elapsed=ac?(ac.currentTime-acStart)*1000:t-start;
    if(elapsed>=length){stopRecord();return;}paint(elapsed);frame=requestAnimationFrame(draw);};
   frame=requestAnimationFrame(draw);timer=setTimeout(()=>stopRecord(Error('ساخت کامل نشد؛ فایل ناقص ذخیره نشد.')),length+5000);
   const blob=await done;clipURL=URL.createObjectURL(blob);link.download='metstat-weather-clip.'+extension;link.href=clipURL;link.hidden=false;link.scrollIntoView({block:'nearest'});say('کلیپ آماده است.');
  }catch(e){say(e.message);}
  finally{
   controller.signal.removeEventListener('abort',cancel);document.removeEventListener('visibilitychange',visibility);
   cancelAnimationFrame(frame);clearTimeout(timer);try{sound?.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());destination?.stream.getTracks().forEach(t=>t.stop());
   if(ac&&ac.state!=='closed')await ac.close().catch(()=>{});
   drawing=false;pauseVid();busy=false;abort=null;enabled();drawInfo();paint(at);
  }
 }
 addEventListener('pagehide',e=>{stopPlay();abort?.abort();if(!e.persisted){if(soundURL)URL.revokeObjectURL(soundURL);cleanupDownload();frames.forEach(release);}});
 refresh();paint(0);
}
