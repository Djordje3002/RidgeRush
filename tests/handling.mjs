import assert from 'node:assert/strict';
import {LENGTH,stageName,sample,bends,jumps} from '../src/stage.js?v=4';
import {newRun,step} from '../src/drive.js?v=4';

const hz=120;
function drive(r,seconds,input){
 for(let i=0;i<Math.round(seconds*hz);i++){
  step(r,{gas:false,brake:false,turn:0,hand:false,...input},1/hz);
  for(const key of ['s','x','side','air','vy','slip','spring','speed','yawRate','compression'])
   assert.ok(Number.isFinite(r[key]),key+' must remain finite');
 }
 return r;
}

// Locking the rear induces progressively more rotation. Opposite lock
// should catch it faster than merely straightening the wheel.
const start=()=>({...newRun(),speed:20});
const normal=drive(start(),.27,{turn:1});
const drift=drive(start(),.27,{turn:1,hand:true});
assert.ok(drift.slip>normal.slip*1.6);
const release=drive({...drift},.13,{});
const counter=drive({...drift},.13,{turn:-1});
assert.ok(Math.abs(counter.slip)<Math.abs(release.slip));
assert.ok(release.rearLock>0&&release.rearLock<drift.rearLock);

// Tyres stay planted through small ripples and lift over the launch ridge.
const straight=drive(newRun(),3,{gas:true});
assert.equal(straight.air,0);
assert.ok(straight.load>0);
drive(straight,.3,{brake:true});
assert.ok(straight.load<0);
const jump={...newRun(),s:jumps[0]-33,speed:36};
let peak=0,impact=0;
for(let i=0;i<hz*3;i++){
 drive(jump,1/hz,{gas:true});
 peak=Math.max(peak,jump.air);
 impact=Math.max(impact,jump.landing);
}
assert.ok(peak>.25&&impact>.2);

// Hold the throttle against a saturated muddy shoulder on a climb,
// then steer back to the apex. The car must never become trapped.
let climb;
for(let s=1;s<LENGTH;s++)if(sample(s).mud===1&&(climb===undefined||sample(s).pitch>sample(climb).pitch))climb=s;
assert.ok(climb!==undefined);
const shoulder={...newRun(),s:climb,x:3.9};
drive(shoulder,1,{gas:true,turn:1});
assert.ok(shoulder.speed>0);
drive(shoulder,1.5,{gas:true,turn:-1});
assert.ok(shoulder.x<3&&shoulder.speed>2);

// Charging a hairpin overwhelms the front tyres even at full steering.
const [s,,angle]=bends.find(b=>b[3]===1);
const turn=Math.sign(angle);
const fast=drive({...newRun(),s,speed:38},.82,{turn,gas:true});
assert.ok(fast.impact>0);
const finish=drive({...newRun(),s:LENGTH-.02,speed:28},.1,{});
assert.equal(finish.s,LENGTH);
console.log(stageName,'handling, slide recovery, suspension and finish checks passed');
