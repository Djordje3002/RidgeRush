import {LENGTH,SPLITS,sample} from './stage.js?v=4';
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const smooth=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const gears=[0,13,21,29,37,46,55];
// Separate the chassis path from high frequency gravel bumps. The tyres
// stay planted on small ripples. Sustained negative curvature launches the car.
const profile=new Float64Array(LENGTH+3);
for(let i=-1;i<=LENGTH+1;i++){
 let y=0,total=0;
 for(let k=-7;k<=7;k++){
  const weight=Math.exp(-k*k/10);
  y+=weight*sample(i+k).y;
  total+=weight;
 }
 profile[i+1]=y/total;
}
function road(s){
 const i=Math.min(LENGTH+1,Math.floor(s)+1),t=s+1-i;
 return profile[i]+t*(profile[i+1]-profile[i]);
}
export function newRun(){
 return {s:0,x:0,speed:0,steer:0,slip:0,side:0,brake:0,throttle:0,hand:false,rpm:1100,gear:1,shift:0,
  recovery:0,rearLock:0,yawRate:0,load:0,lateral:0,spring:0,elapsed:0,air:0,vy:0,compression:0,impact:0,mud:0,soil:0,splits:[],landing:0,replay:[]};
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
 const edge=clamp((Math.abs(r.x)-3.14)*1.29,0,1);
 const demand=p.curve*v*v/(1-p.curve*r.x),moving=Math.min(v/9,1);
 const hand=input.hand&&v>4;
 // Rear wheels take time to hook up after locking on loose gravel.
 r.rearLock=smooth(r.rearLock,hand?1:0,hand?14:5.7-1.8*wet,dt);
 const grip=(1-.26*wet)*(1-.21*edge);
 r.recovery=Math.max(0,r.recovery-dt);
 const drive=r.shift?0:r.throttle*(1-clamp(r.recovery*1.3,0,1))*(9.55-.038*v)*grip;
 const stop=(r.brake*15.7+(input.hand?10.8:0))*grip;
 const longitudinal=clamp(drive*(1-.82*r.brake-.46*r.rearLock)-stop,-16*grip,10*grip);
 const drag=.00252*v*v+.68+edge*(.55+.48*v)+wet*(.37+.058*v)+Math.abs(r.slip)*(1.6+.096*v);
 // Scrubbing along a barrier drains speed proportionally to contact
 // force. Easing away from the rail releases the drag immediately.
 const rubbing=clamp((Math.abs(r.x)-3.52)*2.64,0,1);
 const pressure=Math.max(0,Math.sign(r.x)*(r.steer*13-demand*.34));
 const scrub=rubbing*moving*(3.8+.44*v+pressure*.72);
 const a=onGround?longitudinal-drag-scrub-9.81*Math.sin(p.pitch):-.45;
 r.load=smooth(r.load,clamp(a/13,-1,1),10,dt);
 // Braking transfers weight to the front, improving initial turn-in, but
 // a full stop or too much throttle consumes cornering grip at both axles.
 const traction=grip*Math.sqrt(1-.6*(longitudinal/(16*grip))**2);
 const limit=19.3*traction*(1-.25*r.rearLock);
 const assist=clamp(demand*.54,-10.6*traction,10.6*traction);
 const steer=r.steer*(16.2-.11*v)*moving*(1-.105*r.load);
 const saturate=clamp(Math.abs(demand+steer*.48)/limit,0,1);
 const counter=r.steer*r.slip<0;
 // Slip angle is a damped rotation. Lift-off or a handbrake tap rotates
 // the car more quickly. Countersteering catches the tail on exit.
 const bias=.077+.162*saturate**2+.055*wet-.057*r.load;
 const desired=((bias+(.61-bias)*r.rearLock)*r.steer+clamp(demand*.005,-.12,.12))*moving;
 const rate=onGround?counter?9.6:hand?7:5.6:1.2;
 r.yawRate+=dt*((desired-r.slip)*rate*rate*2.4-r.yawRate*rate*2.55);
 r.slip=clamp(r.slip+r.yawRate*dt,-.75,.75);
 // Stay clear of the outside shoulder once the driver unwinds the lock.
 const shoulder=Math.sign(r.x)*edge*edge*3*moving;
 const damping=3.1-.51*wet-1.17*r.rearLock-.89*Math.abs(r.slip);
 const force=assist+steer+8.3*r.slip-shoulder-damping*r.side;
 const sideways=onGround?clamp(force,-limit,limit):0;
 r.lateral=smooth(r.lateral,sideways/20,9,dt);
 r.side+=dt*(sideways-demand);
 const maxSide=Math.min(12,v*.57);
 r.side=clamp(r.side,-maxSide,maxSide);
 r.x+=r.side*dt;
 if(Math.abs(r.x)>3.91){
  const sign=Math.sign(r.x),hit=Math.abs(r.side);
  if(hit>1.5&&r.impact===0){
   r.recovery=clamp(.20+.123*hit,.38,1.57);
   r.speed*=1-clamp(.22+hit*.051,.23,.66);
   r.impact=clamp(.35+.1*hit,0,1);r.yawRate-=sign*hit*.35;
  }
  r.side=-sign*Math.max(.85,hit*.46);
  r.x=sign*3.9;
 }
 r.speed=clamp(r.speed+a*dt,0,53);
 if(r.speed<.3&&!input.gas)r.speed=0;
 const advance=r.speed*dt*(1-Math.abs(r.slip)*.22)/(1-r.x*p.curve);
 const next=Math.min(LENGTH,r.s+advance),ground=road(next);
 const y=road(r.s)+r.air;
 const pitch=(road(next+1)-road(next-1))*.5;
 const climb=pitch*advance/dt;
 r.vy-=12.5*dt;
 r.air=y+r.vy*dt-ground;
 if(r.air<=.001){
  if(!onGround){
   r.landing=clamp((climb-r.vy)*.09,0,1);
   // An off-axis landing scrubs speed and upsets the rear suspension.
   r.speed*=1-r.landing*(.018+.12*Math.abs(r.slip));
   r.spring+=r.landing*13;
   r.yawRate-=r.landing*r.side*.07;
  }
  r.air=0;r.vy=climb;
 }
 const ripple=sample(next).y-ground;
 const travel=r.air>.04?-.82:r.landing*.96+moving*clamp(ripple*8,-.28,.28);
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
