import assert from 'node:assert/strict';
globalThis.location={search:process.argv[2]||''}
const root=new URL('../',import.meta.url).href;
const {PerspectiveCamera,Vector3,Euler}=await import(root+'vendor/three.module.js');
const {createHood}=await import(root+'src/cockpit.js?v=4');
const {sample,LENGTH}=await import(root+'src/stage.js?v=4');
const {cameraRig}=await import(root+'src/view.js?v=4');
const cam=new PerspectiveCamera(60,1,.025,3500),hood=createHood(cam);
hood.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));console.log('hood',o.geometry.attributes.position.count,'vertices');}});
for(let aspect of [390/844,1470/835]){
 cam.aspect=aspect;
 for(let mode of [0,1,2,3,4,5]){
  let minHeight=99,maxOff=0,maxPixel=0,clipped=0;
  const rig=cameraRig(cam);
  const corner=new Vector3(),axis=new Euler();
  for(let i=0;i<LENGTH*2;i++){
   const s=.5*i,m=sample(s),x=3.87*Math.sin(s*.045);
   const p=sample(s,x);
   const slip=.12*Math.sin(s*.053)+m.curve*5;
   const r={s,x,speed:30,slip:slip,elapsed:s/30,load:.6*Math.cos(s*.045),air:0,landing:0,impact:0,compression:.14*Math.sin(s),lateral:m.curve*15};
   rig(r,p,1/60,mode,!i);
   cam.updateProjectionMatrix();cam.updateMatrixWorld();
   assert.ok(cam.matrixWorld.elements.every(Number.isFinite));
   let closest=1e5,h;
   for(let k=-24;k<=5;k++){
    const q=sample(s+.5*k);
    let d=Math.hypot(q.x-cam.position.x,q.z-cam.position.z);
    if(d<closest){closest=d;h=cam.position.y-q.y}
   }
   if(mode===4&&(Math.abs(s-19)<8||LENGTH-s<3)){
    assert.ok(h<3.92,'High chase must fit under both gantries');
   }
   minHeight=Math.min(minHeight,h); maxOff=Math.max(maxOff,closest);
   if(mode===0||mode===4){
    let outside=false;
    axis.set(m.pitch,p.yaw-r.slip,0,'YXZ');
    for(let j of [-1,1])for(let z of [2.1,-2.05]){
     corner.set(j,.2,z).applyEuler(axis).add(p).project(cam);
     if(Math.abs(corner.x)>1||Math.abs(corner.y)>1)outside=true;
     maxPixel=Math.max(maxPixel,Math.abs(corner.x),Math.abs(corner.y));
    }
    if(outside)clipped++;
   }
  }
  assert.ok(minHeight>.42 && maxOff<4,'Camera outside the road');
  assert.equal(clipped,0,'Clipping at camera '+mode+' and aspect '+aspect);

 }
}
console.log(LENGTH,'m camera sweep passed in portrait and landscape');
