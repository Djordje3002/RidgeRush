import assert from 'node:assert/strict';

// Use fresh modules so each fixture reads the stage selector independently.
for(const stage of ['pass','knife']){
 globalThis.location={search:'?stage='+stage};
 const {expert,stageName,LENGTH,SPLITS,bends,jumps,notes,sample}=await import('../src/stage.js?fixture='+stage);
 assert.equal(expert,stage==='knife');
 assert.equal(LENGTH,expert?4560:3480);
 assert.deepEqual(SPLITS,[1,2,3].map(n=>LENGTH*n/4));
 assert.equal(notes.at(-1).s,LENGTH);
 for(let i=1;i<notes.length;i++)assert.ok(notes[i].s>notes[i-1].end);
 for(const [start,end,degrees] of bends){
  const heading=(sample(start).yaw-sample(end).yaw)*180/Math.PI;
  assert.ok(Math.abs(heading-degrees)<.001,'Incorrect turn at '+start);
 }
 const pins=bends.filter(b=>b[3]===1);
 assert.equal(pins.length,expert?10:4);
 for(const [start,end] of pins){
  const radius=1/Math.abs(sample((start+end)/2).curve);
  assert.ok(expert?radius>=17&&radius<=21:radius>30);
 }
 // A landing and braking zone must separate each jump from the next corner.
 for(const jump of jumps){
  for(let s=jump-42;s<=jump+(expert?70:55);s++)assert.equal(sample(s).curve,0);
  if(expert)assert.ok(pins.every(([s,end])=>jump< s-145||jump>end+70));
 }
 // Include approach and run-out because both are meshed by the scenery pass.
 const points=Array.from({length:LENGTH+361},(_,i)=>sample(i-120));
 let gap2=Infinity,high=-Infinity,low=Infinity;
 for(let i=0;i<points.length;i++){
  const p=points[i];
  assert.ok(Math.abs(p.pitch)<.32);
  if(i>=120&&i<=120+LENGTH){
   high=Math.max(high,p.y);low=Math.min(low,p.y);
  }
  for(let j=i-90;j>=0;j--){
   const q=points[j],dx=q.x-p.x,dz=q.z-p.z;
   gap2=Math.min(gap2,dx*dx+dz*dz);
  }
 }
 assert.ok(gap2>36**2,'Insufficient clearance for adjacent road cuts');
 if(expert)assert.ok(high-low>120);
 console.log(stageName,{hairpins:pins.length,elevationRange:high-low,minimumClearance:Math.sqrt(gap2)});
}
