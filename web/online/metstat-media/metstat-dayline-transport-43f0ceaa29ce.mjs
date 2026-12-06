// Use only with an opt-in scan; on any error keep original cell candidates.
export function openThinScan({id,w,h,sensitivity,signal,timeout=1500,workerFactory=()=>new Worker(new URL('./metstat-dayline-worker-1168da8271f3.mjs',import.meta.url),{type:'module'})}) {
 if(signal?.aborted) return null;
 let worker,pending=null,dead=false,phase='init',last=-Infinity,sent=0;
 try{worker=workerFactory()}catch{return null}
 const close=()=>{
   if(dead)return;
   dead=true;
   signal?.removeEventListener('abort',close);
   worker.onmessage=worker.onerror=worker.onmessageerror=null;
   try{worker.terminate()}catch{}
   if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.resolve(null)}
 };
 function ask(op,expected,info={},transfer=[]){
  if(dead||pending){close();return Promise.resolve(null)}
  return new Promise(resolve=>{
   pending={resolve,expected,t:info.t,timer:setTimeout(close,timeout)};
   try{worker.postMessage({op,id,...info},transfer)}catch{close()}
  });
 }
 worker.onerror=e=>{e?.preventDefault?.();close()};
 worker.onmessageerror=close;
 worker.onmessage=({data:m})=>{
  if(dead||m?.id!==id)return;
  if(!pending||m.op!==pending.expected||(m.op==='accepted'&&m.t!==pending.t)){close();return}
  if(m.op==='result'&&(m.report?.contract!=='metstat-dayline-web/1'||m.report.frames!==sent||!Array.isArray(m.report.events))){close();return}
  const p=pending;pending=null;clearTimeout(p.timer);p.resolve(m);
 };
 signal?.addEventListener('abort',close,{once:true});
 if(signal?.aborted){close();return null}
 const ready=ask('start','started',{w,h,sensitivity}).then(m=>{if(m&&!dead)phase='scan';return Boolean(m)&&!dead});
 return {
  ready,close,
  async push(t,luma){
   if(phase!=='scan'||!Number.isSafeInteger(t)||t<0||t-last<30||sent>=1800||!(luma instanceof ArrayBuffer)||luma.byteLength!==w*h){close();return false}
   last=t;sent++;return Boolean(await ask('frame','accepted',{t,luma},[luma]))&&!dead;
  },
  async finish(){
   if(phase!=='scan'){close();return null}
   phase='final';const m=await ask('finish','result');const value=dead?null:(m?.report??null);close();return value;
  }
 };
}
