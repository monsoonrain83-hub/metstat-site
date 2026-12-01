/* MetStat: size-preserving single-line button labels. No changes to routes, actions or data. */
(()=>{"use strict";
const props=["font-size","font-weight","white-space","line-height"], memo=new WeakMap(), pending=new Set();
let job=0,epoch=0;
function simple(b){return b instanceof HTMLButtonElement&&!b.closest("[data-ms-fit-exclude]")&&!b.children.length&&b.textContent.trim().length>1&&b.textContent.trim().length<=160&&!/\n\s*\n/.test(b.textContent.trim());}
function snapshot(b){return props.map(k=>[k,b.style.getPropertyValue(k),b.style.getPropertyPriority(k)]);}
function restore(b,s){for(const [k,v,p] of s){if(v)b.style.setProperty(k,v,p);else b.style.removeProperty(k);}}
function signature(b,r){return [b.textContent,r.width.toFixed(1),r.height.toFixed(1),document.documentElement.lang,document.documentElement.dir,epoch].join("|");}
function same(a,b){return Math.abs(a.width-b.width)<0.5&&Math.abs(a.height-b.height)<0.5&&Math.abs(a.x-b.x)<0.75&&Math.abs(a.y-b.y)<0.75;}
function fits(b){
  if(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)return false;
  const range=document.createRange();range.selectNodeContents(b);const rs=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
  const r=b.getBoundingClientRect(),c=getComputedStyle(b),left=r.left+parseFloat(c.borderLeftWidth||0)+parseFloat(c.paddingLeft||0),right=r.right-parseFloat(c.borderRightWidth||0)-parseFloat(c.paddingRight||0);
  if(!rs.length)return false;
  return rs.every(q=>q.left>=left-1&&q.right<=right+1&&q.top>=r.top&&q.bottom<=r.bottom&&Math.abs(q.top-rs[0].top)<2);
}
function unown(b,prior){if(!prior?.owned)return;const now=snapshot(b);for(let i=0;i<props.length;i++)if(now[i][1]===prior.owned[i][1]&&now[i][2]===prior.owned[i][2])restore(b,[prior.base[i]]);if(!prior.hadStyle&&!b.style.length)b.removeAttribute("style");}
function fit(b){
  if(!b.isConnected)return;
  if(!simple(b)){unown(b,memo.get(b));memo.delete(b);return;}
  let r=b.getBoundingClientRect();if(r.width<18||r.height<18||!b.getClientRects().length)return;
  const prior=memo.get(b);if(prior&&prior.sig===signature(b,r))return;
  unown(b,prior);
  r=b.getBoundingClientRect();const base=snapshot(b),hadStyle=b.hasAttribute("style"),c=getComputedStyle(b),size=parseFloat(c.fontSize),weight=parseInt(c.fontWeight,10)||400;
  if(!Number.isFinite(size)||size<8||size>32||c.writingMode!=="horizontal-tb"||c.textOverflow==="ellipsis"){memo.set(b,{sig:signature(b,r)});return;}
  const lo=Math.max(9,Math.floor(size)-3),hi=Math.min(32,Math.ceil(size)+4);let ok=false;
  try{for(let n=hi;n>=lo;n--){
    b.style.setProperty("font-size",n+"px","important");b.style.setProperty("font-weight",String(Math.max(700,weight)),"important");b.style.setProperty("white-space","nowrap","important");b.style.setProperty("line-height","1.12","important");
    if(same(r,b.getBoundingClientRect())&&fits(b)){ok=true;break;}
  }
  }finally{if(!ok){restore(b,base);if(!hadStyle&&!b.style.length)b.removeAttribute("style");}}
  if(!ok){memo.set(b,{sig:signature(b,b.getBoundingClientRect())});return;}
  memo.set(b,{sig:signature(b,b.getBoundingClientRect()),base,hadStyle,owned:snapshot(b)});
}
function flush(){job=0;let n=0,start=performance.now();for(const b of pending){pending.delete(b);try{fit(b);}catch(e){/* A label must never prevent site operation. */}if(++n>=8||performance.now()-start>=7)break;}if(pending.size)job=requestAnimationFrame(flush);}
function add(root){if(!root)return;if(root.nodeType===3)root=root.parentElement;if(!root||!root.querySelectorAll)return;const b=root.closest?.("button");if(b)pending.add(b);if(root.matches?.("button"))pending.add(root);for(const q of root.querySelectorAll("button"))pending.add(q);if(pending.size&&!job)job=requestAnimationFrame(flush);}
function init(){add(document);new MutationObserver(records=>{for(const m of records){if(m.type==="childList"){if(m.target.closest?.("button"))add(m.target);for(const n of m.addedNodes)add(n);}else add(m.target);}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["hidden","open"]});
  let timer;function rescan(){clearTimeout(timer);timer=setTimeout(()=>add(document),100);}window.addEventListener("resize",rescan,{passive:true});document.addEventListener("toggle",e=>add(e.target),true);window.addEventListener("metstat:route-restored",rescan);document.fonts?.ready.then(()=>{epoch++;rescan();}).catch(()=>{});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
