const TYPES=new Set(['route','arrow','cold','warm']);
const ll=(p)=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>=-180&&p[0]<=180&&p[1]>=-90&&p[1]<=90;
export function validatePlan(data){
 if(!Array.isArray(data)||data.length>24)throw Error('لایه‌های نقشه نامعتبرند.');
 return data.map(({type,at,end,points,side=1})=>{
  if(!TYPES.has(type)||!Number.isSafeInteger(at)||!Number.isSafeInteger(end)||at<0||end<=at||end>86400000||
     !Array.isArray(points)||points.length<2||points.length>120||!points.every(ll)||(side!==1&&side!==-1))throw Error('زمان یا مختصات لایه معتبر نیست.');
  return {type,at,end,side,points:points.map(p=>[...p])};
 });
}
const color={route:'#ffeb54',arrow:'#fff257',cold:'#0d58e8',warm:'#ed3c43'};
const xy=(u,a,b)=>[u.x+u.dx*a-u.dy*b,u.y+u.dy*a+u.dx*b];
function point(seg,d){
 const v=seg.find(x=>d<=x.start+x.len)||seg.at(-1),delta=Math.min(v.len,Math.max(d-v.start,0));
 return {x:v.x+delta*v.dx,y:v.y+delta*v.dy,dx:v.dx,dy:v.dy};
}
export function paintMarks(ctx,plan,at,transform){
 for(const a of plan){
  if(at<a.at)continue;
  const px=a.points.map(transform);if(!px.every(p=>p.every(Number.isFinite)))continue;
  const seg=[];let total=0;
  for(let i=1;i<px.length;i++){
   const [x,y]=px[i-1],[u,v]=px[i],len=Math.hypot(u-x,v-y);if(len<.2)continue;
   seg.push({x,y,dx:(u-x)/len,dy:(v-y)/len,len,start:total});total+=len;
  }
  if(!seg.length)continue;
  const distance=total*Math.min(1,(at-a.at)/(a.end-a.at));
  if(distance<.5)continue;
  const tip=point(seg,distance);
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(seg[0].x,seg[0].y);
  for(const s of seg){if(s.start+s.len>=distance)break;ctx.lineTo(s.x+s.len*s.dx,s.y+s.len*s.dy);}
  ctx.lineTo(tip.x,tip.y);
  if(a.type==='route')ctx.setLineDash([6,5]);
  ctx.lineWidth=5;ctx.strokeStyle='#18293b';ctx.stroke();
  ctx.lineWidth=2.8;ctx.strokeStyle=color[a.type];ctx.stroke();ctx.setLineDash([]);
  ctx.lineWidth=1.2;ctx.strokeStyle='#18293b';ctx.fillStyle=color[a.type];
  if(a.type==='arrow'&&distance>=10){
   ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.lineTo(...xy(tip,-10,-5));ctx.lineTo(...xy(tip,-10,5));ctx.closePath();ctx.fill();ctx.stroke();
  }
  if(a.type==='cold'||a.type==='warm'){
   for(let d=12;d+6<=distance;d+=19){
    const u=point(seg,d),side=a.side;
    ctx.beginPath();ctx.moveTo(...xy(u,-5,0));
    if(a.type==='cold')ctx.lineTo(...xy(u,0,9*side));else ctx.quadraticCurveTo(...xy(u,0,15*side),...xy(u,5,0));
    ctx.lineTo(...xy(u,5,0));ctx.closePath();ctx.fill();ctx.stroke();
   }
  }
  ctx.restore();
 }
}
