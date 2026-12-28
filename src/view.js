import * as T from '../vendor/three.module.js';
import {sample,LENGTH} from './stage.js';
import {createCar} from './car.js?v=3';
import {createWorld} from './world.js?v=3';
import {createRoad} from './road.js?v=3';
import {createCockpit} from './cockpit.js?v=2';
import {teams} from './race.js?v=3';
import {wakes,tracks} from './effects.js?v=3';
const {sin,cos,min,max,abs}=Math;
export function createView(canvas,ready){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.025,3500);
 scene.add(camera);
 T.DefaultLoadingManager.onLoad=ready;
 const world=createWorld(scene),road=createRoad(scene);
 const car=createCar(),ghost=createCar(true),cab=createCockpit(camera),particles=wakes(scene),marks=tracks(scene);
 const rivals=teams.map(team=>createCar(false,team));
 for(const a of rivals)scene.add(a.root);
 scene.add(car.root,ghost.root);
 let ratio,air=0,yaw=0,pitch=0,clock=0,bad=0;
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
 return (r,dt,home,cockpit,other,reset,others)=>{
  clock+=dt;
  car.root.visible=!cockpit;cab.root.visible=cockpit;
  const p=place(car,r,dt);
  ghost.root.visible=!!other&&(Math.abs(other.s-r.s)>2.8||abs(other.x-r.x)>1.9);
  if(ghost.root.visible)place(ghost,other,dt);
  for(let i=0;i<rivals.length;i++){
   const obj=rivals[i],a=others[i];
   obj.root.visible=!!a&&a.s-r.s<215&&a.s-r.s>(abs(a.x-r.x)<2.2?-2.9:-6.2);
   if(!obj.root.visible)continue;
   const runout=a.s===LENGTH?Math.min(90,(r.elapsed-a.elapsed)*a.speed):0;
   if(runout>=89){obj.root.visible=false;continue}
   place(obj,runout?{...a,s:a.s+runout}:a,dt);
   if(a.s-r.s<80&&!runout)particles.emit(a,obj.root,i+1,dt);
  }
  const portrait=camera.aspect<.8;
  if(home){
   const orbit=.18*sin(clock*.23);
   camera.position.set(portrait?3.5:3.68+orbit,portrait?1.85:1.30+.1*sin(clock*.3),portrait?Math.max(6.65,3.74/camera.aspect):4.97-orbit);
   camera.fov=portrait?65:Math.max(38,Math.min(65,73/camera.aspect));
   aim.set(portrait?-.37:-.98*camera.aspect,portrait?2.26:.99,portrait?0:.43);
   camera.lookAt(aim);
  }else{
   const front=sample(r.s+min(12,3+r.speed*.22)),rear=sample(r.s-5);
   const damp=reset?1:1-Math.exp(-dt*11);
   yaw+=((cockpit?p.yaw-r.slip*.72:p.yaw*.78+rear.yaw*.22-r.slip*.26)-yaw)*damp;
   pitch+=((p.pitch*.68+front.pitch*.32)*(1-min(.8,r.air*.5))-pitch)*damp;
   air+=(r.air-air)*damp;
   const shake=(sin(clock*82)+sin(clock*135))*(r.speed*.00023+r.landing*.028+r.impact*.04);
   if(cockpit){
    camera.fov=(portrait?80:65)+r.speed*.084;
    camera.position.set(p.x-.32*cos(p.yaw),p.y+1.24+r.air+shake-.047*r.compression,p.z+.32*sin(p.yaw));
    camera.rotation.set(pitch-.063+.022*r.load,yaw,.045*r.lateral+shake*.18,'YXZ');cab.update(r,dt);
   }else{
    camera.fov=(portrait?66:52)+r.speed*.163;
    const d=(portrait?7.35:6.21)+r.speed*.009;
    camera.position.set(p.x+d*sin(yaw),p.y+2.27+air*.78-.04*r.compression-d*sin(pitch)+shake,p.z+d*cos(yaw));
    camera.position.y=max(camera.position.y,rear.y+1.23);
    camera.rotation.set(pitch-.087+.009*r.load,yaw*.82+front.yaw*.18,shake*.18+.016*r.lateral,'YXZ');
   }
  }
  camera.updateProjectionMatrix();
  if(!home)particles.emit(r,car.root,0,dt);
  particles.update(dt,reset||home);
  marks(home?[]:[r,...others],home||reset&&r.s===0);
  road(r.s,[r,...others]);world(r.s,camera,dt);renderer.render(scene,camera);
  if(dt>.028&&dt<.095)bad++;else bad=max(0,bad-.3);
  if(bad>36&&ratio>.8){ratio*=.84;renderer.setPixelRatio(ratio);bad=0}
 };
}
