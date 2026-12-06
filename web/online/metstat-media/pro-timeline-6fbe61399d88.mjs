const cap=1000, maxMs=86_400_000;
const checked=n=>Number.isSafeInteger(n)&&n>=0&&n<=maxMs;
export function initTimeline(end){
 if(!checked(end)||!end)throw Error('مدت ویدئو معتبر نیست.');
 return [{inMs:0,outMs:end}];
}
export function span(segments){return segments.reduce((n,s)=>n+s.outMs-s.inMs,0)}
export function at(segments,time){
 if(!checked(time)||!segments.length||time>span(segments))return null;
 let base=0;
 for(let i=0;i<segments.length;i++){
  const s=segments[i],end=base+s.outMs-s.inMs;
  if(time<end||i===segments.length-1)return {index:i,sourceMs:s.inMs+time-base,base};
  base=end;
 }
}
export function split(segments,time){
 const a=at(segments,time);if(!a||segments.length>=cap)return segments;
 const s=segments[a.index];if(a.sourceMs<=s.inMs||a.sourceMs>=s.outMs)return segments;
 return [...segments.slice(0,a.index),{inMs:s.inMs,outMs:a.sourceMs},{inMs:a.sourceMs,outMs:s.outMs},...segments.slice(a.index+1)];
}
export function remove(segments,index){
 if(segments.length<=1||!Number.isInteger(index)||index<0||index>=segments.length)return segments;
 return segments.filter((_,i)=>i!==index);
}
