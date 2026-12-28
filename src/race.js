import {LENGTH,SPLITS,sample} from './stage.js';
import {newRun,step} from './drive.js?v=3';

export const teams=[
 {name:'Vega',num:'08',paint:'#1655ce',accent:'#ffd523',pace:33,corner:10.5},
 {name:'Flint',num:'51',paint:'#af1724',accent:'#fcfbef',pace:35,corner:10},
 {name:'Vale',num:'14',paint:'#13695a',accent:'#6cf4dc',pace:38,corner:12.8},
 {name:'Storm',num:'93',paint:'#412369',accent:'#ff5190',pace:30,corner:8.6},
 {name:'Sol',num:'36',paint:'#f78f00',accent:'#15244f',pace:34,corner:11}
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function grid(player){
 player.x=-1.53;
 return teams.map((driver,i)=>{
  const x=i%2?-1.53:1.53;
  return {...newRun(),s:1+i*3,x,driver,lane:x,think:0,goal:0,pass:0};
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
  const turn=sample(a.s+v*.53).curve;
  const line=clamp(turn*58,-1.42,1.42)+.42*Math.sin(a.s*.017+Number(d.num));
  let lane=a.s<60?a.lane:line;
  // Plan a speed envelope backwards from upcoming bends.
  let goal=d.pace+1.9*Math.sin(a.s*.012+Number(d.num));
  for(let k=0;k<104;k+=4){
   const p=sample(a.s+k);
   goal=Math.min(goal,Math.sqrt(d.corner*(1-.23*p.mud)/Math.max(.001,Math.abs(p.curve))+18*k));
  }
  let nearest=Infinity,lead=null;
  for(const b of field){
   const gap=b.s-a.s;
   if(b!==a&&gap>1&&gap<nearest&&gap<22&&Math.abs(b.x-a.x)<2.45){lead=b;nearest=gap}
  }
  if(lead&&lead.speed<goal+1){
   const dir=lead.x>.45?-1:lead.x<-.45?1:a.x>lead.x?1:-1;
   const option=clamp(lead.x+dir*2.72,-3.08,3.08);
   const clear=field.every(b=>b===a||Math.abs(b.s-a.s)>7||Math.abs(b.x-option)>2.18);
   if(clear){a.pass=option;a.hold=a.s+Math.max(12,v*.67)}
   if(!clear||nearest<8)goal=Math.min(goal,Math.max(3,lead.speed+(nearest-6)*1.4));
  }
  if(a.s<a.hold)lane=a.pass;
  for(const b of field){
   if(b===a||Math.abs(a.s-b.s)>5.6)continue;
   const side=Math.sign(a.x-b.x)||1;
   if((lane-b.x)*side<2.45)lane=b.x+side*2.45;
  }
  a.lane=clamp(lane,-3.16,3.16);a.goal=goal;
 }
 const bend=sample(a.s+v*.16).curve*v*v;
 const turn=clamp((.32*bend+5*(a.lane-a.x)-2.37*a.side)/14,-1,1);
 return {turn,gas:clamp(.3+(a.goal-v)*.45,0,.85),brake:clamp((v-a.goal-.5)*.37,0,1),hand:false};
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
