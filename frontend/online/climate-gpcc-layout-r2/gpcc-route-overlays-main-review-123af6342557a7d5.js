import {ids, defaults, normalized, drawProjectedLayers} from '/assets/atlas-overlay-shared-v2-29f5352da21dd2bc.js';
import {loadExistingGeography} from '/assets/atlas-geometry-loader-e1e19f08f197657a.js';
const faName={province:'استان',county:'شهرستان',city:'نقاط شهری',lake:'دریاچه',river:'رودخانه',sea:'دریا'};
const enName={province:'Province',county:'County',city:'Settlements',lake:'Lake',river:'River',sea:'Sea'};
export function mountGPCCOverlays(parent,{txt,onChange}){
 const field=defaults(),det=document.createElement('details');det.id='msGPCCGeoControls';det.style.cssText='margin:5px 0;padding:7px;border:1px solid #d5e0e8;border-radius:6px;min-width:0';const summary=document.createElement('summary');summary.textContent=txt('لایه‌ها و لیبل‌های نقشه','Map layers and labels');det.append(summary);
 const mainSwitch=document.createElement('input');mainSwitch.type='checkbox';mainSwitch.id='ms-gpcc-main-shared';const mainLab=document.createElement('label');mainLab.append(mainSwitch,' '+txt('اعمال همین لایه‌ها به نقشهٔ اصلی (اجرای بعدی)','Use these layers on the main map (next Run)'));det.append(mainLab);
 const primaryHint=document.createElement('p');primaryHint.className='hint';primaryHint.textContent=txt('در حالت فعال، تنظیمات قدیمیِ همین لایه‌ها در کارت جایگزین می‌شوند؛ جاده و مرز کشور مستقل می‌مانند.','When enabled, overlapping legacy card layers are replaced; roads and the national border remain independent.');det.append(primaryHint);
 for(const id of ids){const f=document.createElement('fieldset');f.style.cssText='margin:5px 0;padding:5px;border:1px solid #d5e0e8;min-width:0;border-radius:6px';const L=document.createElement('legend');L.textContent=txt(faName[id],enName[id]);L.style.cssText='font-size:12px;font-weight:700';f.append(L);const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:3px 6px;align-items:center;font-size:11px';const label=(label,part)=>{const a=document.createElement('label');a.append(part,' '+label);row.append(a)};for(const attr of ['enabled','labels']){const i=document.createElement('input');i.id='ms-gpcc-'+id+'-'+attr;i.type='checkbox';label(txt(attr==='enabled'?'لایه':'لیبل',attr==='enabled'?'Layer':'Label'),i)}for(const [attr,min,max,step,name,en] of [['width',.25,4,.05,'ضخامت','Width'],['font',9,24,.5,'سایز','Size']]){const i=document.createElement('input');i.id='ms-gpcc-'+id+'-'+attr;i.type='number';Object.assign(i,{min:String(min),max:String(max),step:String(step),value:String(field[id][attr])});i.style.width='48px';label(txt(name,en),i)}const w=document.createElement('select');w.id='ms-gpcc-'+id+'-weight';w.style.width='60px';for(const n of [400,500,600,700])w.add(new Option(String(n),String(n)));w.value=String(field[id].weight);label(txt('وزن','Weight'),w);f.append(row);det.append(f);}
 const credit=document.createElement('p');credit.dir='ltr';credit.lang='en';credit.style.cssText='font-size:10px;overflow-wrap:anywhere;line-height:1.4';credit.textContent='Geo: MetStat archive · GeoNames CC BY 4.0 · © OpenStreetMap contributors (ODbL)';credit.hidden=true;det.append(credit);
 const snapshot=()=>normalized(Object.fromEntries(ids.map(k=>[k,Object.fromEntries(['enabled','labels','width','font','weight'].map(a=>{const el=det.querySelector('#ms-gpcc-'+k+'-'+a);return [a,el.type==='checkbox'?el.checked:Number(el.value)]}))])));
 let revision=0;det.addEventListener('change',()=>{revision++;credit.hidden=!ids.some(k=>snapshot()[k].enabled);onChange();});parent.append(det);
 return {get revision(){return revision},snapshot,async prepareMain(show){
  if(!mainSwitch.checked)return null;
  const r=revision,s=snapshot(),enabled=ids.filter(k=>s[k].enabled);
  if(show==='num'&&ids.some(k=>s[k].enabled&&s[k].labels))throw Error(txt('برای جلوگیری از هم‌پوشانی، در حالت اعداد نقشه، لیبل لایه‌ها را خاموش کنید یا نمایش سطح رنگی را انتخاب کنید.','To avoid overlap, turn layer labels off in Numbers mode or select colour fill.'));
  const d=enabled.length?await loadExistingGeography(enabled):null;
  if(r!==revision||!det.isConnected)throw Error(txt('تنظیمات نقشه تغییر کرد؛ دوباره اجرا کنید.','Map controls changed; run again.'));
  return Object.freeze({suppressed:Object.freeze(['ostan','county','ostanPts','ostanPtNames','countyPts','countyPtNames','ostanNames','countyNames','seas','rivers']),credit:enabled.length?'Geo: MetStat archive · GeoNames CC BY 4.0 · © OpenStreetMap contributors (ODbL)':'',draw(ctx,G){
   if(!enabled.length)return;
   const {mx0,my0,MW,MHh,lo0,lo1,la0,la1,X,Y}=G;
   if(![mx0,my0,MW,MHh,lo0,lo1,la0,la1].every(Number.isFinite)||MW<=0||MHh<=0||lo0>=lo1||la0>=la1||typeof X!=='function'||typeof Y!=='function')throw Error('GPCC shared projector is invalid');
   const v={s:1,left:mx0,top:my0,right:mx0+MW,bottom:my0+MHh,mw:MW,mh:MHh,west:lo0,east:lo1,south:la0,north:la1,project:(lo,la)=>[X(lo),Y(la)],inverse:(x,y)=>[lo0+(x-mx0)*(lo1-lo0)/MW,la1-(y-my0)*(la1-la0)/MHh]};
   return drawProjectedLayers(ctx,v,d,s,{lang:txt('fa','en')});
  }});
 },async prepare(s,province){const enabled=ids.filter(k=>s[k].enabled);if(!enabled.length)return null;const needed=[...new Set([...enabled,...(province?['province']:[])])];return {settings:s,data:await loadExistingGeography(needed),options:{lang:txt('fa','en')}}}};
}
