import * as T from '../vendor/three.module.js';
import {sample,LENGTH} from './stage.js?v=4';
import {createCar} from './car.js?v=4';
import {createWorld} from './world.js?v=4';
import {createRoad} from './road.js?v=4';
import {createCockpit,createHood} from './cockpit.js?v=4';
import {teams} from './race.js?v=4';
import {wakes,tracks} from './effects.js?v=4';
const {sin,cos,min,max,abs,hypot,atan2}=Math;
const {clamp,lerp}=T.MathUtils;

// All views share a filtered horizon and a short look into the bend.
// Only offsets are filtered, keeping the car in frame even on fast reversals.
export function cameraRig(camera){
 let air=0,pitch=0,look=0,side=0,bank=0,lastMode=-1;
 return (r,p,dt,mode,reset)=>{
  const cockpit=mode===1,hood=mode===2,bumper=mode===3,high=mode===4;
  const portrait=camera.aspect<.8,onboard=cockpit||hood||bumper;
  const smooth=k=>reset||mode!==lastMode?1:1-Math.exp(-k*dt);
  const v=r.speed,front=sample(r.s+min(15,5+.24*v));
  const bend=clamp(front.yaw-p.yaw,-.65,.65);
  const incline=lerp(p.pitch,front.pitch,.29)*(1-min(.82,r.air*.42));
  pitch=lerp(pitch,incline,smooth(onboard?15:10));
  bank=lerp(bank,r.lateral,smooth(9));
  air=lerp(air,r.air,smooth(12));
  const tremor=sin(r.s*1.52)+.56*sin(r.s*3.2);
  const shock=sin(r.elapsed*84)*(r.landing*.032+r.impact*.049);
  const shake=tremor*min(v*.00028,.013)+shock;
  if(mode===5){
   // Temporary rear lens sits behind the wing and follows the road out.
   const rear=sample(r.s-9),mount=sample(r.s-1.94,clamp(r.x-1.94*sin(r.slip),-3.92,3.92));
   look=lerp(look,clamp(.37*(rear.yaw-p.yaw)-r.slip*.25,-.32,.32),smooth(12));
   camera.position.set(mount.x,mount.y+1.72+r.air+shake,mount.z);
   camera.fov=portrait?88:73;
   camera.rotation.set(-lerp(pitch,rear.pitch,.52)-.102,p.yaw+Math.PI+look,-.016*bank,'YXZ');
  }else if(onboard){
   // The driver looks through a slide. The two body mounts turn more
   // with the car, but never point far away from the road on full lock.
   const drift=clamp(r.slip*(cockpit?.51:.71),-.32,.32);
   const anticipation=bend*(cockpit?.42:hood?.31:.27);
   look=lerp(look,clamp(anticipation-drift,-.41,.41),smooth(cockpit?12:18));
   const forward=bumper?1.81:hood?.59:0;
   const right=cockpit?-.31-.044*bank:0;
   const mount=sample(r.s+forward,clamp(r.x+right+forward*sin(r.slip),-3.95,3.95));
   const height=bumper?.54:hood?1.245:1.256;
   const lift=height+r.air+shake*(bumper?1.28:.83)-r.compression*(bumper?.028:.052);
   camera.position.set(mount.x,mount.y+lift,mount.z);
   camera.fov=(portrait?80:cockpit?65:bumper?74:63)+v*(bumper?.155:.092);
   const dip=bumper?.009:hood?.071:.063;
   camera.rotation.set(pitch-dip+r.load*(bumper?.014:.024),p.yaw+look,bank*(cockpit?.043:.029)+shake*.16,'YXZ');
  }else{
   // Follow the back of the road, not a straight line through a wall.
   // Both ends of the boom stay within the drivable strip at hairpins.
   const distance=(high?9.45:portrait?8.2:6.31)+v*(high?.016:.009);
   side=lerp(side,r.x,smooth(high?6.5:10));
   const offset=clamp(side*(high?.58:.88)-r.slip*(high?1:1.43),-3.68,3.68);
   const rear=sample(r.s-distance,offset);
   const dx=rear.x-p.x,dz=rear.z-p.z,d=hypot(dx,dz);
   // The gantry underside is 4.1 m above the road. Keep the whole
   // sightline under it until the trailing lens has cleared the beam.
   const gateDistance=min(abs(r.s-19),abs(r.s-LENGTH-5));
   const height=high?lerp(3.02,5.1,T.MathUtils.smoothstep(gateDistance,9,37)):2.27;
   const lift=height+air*(high?.55:.78)+shake*(high?.28:.71)-.035*r.compression;
   const y=max(rear.y+height*.8,p.y+lift-distance*sin(pitch),rear.y+lift-.45);
   camera.position.set(rear.x,y,rear.z);
   const toCar=atan2(dx,dz);
   const delta=front.yaw-toCar;
   const lead=atan2(sin(delta),cos(delta))*(high?.33:.235);
   const limit=portrait?.038:high?.24:.153;
   look=lerp(look,clamp(lead,-limit,limit),smooth(10));
   // On narrow screens leave room to rotate the car into a slide.
   const angle=toCar+look-p.yaw+r.slip;
   const spread=abs(sin(angle))*2.17+abs(cos(angle))*1.02+d*abs(sin(look));
   const fit=2*Math.atan2(spread, max(.32,camera.aspect)*(d-2.15))*180/Math.PI;
   const lens=(high?(portrait?70:55):(portrait?66:52))+v*(high?.105:.155);
   camera.fov=max(lens,min(96,fit));
   // Keep both tyres visible as the follow distance contracts on the apex.
   const sight=atan2(p.y+r.air+.76-y,d);
   const center=sight+(high?.161:.147);
   const clearance=atan2(p.y+r.air-y,d-2.2)+camera.fov*Math.PI/360-.018;
   camera.rotation.set(min(center,clearance),toCar+look,bank*(high?.008:.017)+shake*.13,'YXZ');
  }
  lastMode=mode;
 };
}
export function createView(canvas,ready){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.025,3500);
 scene.add(camera);
 T.DefaultLoadingManager.onLoad=ready;
 const world=createWorld(scene),road=createRoad(scene);
 const car=createCar(),ghost=createCar(true),cab=createCockpit(camera),hood=createHood(camera),particles=wakes(scene),marks=tracks(scene);
 const rivals=teams.map(team=>createCar(false,team));
 for(const a of rivals)scene.add(a.root);
 scene.add(car.root,ghost.root);
 const driveCamera=cameraRig(camera);
 let ratio,clock=0,bad=0;
 function resize(){
  camera.aspect=innerWidth/innerHeight;
  ratio=min(devicePixelRatio,Math.sqrt(2300000/(innerWidth*innerHeight)),2);
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
 }
 resize();addEventListener('resize',resize);
 function place(obj,r,dt){
  const p=sample(r.s,r.x);
  obj.root.position.set(p.x,p.y+r.air+.022,p.z);
  obj.root.rotation.set(p.pitch*(1-min(r.air*.35,.7)),p.yaw-r.slip,0,'YXZ');
  obj.update({...r,mud:r.soil||0},dt);
  return p;
 }
 const aim=new T.Vector3();
 return (r,dt,home,mode,other,reset,others)=>{
  clock+=dt;
  const chase=home||mode===0||mode===4;
  car.root.visible=chase;cab.root.visible=!home&&mode===1;
  hood.visible=!home&&mode===2;
  const p=place(car,r,dt);
  const portrait=camera.aspect<.8;
  if(home){
   const orbit=.18*sin(clock*.23);
   camera.position.set(portrait?3.5:3.68+orbit,portrait?1.85:1.30+.1*sin(clock*.3),portrait?Math.max(6.65,3.74/camera.aspect):4.97-orbit);
   camera.fov=portrait?65:Math.max(38,Math.min(65,73/camera.aspect));
   aim.set(portrait?-.37:-.98*camera.aspect,portrait?2.26:.99,portrait?0:.43);
   camera.lookAt(aim);
  }else{
   driveCamera(r,p,dt,mode,reset);
   if(mode===1)cab.update(r,dt);
   if(mode===2){
    hood.rotation.z=.014*r.lateral;
    hood.position.y=.014*r.compression-.009*r.landing;
   }
  }
  // Cull only a trailing rival that would sit between the lens and the
  // player. Cars beside the player remain visible during an overtake.
  function blocks(a){
   if(mode===5)return a.s>=r.s;
   if(!chase||a.s>=r.s-1)return false;
   if(r.s-a.s>(mode===4?12:9.5))return true;
   const q=sample(a.s,a.x),dx=camera.position.x-p.x,dz=camera.position.z-p.z;
   const t=clamp(((q.x-p.x)*dx+(q.z-p.z)*dz)/(dx*dx+dz*dz),0,1);
   return hypot(q.x-p.x-dx*t,q.z-p.z-dz*t)<1.69;
  }
  ghost.root.visible=!!other&&!blocks(other)&&(Math.abs(other.s-r.s)>2.8||abs(other.x-r.x)>1.9);
  if(ghost.root.visible)place(ghost,other,dt);
  for(let i=0;i<rivals.length;i++){
   const obj=rivals[i],a=others[i];
   obj.root.visible=!!a&&a.s-r.s<215&&a.s-r.s>(mode===5?-215:mode===4?-11:-7)&&!blocks(a);
   if(!obj.root.visible)continue;
   const runout=a.s===LENGTH?Math.min(90,(r.elapsed-a.elapsed)*a.speed):0;
   if(runout>=89){obj.root.visible=false;continue}
   place(obj,runout?{...a,s:a.s+runout}:a,dt);
   if(abs(a.s-r.s)<80&&!runout)particles.emit(a,obj.root,i+1,dt);
  }
  camera.updateProjectionMatrix();
  if(!home)particles.emit(r,car.root,0,dt);
  particles.update(dt,home||reset&&r.s===0);
  marks(home?[]:[r,...others],home||reset&&r.s===0);
  road(r.s,[r,...others]);world(r.s,camera,dt);renderer.render(scene,camera);
  if(dt>.028&&dt<.095)bad++;else bad=max(0,bad-.3);
  if(bad>36&&ratio>.8){ratio*=.84;renderer.setPixelRatio(ratio);bad=0}
 };
}
