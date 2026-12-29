import {reconstructRain} from './rain_conservative_REVIEW_ONLY.mjs';
self.onmessage=e=>{
 const {token,job}=e.data;
 try{
  const res=reconstructRain({...job,overlayOnly:true});
  self.postMessage({token,ok:true,w:res.w,h:res.h,stats:res.stats,rgba:res.rgba},[res.rgba.buffer]);
 }catch(err){self.postMessage({token,ok:false,error:String(err?.message||err)});}
};
