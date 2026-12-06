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
if(mode==='photo'||mode==='phenomena'){
 $('note').textContent=mode==='photo'?'منحنی مستقل RGB و تنظیم نور؛ خروجی PNG حداکثر ضلع ۲۰۴۸ پیکسل.':'برآورد پوشش ابر از تصویر روزِ عمدتاً آسمان، همراه کنترل کیفیت RGB؛ بدون مدل طبقه‌بندی پدیده.';
 const [f,file]=choose('image/jpeg,image/png,image/webp',20e6);let source=null;
 const wantsHist=mode==='photo'; let histLib=null;
 const hist=wantsHist?el('canvas','',preview):null;
 if(hist){hist.width=320;hist.height=90;hist.hidden=true;hist.style.maxWidth='100%';hist.setAttribute('role','img');hist.setAttribute('aria-label','هیستوگرام روشنایی و کانال‌های قرمز، سبز و آبی تصویر ویرایش‌شده');}
 const sliders=mode==='photo'?['قرمز','سبز','آبی'].map(c=>[0,.25,.5,.75,1].map((v,i)=>field(`${c} · نقطه ${i+1}`,'range',v,0,1,.01))):[];
 function render(){if(!source)return;draw(source,source.width,source.height);if(sliders.length){const lut=sliders.map(a=>toneLut(a.map(i=>+i.value))),d=ctx.getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<d.data.length;i+=4)for(let c=0;c<3;c++)d.data[i+c]=lut[c][d.data[i+c]];ctx.putImageData(d,0,0);if(histLib)histLib.showHistogram(hist,histLib.histogram(d));}}
 f.onchange=async()=>{const token=++generation;try{const b=await bitmap(file());if(token!==generation){b.close();return}source?.close();source=b;render();if(mode==='phenomena')sky();else if(!histLib){import('./photo-histogram-d65d0b5ec787.mjs').then(m=>{histLib=m;if(token===generation)render()}).catch(()=>{});}say('تصویر آماده است')}catch(e){say(e.message)}};
 if(mode==='photo'){for(const a of sliders)for(const x of a)x.onchange=render;btn('بازنشانی منحنی‌ها',()=>{for(const a of sliders)a.forEach((x,i)=>x.value=i/4);render()});btn('ذخیره PNG',async()=>{if(!source)throw Error('ابتدا عکس انتخاب کنید');save(await png(canvas),'metstat-photo.png')})}
 else btn('تحلیل مجدد',()=>{if(!source)throw Error('ابتدا عکس انتخاب کنید');sky()});
 addEventListener('pagehide',()=>source?.close());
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
   .then(()=>import('./clip-builder-timeline-2ed89c93f649.mjs')).then(m=>m.mountClipBuilder(ctrl,preview)).catch(()=>say('ابزار ساخت کلیپ آماده نشد.'));
}
