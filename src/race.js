import {LENGTH,SPLITS,sample} from './stage.js?v=4';
import {newRun,step} from './drive.js?v=4';

export const teams=[
 {name:'Vega',num:'08',paint:'#1655ce',accent:'#ffd523',pace:34,corner:11.6},
 {name:'Flint',num:'51',paint:'#af1724',accent:'#fcfbef',pace:36,corner:12.4},
 {name:'Vale',num:'14',paint:'#13695a',accent:'#6cf4dc',pace:41,corner:14.3},
 {name:'Storm',num:'93',paint:'#412369',accent:'#ff5190',pace:33,corner:11.2},
 {name:'Sol',num:'36',paint:'#f78f00',accent:'#15244f',pace:36,corner:12.9}
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Walk backwards once through each driver's notes. Work in squared
// speeds so every metre contributes 2 * available braking acceleration.
// Lifting just before the apex frees up grip for the actual turn.
function speedPlan(driver){
 const plan=new Float32Array(LENGTH+1);
 let v2=driver.pace**2;
 for(let s=LENGTH;s>=0;s--){
  const p=sample(s),curve=Math.abs(p.curve),traction=1-.26*p.mud;
  const limit=(driver.pace+1.6*Math.sin(s*.012+Number(driver.num)))**2;
  const corner=driver.corner*traction*(1-curve*1.2)/Math.max(.001,curve);
  const decel=(10.55-2.5*p.mud+7*p.pitch)*(1-Math.min(.33,curve*8));
  v2=Math.min(limit,corner,v2+2*decel);
  plan[s]=Math.sqrt(v2);
 }
 return plan;
}
const plans=teams.map(speedPlan);
export function grid(player){
 player.x=-1.53;
 return teams.map((driver,i)=>{
  const x=i%2?-1.53:1.53;
  return {...newRun(),s:1+i*3,x,driver,plan:plans[i],lane:x,think:0,goal:0,pass:0,hold:0};
 });
}
export function order(player,others){
 return [player,...others].sort((a,b)=>b.s-a.s||a.elapsed-b.elapsed);
}
function pilot(a,field,dt){
 const d=a.driver,v=a.speed;
 a.think-=dt;
 if(a.think<=0){
  a.think=.084;
  const turn=sample(a.s+v*.65).curve;
  const entry=sample(a.s+v*1.7).curve;
  // Set up wide, clip the inside of the turn and progressively unwind.
  const line=clamp(turn*74-entry*26,-1.52,1.52)+.34*Math.sin(a.s*.017+Number(d.num));
  let lane=a.s<55?a.lane:line;
  let goal=a.plan[Math.min(LENGTH,Math.floor(a.s+v*.125))];
  let nearest=Infinity,lead=null;
  for(const b of field){
   const gap=b.s-a.s;
   if(b.s<LENGTH&&gap>1&&gap<nearest&&gap<24&&Math.abs(b.x-a.x)<2.46){lead=b;nearest=gap}
  }
  if(lead&&lead.speed<goal+1){
   const dir=lead.x>.45?-1:lead.x<-.45?1:a.x>lead.x?1:-1;
   const option=lead.x+dir*2.68;
   const clear=Math.abs(option)<3.14&&field.every(b=>b===a||b.s>=LENGTH||Math.abs(b.s-a.s)>8||Math.abs(b.x-option)>2.18);
   if(clear&&a.s>=a.hold){a.pass=option;a.hold=a.s+Math.max(16,v*.85)}
   const room=nearest-5.8;
   if(!clear||room<Math.max(2,(v-lead.speed)*.65)){
    goal=Math.min(goal,Math.max(4,lead.speed+room*1.1));
   }
  }
  if(a.s<a.hold)lane=a.pass;
  let left=-3.12,right=3.12;
  for(const b of field){
   if(b===a||b.s===LENGTH||Math.abs(a.s-b.s)>6.4)continue;
   if(a.x>b.x)left=Math.max(left,b.x+2.42);
   else right=Math.min(right,b.x-2.42);
  }
  lane=left<=right?clamp(lane,left,right):(left+right)/2;
  a.lane=clamp(lane,-3.16,3.16);a.goal=goal;
 }
 const k=sample(a.s+v*.14).curve,bend=k*v*v/(1-a.x*k);
 const turn=clamp((.46*bend+5.4*(a.lane-a.x)-2.41*a.side)/14.8,-1,1);
 return {turn,gas:clamp(.31+(a.goal-v)*.49,0,.95),brake:clamp((v-a.goal-.65)*.45,0,1),hand:false};
}
// Apply the minimum separating translation and an impulse along the
// contact normal. Cars that have crossed the line are outside the race.
function contact(a,b){
 if(a.s===LENGTH||b.s===LENGTH||Math.abs(a.air-b.air)>1.45)return;
 const ds=a.s-b.s,dx=a.x-b.x;
 const along=4.26-Math.abs(ds),across=2.015+.45*(Math.abs(a.slip)+Math.abs(b.slip))-Math.abs(dx);
 if(along<=0||across<=0)return;
 let closing;
 if(along<across&&Math.abs(ds)>3.3){
  const [front,rear]=ds>0?[a,b]:[b,a];
  // Keep progress monotonic to preserve split and finish timing.
  const penetration=Math.min(along,rear.s-rear.prev);
  rear.s-=penetration;
  // The front car can be pushed forward when it brakes in a tight pack.
  const line=SPLITS[front.splits.length]??LENGTH;
  front.s=Math.max(front.s,Math.min(line-.000001,front.s+along-penetration));
  closing=Math.max(0,rear.speed-front.speed);
  rear.speed-=closing*.59;front.speed+=closing*.53;
 }else{
  const [right,left]=dx>0?[a,b]:[b,a];
  closing=Math.max(0,left.side-right.side);
  const shift=clamp(across*.5,across-(left.x+3.91),3.91-right.x);
  right.x+=shift;left.x-=across-shift;
  right.side+=closing*.63;left.side-=closing*.63;
  right.yawRate+=closing*.14;left.yawRate-=closing*.14;
 }
 if(closing>1.6){
  const force=clamp(closing*.095,.19,.94);
  for(const c of [a,b])c.impact=Math.max(c.impact,force);
 }
}
export function raceStep(player,others,input,dt){
 if(!others.length){step(player,input,dt);return}
 const field=[player,...others];
 for(const a of field)a.prev=a.s;
 for(const a of others)if(a.s<LENGTH)a.input=pilot(a,field,dt);
 for(const a of field)step(a,a===player?input:a.input,dt);
 for(let k=0;k<3;k++)for(let i=0;i<field.length;i++)
  for(let j=i+1;j<field.length;j++)contact(field[i],field[j]);
}
