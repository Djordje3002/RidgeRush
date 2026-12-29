import * as T from '../vendor/three.module.js';
import {sample,LENGTH,WIDTH,SPLITS,expert,bends} from './stage.js?v=4';
import {forest} from './world.js?v=4';

let seed=57137;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}

// Tileable aggregate. R stores sunlit chips and pits. GBA carry independent
// fields for worn soil, drainage and the high-frequency canopy mask.
function gravel(){
  const N=512, mask=N-1, data=new Uint8Array(N*N*4);
  const lattice=Float32Array.from({length:N*N},rnd);
  function noise(x,y,n){
    const a=x&-n,b=y&-n,c=(a+n)&mask,d=(b+n)&mask;
    let u=(x-a)/n,v=(y-b)/n;
    u*=u*(3-2*u); v*=v*(3-2*v);
    return (lattice[b*N+a]*(1-u)+lattice[b*N+c]*u)*(1-v)
         + (lattice[d*N+a]*(1-u)+lattice[d*N+c]*u)*v;
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=(y*N+x)*4;
    data[i]=255*(.7*rnd()+.3*noise(x,y,2));
    data[i+1]=255*(.48*noise(x,y,64)+.31*noise(x,y,32)+.15*noise(x,y,16)+.06*noise(x,y,4));
    data[i+2]=255*(.52*noise(x,y,8)+.28*noise(x,y,4)+.2*noise(x,y,2));
    data[i+3]=255*(.7*noise(y,x,16)+.3*noise(y,x,4));
  }
  for(let i=0;i<12700;i++){
    const x=Math.floor(rnd()*N),y=Math.floor(rnd()*N),r=1+3*rnd()**4;
    const h=r*(.44+.57*rnd()), lean=rnd()-.5,tone=42+155*rnd();
    for(let j=-4;j<=5;j++)for(let k=-5;k<=5;k++){
      const u=(k+j*lean)/r,v=j/h;
      const idx=(((y+j)&mask)*N+((x+k)&mask))*4;
      if(u*u+v*v<1) data[idx]=Math.min(255,Math.max(0,tone-52*v-18*u+23*rnd()));
      else if(u*u+(v-.54)**2<1) data[idx]*=.42;
    }
  }
  const tex=new T.DataTexture(data,N,N);
  tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.anisotropy=4;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;return tex;
}
function roadMaterial(){
  return new T.ShaderMaterial({
    fog:true, defines:expert?{RIDGE:1}:{},
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog), grit:{value:gravel()},cars:{value:Array.from({length:6},()=>new T.Vector4())}},
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      attribute vec3 terrain;
      varying vec3 wp,land;
      varying vec2 coord;
      void main(){
        coord=uv; wp=position; land=terrain;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D grit;
      uniform vec4 cars[6];
      varying vec3 wp, land;
      varying vec2 coord;
      void main(){
        vec4 close=texture2D(grit,coord*.33);
        vec4 pebble=texture2D(grit,coord*.111);
        vec4 bank=texture2D(grit,coord*vec2(.082,.039));
        vec4 wash=texture2D(grit,coord*vec2(.23,.016));
        vec4 grooves=texture2D(grit,coord*vec2(1.92,.034));
        float d=abs(coord.x);
        float edge=smoothstep(3.83,5.44,d+.65*(pebble.g-.5)+.33*(close.b-.5));
        float path=coord.x+.25*sin(coord.y*.09)+.21*(bank.g-.5)+.05*(wash.a-.5)-land.z;
        float r=abs(abs(path)-.84);
        float rut=1.-smoothstep(.055,.72,r+.2*(wash.g-.5));
        float polish=1.-smoothstep(.025,.23,r+.1*(grooves.g-.5));
        float loose=smoothstep(1.65,4.27,d+bank.g-.5);
        float grains=(close.r-.48)*.91+(pebble.r-.48)*(.61+loose);
        float dirt=(bank.g-.5)*.43+(pebble.g-.5)*.55+(close.a-.5)*.16;
        float scored=(grooves.b-.5)*.49+(wash.a-.5)*.36+(grooves.g-.5)*.38;
        float damp=clamp(.22+.34*land.y+.78*land.x+.22*(bank.g-.5),0.,1.);
        vec3 clay=mix(vec3(.315,.235,.177),vec3(.071,.046,.034),damp);
        #ifdef RIDGE
          clay*=vec3(.82,.94,1.12);
        #endif
        vec3 base=mix(clay,vec3(.117,.097,.048),edge);
        base*=max(.12,1.+grains*(1.-.39*rut)+dirt+scored*(.5+rut)-.15*rut-.099*polish-.2*loose);
        float trees=texture2D(grit,(wp.xz+vec2(wp.y*.3,wp.y))*.042).g;
        float shade=land.y*smoothstep(.4,.57,trees+.24*(pebble.a-.5)+.16*(close.b-.5));
        shade=max(shade,.62*(1.-smoothstep(.3,.54,abs(coord.y-16.+.18*coord.x))));
        base*=mix(vec3(1.11,1.045,.99),vec3(.30,.36,.47),shade);
        vec3 eye=normalize(cameraPosition-wp);
        vec3 ray=reflect(-eye,vec3(0.,1.,0.));
        float water=smoothstep(.54,.605,.47*bank.g+.52*pebble.g+.115*rut+.05*(close.b-.5))*min(1.,damp*1.42)*(1.-edge);
        float sheen=pow(1.-clamp(eye.y,0.,1.),4.);
        float canopy=texture2D(grit,wp.xz*.033+ray.xz*.84+vec2(.03*close.b,.018*grooves.g)).g;
        vec3 reflections=mix(vec3(.61,.72,.81),vec3(.048,.061,.057),smoothstep(.33,.59,canopy+land.y*.09));
        base=mix(base,reflections,(water*.83+damp*.13)*(.25+.75*sheen));
        vec3 delta=ray-normalize(vec3(-.31,.27,-.91));
        delta.y*=.47;
        float sun=exp(-dot(delta,delta)*51.);
        base+=vec3(1.,.66,.32)*sun*(.04+.19*damp+.67*water)*(.84+.64*grains)*(1.-shade);
        // Grounded shadows and red brake-light glints on broken water.
        for(int i=0;i<6;i++){
          vec4 car=cars[i];
          vec2 q=coord-car.xy;
          if(abs(q.y)<10.){
            vec2 mask=abs(q-vec2(.26,-.51))-vec2(.94,1.94);
            float shadow=1.-smoothstep(.0,.81,length(max(mask,0.)));
            base*=1.-shadow*car.z*(.54-.16*shade);
            float glint=abs(abs(q.x+.18*(close.b-.5))-.69);
            float reflection=(1.-smoothstep(.04,.32,glint))*smoothstep(1.9,2.4,-q.y)*(1.-smoothstep(2.5,6.,-q.y));
            base+=vec3(1.,.048,.008)*water*reflection*car.w;
          }
        }
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

// One texture, shared by overhead gantries, split boards and fabric flags.
const red='#ff4020',ivory='#fff5df',black='#15171b';
function graphics(){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;
  const ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
  const label=(txt,x,y,height,w,color)=>{
    ctx.font='italic 1000 '+height+'px Arial, sans-serif'; ctx.textAlign='center';
    ctx.fillStyle=color;ctx.fillText(txt,x,y,w);
  };
  for(let i=0;i<4;i++){
    ctx.save();ctx.translate(0,i*224);
    ctx.fillStyle=i===3?red:black;ctx.fillRect(0,0,2048,224);
    for(const side of [0,1]){
      ctx.save();ctx.translate(side*2048,0);ctx.scale(side?-1:1,1);
      ctx.transform(1,0,-.35,1,0,0);
      ctx.fillStyle=red;ctx.fillRect(0,0,342,224);
      for(let j=0;j<3;j++){
        ctx.fillStyle=[ivory,red,red][j];ctx.fillRect(366+j*73,0,49,224);
      }
      ctx.restore();
    }
    if(i<2){
      label(i?'FINISH':'START',179,147,92,225,ivory);
      label(i?'FINISH':'START',1869,147,92,225,ivory);
      label('RIDGE',817,174,174,424,ivory);label('RUSH',1253,174,174,428,red);
    } else label(i===2?'RUSH':'SPLIT',1024,187,212,845,ivory);
    ctx.restore();
  }
  // The unused strip below the gantry artwork fits both braking boards.
  // Keep the white swatch at x=1024 clear for untextured geometry.
  if(expert)for(const i of [0,1]){
    ctx.save();ctx.translate(8+256*i,904);
    ctx.fillStyle=black;ctx.fillRect(0,0,232,112);
    ctx.fillStyle=i?'#ff5929':'#8bebff';ctx.fillRect(4,4,224,104);
    ctx.fillStyle=black;ctx.fillRect(10,10,212,92);
    label(i?'50':'100',115,88,98,189,ivory);
    ctx.restore();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshBasicMaterial({map:tex,vertexColors:true,side:T.DoubleSide});
}

const colors=new Map();
function at(s,x,h=0){
  const p=sample(s,x);return new T.Vector3(p.x,p.y+h,p.z);
}
class Furniture {
  pos=[]; colors=[]; uv=[]; indices=[];
  face(a,b,c,d,color,light=1,row=-1){
    if(!colors.has(color)) colors.set(color,new T.Color(color));
    const col=colors.get(color),n=this.pos.length/3;
    for(const v of [a,b,c,d]){
      this.pos.push(v.x,v.y,v.z);this.colors.push(col.r*light,col.g*light,col.b*light);
    }
    if(row<0)this.uv.push(.5,.05,.5,.05,.5,.05,.5,.05);
    else if(row>=4){
      const l=(10+256*(row-4))/2048,r=l+228/2048,lo=10/1024,hi=118/1024;
      this.uv.push(l,lo,r,lo,r,hi,l,hi);
    }else {
      const l=row>=2?.27:0,r=1-l,hi=1-(224*row+2)/1024,lo=hi-220/1024;
      this.uv.push(l,lo,r,lo,r,hi,l,hi);
    }
    this.indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  post(s,x,bottom,top,width,col){
    const v=(dx,dy,ds)=>at(s+ds*width*.49,x+dx*width*.5,dy);
    const a=v(-1,bottom,-1),b=v(1,bottom,-1),c=v(1,bottom,1),d=v(-1,bottom,1);
    const A=v(-1,top,-1),B=v(1,top,-1),C=v(1,top,1),D=v(-1,top,1);
    this.face(a,b,B,A,col,.82);this.face(b,c,C,B,col,.54);this.face(c,d,D,C,col,.9);
    this.face(d,a,A,D,col,.68);this.face(A,B,C,D,col,1.26);
  }
  mesh(mat){
    const g=new T.BufferGeometry();
    for(const [key,values,n] of [['position',this.pos,3],['uv',this.uv,2],['color',this.colors,3]])
      g.setAttribute(key,new T.Float32BufferAttribute(values,n));
    g.setIndex(this.indices);return new T.Mesh(g,mat);
  }
}

function gate(batch,s,finish){
  const p=(x,h,z=0)=>at(s+z,x,h);
  for(const side of [-1,1]){
    const x=5.17*side;
    batch.post(s,x,-.5,5.31,.83,black);
    batch.post(s,x,-.35,.44,1.01,red);
    for(const y of [.74,1.02,1.3,3.65]){
      batch.face(p(x-.415,y,-.425),p(x+.415,y+.2,-.425),
                 p(x+.415,y+.34,-.425),p(x-.415,y+.14,-.425),y===.74?ivory:red);
    }
    batch.face(p(x+.32,1.92,-.43),p(x+.32,3.4,-.43),p(x-.32,3.4,-.43),p(x-.32,1.92,-.43),'white',1,2);

  }
  batch.face(p(-5.6,4.1,-.45),p(5.6,4.1,-.45),p(5.6,5.35,-.45),p(-5.6,5.35,-.45),'white',1,finish?1:0);
  batch.face(p(-5.6,4.1,-.45),p(5.6,4.1,-.45),p(5.6,4.1,.4),p(-5.6,4.1,.4),black,.42);
  batch.face(p(-5.6,4.1,.4),p(5.6,4.1,.4),p(5.6,5.35,.4),p(-5.6,5.35,.4),black);
  for(let j=0;j<2;j++)for(let i=-15;i<15;i++){
    const x=i*.3,d=j*.3;
    batch.face(p(x,.025,d),p(x+.3,.025,d),p(x+.3,.025,d+.3),p(x,.025,d+.3),(i+j)%2?0x302b2a:0xd6c3a7);
  }
}
function props(b,s){
  const turn=sample(s).curve;
  const sharp=Math.abs(turn)>.016;
  for(const side of [-1,1]){
    const p=(x,h,z=0)=>at(s+z,side*x,h);
    const outer=turn*side<0;
    if(outer&&Math.abs(turn)>.007){
      b.post(s,5.4*side,-.24,.77,.13,0x575758);
      const profile=[[5.43,.77],[5.2,.77,0xbab7b0],[5.2,.68,0x95918d],[5.29,.61,0x454540],[5.2,.55,0xb5aca6],[5.2,.46,0x817f7a],[5.31,.41,0x38383a]];
      for(let i=1;i<profile.length;i++){
        const [x,y,col]=profile[i],[u,v]=profile[i-1];
        b.face(p(u,v),p(u,v,4),p(x,y,4),p(x,y),col);
      }
      if(s%(sharp?8:20)===0){
        b.post(s,5.44*side,-.24,2.02,.073,0x74706a);
        const t=(x,y,d=0)=>p(5.44+x*.91,y,-.12-.4*x-d);
        for(const [w,col,d] of [[.54,ivory,0],[.494,black,.008]]){
          b.face(t(-w,1.51-w,d),t(w,1.51-w,d),t(w,1.51+w,d),t(-w,1.51+w,d),col);
        }
        for(const y of [1.09,1.93])b.face(t(.038,y,.018),t(.39,y,.018),t(-.03,1.51,.018),t(-.382,1.51,.018),0xffb42a);
      }
    } else if(s%24===0 && s>35 && s<LENGTH-10){
      b.post(s,5.12*side,-.33,.79,.105,ivory);
      b.post(s,5.12*side,.55,.72,.11,black);
      b.post(s,5.12*side,.61,.69,.115,red);
    }
    const event=[14,...SPLITS,LENGTH].find(d=>Math.abs(s-d)<29);
    if(event!==undefined){
      b.post(s,4.95*side,-.25,.87,.058,black);
      for(let j=0;j<8;j++){
        let z=j*.5;
        const pt=(z,h)=>p(4.95,h-.095*Math.sin(z*Math.PI/4),z);
        b.face(pt(z,.67),pt(z+.5,.67),pt(z+.5,.795),pt(z,.795),j%2?red:ivory);
      }
      if(s%12===0&&Math.abs(event-s)>4){
        const x=side*5.31;
        b.post(s,x,-.34,3.7,.052,black);
        const f=(u,h)=>at(s+.54*u,x+.84*u*side,h);
        const a=f(.02,.88),c=f(1,3.64);
        if(side>0)b.face(f(.85,.85),c,f(0,3.64),a,'white',1,2);
        else b.face(a,f(0,3.64),c,f(.85,.85),'white',1,2);
        b.face(f(0,3.64),c,f(.68,4.02),f(.36,4),red);
      }
    }
  }
}
function split(b,s){
  for(const x of [-5.17,5.17]){
    b.post(s,x,-.38,1.72,.08,black);
    const v=(u,h)=>at(s-.09,x+u,h);
    b.face(v(-.82,1.1),v(.82,1.1),v(.82,1.8),v(-.82,1.8),'white',1,3);
  }
}
// Matched pairs stay visible when a rival masks one side of the approach.
function brakingBoards(b,s,row){
  for(const side of [-1,1]){
    const x=side*5.44;
    b.post(s,x,-.34,1.96,.085,black);
    const p=(u,h)=>at(s-.11-side*.16*u,x+u,h);
    b.face(p(-.76,1.26),p(.76,1.26),p(.76,2),p(-.76,2),'white',1,row);
  }
}
function apex(b,s,side){
  const x=4.76*side;
  for(let i=-2;i<=2;i++){
    const t=s+i*3.5;
    b.post(t,x,-.29,.86,.17,black);
    b.post(t,x,.19,.81,.179,red);
    b.post(t,x,.51,.68,.184,ivory);
  }
}
export function createRoad(scene){
  const mat=roadMaterial(),furniture=graphics(),tiles=[];
  const half=WIDTH/2;
  const boards=new Map(),markers=new Map();
  if(expert)for(const [start,end,degrees,grade] of bends){
    if(grade!==1)continue;
    boards.set(start-100,4);boards.set(start-50,5);
    markers.set(Math.round((start+end)*.5),Math.sign(degrees));
  }
  for(let start=-96;start<LENGTH+85;start+=96){
    const end=start+96, pos=[],uv=[],terrain=[],indices=[],batch=new Furniture();
    for(let s=start;s<=end;s++){
      const {curve,mud}=sample(s),canopy=forest(s);
      for(const d of [-6.2,-half,0,half,6.2]){
        const p=at(s,d,Math.abs(d)>half?-.195:0);
        pos.push(p.x,p.y,p.z);uv.push(d,s);terrain.push(mud,canopy,curve*36);
      }
      if(s===end)break;
      for(let j=0;j<4;j++){
        const i=5*(s-start)+j;
        indices.push(i,i+1,i+5,i+5,i+1,i+6);
      }
      if(boards.has(s))brakingBoards(batch,s,boards.get(s));
      if(markers.has(s))apex(batch,s,markers.get(s));
      if(s%4===0)props(batch,s);
      if(s===14||s===LENGTH)gate(batch,s,s===LENGTH);
      if(SPLITS.includes(s))split(batch,s);
    }
    const geometry=new T.BufferGeometry();
    for(const [key,array,size] of [['position',pos,3],['uv',uv,2],['terrain',terrain,3]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
    geometry.setIndex(indices);
    const group=new T.Group();
    group.add(new T.Mesh(geometry,mat),batch.mesh(furniture));
    scene.add(group);tiles.push({start,end,group});
  }
  return (s,field)=>{
    mat.uniforms.cars.value.forEach((v,i)=>{
      const a=field[i];
      if(a&&a.s<LENGTH)v.set(a.x,a.s,1/(1+a.air*2),a.brake||a.hand?.87:.19);
      else v.set(0,-500,0,0);
    });
    for(const {start,end,group} of tiles)group.visible=end>s-150&&start<s+540;};
}
