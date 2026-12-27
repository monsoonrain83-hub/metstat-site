// Proposal, Ali-only preprocessor: exact existing weatherNumber remains default.
export function makeAliWeatherText(weatherNumber,basic){
const opts={normalizeArabicChars:true,normalizeWhitespace:true,fixPunctuationSpacing:true,normalizeZwnj:true};
const digits='0-9۰-۹٠-٩';
const D='['+digits+']';
const simple='[+\\-−]?'+D+'+(?:[.٫]'+D+'+)?';
const grouped='[+\\-−]?'+D+'{1,3}(?:٬'+D+'{3})+(?:[.٫]'+D+'+)?';
const num='(?:'+grouped+'|'+simple+')';
// Only explicit weather units; no date, time, model ID, bare number or ambiguous ASCII comma.
const units=String.raw`میلی[ \u200c\u2011-]?متر|سانتی[ \u200c\u2011-]?متر|کیلومتر[ \t]+بر[ \t]+ساعت|متر[ \t]+بر[ \t]+ثانیه|هکتو[ \u200c\u2011-]?پاسکال|درجه(?:ٔ)?(?:[ \t]+سانتی[ \u200c\u2011-]?گراد)?|درصد|گره|km[ \t]*\/[ \t]*h|m[ \t]*\/[ \t]*s|متر(?![ \t]+بر)|kmh|kph|hpa|mm|cm|kn|kt|°[ \t]*c|°|[%٪]`;
const prefix=String.raw`(?<![\p{L}\p{N}\p{M}_./:,٫٬+\-−–])`;
const suffix=String.raw`(?![\p{L}\p{N}\p{M}_\u200c/／⁄∕]|[ \t]*[/／⁄∕])`;
const range=new RegExp(prefix+'('+num+')[ \\t]*(?:–|—|تا|-)[ \\t]*('+num+')[ \\t]*('+units+')'+suffix,'giu');
const single=new RegExp(prefix+'('+grouped+')[ \\t]*('+units+')'+suffix,'giu');
const meter=new RegExp(prefix+'('+simple+')[ \t]*(متر)(?![ \t]+بر)'+suffix,'giu');
const degree=new RegExp(prefix+'('+simple+')[ \\t]*(درجهٔ(?:[ \\t]+سانتی[ \\u200c\\u2011-]?گراد)?)'+suffix,'giu');
const hasLeft=/[\p{N}a-z]/iu;
function speak(n,u){
 const meterUnit=u==='متر'; const v0=weatherNumber(n.replaceAll('٬','')+' '+(meterUnit?'درجه':u.replace('درجهٔ','درجه'))); const v=meterUnit?v0.replace(/ درجه$/,' متر'):v0;
 return hasLeft.test(v)?null:v;
}
// Guard a shadow containing one digit per complete, unit-bearing range.
// Unconsumed signs/slash rates are never allowed to become partial speech.
const signs='[+−±∓﹣＋－\\p{Pd}]';
const detached=new RegExp(signs+'[\\s\\p{Cf}]+(?:تا[\\s\\p{Cf}]+)?[+\\-−]?'+D,'u');
const doubled=new RegExp(signs+'[\\s\\p{Cf}]*'+signs+'[\\s\\p{Cf}]*'+D,'u');
const orphanUnicode=new RegExp('(?:(?!-)\\p{Pd}|[±∓﹣＋－])[\\s\\p{Cf}]*'+D,'u');
const slashRate=new RegExp(num+'[ \\t]*(?:'+units+')[ \\t]*[/／⁄∕]','iu');
const residual=/[+−±∓﹣＋－/／⁄∕\p{Pd}]/u;
function malformed(s){
 const shadow=s.replace(range,(all,a,b,u)=>speak(a,u)&&speak(b,u)?'0':all);
 return detached.test(shadow)||doubled.test(shadow)||orphanUnicode.test(shadow)||slashRate.test(s);
}
function processText(input,on=false){
 let s=basic(input,opts);
 if(!on)return weatherNumber(s);
 const original=s,baseline=weatherNumber(s);
 if(malformed(original))return original;
 s=s.replace(range,(all,a,b,u)=>{let x=speak(a,u),y=speak(b,u);return x&&y?x+' تا '+y:all;});
 s=s.replace(single,(all,n,u)=>speak(n,u)||all);
 s=s.replace(meter,(all,n,u)=>speak(n,u)||all);
 s=s.replace(degree,(all,n,u)=>speak(n,u)||all);
 const result=weatherNumber(s);
 // Even an unforeseen stray sign or slash may not pass a newly enabled numeric request.
 if(result!==baseline&&hasLeft.test(baseline)&&!hasLeft.test(result)&&residual.test(result))return original;
 return result;
}
return processText;
}

