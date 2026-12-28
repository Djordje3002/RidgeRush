import {LENGTH,SPLITS,sample} from './stage.js';
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const smooth=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const gears=[0,13,21,29,37,46,55];
export function newRun(){
 return {s:0,x:0,speed:0,steer:0,slip:0,side:0,brake:0,throttle:0,hand:false,rpm:1100,gear:1,shift:0,
  yawRate:0,load:0,lateral:0,spring:0,elapsed:0,air:0,vy:0,compression:0,impact:0,mud:0,soil:0,splits:[],landing:0,replay:[]};
}
export function step(r,input,dt){
 if(r.s>=LENGTH)return;
 const p=sample(r.s),v=r.speed,wet=p.mud;
 r.steer=smooth(r.steer,input.turn, input.turn*r.steer<0?15:input.turn?10:13,dt);
 r.throttle=+input.gas;r.brake=+input.brake;r.hand=input.hand;
 r.mud=wet;r.soil=clamp(r.soil+(wet*.03-.0009)*v*dt,0,1);
 r.impact=Math.max(0,r.impact-dt*2.1);
 r.landing=Math.max(0,r.landing-dt*3.5);
 r.shift=Math.max(0,r.shift-dt);
 const onGround=r.air<=.001;
 // Resolve tyre forces in road coordinates. Braking and driving use part
 // of the same grip budget as cornering. Loose shoulders also slow the car.
 const edge=clamp((Math.abs(r.x)-3.24)*1.35,0,1);
 const demand=p.curve*v*v/(1-p.curve*r.x),moving=Math.min(v/9,1);
 const grip=1-.27*wet-.24*edge;
 const hand=input.hand&&v>5;
 const drive=r.shift?0:r.throttle*(9.65-.032*v)*grip;
 const stop=(r.brake*15.8+(input.hand?10:0))*grip;
 const longitudinal=clamp(drive-stop,-16*grip,10*grip);
 const drag=.00245*v*v+.78+edge*(3+.31*v)+wet*1.9+Math.abs(r.slip)*(2.2+.105*v);
 const a=onGround?longitudinal-drag-9.81*Math.sin(p.pitch):-.45;
 r.load=smooth(r.load,clamp(a/13,-1,1),9,dt);
 const traction=grip*Math.sqrt(1-.43*(longitudinal/(16*grip))**2);
 const limit=23*traction*(hand?.74:1);
 const assist=clamp(demand*.69,-10*traction,10*traction);
 const steer=r.steer*(17.2-.108*v)*moving;
 const saturate=clamp(Math.abs(demand+steer*.45)/limit,0,1);
 const counter=r.steer*r.slip<0;
 // Rear slip has angular inertia. Releasing the handbrake restores rear
 // grip progressively and opposite lock damps the rotation faster.
 const bias=hand?.64:.085+.21*saturate**2+.07*wet-.045*r.load;
 const desired=(bias*r.steer+clamp(demand*.005,-.12,.12))*moving;
 const rate=onGround?counter?9:hand?6.8:5.2:1.2;
 r.yawRate+=dt*((desired-r.slip)*rate*rate*2.4-r.yawRate*rate*2.55);
 r.slip=clamp(r.slip+r.yawRate*dt,-.75,.75);
 const sideways=clamp(assist+steer+9*r.slip,-limit,limit);
 r.lateral=smooth(r.lateral,onGround?sideways/21:0,9,dt);
 const damping=hand?1.18:(3.12-.62*wet-1.14*Math.abs(r.slip));
 r.side+=dt*((onGround?sideways:0)-demand-r.side*(onGround?damping:.25));
 const maxSide=Math.min(11,v*.54);
 r.side=clamp(r.side,-maxSide,maxSide);
 r.x+=r.side*dt;
 if(Math.abs(r.x)>3.91){
  const sign=Math.sign(r.x),hit=Math.abs(r.side);
  if(hit>1.5&&r.impact===0){
   r.speed*=1-clamp(.10+hit*.037,.12,.47);
   r.impact=clamp(.35+.1*hit,0,1);r.yawRate-=sign*hit*.29;
  }
  r.side=-sign*Math.max(.5,hit*.37);
  r.x=sign*3.9;
 }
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
 const travel=r.air>.04?-.82:r.landing*1.08+moving*(.19*Math.sin(next*1.6)+.08*Math.sin(next*3.34));
 r.spring+=dt*(400*(travel-r.compression)-21*r.spring);
 r.compression+=dt*r.spring;
 if(!r.shift){
  if(r.speed>gears[r.gear]&&r.gear<6){r.gear++;r.shift=.115}
  else if(r.speed<gears[r.gear-1]*.82&&r.gear>1){r.gear--;r.shift=.065}
 }
 r.rpm=smooth(r.rpm,clamp(1100+6100*r.speed/gears[r.gear]+r.throttle*(r.air>.05?1400:360),1050,7850),13,dt);
 r.elapsed+=dt*(advance>0?(next-r.s)/advance:1);
 r.s=next;
 if(r.s>=SPLITS[r.splits.length])r.splits.push(r.elapsed);
 if(!r.driver&&(!r.replay.length||r.elapsed-r.replay.at(-1)[0]>=.075||next===LENGTH))
  r.replay.push([r.elapsed,next,r.x,r.slip,r.air,r.speed,r.steer].map(n=>+n.toFixed(4)));
}
export function playback(pb,t){
 const frames=pb.replay;
 if(t>pb.elapsed)return null;
 if(t===pb.elapsed)t=frames.at(-1)[0];
 let i=0,j=frames.length-1;
 while(i+1<j){let m=(i+j)>>1;if(frames[m][0]<=t)i=m;else j=m}
 const a=frames[i],b=frames[j],q=clamp((t-a[0])/(b[0]-a[0]||1),0,1);
 const [,s,x,slip,air,speed,steer]=a.map((n,k)=>n+(b[k]-n)*q);
 return {s,x,slip,air,speed,steer,brake:0,throttle:0,rpm:4500,mud:0,compression:0};
}
