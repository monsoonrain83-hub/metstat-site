const fs=require('node:fs'),path=require('node:path');
const load=n=>fs.readFileSync(path.join(__dirname,'../web/online/metstat-media',n),'utf8');
const CAMERA=load('camera-motion-preset-ba306d36c8b2.mjs'),CLIP=load('clip-builder-keyboard-3c64c40c387f.mjs');
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm');
function css(){return {setProperty(){}}}
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.events={};this.style=css();this.dataset={};this.value='';this.width=this.height=1;this.files=[];this.textContent='';this.transforms=[];this.paused=true}
 remove(){const p=this.parentElement;if(p)p.children=p.children.filter(n=>n!==this);this.parentElement=null}
 append(...a){for(const n of a){n.remove();n.parentElement=this;this.children.push(n)}}
 prepend(n){n.remove();n.parentElement=this;this.children.unshift(n)}
 insertBefore(n,ref){n.remove();const i=this.children.indexOf(ref);if(i<0)throw Error('not child');n.parentElement=this;this.children.splice(i,0,n)}
 replaceChildren(...a){for(const n of [...this.children])n.remove();this.append(...a)}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(n,cb){(this.events[n]||=[]).push(cb)}
 click(){if(this.disabled)return;for(const f of this.events.click||[])f({});this.onclick?.({})}
 getContext(){return this.ctx||=new Proxy({drawImage(){},transform:(...a)=>this.transforms.push(a)}, {get:(o,k)=>o[k]||(()=>{})})}
 getBoundingClientRect(){return {left:0,top:0,width:540,height:960}}
 scrollIntoView(){}
 pause(){this.paused=true}
 load(){}
 querySelectorAll(sel){return all(this,x=>sel.split(',').some(p=>{const q=p.split(' ');if(q.at(-1).toUpperCase()!==x.tagName.toUpperCase())return false;return q.length===1||x.parentElement.className?.split(' ').includes(q[0].slice(1))}))}
}
function all(root,p){return (p(root)?[root]:[]).concat(root.children.flatMap(r=>all(r,p)))}
function one(root,p){const n=all(root,p);A.ok(n.length);return n[0]}
const gc=vm.createContext({document:{createElement:n=>new E(n)},createImageBitmap:async()=>({width:540,height:340,close(){}}),cancelAnimationFrame(){},requestAnimationFrame(){return 1},addEventListener(){},performance:{now:()=>0}});
const source=new vm.SourceTextModule(CAMERA,{context:gc});
const other=new vm.SourceTextModule("export const mapCalibration=async()=>null; export const getBoundary=()=>null; export const renderBoundary=()=>{}; export const paintMarks=()=>{}; export const validatePlan=x=>x; export const parse=()=>[]; export const active=()=>null;",{context:gc});
const clip=new vm.SourceTextModule(CLIP,{context:gc});
const ready=(async()=>{await source.link(()=>{});await source.evaluate();await other.link(()=>{});await other.evaluate();await clip.link(s=>s.includes('camera-motion-preset-ba306d36c8b2.mjs')?source:other);await clip.evaluate();})();
test('camera stores ordered bounded points, interpolates and inverts rotations',async()=>{await ready;const s=source.namespace;const no=[];A.equal(s.putKeyframe(no,50,{zoom:250,x:0,y:0,angle:181},300),no);const k=s.putKeyframe(no,1000,{zoom:200,x:20,y:-10,angle:90},3000);let mid=s.motionAt(k,500);A.equal(mid.zoom,150);A.equal(mid.x,10);A.equal(mid.y,-5);A.equal(mid.angle,45);const p={x:30,y:75,w:100,h:80},[a,b,c,d,e,f]=s.cameraGeometry(p,mid).matrix;const u=.21,v=.89,ix=p.x+u*p.w,iy=p.y+v*p.h,z=s.cameraGeometry(p,mid).inverse(a*ix+c*iy+e,b*ix+d*iy+f);A.ok(Math.abs(z[0]-u)<1e-8);A.ok(Math.abs(z[1]-v)<1e-8);A.equal(s.rulerTicks(0).length,0);A.equal(s.rulerTicks(3001).at(-1),3001);});
test('mounted editor moves actual controls and camera paint follows scrub, undo and redo',async()=>{await ready;
 const wrap=new E('div'),controls=new E('section'),preview=new E('section');wrap.append(controls,preview);
 clip.namespace.mountClipBuilder(controls,preview);
 const find=(root,n)=>one(root,x=>x.textContent===n);
 const bin=one(controls,x=>x.className==='story-media-bin'), input=one(bin,x=>x.type==='file'&&x.accept.startsWith('image'));
 const tl=one(wrap,x=>x.className?.includes('story-full-timeline'));A.equal(tl.parentElement,wrap);A.equal(tl.hidden,true);
 const panel=one(preview,x=>x.className==='story-video-panel'),transport=one(panel,x=>x.className==='story-video-transport');
 A.ok(find(transport,'پخش پیش‌نمایش کلیپ'));A.ok(find(controls,'خروجی ویدئو'));
 input.files=[{name:'map.png',size:8,slice:()=>({arrayBuffer:async()=>Uint8Array.from([137,80,78,71,1,2,3,4]).buffer})}];await input.onchange();
 const cv=one(panel,x=>x.tagName==='canvas'),clock=one(tl,x=>x.type==='range');
 const c=one(controls,x=>x.tagName==='fieldset'&&x.children[0].textContent==='حرکت دوربین روی عکس یا نقشه');
 A.equal(tl.hidden,false);A.equal(c.hidden,false);
 clock.value='2000';clock.oninput();const kz=find(c,'بزرگ‌نمایی (٪)').children[0];kz.value='200';find(c,'◇ ثبت نقطهٔ حرکت').click();
 clock.value='1000';clock.oninput();A.equal(cv.transforms.at(-1)[0],1.5);A.equal(kz.value,'150');A.ok(find(c,'◆ 2.00 ثانیه'));const lane=one(tl,x=>x.className==='story-motion-lane');A.equal(lane.hidden,false);A.equal(lane.children[0].style.left,100*2000/3000+'%');
 find(c,'↶ واگرد حرکت').click();A.equal(cv.transforms.at(-1)[0],1);
 find(c,'↷ تکرار حرکت').click();A.equal(cv.transforms.at(-1)[0],1.5);
});

test('deployed HTML targets the tested builder without changing navigation or CSP',()=>{
 const candidate=load('index.html');
 const baseline=candidate.replace('media-story-keyboard-ec0b516a1b89.mjs','media-story-presets-43a99149a91a.mjs');
 A.notEqual(candidate,baseline);
 A.equal(require('node:crypto').createHash('sha256').update(baseline).digest('hex'),'1e7fcc2db9a58b7860bfbb0174f9edc114b6ca95948c6e0c79ba2c70f38a92f6');
 A.equal(load('media-story-keyboard-ec0b516a1b89.mjs'),load('media-story-presets-43a99149a91a.mjs').replace('clip-builder-presets-3221a43eb733.mjs','clip-builder-keyboard-3c64c40c387f.mjs'));
});
test('focused timeline keyboard scrubs across clip boundaries, stops playback and ignores modifiers',async()=>{
 await ready;
 const wrap=new E('div'),controls=new E('section'),preview=new E('section');wrap.append(controls,preview);
 clip.namespace.mountClipBuilder(controls,preview);
 const img=one(controls,x=>x.type==='file'&&x.accept.startsWith('image'));
 img.files=['one.png','two.png','three.png'].map(name=>({name,size:8,slice:()=>({arrayBuffer:async()=>Uint8Array.from([137,80,78,71,1,2,3,4]).buffer})}));
 await img.onchange();
 const tl=one(wrap,x=>x.className?.includes('story-full-timeline')),clock=one(tl,x=>x.type==='range');
 const panel=one(preview,x=>x.className==='story-video-panel'),transport=one(panel,x=>x.className==='story-video-transport');
 const play=one(transport,x=>x.textContent==='پخش پیش‌نمایش کلیپ');
 A.equal(clock.max,'9000');A.equal(clock.step,'1');
 A.ok(one(tl,x=>x.id===clock.attrs['aria-describedby']).textContent.includes('Shift'));
 function press(key,val,expected=true,extra={},caller=clock){
  let prevented=false;
  for(const f of caller.events.keydown||[])f({key,...extra,preventDefault(){prevented=true}});
  A.equal(prevented,expected,key);A.equal(clock.value,String(val),key);
 }
 press('Home',0);press('ArrowLeft',0);press('ArrowRight',100);press('ArrowUp',1100,true,{shiftKey:true});
 press('ArrowRight',1100,false,{ctrlKey:true});press('PageUp',3000);press('PageUp',6000);
 press('PageDown',3000);press('ArrowDown',2900);
 A.equal(clock.attrs['aria-valuetext'],'2.900 ثانیه از 9.000 ثانیه');
 press('ArrowRight',2900,false,{},img);
 play.click();A.equal(play.textContent,'توقف پیش‌نمایش کلیپ');press('End',9000); A.equal(play.textContent,'پخش پیش‌نمایش کلیپ');
 press('PageUp',9000);press('ArrowRight',9000);press('PageDown',6000);
 clock.disabled=true;press('ArrowLeft',6000,false);clock.disabled=false;
 press('ArrowLeft',6000,false,{isComposing:true});press('Home',0);
});
