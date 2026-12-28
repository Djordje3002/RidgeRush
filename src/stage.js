// Kamen Pass. Distances in metres. Positive curvature turns right.
export const WIDTH=9, LENGTH=3480, SPLITS=[870,1740,2610];
export const bends=[
 [85,170,36,5],[238,354,-72,4],[418,511,59,4],
 [705,814,157,1],[890,990,-45,5],[1065,1178,72,4],
 [1270,1383,-166,1],[1460,1550,-50,4],[1700,1830,83,4],
 [1920,2018,-36,5],[2115,2224,-155,1],[2310,2420,22,6],
 [2605,2722,152,1],[2800,2910,-75,4],[2990,3075,64,3],
 [3210,3330,-56,5]
];
export const jumps=[602,1626,2520,3150];
export const notes=[...bends.map(([s,end,deg,grade])=>({s,end,dir:Math.sign(deg),grade,
 text:(grade===1?'Hairpin ':grade+' ')+(deg>0?'right':'left')})),
 ...jumps.map(s=>({s,end:s+12,dir:0,text:'Jump'})),{s:LENGTH,end:LENGTH+1,dir:0,text:'Finish'}].sort((a,b)=>a.s-b.s);
const clamp=x=>Math.min(1,Math.max(0,x));
function height(s){
 let y=5*Math.sin(s/83)+10*Math.sin(s/226)-s*.016+1.35*Math.sin(s/36);
 for(const jump of jumps){
  const d=s-jump;
  if(Math.abs(d)<27)y+=2.7*(1+Math.cos(d*Math.PI/27))*.5;
 }
 return y+.012*Math.sin(s*1.45)+.022*Math.sin(.61*s);
}
const points=[];
let x=0,z=150,yaw=0;
for(let s=-150;s<=LENGTH+250;s++){
 let curve=0;
 for(const [start,end,deg] of bends){
  const ramp=15;
  if(s>=start&&s<end)curve=deg*Math.PI/180/(end-start-ramp)*clamp(Math.min(s+.5-start,end-s-.5)/ramp);
 }
 const mud=Math.max(...[320,940,1505,2000,2370,2815,3300].map(m=>clamp((27-Math.abs(s-m))/9)));
 points.push({x,y:height(s),z,yaw,curve,pitch:Math.atan((height(s+2)-height(s-2))*.25),mud});
 x-=Math.sin(yaw-curve/2);z-=Math.cos(yaw-curve/2);yaw-=curve;
}
export function sample(s,offset=0){
 const t=Math.max(0,Math.min(s+150,points.length-1.0001)),i=Math.floor(t),f=t-i,a=points[i],b=points[i+1];
 const yaw=a.yaw+(b.yaw-a.yaw)*f;
 return {x:a.x+(b.x-a.x)*f+Math.cos(yaw)*offset,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f-Math.sin(yaw)*offset,
 yaw,pitch:a.pitch+(b.pitch-a.pitch)*f,curve:a.curve+(b.curve-a.curve)*f,mud:a.mud+(b.mud-a.mud)*f};
}
