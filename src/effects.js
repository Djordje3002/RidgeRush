import * as T from '../vendor/three.module.js';
import {sample} from './stage.js?v=4';

// One billboard batch for all six wakes, including individual mud droplets.
export function wakes(scene){
 const size=1152, slots=[],rand=Math.random,quad=new T.PlaneGeometry(1,1);
 const geo=new T.InstancedBufferGeometry();
 geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);
 geo.setAttribute('uv',quad.attributes.uv);
 function field(name,n){
  const attr=new T.InstancedBufferAttribute(new Float32Array(size*n),n);
  geo.setAttribute(name,attr);return attr;
 }
 const center=field('center',3),shape=field('shape',4),tint=field('tint',3);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`
 attribute vec3 center, tint;
 attribute vec4 shape;
 varying vec2 vUv;
 varying vec4 color;
 void main(){
  vUv=uv;
  vec4 pt=modelViewMatrix*vec4(center,1.);
  pt.xy+=position.xy*shape.xy;
  pt.x+=shape.w*position.y;
  color=vec4(tint,shape.z*(1.-smoothstep(43.,90.,-pt.z)));
  gl_Position=projectionMatrix*pt;
 }`,
 fragmentShader:`
 varying vec2 vUv;
 varying vec4 color;
 void main(){
  vec2 p=vUv*2.-1.;
  float fade=max(0.,1.-dot(p,p));
  gl_FragColor=vec4(color.rgb,color.a*fade*fade);
  #include <colorspace_fragment>
 }`});
 const batch=new T.Mesh(geo,mat);
 batch.frustumCulled=false;batch.renderOrder=4;scene.add(batch);
 const pending=new Float32Array(6);
 for(let i=0;i<size;i++)slots.push({life:0,p:new T.Vector3(),v:new T.Vector3()});
 let cursor=0;
 function emit(r,root,id,dt){
  if(r.air>.08||r.speed<3||!root.visible&&id)return;
  const wet=r.mud,v=Math.min(1,r.speed/28),slip=Math.abs(r.slip);
  pending[id]+=dt*v*(id?65+wet*175:148+wet*360+slip*112);
  while(pending[id]>=1){
   pending[id]--;
   const a=slots[cursor++%size],side=rand()>.5?1:-1;
   const grit=rand()<.54+wet*.26;
   a.p.set(side*(.8+rand()*.2),.095,1.46+rand()*.55).applyQuaternion(root.quaternion).add(root.position);
   a.v.set(side*(.32+rand()*(1.3+wet*5))-r.side*.14,rand()*(grit?3.4+wet*4:1.08+wet*1.7),rand()*(2+wet*3)).applyQuaternion(root.quaternion);
   a.grit=grit;a.life=a.total=grit?.32+rand()*.37:.66+rand()*.66;
   a.width=grit?.018+rand()*.086:.46+rand()*.48;
   a.streak=grit?side*wet*.11:0;
   a.power=grit?.93:v*(id?.135:.215)*(1+slip+wet*.28);
   a.rgb=grit?(wet>.1&&rand()<.42?[.81,.83,.8]:[.075,.044,.022]):
    wet>.2?[.43,.38,.32]:[.75,.57,.37];
  }
 }
 function update(dt,reset){
  let n=0;
  if(reset)pending.fill(0);
  for(const a of slots){
   a.life=reset?0:a.life-dt;
   if(a.life<=0)continue;
   a.p.addScaledVector(a.v,dt);
   if(a.grit)a.v.y-=16*dt;
   const f=a.life/a.total,w=a.width+(a.grit?0:(1-f)*3.4);
   center.setXYZ(n,a.p.x,a.p.y,a.p.z);
   shape.setXYZW(n,w,w*(a.grit?1.7:.72),a.power*(a.grit?Math.min(1,f*5):f*f),a.streak);
   tint.setXYZ(n++,...a.rgb);
  }
  geo.instanceCount=n;
  center.needsUpdate=shape.needsUpdate=tint.needsUpdate=true;
 }
 return {emit,update};
}

// Rear tyre tracks follow the actual path and stop while airborne.
export function tracks(scene){
 const cap=1760,g=new T.BufferGeometry(),last=[],indices=[];
 const points=new T.BufferAttribute(new Float32Array(cap*12),3);
 const colors=new T.BufferAttribute(new Float32Array(cap*16),4);
 g.setAttribute('position',points);g.setAttribute('color',colors);
 for(let k=0;k<cap*4;k+=4)indices.push(k,k+1,k+2,k+2,k+1,k+3);
 g.setIndex(indices);
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,vertexColors:true});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;scene.add(mesh);
 let cursor=0,total=0;
 return (field,reset)=>{
  if(reset){last.length=total=cursor=0}
  field.forEach((a,id)=>{
   const b=last[id];
   if(a.air>.06){last[id]=null;return}
   if(b&&a.s-b.s<.62)return;
   const x=a.x-Math.sin(a.slip)*1.32,s=a.s-1.32;
   const alpha=Math.min(.48,.095+a.mud*.21+Math.abs(a.slip)*.42+(a.hand?.13:0));
   const row=[];
   for(const side of [-1,1])for(const edge of [-1,1]){
    row.push(sample(s,x+side*.856+edge*.122));
   }
   last[id]={s:a.s,row,alpha};
   if(!b||a.s-b.s>5) return;
   for(let i=0;i<4;i+=2){
    const k=4*(cursor++%cap);
    for(let j=0;j<4;j++){
     const p=(j<2?b.row:row)[i+j%2];
     points.setXYZ(k+j,p.x,p.y+.012,p.z);
     colors.setXYZW(k+j,.033,.021,.015,j<2?b.alpha:alpha);
    }
    total=Math.min(cap,total+1);
   }
  });
  g.setDrawRange(0,total*6);points.needsUpdate=colors.needsUpdate=true;
 };
}
