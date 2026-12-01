const postcss=require('postcss');
const fs=require('fs');
const input=fs.readFileSync(0,'utf8');
const root=postcss.parse(input,{from:undefined});
// Structural trivia only: keep selector/parameter/value strings and embedded data byte-for-byte.
root.walkComments(n=>n.remove());
root.walk(n=>{
 n.raws.before='';
 if(n.type==='decl'){
  n.raws.between=':';
  if(n.important)n.raws.important='!important';
 }else if(n.type==='rule'||n.type==='atrule'){
  n.raws.between='';
  if(n.nodes)n.raws.after='';
  // Keep trailing semicolons: no declaration grammar changes.
 }
});
root.raws.after='';
const output=root.toString();
const signature=r=>{const a=[];r.walk(n=>{if(n.type!=='comment')a.push([n.type,n.selector,n.name,n.params,n.prop,n.value,n.important,n.parent.type]);});return JSON.stringify(a)};
if(signature(root)!==signature(postcss.parse(output,{from:undefined})))throw Error('AST mismatch');
process.stdout.write(output);
