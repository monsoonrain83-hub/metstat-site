/* SPDX-License-Identifier: GPL-3.0-or-later
 * MetStat web adaptation of LightningLab PhotoHistogram.kt (865aeb3).
 * Canvas alpha extension: fully transparent pixels do not enter the bins.
 */
const luma=(r,g,b)=>Math.fround(Math.fround(Math.fround(.2126)*r)+Math.fround(Math.fround(.7152)*g));
export function histogram({width:w,height:h,data},bins=64){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>32e6||data?.length!==w*h*4||!Number.isInteger(bins))throw Error('invalid RGBA dimensions');
 const n=Math.max(16,Math.min(256,bins)),step=Math.max(1,Math.floor(Math.max(w,h)/256));
 const counts=Array.from({length:4},()=>new Uint32Array(n));let samples=0;
 for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
  const i=(y*w+x)*4;if(!data[i+3])continue; samples++;
  const r=data[i],g=data[i+1],b=data[i+2];
  const v=[r,g,b,Math.max(0,Math.min(255,Math.trunc(Math.fround(luma(r,g,b)+Math.fround(Math.fround(.0722)*b)))))];
  for(let j=0;j<4;j++)counts[j][(v[j]*n)>>8]++;
 }
 return {samples,counts,series:counts.map(a=>{const peak=Math.max(1,...a);return Float32Array.from(a,v=>v/peak)})};
}
export function showHistogram(canvas,{series,samples}){
 const {width:w,height:h}=canvas,g=canvas.getContext('2d');g.fillStyle='#101e2b';g.fillRect(0,0,w,h);
 if(!samples){canvas.hidden=true;return false}
 canvas.hidden=false;
 g.strokeStyle='#35495a';g.lineWidth=1;
 for(let i=1;i<4;i++){g.beginPath();g.moveTo(0,h*i/4);g.lineTo(w,h*i/4);g.stroke()}
 for(const j of [3,0,1,2]){
  g.beginPath();g.strokeStyle=['#ff7077','#5edbb0','#6daeff','#ffffff'][j];g.lineWidth=j===3?1:2;
  series[j].forEach((q,i)=>{const args=[i*(w-1)/(series[j].length-1),(1-q)*(h-3)+1];i?g.lineTo(...args):g.moveTo(...args)});g.stroke();
 }
 return true;
}
