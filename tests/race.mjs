import assert from 'node:assert/strict';
import {sample,LENGTH} from '../src/stage.js';
import {newRun} from '../src/drive.js?v=3';
import {grid,raceStep,order} from '../src/race.js';
for(const style of ['attack','casual','late']){
 const r=newRun(),others=grid(r),all=[r,...others];
 let overlap=0,passes=0,last=6,contacts=0;
 for(let i=0;i<120*240&&all.some(a=>a.s<LENGTH);i++){
  let target=style==='casual'?35:48;
  for(let k=0;k<115;k+=4)target=Math.min(target,Math.sqrt(14/Math.max(.001,Math.abs(sample(r.s+k).curve))+21*k));
  const c=sample(r.s+r.speed*.18).curve;
  const steer=.34*c*r.speed**2-r.x*3-r.side*1.9;
  const old=r.impact;
  raceStep(r,others,{gas:style==='late'?i>900:r.speed<target,brake:style!=='late'&&r.speed>target+1,turn:style==='late'?0:Math.abs(steer)>.6?Math.sign(steer):0,hand:false},1/120);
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
 console.log(style,{passes,contacts,last,overlap},all.map(a=>a.elapsed.toFixed(2)));
 for(const a of all){assert.equal(a.s,LENGTH);assert.equal(a.splits.length,3)}
 assert.ok(overlap<.02);
 if(style==='attack'){assert.equal(last,1);assert.ok(passes>=5)}
 if(style==='late')assert.equal(last,6);
}
