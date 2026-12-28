import {LENGTH,SPLITS,sample} from './stage.js';
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const smooth=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const gears=[0,13,21,29,37,46,55];
export function newRun(){
 return {s:0,x:0,speed:0,steer:0,slip:0,side:0,brake:0,throttle:0,hand:false,rpm:1100,gear:1,shift:0,
  elapsed:0,air:0,vy:0,compression:0,impact:0,mud:0,soil:0,splits:[],landing:0,replay:[]};
}
export function step(r,input,dt){
 if(r.s>=LENGTH)return;
 const p=sample(r.s),v=r.speed,wet=p.mud;
 r.steer=smooth(r.steer,input.turn, input.turn?8:11,dt);
 r.throttle=+input.gas;r.brake=+input.brake;r.hand=input.hand;
 r.mud=wet;r.soil=clamp(r.soil+(wet*.03-.0009)*v*dt,0,1);
 r.impact=Math.max(0,r.impact-dt*2.1);
 r.landing=Math.max(0,r.landing-dt*3.5);
 r.shift=Math.max(0,r.shift-dt);
 const onGround=r.air<=.001;
 // The steering rack has a speed-sensitive assist. Grip still limits how
 // much of the corner the tyres can take, especially on wet gravel.
 const edge=clamp((Math.abs(r.x)-3.3)*1.3,0,1);
 const demand=p.curve*v*v;
 const grip=(1-.23*wet-.22*edge);
 const hand=input.hand&&v>5;
 const steerForce=r.steer*(hand?20:14)*grip;
 const assist=clamp(demand*.69,-10*grip,10*grip);
 const force=steerForce+assist-demand;
 const slide=clamp((Math.abs(demand)-5)/15,0,1);
 const drift=(hand?.49:.07+.22*slide+.06*wet)*r.steer + clamp(demand*.004,-.085,.085);
 r.slip=smooth(r.slip,drift*Math.min(v/11,1),onGround?(hand?5:3.9):.8,dt);
 r.side+=dt*((onGround?force:-demand)-r.side*(onGround?(hand?1.5:2.4):.5));
 r.side=clamp(r.side,-Math.min(10,v*.42),Math.min(10,v*.42));
 r.x+=r.side*dt;
 if(Math.abs(r.x)>4.02){
  const sign=Math.sign(r.x);
  if(Math.abs(r.side)>1.6&&r.impact===0){r.speed*=.72;r.impact=1}
  r.side=-sign*Math.max(.65,Math.abs(r.side)*.35);
  r.x=sign*4;
 }
 const drag=.00265*v*v+.7+edge*(1.9+.27*v)+wet*2.3+Math.abs(r.slip)*4;
 const thrust=input.gas&&!r.shift?8.8*grip:0;
 const a=onGround?thrust-drag-(input.brake?15*grip:0)-(input.hand?11:0)-9.81*Math.sin(p.pitch):-.45;
 r.speed=clamp(r.speed+a*dt,0,53);
 if(r.speed<.3&&!input.gas)r.speed=0;
 const advance=r.speed*dt*(1-Math.abs(r.slip)*.22)/(1-r.x*p.curve);
 const next=Math.min(LENGTH,r.s+advance),ground=sample(next);
 const y=p.y+r.air;
 r.vy-=12.5*dt;
 r.air=y+r.vy*dt-ground.y;
 if(r.air<0){
  if(!onGround)r.landing=clamp((r.speed*ground.pitch-r.vy)*.09,0,1);
  r.air=0;r.vy=r.speed*ground.pitch;
 }
 r.compression=smooth(r.compression,r.air>.04?-.85:r.landing*1.25+.18*Math.sin(next*1.6)+.08*Math.sin(next*3.34),18,dt);
 if(!r.shift){
  if(r.speed>gears[r.gear]&&r.gear<6){r.gear++;r.shift=.115}
  else if(r.speed<gears[r.gear-1]*.82&&r.gear>1){r.gear--;r.shift=.065}
 }
 r.rpm=smooth(r.rpm,clamp(1100+6100*r.speed/gears[r.gear]+r.throttle*(r.air>.05?1400:360),1050,7850),13,dt);
 r.elapsed+=dt*(advance>0?(next-r.s)/advance:1);
 r.s=next;
 if(r.s>=SPLITS[r.splits.length])r.splits.push(r.elapsed);
 if(!r.replay.length||r.elapsed-r.replay.at(-1)[0]>=.075||next===LENGTH)
  r.replay.push([r.elapsed,next,r.x,r.slip,r.air,r.speed,r.steer].map(n=>+n.toFixed(4)));
}
export function playback(pb,t){
 const frames=pb.replay;
 if(t>pb.elapsed)return null;
 let i=0,j=frames.length-1;
 while(i+1<j){let m=(i+j)>>1;if(frames[m][0]<=t)i=m;else j=m}
 const a=frames[i],b=frames[j],q=clamp((t-a[0])/(b[0]-a[0]||1),0,1);
 const [,s,x,slip,air,speed,steer]=a.map((n,k)=>n+(b[k]-n)*q);
 return {s,x,slip,air,speed,steer,brake:0,throttle:0,rpm:4500,mud:0,compression:0};
}
