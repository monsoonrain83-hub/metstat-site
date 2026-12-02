// Verify the actual host's observation conflict detector, not a replica.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(process.argv[2],'utf8');
const extract=(pattern)=>{const m=s.match(pattern);if(!m)throw Error('host source anchor not found');return m[0]};
const names=['validRain','validCoord','eligibleCoord','rawReadyRow','readyRow'];
const source=names.map(k=>extract(new RegExp('const '+k+'=[^\\n]+'))).join('\n')+'\n'+extract(/function refreshObservationConflicts\(data=stationData\)\{[\s\S]*?\n\}/);
const context=vm.createContext({assert});
vm.runInContext(source+'\n'+
'const r=(p,lat=29.6,lon=52.5,extra={})=>({p,lat,lon,match:"verified",...extra});'+
'let a=[r(12),r(12),r(12)];refreshObservationConflicts(a);assert.equal(a.filter(readyRow).length,1);'+
'a=[r(12),r(18)];refreshObservationConflicts(a);assert.equal(a.filter(readyRow).length,0);assert(a.every(x=>x.duplicateConflict));'+
'a=[r(0),r(0)];refreshObservationConflicts(a);assert.equal(a.filter(readyRow).length,1);'+
'a=[r(12),r(18,29.6,52.5,{excluded:true})];refreshObservationConflicts(a);assert.equal(a.filter(readyRow).length,1);'+
'a=[r(12),r(18,29.61)];refreshObservationConflicts(a);assert.equal(a.filter(readyRow).length,2);'+
'a=[r(12),r(18)];refreshObservationConflicts(a);a[1].p=12;refreshObservationConflicts(a);assert.equal(a.filter(readyRow).length,1);assert(!a.some(x=>x.duplicateConflict));',context,{timeout:1000});
console.log('Six observation duplicate/conflict checks passed.');
