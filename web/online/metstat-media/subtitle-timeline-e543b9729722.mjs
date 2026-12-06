const LIMIT=2_000_000, MAX_CUES=4000, MAX_OUTPUT=16000;
const time='(\\d{2}):([0-5]\\d):([0-5]\\d)[,.](\\d{3})';
const stamp=new RegExp('^'+time+'[ \\t]+-->[ \\t]+'+time+'$');
const ms=([h,m,s,b])=>+h*3600000 + +m*60000 + +s*1000 + +b;
const fmt=n=>[Math.floor(n/3600000),Math.floor(n/60000)%60,Math.floor(n/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(n%1000).padStart(3,'0');
export function parse(raw){
 if(typeof raw!=='string'||raw.length>LIMIT)throw Error('فایل SRT معتبر نیست یا خیلی بزرگ است.');
 const blocks=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n+/);
 if(!blocks[0]||blocks.length>MAX_CUES)throw Error('فایل SRT خالی است یا زیرنویس‌های زیادی دارد.');
 return blocks.map((v,i)=>{
  const lines=v.split('\n');
  if(!/^\d+$/.test(lines[0]?.trim()))throw Error('شمارهٔ زیرنویس '+(i+1)+' معتبر نیست.');
  const m=stamp.exec(lines[1]?.trim()||'');if(!m)throw Error('زمان زیرنویس '+(i+1)+' معتبر نیست.');
  const a=ms(m.slice(1,5)), b=ms(m.slice(5,9)), text=lines.slice(2).join('\n').trim();
  if(!text||a>=b)throw Error('متن یا بازهٔ زیرنویس '+(i+1)+' معتبر نیست.');
  return {a,b,text,id:i};
 }).sort((x,y)=>x.a-y.a||x.id-y.id);
}
export function retime(cues,clips){
 let cursor=0,n=0;const byId=new Map();
 for(const {inMs,outMs} of clips){
  if(!Number.isSafeInteger(inMs)||!Number.isSafeInteger(outMs)||inMs<0||outMs<=inMs||outMs>86400000||cursor+outMs-inMs>86400000)throw Error('بازهٔ تدوین معتبر نیست.');
  for(const cue of cues){
   if(cue.a>=outMs)break;
   if(cue.b<=inMs)continue;
   const a=cursor+Math.max(inMs,cue.a)-inMs,b=cursor+Math.min(outMs,cue.b)-inMs;
   const k=byId.get(cue.id)||[],last=k.at(-1);
   if(last?.b===a){last.b=b;continue;}
   if(++n>MAX_OUTPUT)throw Error('تعداد بازه‌های زیرنویس خروجی بیش از ظرفیت این نسخه است.');
   k.push({...cue,a,b});if(k.length===1)byId.set(cue.id,k);
  }
  cursor+=outMs-inMs;
 }
 return [...byId.values()].flat().sort((x,y)=>x.a-y.a||x.id-y.id);
}
export const active=(cues,at)=>cues.filter(x=>x.a<=at&&at<x.b).map(x=>x.text).join('\n');
export const srt=cues=>cues.map((x,i)=>[i+1,fmt(x.a)+' --> '+fmt(x.b),x.text,''].join('\n')).join('\n');
