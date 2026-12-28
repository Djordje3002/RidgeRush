import assert from 'node:assert/strict';
import {LENGTH,SPLITS,sample,jumps} from '../src/stage.js';
import {newRun,step,playback} from '../src/drive.js';
for(const style of ['attack','cruise','drift']){
 const r=newRun(),heights=jumps.map(()=>0);
 let impacts=0,maxSlip=0,maxSpeed=0,wet=0;
 for(let i=0;i<120*360&&r.s<LENGTH;i++){
  const prev=r.s;
  let target=49;
  for(let k=0;k<110;k+=4)target=Math.min(target,Math.sqrt(16/Math.max(.001,Math.abs(sample(r.s+k).curve))+26*k));
  const c=sample(r.s+r.speed*.18).curve;
  const direction=Math.sign(.36*c*r.speed*r.speed-r.x*2.9-r.side*1.9);
  let turn=Math.abs(.36*c*r.speed*r.speed-r.x*2.9-r.side*1.9)>.55?direction:0;
  const attack=style!=='cruise';
  const hit=r.impact;
  step(r,{gas:!attack||r.speed<target,brake:attack&&r.speed>target+1,turn:attack?turn:0,hand:style==='drift'&&Math.abs(c)>.02&&r.speed>19},1/120);
  if(!hit&&r.impact)impacts++;
  assert.ok(Number.isFinite(r.s)&&r.s>=prev&&Math.abs(r.x)<=4.03);
  maxSlip=Math.max(maxSlip,Math.abs(r.slip));maxSpeed=Math.max(maxSpeed,r.speed);wet+=r.mud;
  jumps.forEach((s,i)=>{if(Math.abs(r.s-s)<75)heights[i]=Math.max(heights[i],r.air)});
 }
 console.log(style,r.s,r.elapsed,r.splits,heights,{impacts,maxSpeed,maxSlip,wet});
 assert.equal(r.s,LENGTH);assert.equal(r.splits.length,SPLITS.length);
 assert.ok(wet>0);
 if(style!=='cruise') assert.ok(heights.every(h=>h>.15));
 assert.ok(playback(r,r.elapsed).s===LENGTH);
 assert.ok(playback(r,r.elapsed+.1)===null);
 r.splits.forEach((time,i)=>assert.ok(Math.abs(playback(r,time).s-SPLITS[i])<1));
}
