import {RainRegistry,eligible} from './rain_registry_REVIEW_ONLY.mjs';
import {RainViewport,viewport} from '../rain_viewport_REVIEW_ONLY.mjs';
// R6 screen/export own independently bounded caches; exporting a different normal region
// must never replace the viewer's live smoothing cache.
export function createRainBridge({config,identify,enabled,scaleFor,redraw}){
 const registry=new RainRegistry(config),slot=()=>({adapter:new RainViewport(),seq:0,active:null,ready:null,reason:'off',failed:'',failedUntil:0});
 const screen=slot(),exp=slot(),st={loads:0,applied:0,changed:0},covers=(a,b)=>a[0]<=b[0]&&a[1]>=b[1]&&a[2]<=b[2]&&a[3]>=b[3];let lastAppliedImg=null;
 function clear(q,why){q.seq++;q.active?.abort.abort();q.active=null;q.ready=null;q.failed='';q.failedUntil=0;q.adapter.reset();q.reason=why;}
 const reset=(why='reset')=>{clear(screen,why);clear(exp,why);lastAppliedImg=null;};
 const candidate=e=>{try{const i=identify(e);return eligible(i)?i:null;}catch(_){return null;}};
 const target=e=>!!candidate(e);
 const fingerprint=(i,pose,scale)=>JSON.stringify([i,viewport(pose).halo,scale.e,scale.c,[...(scale.__dry||[])]]);
 async function request(q,e,pose,scale,notify=true){
  const i=candidate(e);if(!i||!enabled())return false;
  let k,p;try{k=fingerprint(i,pose,scale);p=viewport(pose);}catch(_){q.reason='failed';return false;}
  if(q.ready?.key===k&&q.ready.img===e.img){q.reason='ready';return true;}
  if(q.active?.key===k&&q.active.img===e.img)return q.active.promise;
  if(q.failed===k&&Date.now()<q.failedUntil){q.reason='failed';return false;}
  q.active?.abort.abort();q.adapter.reset();const token=++q.seq,abort=new AbortController(),A={key:k,img:e.img,abort,promise:null};q.active=A;q.reason='pending';
  const timer=setTimeout(()=>abort.abort(),10000);
  A.promise=(async()=>{try{
    const cached=[q.ready,(q===screen?exp:screen).ready].find(r=>r?.img===e.img&&covers(r.field.bounds,p.halo));
    const f=cached||await registry.load(i,e,pose,abort.signal);if(!cached)st.loads++;if(token!==q.seq||abort.signal.aborted)return false;
    await q.adapter.prepare({...f,pose,scale});if(token!==q.seq||abort.signal.aborted)return false;
    q.ready={...f,key:k,img:e.img};q.reason='ready';return true;
   }catch(err){if(token===q.seq){st.lastError=String(err?.message||err);st.lastScale={edges:scale.e,colors:scale.c,dry:scale.__dry?.size};q.failed=k;q.failedUntil=Date.now()+20000;q.reason='failed';q.ready=null;}return false;}
   finally{clearTimeout(timer);if(token===q.seq){q.active=null;if(notify)try{redraw(e);}catch(_){}}}
  })();return A.promise;
 }
 function draw(ctx,Wd,Hd,k,x0,y0,e,geo,scale,tracker){
  if(!target(e)||!enabled()||!tracker||geo?.w!==1440||geo?.h!==960)return false;
  const pose={Wd,Hd,k,x0,y0};
  try{const p=viewport(pose);
   for(const q of [screen,exp]){
    if(!q.ready||q.ready.img!==e.img||!covers(q.ready.field.bounds,p.core))continue;
    const changed=q.adapter.draw(ctx,{frame:q.ready.frame,pose,scale,sourcePalette:q.ready.sourcePalette,tracker});
    if(changed){if(q===screen)lastAppliedImg=e.img;st.applied++;st.changed=tracker.scalarChanged;return true;}
    if(tracker.scalarStatus==='no visible change')return false;
   }
   void request(screen,e,pose,scale);tracker.scalarStatus=screen.reason;return false;
  }catch(err){st.lastError=String(err?.message||err);tracker.scalarApplied=false;tracker.scalarStatus='rain unavailable';screen.reason='failed';return false;}
 }
 async function ensureExport(e,geometry){
  if(!enabled()||!target(e))return true;
  const previouslyActive=lastAppliedImg===e.img,pose={Wd:geometry.W,Hd:geometry.mapH,k:geometry.k,x0:geometry.view.x0,y0:geometry.view.y0};
  const ok=await request(exp,e,pose,scaleFor(e),false);
  return ok||!previouslyActive;
 }
 return Object.freeze({target,eligible:target,draw,ensureExport,reset,status:()=>screen.reason,registryStatus:()=>screen.reason,report:()=>{screen.reason='failed';},stats:()=>({...st,reason:screen.reason,ready:!!screen.ready,pending:!!screen.active,exportReason:exp.reason})});
}
