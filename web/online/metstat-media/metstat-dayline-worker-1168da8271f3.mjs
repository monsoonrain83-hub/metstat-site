/* SPDX-License-Identifier: GPL-3.0-or-later */
import {DayLineWeb} from './metstat-dayline-c03d8e28891d.mjs';
let scan=null,run=null;
self.onmessage=({data:m})=>{
 try{
  if(m?.op==='start'){
   if(scan)throw Error('DayLine run is active');
   if(!Number.isSafeInteger(m.id)||m.id<0)throw Error('invalid DayLine run ID');
   scan=new DayLineWeb(m.w,m.h,m.sensitivity);run=m.id;self.postMessage({op:'started',id:run});return;
  }
  if(!scan||m.id!==run)throw Error('DayLine run mismatch');
  if(m.op==='frame'){
   if(!(m.luma instanceof ArrayBuffer))throw Error('invalid luma payload');
   scan.push(new Uint8Array(m.luma),m.t);self.postMessage({op:'accepted',id:run,t:m.t});
  }else if(m.op==='finish'){
   const report=scan.finish();scan=null;run=null;self.postMessage({op:'result',id:m.id,report});
  }else if(m.op==='cancel'){
   scan=null;run=null;self.postMessage({op:'cancelled',id:m.id});
  }else throw Error('unknown DayLine operation');
 }catch(error){
  // Only reset the current run upon failure for its own message, never stale callbacks.
  if(m?.id===run){scan=null;run=null}
  self.postMessage({op:'error',id:Number.isSafeInteger(m?.id)?m.id:null,error:String(error.message||error)});
 }
};

