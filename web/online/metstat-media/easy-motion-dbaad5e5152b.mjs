/* SPDX-License-Identifier: GPL-3.0-or-later */
const FRAME=540;
const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u)};
export const cleanTitle=v=>String(v||'').replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,' ').replace(/\s+/gu,' ').trim().slice(0,72);
export function styleAt(cues,t){
 // Match the existing caption renderer: end exclusive, overlapping lines in SRT order.
 const active=cues.filter(c=>c.a<=t&&t<c.b);
 const text=active.map(c=>c.text).join('\n');
 // Use the newest cue so a new overlapping line doesn't inherit a prior entrance.
 const entry=active.length?Math.max(...active.map(c=>c.a)):t;
 const phase=smooth((t-entry)/240);
 return {text,y:12*(1-phase),alpha:.64+.36*phase};
}
export function autoCamera(manual,duration,factory){
 if((manual||[]).length||!Number.isFinite(duration)||duration<500)return manual||[];
 // Deliberately subtle: replaces no manual camera keyframe.
 const keys=factory('zoom-in',duration);
 return keys.map(k=>({...k,zoom:100+.48*(k.zoom-100),x:.48*k.x,y:.48*k.y,angle:.48*k.angle}));
}
export function paintTitle(ctx,title){
 ctx.save();ctx.direction='rtl';ctx.textAlign='center';ctx.fillStyle='#162744';ctx.fillRect(12,10,516,45);
 ctx.fillStyle='#67dcff';ctx.fillRect(481,52,33,2);ctx.fillRect(26,52,33,2);
 ctx.fillStyle='#ffffff';ctx.font='bold 26px sans-serif';ctx.fillText(title||'مت‌استت',FRAME/2,41,470);ctx.restore();
}
export function paintCaption(ctx,cues,t){
 const s=styleAt(cues,t);
 if(!s.text)return;
 const lines=s.text.split('\n').slice(0,3),top=840+s.y;
 ctx.save();
 ctx.beginPath();ctx.rect(0,829,FRAME,131);ctx.clip();
 ctx.globalAlpha=s.alpha;
 ctx.fillStyle='#132440';ctx.fillRect(12,top,516,20+30*lines.length);
 ctx.fillStyle='#67dcff';ctx.fillRect(12,top+3,3,14+30*lines.length);
 ctx.direction='rtl';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 25px sans-serif';
 lines.forEach((line,i)=>ctx.fillText(line,FRAME/2,top+33+i*30,480));
 ctx.restore();
}
