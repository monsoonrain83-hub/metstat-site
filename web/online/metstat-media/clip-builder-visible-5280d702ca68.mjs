/* SPDX-License-Identifier: GPL-3.0-or-later */
import {parse,active} from './subtitle-timeline-e543b9729722.mjs';
const ui=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e};
const msCaption=t=>Math.floor(t+1e-6);
const allowed=new Set(['image/png','image/jpeg','image/webp']);
const LIMIT=90_000, MAX=20;
export function mountClipBuilder(host, view){
 const box=ui('details','',host), name=ui('summary','ساخت کلیپ از عکس و نقشه',box);
 host.prepend(box); box.open=true;
 const makeFile=(text,accept,multiple=false)=>{
  const l=ui('label',text,box), e=ui('input','',l);e.type='file';e.accept=accept;e.multiple=multiple;e.style.width="100%";return e;
 };
 const pics=makeFile('افزودن عکس‌ها یا نقشه‌ها','image/png,image/jpeg,image/webp',true);
 const mic=makeFile('صدای گوینده','audio/*');
 const subtitles=makeFile('زیرنویس SRT','.srt');
 ui('p','عکس‌ها و صدا در مرورگر می‌مانند.',box);
 const list=ui('ol','',box);list.setAttribute('aria-label','ترتیب عکس‌ها');
 const now=ui('output','',box);now.setAttribute('aria-live','polite');
 const toolbar=ui('div','',box);
 const button=(text,parent,fn)=>{const e=ui('button',text,parent);e.type='button';e.addEventListener('click',fn);return e};
 const plot=ui('section','',view);plot.hidden=true;view.prepend(plot);plot.setAttribute('aria-label','پیش‌نمایش ساخت کلیپ');
 const cv=ui('canvas','',plot);cv.width=540;cv.height=960;cv.style.maxWidth='100%';cv.style.height='auto';
 const ctx=cv.getContext('2d',{alpha:false}), clock=ui('input','',plot);
 clock.type='range';clock.min='0';clock.max='0';clock.step='1';clock.setAttribute('aria-label','زمان ساخت کلیپ');
 const audio=ui('audio','',plot);audio.preload='metadata';
 const play=button('پخش پیش‌نمایش کلیپ',toolbar,previewPlay);
 const exp=button('خروجی کلیپ WebM',toolbar,render);
 const stop=button('توقف خروجی',toolbar,()=>abort?.abort());
 const link=ui('a','دریافت کلیپ',toolbar);link.hidden=true;link.download='metstat-weather-clip.webm';
 let frames=[], narration=null, soundURL=null, subs=[], audioEpoch=0, srtEpoch=0, at=0, playing=false, raf=0, busy=false, working=false, abort=null, clipURL=null;
 const total=()=>frames.reduce((s,f)=>s+f.ms,0);
 const say=text=>{now.value=text};
 function cleanupDownload(){if(clipURL)URL.revokeObjectURL(clipURL);clipURL=null;link.hidden=true;link.removeAttribute('href');}
 function enabled(){const disabled=busy||working;pics.disabled=mic.disabled=subtitles.disabled=clock.disabled=disabled;play.disabled=exp.disabled=disabled||!frames.length;stop.disabled=!busy; for(const e of list.querySelectorAll('button,input'))e.disabled=disabled||e.dataset.boundary==='1';}
 function frameAt(t){let n=Math.max(0,Math.min(Math.max(0,total()-1),t));for(const f of frames){if(n<f.ms)return f;n-=f.ms;}return null;}
 function paint(t){
  ctx.fillStyle='#10182b';ctx.fillRect(0,0,540,960);ctx.direction='rtl';ctx.textAlign='center';ctx.font='25px sans-serif';ctx.fillStyle='#fff';ctx.fillText('مت‌استت',270,39);
  const f=frameAt(t);
  if(f){const b=f.bitmap,z=Math.min(540/b.width,764/b.height);ctx.drawImage(b,(540-b.width*z)/2,65+(764-b.height*z)/2,b.width*z,b.height*z);}
  const cap=active(subs,msCaption(t));
  if(cap){ctx.font='25px sans-serif';cap.split('\n').slice(0,3).forEach((line,i)=>ctx.fillText(line,270,865+i*31,515));}
 }
 function seek(t){at=Math.max(0,Math.min(t,total()));clock.value=String(Math.floor(at));paint(at);}
 function stopPlay(){playing=false;cancelAnimationFrame(raf);audio.pause();play.textContent='پخش پیش‌نمایش کلیپ';}
 function edit(){stopPlay();seek(Math.min(at,total()));cleanupDownload();}
 function refresh(){
  list.replaceChildren();
  frames.forEach((f,i)=>{
   const item=ui('li','',list); const title=ui('span',f.name,item);
   const l=ui('label',' مدت (ثانیه) ',item), n=ui('input','',l);n.type='number';n.min='.5';n.max='30';n.step='.25';n.value=String(f.ms/1000);n.setAttribute('aria-label','مدت عکس '+(i+1));
   n.onchange=()=>{const v=Math.round(1000*Number(n.value));if(v<500||v>30000||!Number.isFinite(v)||total()-f.ms+v>LIMIT){n.value=String(f.ms/1000);say('مدت هر عکس باید ۰٫۵ تا ۳۰ ثانیه، و کل کلیپ تا ۹۰ ثانیه باشد.');return;}f.ms=v;edit();clock.max=String(total());};
   const mv=(d)=>()=>{[frames[i],frames[i+d]]=[frames[i+d],frames[i]];edit();refresh();};
   for(const [label,d] of [['جلوتر',-1],['عقب‌تر',1]]){const b=button(label,item,mv(d));b.setAttribute('aria-label',label+' عکس '+(i+1));if(i+d<0||i+d>=frames.length)b.dataset.boundary='1';}
   const rm=button('حذف عکس',item,()=>{f.bitmap.close();frames.splice(i,1);edit();refresh();});rm.setAttribute('aria-label','حذف عکس '+(i+1));
  });
  clock.max=String(total());plot.hidden=!box.open||!frames.length;enabled();paint(at);
 }
 box.addEventListener('toggle',()=>{plot.hidden=!box.open||!frames.length;if(!box.open)stopPlay();});
 pics.onchange=async()=>{
  const files=[...pics.files];pics.value='';
  if(!files.length||files.length+frames.length>MAX||total()+files.length*3000>LIMIT){say('حداکثر ۲۰ عکس و ۹۰ ثانیه در هر کلیپ.');return;}
  const ready=[];working=true;enabled();
  try{
   for(const f of files){
    if(!allowed.has(f.type)||f.size>15_000_000)throw Error('فقط PNG، JPEG و WebP تا ۱۵ مگابایت.');
    const b=await createImageBitmap(f);
    if(b.width*b.height>20_000_000){b.close();throw Error('ابعاد عکس بیش از حد است.');}
    if(Math.max(b.width,b.height)<=1200)ready.push({bitmap:b,ms:3000,name:f.name});
    else{
     const k=1200/Math.max(b.width,b.height), w=Math.max(1,Math.round(b.width*k)),h=Math.max(1,Math.round(b.height*k));
     try{const scaled=await createImageBitmap(b,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'});ready.push({bitmap:scaled,ms:3000,name:f.name});}finally{b.close();}
    }
   }
   frames.push(...ready);edit();say(frames.length+' عکس در کلیپ');
  }catch(e){for(const x of ready)x.bitmap.close();say(e.message);}
  finally{working=false;refresh();}
 };
 mic.onchange=()=>{
  const f=mic.files[0], epoch=++audioEpoch;if(!f)return;
  if(f.size>35_000_000||!f.type.startsWith('audio/')){say('یک فایل صوتی معتبر تا ۳۵ مگابایت انتخاب کنید.');return;}
  edit();if(soundURL)URL.revokeObjectURL(soundURL);
  soundURL=URL.createObjectURL(f);narration=f;audio.src=soundURL;
  audio.onloadedmetadata=()=>{if(epoch===audioEpoch)say('صدای گوینده اضافه شد.');};
  audio.onerror=()=>{if(epoch===audioEpoch){narration=null;say('مرورگر نتوانست صدا را بخواند.');}};
 };
 subtitles.onchange=async()=>{
  const f=subtitles.files[0],epoch=++srtEpoch;if(!f)return;
  try{if(f.size>2_000_000)throw Error('فایل زیرنویس بیش از حد بزرگ است.');
   const x=parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(epoch!==srtEpoch||busy)return;subs=x;edit();say('زیرنویس اضافه شد.');
  }catch(e){if(epoch===srtEpoch)say(e.message);}
 };
 clock.oninput=()=>{stopPlay();seek(Number(clock.value));};
 async function previewPlay(){
  if(playing){stopPlay();return;} if(!frames.length||busy)return;
  if(at>=total())seek(0);const origin=at, t0=performance.now();
  playing=true;play.textContent='توقف پیش‌نمایش کلیپ';
  const audible=narration&&Number.isFinite(audio.duration)&&origin/1000<audio.duration;
  if(audible){audio.currentTime=origin/1000;audio.play().catch(()=>say('پخش صوت در این مرورگر ممکن نیست.'));}
  const tick=t=>{if(!playing)return;const end=total();seek(Math.min(end,origin+t-t0));if(at>=end){stopPlay();return;}raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);
 }
 async function render(){
  if(busy||!frames.length)return;
  const options=['video/webm;codecs=vp8,opus','video/webm','video/mp4'];
  const mime=globalThis.MediaRecorder&&options.find(v=>MediaRecorder.isTypeSupported(v));
  if(!mime||!cv.captureStream){say('خروجی کلیپ در این مرورگر پشتیبانی نمی‌شود.');return;}
  if(!mime.startsWith('video/webm')){say('این مرورگر خروجی WebM را پشتیبانی نمی‌کند.');return;}
  stopPlay();cleanupDownload(); ++srtEpoch; const controller=abort=new AbortController();
  busy=true;enabled();say('در حال ساخت آفلاین کلیپ…');
  let ac=null,destination=null,sound=null,stream=null,record=null,timer=0,frame=0,err=null;
  const stopRecord=e=>{if(e)err=e;if(record?.state==='recording')record.stop();};
  const cancel=()=>stopRecord(Error('ساخت کلیپ متوقف شد.'));
  const visibility=()=>{if(document.hidden)controller.abort();};
  try{
   const length=total(),chunks=[];
   if(narration){
    ac=new AudioContext({sampleRate:48000});await ac.resume();
    const buf=await ac.decodeAudioData(await narration.arrayBuffer());
    sound=ac.createBufferSource();sound.buffer=buf;destination=ac.createMediaStreamDestination();sound.connect(destination);
   }
   if(controller.signal.aborted||document.hidden)throw Error('ساخت کلیپ متوقف شد.');
   paint(0);stream=cv.captureStream(24);
   if(destination)for(const t of destination.stream.getAudioTracks())stream.addTrack(t);
   if(stream.getVideoTracks().length!==1)throw Error('تصویر خروجی در دسترس نیست.');
   record=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1800000,audioBitsPerSecond:96000});
   const done=new Promise((resolve,reject)=>{
    record.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    record.onerror=()=>stopRecord(Error('ساخت کلیپ ناموفق بود.'));
    record.onstop=()=>{if(err||!chunks.length)reject(err||Error('فایل خروجی خالی است.'));else resolve(new Blob(chunks,{type:'video/webm'}));};
   });
   controller.signal.addEventListener('abort',cancel,{once:true});document.addEventListener('visibilitychange',visibility);
   const start=performance.now(), acStart=ac?.currentTime;
   record.start(250);if(sound)sound.start(acStart);
   const draw=t=>{if(record?.state!=='recording')return;const elapsed=ac?(ac.currentTime-acStart)*1000:t-start;
    if(elapsed>=length){stopRecord();return;}paint(elapsed);frame=requestAnimationFrame(draw);};
   frame=requestAnimationFrame(draw);timer=setTimeout(()=>stopRecord(Error('ساخت کامل نشد؛ فایل ناقص ذخیره نشد.')),length+5000);
   const blob=await done;clipURL=URL.createObjectURL(blob);link.href=clipURL;link.hidden=false;say('کلیپ آماده است.');
  }catch(e){say(e.message);}
  finally{
   controller.signal.removeEventListener('abort',cancel);document.removeEventListener('visibilitychange',visibility);
   cancelAnimationFrame(frame);clearTimeout(timer);try{sound?.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());destination?.stream.getTracks().forEach(t=>t.stop());
   if(ac&&ac.state!=='closed')await ac.close().catch(()=>{});
   busy=false;abort=null;enabled();paint(at);
  }
 }
 addEventListener('pagehide',e=>{stopPlay();abort?.abort();if(!e.persisted){if(soundURL)URL.revokeObjectURL(soundURL);cleanupDownload();frames.forEach(f=>f.bitmap.close());}});
 enabled();paint(0);
}
