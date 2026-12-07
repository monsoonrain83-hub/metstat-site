/* SPDX-License-Identifier: GPL-3.0-or-later */
const neutral={zoom:100,x:0,y:0,angle:0};
export const LIMIT=24;
export function putKeyframe(list,time,props,duration){
 if(!Array.isArray(list)||!Number.isFinite(time)||!Number.isFinite(duration)||duration<1)return list;
 const at=Math.max(0,Math.min(Math.floor(duration)-1,Math.round(time)));
 const {zoom,x,y,angle}=props;
 if(![[zoom,100,250],[x,-50,50],[y,-50,50],[angle,-180,180]].every(([v,a,b])=>Number.isFinite(v)&&v>=a&&v<=b))return list;
 if(list.length>=LIMIT&&!list.some(k=>k.at===at))return list;
 return [...list.filter(k=>k.at!==at),{at,zoom,x,y,angle}].sort((a,b)=>a.at-b.at);
}
export function motionAt(list,t){
 if(!list?.length||!Number.isFinite(t))return {...neutral};
 if(t>=list.at(-1).at){const {at,...v}=list.at(-1);return v;}
 const b=list.find(k=>k.at>=t);
 if(t===b.at){const {at,...v}=b;return v;}
 const a=list[list.indexOf(b)-1]||{at:0,...neutral},q=Math.max(0,(t-a.at)/(b.at-a.at)), f=q*q*(3-2*q);
 return Object.fromEntries(Object.keys(neutral).map(k=>[k,a[k]+f*(b[k]-a[k])]));
}
export function cameraGeometry(p,v){
 const z=v.zoom/100,rad=v.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),
  cx=p.x+p.w*(.5+v.x/100),cy=p.y+p.h*(.5+v.y/100);
 const matrix=[c*z,s*z,-s*z,c*z,cx-z*(c*(p.x+p.w/2)-s*(p.y+p.h/2)),cy-z*(s*(p.x+p.w/2)+c*(p.y+p.h/2))];
 const inverse=(xx,yy)=>{
  const dx=(xx-cx)/z,dy=(yy-cy)/z;
  return [(dx*c+dy*s)/p.w+.5,(-dx*s+dy*c)/p.h+.5];
 };
 return {matrix,inverse};
}
export function rulerTicks(duration){
 if(!Number.isFinite(duration)||duration<=0)return [];
 const step=[250,500,1000,2000,5000,10000,15000,30000].find(t=>duration/t<=8)||60000;
 const ticks=[0]; for(let t=step;t<duration-step*.2;t+=step)ticks.push(t);
 ticks.push(duration);return ticks;
}

const CAMERA_PRESETS = {
 'zoom-in': [{zoom:100},{zoom:170}],
 'zoom-out': [{zoom:165},{zoom:100}],
 'move-left': [{zoom:135,x:12},{zoom:135,x:-12}],
 'move-right': [{zoom:135,x:-12},{zoom:135,x:12}],
 'move-up': [{zoom:135,y:12},{zoom:135,y:-12}],
 'move-down': [{zoom:135,y:-12},{zoom:135,y:12}],
 'drift': [{zoom:120,x:-4,angle:-3},{zoom:146,x:4,angle:3}],
};
export function presetKeyframes(kind,duration) {
 if(!Object.hasOwn(CAMERA_PRESETS,kind)||!Number.isFinite(duration)||duration<2)return [];
 const values=CAMERA_PRESETS[kind];
 return values.reduce((rows,v,i)=>putKeyframe(rows,i?duration-1:0,{...neutral,...v},duration),[]);
}
export function adjacentKeyframe(list,local,direction){
 if(!Array.isArray(list)||!Number.isFinite(local)||![-1,1].includes(direction))return null;
 const t=Math.round(local), listAt=list.map(k=>k.at).filter(Number.isFinite);
 if(direction>0){const upper=listAt.filter(n=>n>t);return upper.length?Math.min(...upper):null;}
 const lower=listAt.filter(n=>n<t);return lower.length?Math.max(...lower):null;
}
