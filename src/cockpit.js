import * as T from '../vendor/three.module.js';

const black=0x101116,graphite=0x23262b,ink=0x07090d,silver=0x81878c,
  white=0xfff6e1,orange=0xf43811,gold=0xffae12;
const V=T.Vector3;

// Bake rigid assemblies once. Only the wheel, driver sleeves and readout change.
function assembly(parent){
 const p=[],n=[],c=[];
 const g=new T.Group();parent.add(g);
 function part(geometry,color,x,y,z,q){
  if(q)geometry.applyQuaternion(q);
  geometry.translate(x,y,z);
  const a=geometry.attributes,idx=geometry.index;
  const tint=new T.Color(color);
  for(let i=0;i<(idx?.count??a.position.count);i++){
   const j=idx?idx.getX(i):i;
   p.push(a.position.getX(j),a.position.getY(j),a.position.getZ(j));
   n.push(a.normal.getX(j),a.normal.getY(j),a.normal.getZ(j));
   c.push(tint.r,tint.g,tint.b);
  }
  geometry.dispose();
 }
 function box(x,y,z,w,h,d,color,rz=0,rx=0){
  part(new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz),color,x,y,z);
 }
 function oval(x,y,z,w,h,d,color,angle=0){
  part(new T.SphereGeometry(1,14,8).scale(w,h,d).rotateZ(angle),color,x,y,z);
 }
 function bar(a,b,r,color,r2=r){
  const u=new V(...a),v=new V(...b),m=u.clone().lerp(v,.5);
  const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.clone().sub(u).normalize());
  part(new T.CylinderGeometry(r2,r,u.distanceTo(v),12),color,m.x,m.y,m.z,q);
 }
 function finish(){
  const geo=new T.BufferGeometry();
  for(const [key,arr] of [['position',p],['normal',n],['color',c]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,3));
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.13}));
  mesh.frustumCulled=false;
  g.add(mesh);
  return g;
 }
 return {box,oval,bar,part,finish};
}

export function createCockpit(camera){
 const root=new T.Group();camera.add(root);
 const dash=assembly(root);
 // The driver sits just left of the bonnet centreline.
 dash.box(.26,-.424,-1.47,1.84,.156,1.12,white,0,-.075);
 for(const [x,w,color] of [[.26,.31,orange],[.067,.04,black],[.455,.04,black]]){
  dash.box(x,-.343,-1.47,w,.007,1.11,color,0,-.075);
 }
 for(const side of [-1,1]){
  const x=.26+side*.72;
  dash.oval(x,-.438,-1.63,.21,.14,.51,orange);
  for(let i=0;i<5;i++)dash.box(.26+side*.39,-.364+i*.006,-1.78+i*.073,.218,.013,.039,ink);
  // Slim rubber wipers at the foot of the glass.
  dash.bar([x-.41,-.264,-1.14],[x+.17,-.257,-1.15],.009,ink);
  dash.bar([x-.18,-.258,-1.14],[x+.05,-.31,-1.03],.008,graphite);
 }
 dash.box(0,-.63,-.775,3,.59,.54,black);
 dash.box(0,-.37,-.815,3,.048,.48,graphite,0,-.038);
 dash.box(0,-.40,-.564,3,.007,.015,orange);
 dash.box(0,-.418,-.56,3,.007,.024,ink);
 for(const side of [-1,1]){
  const x=side*.34;
  for(const [r,color] of [[.064,ink],[.058,silver],[.054,ink]])
   dash.bar([x,-.407,-.53],[x,-.407,-.47-r*.4],r,color);
  for(let i=-3;i<=3;i++){
   dash.box(x,-.407+.013*i,-.485,Math.sqrt(.054**2-(i*.013)**2)*1.94,.005,.01,graphite,0,.42);
  }
  for(let i=0;i<10;i++)dash.box(x+.017*i,-.261,-.926,.011,.012,.058,ink,.03);
 }
 // Shift-light binnacle, angled slightly up towards the driver's eyes.
 dash.box(0,-.274,-.728,.364,.192,.13,ink,0,-.15);
 dash.box(0,-.179,-.712,.372,.016,.18,graphite,0,-.15);
 for(const s of [-1,1]){
  dash.box(.169*s,-.251,-.676,.019,.154,.127,graphite,0,-.15);
  for(const y of [-.195,-.31])dash.oval(.169*s,y,-.598,.004,.004,.004,silver);
 }
 dash.finish();
 const frame=assembly(root);
 for(const s of [-1,1]){
  const edge=s<0?.86:1.16;
  const foot=[edge*s,-.32,-1.03],head=[edge*s*.62,.405,-.573];
  frame.bar(foot,head,.068,black);
  frame.bar([foot[0]*.94,-.38,-1.01],[head[0]*.94,.406,-.552],.037,white);
  frame.bar([foot[0]*.94,-.38,-1.01],[head[0]*.94,.406,-.552].map((v,i)=>v*.74+foot[i]*.26),.041,graphite);
  frame.bar([foot[0],-.253,-.995],[s*.55,-.24,-.19],.057,black);
  frame.bar([foot[0],-.285,-.99],[s*.55,-.288,-.19],.016,orange);
 }
 frame.bar([-.59,.379,-.592],[.8,.379,-.592],.033,white);
 frame.box(0,.481,-.591,2,.18,.26,black);
 frame.box(0,.406,-.659,2,.069,.04,orange);
 const cage=frame.finish();

 const column=new T.Group();root.add(column);
 column.position.set(0,-.279,-.523);column.rotation.x=-.29;
 const rim=assembly(column);
 rim.part(new T.TorusGeometry(.172,.019,12,68),black,0,0,0);
 rim.part(new T.TorusGeometry(.172,.0197,12,6,.132).rotateZ(Math.PI/2-.066),gold,0,0,0);
 rim.part(new T.TorusGeometry(.162,.0138,8,64),graphite,0,0,.008);
 for(const s of [-1,1]){
  rim.bar([0,0,0],[s*.16,0,0],.022,graphite,.017);
  rim.box(s*.086,0,0,.121,.046,.018,black);
  for(const y of [-1,1]){
   rim.bar([s*.1,y*.014,.012],[s*.1,y*.014,.026],.01,ink);
   rim.bar([s*.1,y*.014,.025],[s*.1,y*.014,.03],.007,y<0?gold:s<0?orange:0x57acb7);
  }
  // Split leather gloves with wrapped fingers, thumbs and contrasting seams.
  const x=s*.172;
  rim.oval(x,0,.01,.041,.065,.036,ink);
  rim.oval(x+s*.009,.002,.017,.037,.06,.038,orange);
  for(let i=0;i<4;i++){
   const y=.039-i*.023;
   rim.oval(x+s*.012,y,.002,.032,.013,.03,graphite);
   rim.oval(x+s*.023,y,.013,.018,.011,.022,i===0?white:orange);
  }
  rim.oval(x-s*.022,.019,.028,.016,.037,.018,ink,-s*.57);
  rim.oval(x-s*.025,.026,.033,.013,.023,.016,white,-s*.57);
  rim.oval(x+s*.013,-.004,.047,.029,.035,.01,black);
  for(let i=0;i<3;i++)rim.box(x+s*.012+i*.009-.009,.004,.057,.005,.029,.003,i?white:orange,-.43);
 }
 rim.bar([0,0,0],[0,-.17,0],.026,graphite,.017);
 rim.bar([0,0,-.1],[0,0,.025],.055,ink);
 rim.bar([0,0,.025],[0,0,.028],.049,graphite);
 rim.bar([0,0,.028],[0,0,.03],.033,black);
 for(let i=0;i<6;i++)rim.oval(.041*Math.cos(i*Math.PI/3),.041*Math.sin(i*Math.PI/3),.03,.004,.004,.004,silver);
 for(let i=-1;i<=1;i++)rim.box(i*.01,0,.031,.006,.031,.002,i<0?orange:white,-.43);
 const wheel=rim.finish();
 const arms=[-1,1].map(s=>{
  const sleeve=assembly(root);
  sleeve.bar([0,0,0],[0,1,0],.061,graphite,.036);
  for(const [start,end,r,color] of [[.62,.87,.048,orange],[.59,.62,.049,white],[.87,.94,.044,ink],[.93,.95,.043,white]]){
   sleeve.bar([0,start,0],[0,end,0],r,color,r-.002);
  }
  const arm=sleeve.finish();arm.position.set(s*.244,-.429,-.245);
  return {arm,grip:new V(s*.176,-.023,.038)};
 });
 const face=document.createElement('canvas');face.width=512;face.height=212;
 const ctx=face.getContext('2d'),display=new T.CanvasTexture(face);
 display.colorSpace=T.SRGBColorSpace;display.generateMipmaps=false;display.minFilter=T.LinearFilter;
 const panel=new T.Mesh(new T.PlaneGeometry(.218,.090),new T.MeshBasicMaterial({map:display,toneMapped:false}));
 panel.position.set(0,-.244,-.641);panel.rotation.x=-.15;root.add(panel);
 let last='';
 function instruments(r){
  const kmh=Math.round(r.speed*3.6),rpm=Math.round(r.rpm/50)*50;
  const sig=[kmh,rpm,r.gear,r.hand].join();
  if(sig===last)return;
  last=sig;
  ctx.fillStyle='#080f16';ctx.fillRect(0,0,512,212);
  for(let i=0;i<20;i++){
   ctx.fillStyle=i>rpm/390?'#22303b':i<12?'#5ef3b9':i<16?'#ffca33':'#ff3f20';
   ctx.fillRect(8+i*25,8,21,24);
  }
  function print(t,x,y,size,color){
   ctx.fillStyle=color;ctx.font='italic 900 '+size+'px Arial, sans-serif';
   ctx.textAlign='center';ctx.fillText(t,x,y);
  }
  ctx.fillStyle=rpm>7100?'#ff3912':'#e5ecf0';ctx.fillRect(10,47,125,152);
  print(kmh?r.gear:'N',70,172,134,'#10141a');
  print(kmh,258,143,115,'#ffffff');
  print('K M / H',258,186,31,'#92acbd');
  print(rpm,443,92,43,'#ffffff');print('RPM',443,123,24,'#92acbd');
  print(r.hand?'BRAKE':'RUSH',443,183,32,'#ff5425');
  display.needsUpdate=true;
 }
 const v=new V(),up=new V(0,1,0);
 function update(r,dt){
  instruments(r);
  cage.scale.x=T.MathUtils.clamp(camera.aspect*Math.tan(camera.fov*Math.PI/360)/1.14,.42,1.45);
  wheel.rotation.z=T.MathUtils.damp(wheel.rotation.z,-r.steer*1.12+r.slip*.4,18,dt);
  for(const {arm,grip} of arms){
   v.copy(grip).applyQuaternion(wheel.quaternion).applyQuaternion(column.quaternion).add(column.position).sub(arm.position);
   arm.scale.y=v.length();arm.quaternion.setFromUnitVectors(up,v.normalize());
  }
  root.position.y=.008*r.compression-.006*r.landing;
  root.rotation.z=.013*r.slip;
 }
 return {root,update};
}

// A separate close-up mesh lets the hood camera sit ahead of the glass.
// The bulged wings, vent recesses and quick-release latches share a draw.
export function createHood(camera){
 const root=new T.Group();camera.add(root);
 const body=assembly(root);
 function point(x,t,lift=0){
  const w=Math.abs(x);
  const y=-.297-.112*t*t-.034*w*w+.052*Math.exp(-((w-.785)**2)/.011);
  return [x,y+lift,-.16-1.28*t+.085*w**4];
 }
 function strip(x0,x1,t0,t1,color,lift=0){
  const pts=[],cols=Math.max(2,Math.ceil((x1-x0)*32));
  function corner(i,j){return point(x0+(x1-x0)*i/cols,t0+(t1-t0)*j/12,lift)}
  for(let i=0;i<cols;i++)for(let j=0;j<12;j++){
   const a=corner(i,j),b=corner(i+1,j),c=corner(i+1,j+1),d=corner(i,j+1);
   pts.push(...a,...b,...c,...a,...c,...d);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.computeVertexNormals();body.part(g,color,0,0,0);
 }
 strip(-.98,.98,0,1,white);
 strip(-.157,.157,0,1,orange,.004);
 for(const s of [-1,1]){
  strip(s*.193-.018,s*.193+.018,0,1,black,.005);
  strip(s*.797-.095,s*.797+.095,0,.998,orange,.007);
  strip(s*.68-.004,s*.68+.004,0,1,ink,.004);
  // Vents and their leading lips rise slightly towards the windshield.
  for(let j=0;j<6;j++){
   const [x,y,z]=point(s*.396,.39+.068*j,.008);
   body.box(x,y,z,.235,.011,.073,ink,0,-.12);
   body.box(x,y+.014,z-.016,.221,.014,.042,graphite,0,.18);
  }
  const [x,y,z]=point(s*.59,.867,.012);
  body.oval(x,y,z,.061,.011,.069,black);
  body.oval(x,y+.006,z,.047,.011,.054,silver);
  body.oval(x,y+.015,z,.025,.009,.025,ink);
  body.bar([x-s*.019,y+.026,z],[x+s*.041,y+.028,z+.043],.006,orange);
  for(let i=0;i<3;i++)body.oval(x+s*.75*.053*Math.cos(2.094*i),y+.017,z+.043*Math.sin(2.094*i),.005,.004,.005,black);
 }
 const panel=body.finish();
 panel.children[0].material.roughness=.285;
 panel.children[0].material.metalness=.24;
 return root;
}
