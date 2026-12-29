// Distances in metres. Positive curvature turns right.
export const expert=new URLSearchParams(globalThis.location?.search).get('stage')==='knife';
export const stageName=expert?'Knife Ridge':'Kamen Pass';
export const WIDTH=9, LENGTH=expert?4560:3480, SPLITS=[LENGTH/4,LENGTH/2,LENGTH*3/4];

// Turn entries use [start, end, heading change in degrees, pace-note grade].
// Keep the centreline moving across the hillside between reversing climbs.
export const bends=expert?[
 // Approach through the first esses, then cross the lower ridge.
 [85,174,44,5],[192,296,-39,5],[374,445,170,1],
 [552,637,-55,4],[656,744,54,4],[844,919,-171,1],
 // Climb through three switchbacks, with a short left-right chicane.
 [1199,1268,174,1],[1358,1424,-72,2],[1444,1515,66,3],
 [1613,1687,-168,1],[1792,1854,35,4],[1876,1947,-34,4],[2036,2112,173,1],
 // The steep descent finishes with the tightest left on the mountain.
 [2360,2432,-173,1],[2527,2601,47,4],[2621,2700,-44,4],[2773,2844,173,1],
 [2938,3014,-65,3],[3031,3105,64,3],[3199,3270,-176,1],
 // Two final hairpins and a flying finish.
 [3507,3582,69,3],[3601,3683,-63,3],[3776,3852,172,1],
 [3955,4027,-34,4],[4048,4118,25,5],[4206,4277,-169,1],[4470,4527,18,5]
]:[
 [85,170,36,5],[238,354,-72,4],[418,511,59,4],
 [705,814,157,1],[890,990,-45,5],[1065,1178,72,4],
 [1270,1383,-166,1],[1460,1550,-50,4],[1700,1830,83,4],
 [1920,2018,-36,5],[2115,2224,-155,1],[2310,2420,22,6],
 [2605,2722,152,1],[2800,2910,-75,4],[2990,3075,64,3],
 [3210,3330,-56,5]
];
const mudZones=expert?[277,608,792,1320,1580,1837,1979,2480,2665,2888,3148,3620,3910,4130,4475]:[320,940,1505,2000,2370,2815,3300];
export const jumps=expert?[1022,2201,3352,4389]:[602,1626,2520,3150];
export const notes=[...bends.map(([s,end,deg,grade])=>({s,end,dir:Math.sign(deg),grade,
 text:(grade===1?'Hairpin ':grade+' ')+(deg>0?'right':'left')})),
 ...jumps.map(s=>({s,end:s+12,dir:0,text:'Jump'})),{s:LENGTH,end:LENGTH+1,dir:0,text:'Finish'}].sort((a,b)=>a.s-b.s);
const clamp=x=>Math.min(1,Math.max(0,x));
function height(s){
 let y=expert?
  80*Math.sin(s*Math.PI/3850)+7*Math.sin(s/118)+2*(Math.cos(s/66)-1):
  5*Math.sin(s/83)+10*Math.sin(s/226)-s*.016+1.35*Math.sin(s/36);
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
 const mud=Math.max(...mudZones.map(m=>clamp((27-Math.abs(s-m))/9)));
 points.push({x,y:height(s),z,yaw,curve,pitch:Math.atan((height(s+2)-height(s-2))*.25),mud});
 x-=Math.sin(yaw-curve/2);z-=Math.cos(yaw-curve/2);yaw-=curve;
}
export function sample(s,offset=0){
 const t=Math.max(0,Math.min(s+150,points.length-1.0001)),i=Math.floor(t),f=t-i,a=points[i],b=points[i+1];
 const yaw=a.yaw+(b.yaw-a.yaw)*f;
 return {x:a.x+(b.x-a.x)*f+Math.cos(yaw)*offset,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f-Math.sin(yaw)*offset,
 yaw,pitch:a.pitch+(b.pitch-a.pitch)*f,curve:a.curve+(b.curve-a.curve)*f,mud:a.mud+(b.mud-a.mud)*f};
}
