import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Stage selection is shared by the complete module graph. Give each test
// its own instance of the physics profile and AI speed plans.
const stage=process.argv[2];
if(!stage){
 for(const id of ['pass','knife'])execFileSync(process.execPath,[fileURLToPath(import.meta.url),id],{stdio:'inherit'});
 process.exit(0);
}
globalThis.location={search:'?stage='+stage};
const {sample,LENGTH,stageName}=await import('../src/stage.js?v=4');
const {newRun}=await import('../src/drive.js?v=4');
const {grid,raceStep,order}=await import('../src/race.js?v=4');
assert.equal(LENGTH,stage==='knife'?4560:3480);
for(const style of ['attack','casual','throttle']){
 const r=newRun(),others=grid(r),all=[r,...others];
 let slowest=Infinity;
 let overlap=0,passes=0,last=6,contacts=0;
 for(let i=0;i<120*360&&all.some(a=>a.s<LENGTH);i++){
  let target=style==='casual'?30:48;
  for(let k=0;k<115;k+=4)target=Math.min(target,Math.sqrt(14/Math.max(.001,Math.abs(sample(r.s+k).curve))+21*k));
  const c=sample(r.s+r.speed*.18).curve;
  const steer=.46*c*r.speed**2-r.x*3-r.side*1.9;
  const old=r.impact;
  raceStep(r,others,{
   gas:style==='throttle'||r.speed<target,
   brake:style!=='throttle'&&r.speed>target+1,
   turn:style==='throttle'?0:Math.abs(steer)>.6?Math.sign(steer):0,
   hand:false
  },1/120);
  if(i>360)for(const ai of others)slowest=Math.min(slowest,ai.speed);
  if(!old&&r.impact)contacts++;
  const rank=order(r,others).indexOf(r)+1;
  if(rank<last)passes+=last-rank;
  last=rank;
  for(const a of all){
   assert.ok(a.s>=a.prev&&Math.abs(a.x)<4&&Number.isFinite(a.speed));
   for(const b of all)if(a!==b&&a.s<LENGTH&&b.s<LENGTH&&Math.abs(a.air-b.air)<1.4&&Math.abs(a.x-b.x)<1.99)
    overlap=Math.max(overlap,4.26-Math.abs(a.s-b.s));
  }
 }
 console.log(stageName,style,{passes,contacts,last,overlap},all.map(a=>a.elapsed.toFixed(2)));
 for(const a of all){assert.equal(a.s,LENGTH);assert.equal(a.splits.length,3)}
 assert.ok(overlap<.02);
 assert.ok(slowest>1,'Rival stalled after launch');
 if(style==='attack'){assert.equal(last,1);assert.ok(passes>=5)}
 if(style==='throttle'){assert.equal(last,6);assert.ok(passes>0,'No rival passed the player back')}
}
