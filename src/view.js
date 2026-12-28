import * as T from '../vendor/three.module.js';
import {sample} from './stage.js';
import {createCar} from './car.js';
import {createWorld} from './world.js?v=2';
import {createRoad} from './road.js';
import {createCockpit} from './cockpit.js?v=2';
const {sin,cos,min,max,abs,random}=Math;
function spray(scene){
 const c=document.createElement('canvas');c.width=c.height=96;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,2,48,48,47);
 g.addColorStop(0,'#fff');g.addColorStop(.43,'#ffffff89');g.addColorStop(1,'#fff0');
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
 const tex=new T.CanvasTexture(c),pool=[];
 const gravel=new T.DodecahedronGeometry(1,0),soil=new T.MeshBasicMaterial({color:0x503525});
 for(let i=0;i<100;i++){
  const stone=i%2===0,object=stone?new T.Mesh(gravel,soil):new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false,transparent:true}));
  object.visible=false;scene.add(object);pool.push({object,stone,t:0,v:new T.Vector3()});
 }
 let idx=0,next=0;
 return (r,car,dt,reset)=>{
  if(reset){for(let p of pool){p.t=0;p.object.visible=false}return}
  if(r.speed>3&&r.air<.09)next+=dt*(45+r.speed*1.5+abs(r.slip)*90);
  while(next>=1){
   next--;
   const p=pool[idx++%pool.length],o=p.object,side=random()<.5?-1:1;
   o.position.set(side*.88,.14,1.6).applyQuaternion(car.quaternion).add(car.position);
   const wet=r.mud;
   p.v.set(side*(random()*2+.4+wet*2),random()*(p.stone?4.5:1.3)+wet*2,random()*2-1).applyQuaternion(car.quaternion);
   o.visible=true;p.t=p.life=p.stone?.35+random()*.28:.65+random()*.7;
   p.power=min(1,r.speed*.03)*(.32+abs(r.slip)*.65+wet*.18);
   if(p.stone)o.scale.setScalar(.006+random()*(wet?.05:.021));
   else o.material.color.setHex(wet>.4?0x7d5133:0xdfbd98);
  }
  for(const p of pool)if(p.t>0){
   const o=p.object;p.t-=dt;o.visible=p.t>0;o.position.addScaledVector(p.v,dt);
   if(p.stone)p.v.y-=13*dt;
   else{
    o.scale.setScalar(.53+(p.life-p.t)*3.2);
    o.material.opacity=p.power*Math.pow(max(0,p.t/p.life),2);
   }
  }
 };
}
export function createView(canvas,ready){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.025,3500);
 scene.add(camera);
 T.DefaultLoadingManager.onLoad=ready;
 const world=createWorld(scene),road=createRoad(scene);
 const car=createCar(),ghost=createCar(true),cab=createCockpit(camera),particles=spray(scene);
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
 return (r,dt,home,cockpit,other,reset)=>{
  clock+=dt;
  car.root.visible=!cockpit;cab.root.visible=cockpit;
  const p=place(car,r,dt);
  ghost.root.visible=!!other&&(Math.abs(other.s-r.s)>2.8||abs(other.x-r.x)>1.9);
  if(ghost.root.visible)place(ghost,other,dt);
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
   yaw+=((cockpit?p.yaw-r.slip*.74:p.yaw*.78+rear.yaw*.22-r.slip*.32)-yaw)*damp;
   pitch+=((p.pitch*.68+front.pitch*.32)*(1-min(.8,r.air*.5))-pitch)*damp;
   air+=(r.air-air)*damp;
   const shake=(sin(clock*82)+sin(clock*135))*(r.speed*.00023+r.landing*.028+r.impact*.04);
   if(cockpit){
    camera.fov=portrait?81:67;
    camera.position.set(p.x-.32*cos(p.yaw),p.y+1.24+r.air+shake,p.z+.32*sin(p.yaw));
    camera.rotation.set(pitch-.063,yaw,.025*r.steer+shake*.18,'YXZ');cab.update(r,dt);
   }else{
    camera.fov=(portrait?68:54)+r.speed*.145;
    const d=(portrait?7.85:6.72)+r.speed*.009;
    camera.position.set(p.x+d*sin(yaw),p.y+2.37+air*.78-d*sin(pitch)+shake,p.z+d*cos(yaw));
    camera.position.y=max(camera.position.y,rear.y+1.23);
    camera.rotation.set(pitch-.092,yaw*.82+front.yaw*.18,shake*.18+.011*r.steer,'YXZ');
   }
  }
  camera.updateProjectionMatrix();
  particles(r,car.root,dt,reset||home);
  road(r.s,camera,dt);world(r.s,camera,dt);renderer.render(scene,camera);
  if(dt>.028&&dt<.095)bad++;else bad=max(0,bad-.3);
  if(bad>36&&ratio>.8){ratio*=.84;renderer.setPixelRatio(ratio);bad=0}
 };
}
