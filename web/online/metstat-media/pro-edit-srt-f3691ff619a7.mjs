import {parse,retime,active as activeSubtitle,srt} from './subtitle-timeline-e543b9729722.mjs';
import {initTimeline,span,at,split,remove} from './pro-timeline-6fbe61399d88.mjs';
export function mountProEditor(host,stage){
 const el=(p,t,s)=>{const n=document.createElement(t);if(s)n.textContent=s;p.append(n);return n;};
 const right=el(host,'section');right.className='pro-tools';host.prepend(right);right.setAttribute('aria-label','ابزار تدوین');
 el(right,'h2','تدوین ویدئو');const status=el(right,'p');status.setAttribute('role','status');
 const label=el(right,'label','ویدئوی محلی');const picker=el(label,'input');picker.type='file';picker.accept='video/*';
 const captionLabel=el(right,'label','زیرنویس محلی SRT');const capFile=el(captionLabel,'input');capFile.type='file';capFile.accept='.srt,application/x-subrip';
 const capStatus=el(right,'p');capStatus.setAttribute('role','status');
 const command=(p,s,fn)=>{const n=el(p,'button',s);n.type='button';n.onclick=fn;return n;};
 const view=el(stage,'section');view.className='pro-stage';stage.prepend(view);view.setAttribute('aria-label','پیش‌نمایش تدوین');
 const media=el(view,'video');media.playsInline=true;media.preload='metadata';media.setAttribute('aria-label','ویدئوی تدوین');
 const caption=el(view,'p');caption.className='pro-caption';caption.setAttribute('aria-label','زیرنویس ویدئو');caption.hidden=true;
 const transport=el(view,'div');transport.className='pro-transport';
 const clipList=el(view,'ol');clipList.className='pro-clips';clipList.setAttribute('aria-label','قطعه‌های تایم‌لاین');
 const timeline=el(transport,'input');timeline.type='range';timeline.min=0;timeline.step=1;timeline.dir='ltr';timeline.setAttribute('aria-label','زمان تایم‌لاین');
 const timer=el(transport,'output','۰٫۰۰۰');
 let clips=[],history=[],cursor=0,index=0,url='',raf=0;
 let cues=[], retimed=[], captionSeq=0, captionError='', exportUrl='';
 const changeCaptions=()=>{try{retimed=retime(cues,clips);captionError='';}catch(e){retimed=[];captionError=e.message;}};
 const notify=t=>{status.textContent=t;};
 const duration=()=>span(clips);
 const bounded=t=>Math.min(duration(),Math.max(0,Math.round(t)));
 function go(t){if(!clips.length)return;cursor=bounded(t);const pos=at(clips,cursor);index=pos.index;media.currentTime=pos.sourceMs/1000;paint();}
 function paint(){
  timeline.max=duration();timeline.value=cursor;
  timer.value=(cursor/1000).toFixed(3)+' / '+(duration()/1000).toFixed(3);
  seekButton.disabled=!clips.length;
  undo.disabled=!history.length;
  cut.disabled=!clips.length;
  del.disabled=clips.length<2;
  if(saveSrt)saveSrt.disabled=!retimed.length;
  const message=activeSubtitle(retimed,cursor);
  if(caption.textContent!==message)caption.textContent=message;
  caption.hidden=!message;
  [...clipList.children].forEach((li,i)=>li.firstChild.setAttribute('aria-current',i===index?'true':'false'));
 }
 function sync(){
  if(!clips.length||media.paused)return;
  const s=clips[index],offset=clips.slice(0,index).reduce((n,c)=>n+c.outMs-c.inMs,0);
  const t=Math.round(media.currentTime*1000);
  if(t>=s.outMs){
   if(index===clips.length-1){media.pause();go(duration());return;}
   go(offset+s.outMs-s.inMs);
  }else {cursor=bounded(offset+Math.max(0,t-s.inMs));paint();}
  raf=requestAnimationFrame(sync);
 }
 function list(){
  changeCaptions();clipList.replaceChildren();let base=0;
  clips.forEach((c,i)=>{const pos=base; base+=c.outMs-c.inMs;
   const n=el(clipList,'li');
   command(n,'قطعهٔ '+(i+1)+' • '+((c.outMs-c.inMs)/1000).toFixed(3)+' ثانیه',()=>{media.pause();go(pos);});
  });
  paint();
 }
 function change(next,t){
  if(next===clips){notify('نشانگر را داخل یک قطعه بگذارید.');return;}
  media.pause();history.push(clips);if(history.length>50)history.shift();clips=next;list();go(t);
 }
 const seekButton=command(transport,'پخش / مکث',async()=>{
  if(!media.paused){media.pause();return;}
  if(clips.length){if(cursor>=duration())go(0);try{await media.play()}catch{notify('پخش این فایل در مرورگر ممکن نبود.');}}
 });
 const saveSrt=command(right,'دانلود زیرنویس تدوین‌شده',()=>{
  if(!retimed.length)return;
  if(exportUrl)URL.revokeObjectURL(exportUrl);
  exportUrl=URL.createObjectURL(new Blob([srt(retimed)],{type:'application/x-subrip;charset=utf-8'}));
  const a=document.createElement('a');a.href=exportUrl;a.download='metstat-edited.srt';a.click();
 });
 capFile.onchange=async()=>{
  const ticket=++captionSeq;const f=capFile.files[0];cues=[];changeCaptions();paint();capStatus.textContent='';
  if(!f)return;
  try{if(f.size>2e6)throw Error('حجم فایل زیرنویس بیش از ۲ مگابایت است.');
   const next=parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
   if(ticket!==captionSeq)return;
   cues=next;changeCaptions();paint();capStatus.textContent=captionError||'زیرنویس محلی بارگذاری شد.';
  }catch(e){if(ticket===captionSeq)capStatus.textContent=e instanceof TypeError?'کدگذاری زیرنویس باید UTF-8 باشد.':e.message;}
 };
 const cut=command(right,'تقسیم در نشانگر',()=>change(split(clips,cursor),cursor));
 const del=command(right,'حذف قطعهٔ انتخاب‌شده',()=>change(remove(clips,index),clips.slice(0,index).reduce((n,s)=>n+s.outMs-s.inMs,0)));
 const undo=command(right,'برگرداندن آخرین تغییر',()=>{
  if(history.length){media.pause();clips=history.pop();list();go(cursor);notify('تغییر قبلی برگشت.');}
 });
 timeline.oninput=()=>{media.pause();go(+timeline.value);};
 media.onplay=()=>{cancelAnimationFrame(raf);sync();};
 media.onpause=()=>cancelAnimationFrame(raf);
 picker.onchange=async()=>{
   media.pause();clips=[];history=[];cursor=index=0;list();
   if(url)URL.revokeObjectURL(url);
   url='';const f=picker.files[0];
   if(!f||f.size>180e6||!f.type.startsWith('video/')){media.removeAttribute('src');media.load();return;}
   url=URL.createObjectURL(f);media.src=url;media.load();
 };
 media.onloadedmetadata=()=>{try{clips=initTimeline(Math.round(media.duration*1000));list();go(0);notify('فایل آمادهٔ تدوین است. تغییرات روی فایل اصلی ذخیره نمی‌شوند.');}catch(e){notify(e.message)}};
 media.onerror=()=>{if(media.currentSrc)notify('خواندن این ویدئو ممکن نیست.');};
 addEventListener('pagehide',()=>{cancelAnimationFrame(raf);if(url)URL.revokeObjectURL(url);if(exportUrl)URL.revokeObjectURL(exportUrl);},{once:true});
 list();
}
