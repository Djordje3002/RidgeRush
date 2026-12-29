import {sample,notes,LENGTH,expert,stageName} from './stage.js?v=4';
import {newRun,playback} from './drive.js?v=4';
import {createView} from './view.js?v=4';
import {createAudio} from './audio.js?v=4';

import {grid,raceStep,order} from './race.js?v=4';

const $=id=>document.getElementById(id),audio=createAudio(),keys=new Set(),pointers=new Map();
const fmt=t=>Math.floor(t/60)+':'+(Math.floor(t*100)%6000/100).toFixed(2).padStart(5,'0');
const soloKey=expert?'ridgerush.knife.1':'ridgerush.kamen.1';
const cameras=['Low chase','Cockpit','Hood','Bumper','High chase'];
let racing=true,others=[],key,pb,view=0,lastView=0,labelTimer=0;
const params=new URLSearchParams(location.search);
const alpine=params.get('scenery')==='alpine';
const route=expert?'knife':'pass';
document.title='Ridge Rush · '+stageName;
$('stageLabel').textContent=stageName;
$('status').textContent='Preparing '+stageName+'…';
$(route).setAttribute('aria-current','page');
$('landscape').textContent=alpine?'Alpine':'Autumn';
$('scenery').title=alpine?'Switch to autumn scenery':'Switch to alpine scenery';
try{
 const saved=Number(localStorage.getItem('ridgerush.camera'));
 if(Number.isInteger(saved)&&cameras[saved])view=saved;
}catch{}
function links(){
 const query=racing?'':'&mode=trial';
 for(const id of ['pass','knife'])$(id).href='?stage='+id+(alpine?'&scenery=alpine':'')+query;
 $('scenery').href='?stage='+route+(alpine?'':'&scenery=alpine')+query;
}
function mode(race){
 racing=race;key=race?soloKey+'.race':soloKey;pb=null;
 $('race').setAttribute('aria-pressed',race);
 $('trial').setAttribute('aria-pressed',!race);
 $('action').textContent=race?'Start race':'Start stage';
 $('event').textContent=(race?'Race':expert?'SS 02':'SS 01')+'   /   '+stageName;
 links();
try{
 const data=JSON.parse(localStorage.getItem(key));
 if(data?.elapsed>0&&data.splits?.length===3&&data.replay?.at(-1)?.[1]===LENGTH)pb=data;
}catch{}
 $('best').textContent=pb?'PB  '+fmt(pb.elapsed)+(race?'':'   /   Ghost ready'):'';
}
mode(params.get('mode')!=='trial');
let r=newRun(),state='loading',muted=false,last=0,reset=true,count=3,pausedFrom,carry=0;
let spoken=-1,shown=0,until=0,render,autoStart=0;
function set(next){
 state=next;document.body.dataset.state=next;last=performance.now();
 if(next==='home')mode(racing);
}
function clear(){
 keys.clear();pointers.clear();
 document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('active'));
}
function home(){
 clear();others=[];r=newRun();reset=true;audio.stop();set('home');
 $('viewLabel').textContent='';$('impact').style.opacity=0;
}
function start(){
 if(state==='loading')return;
 audio.stop();audio.unlock();r=newRun();others=racing?grid(r):[];audio.update(r,true,others,view);reset=true;spoken=-1;shown=0;until=0;count=3;carry=0;autoStart=1.25;
 set('countdown');announceView();$('count').textContent='3';audio.beep(false);
}
function pause(){
 if(state==='paused'){
  audio.unlock();set(pausedFrom);return;
 }
 if(!['race','countdown'].includes(state))return;
 pausedFrom=state;clear();audio.stop();set('paused');
 $('title').textContent='Paused';$('stats').textContent=fmt(r.elapsed)+'   /   '+(r.s/1000).toFixed(2)+' km';
 $('restart').className='';
}
function finish(){
 const faster=!pb||r.elapsed<pb.elapsed;
 let saved=true;
 const diff=pb?r.elapsed-pb.elapsed:null;
 if(faster){
  pb={elapsed:r.elapsed,splits:r.splits,replay:r.replay};
  try{localStorage.setItem(key,JSON.stringify(pb))}catch{saved=false}
 }
 clear();audio.stop();set('finished');
 const sorted=order(r,others),place=sorted.indexOf(r)+1;
 $('title').textContent=racing?['','Victory','2nd place','3rd place','4th place','5th place','6th place'][place]:faster?'New best':'Finish';
 $('stats').textContent=fmt(r.elapsed)+(diff===null?'':('   /   '+(diff>0?'+':'')+diff.toFixed(2)+' s'))+
  '\nSplits   '+r.splits.map(fmt).join('   ·   ')+'\nPersonal best   '+fmt(pb.elapsed)+(saved?'':'  (this session)');
 if(racing)$('stats').textContent=(place===1?'First across the line':'Winner   '+sorted[0].driver.name+'   '+fmt(sorted[0].elapsed))+'\n'+$('stats').textContent;
 $('restart').className='cta';
}
function announceView(){
 labelTimer=1.25;
 $('viewLabel').textContent=(view+1)+' / '+cameras.length+'   '+cameras[view];
 $('camera').title=cameras[view]+' · Next camera (C)';
}
function camera(index=(view+1)%cameras.length){
 if(state!=='race'&&state!=='countdown')return;
 view=index;
 try{localStorage.setItem('ridgerush.camera',String(view))}catch{}
 announceView();
}
const rear=$('rear');
rear.onpointerdown=e=>{
 e.preventDefault();rear.setPointerCapture(e.pointerId);pointers.set(e.pointerId,'KeyQ');
};
rear.onpointercancel=rear.onlostpointercapture=rear.onpointerup=e=>{pointers.delete(e.pointerId);rear.blur()};
rear.oncontextmenu=e=>e.preventDefault();

function sound(){
 muted=!muted;audio.mute(muted);$('sound').classList.toggle('off',muted);
 $('sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound');
 if(state==='home')audio.stop();
}
for(const [id,fn] of Object.entries({pause,resume:pause,restart:start,start,camera,sound,menu:home,race:()=>mode(true),trial:()=>mode(false)}))
 $(id).onclick=()=>{$(id).blur();fn()};
addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 const k=e.code;
 if(['Enter','Space'].includes(k)&&['BUTTON','A'].includes(e.target?.tagName))return;
 if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Space'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyM')sound();
 else if(k==='Escape'||k==='KeyP')pause();
 else if(k==='KeyC')camera();
 else if(/^Digit[1-5]$/.test(k))camera(Number(k.slice(-1))-1);
 else if(['Enter','KeyW','ArrowUp','Space'].includes(k)&&state==='home')start();
 else if(k==='Enter'&&state==='finished')start();
 else if(k==='Enter'&&state==='paused')pause();
 if(state==='race'||state==='countdown')keys.add(k);
});
addEventListener('keyup',e=>keys.delete(e.code));
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.key);b.classList.add('active')};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{pointers.delete(e.pointerId);b.classList.remove('active')};
 b.oncontextmenu=e=>e.preventDefault();
}
addEventListener('blur',()=>{clear();if(state==='race'||state==='countdown')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&['race','countdown'].includes(state))pause()});
const down=k=>keys.has(k)||[...pointers.values()].includes(k);
function controls(){
 const brake=down('KeyS')||down('ArrowDown');
 if(brake||down('KeyW')||down('ArrowUp'))autoStart=0;
 return {gas:down('KeyW')||down('ArrowUp')||autoStart>0,brake,hand:down('Space'),
 turn:+(down('KeyD')||down('ArrowRight'))-Number(down('KeyA')||down('ArrowLeft'))};
}
const map=$('map').getContext('2d');
function drawMap(){
 map.clearRect(0,0,380,380);map.save();map.translate(190,267);
 const o=sample(r.s,r.x);map.rotate(o.yaw);
 function path(from,to,col,w){
  map.beginPath();
  for(let i=from;i<=to;i+=2){let p=sample(i);map.lineTo((p.x-o.x)*1.31,(p.z-o.z)*1.31)}
  map.lineWidth=w;map.strokeStyle=col;map.lineJoin=map.lineCap='round';map.stroke();
 }
 const end=Math.min(LENGTH,r.s+175);
 path(Math.max(0,r.s-57),end,'#101415ac',22);
 path(r.s,end,'#fff3d9',9);
 for(const car of others){
  const gap=car.s-r.s;
  if(gap< -60||gap>175||car.s>=LENGTH)continue;
  const p=sample(car.s,car.x);
  map.beginPath();map.arc((p.x-o.x)*1.31,(p.z-o.z)*1.31,9,0,2*Math.PI);
  map.fillStyle=car.driver.paint;map.strokeStyle='white';map.lineWidth=3;map.fill();map.stroke();
 }
 map.restore();map.beginPath();map.moveTo(190,241);map.lineTo(207,286);map.lineTo(190,278);map.lineTo(173,286);map.closePath();
 map.fillStyle='#ff4920';map.strokeStyle='white';map.lineWidth=4;map.stroke();map.fill();
}
// For a tight bend, use peak curvature and surface grip to recommend
// entry speed. Account for reaction time and downhill braking distance.
for(const n of notes){
 if(!n.dir||n.grade>3)continue;
 let peak=0;
 for(let s=n.s;s<n.end;s+=2){
  const p=sample(s);
  peak=Math.max(peak,Math.abs(p.curve)/(1-.26*p.mud));
 }
 n.limit=Math.round(Math.sqrt(13.5/peak)*3.6/5)*5;
}
function pace(){
 const idx=notes.findIndex(n=>n.end>=r.s&&n.s+Math.min(46,(n.end-n.s)*.63)>=r.s);
 const n=notes[idx]||notes.at(-1),ahead=Math.max(0,n.s-r.s);
 const cue=notes[spoken+1];
 if(state==='race'&&cue&&idx>=spoken+1&&cue.s-r.s<Math.max(70,r.speed*(cue.grade===1?4.6:3.6))){
  spoken++;
  const next=notes[spoken+1];
  if(cue.text==='Jump'&&next?.grade===1&&next.s-cue.s<120){
   audio.call('Jump into '+next.text+'. Brake on landing.');spoken++;
  }else audio.call(cue.grade===1?'Brake, '+cue.text:cue.text);
 }
 $('pacenote').style.visibility=state==='countdown'?'hidden':'visible';
 $('instruction').textContent=n.text==='Jump'&&notes[idx+1]?.grade===1&&notes[idx+1].s-n.s<120?'Jump → '+notes[idx+1].text:n.text;
 const speed=(n.limit||0)/3.6;
 const decel=Math.max(7.5,11.8+9.81*sample(r.s).pitch-r.mud*3.1);
 const brake=n.limit&&r.speed>speed+1.5&&ahead<r.speed*.55+(r.speed*r.speed-speed*speed)/(2*decel);
 $('advice').textContent=n.limit&&ahead<185?n.limit:'';
 $('pacenote').classList.toggle('braking',!!brake);
 $('meters').textContent=(brake?'Brake  ·  ':'')+(ahead>1?Math.ceil(ahead/5)*5+' M':'Now');
 const arrow=$('turn');
 arrow.setAttribute('d',n.grade===1?'M11 41V19a12 12 0 0 1 24 0v16m-8-8 8 9 8-9':n.dir?'M12 41V28Q12 15 26 15H40M30 5l10 10-10 10':n.text==='Jump'?'M4 35L22 24l4 6 17-17m-13 0h13v13':'M10 41V7h29v19H11');
 arrow.setAttribute('transform',n.dir<0?'translate(48 0) scale(-1 1)':'');
 arrow.style.color=n.grade===1?'#ff5525':!n.dir||n.grade<=3?'#ffd14c':'#c1ef83';
}
function hud(){
 if(racing){
  const field=order(r,others),i=field.indexOf(r),next=field[i?i-1:1];
  const gap=Math.round(Math.abs(next.s-r.s));
  $('place').textContent=(i+1)+' / 6   ·   '+(next.s>=LENGTH?'FINISHED':(i?'−':'+')+gap+' M')+'   '+next.driver.name;
 }else $('place').textContent='';
 for(const side of [-1,1]){
  const close=others.some(a=>a.s<LENGTH&&a.s>r.s-6&&a.s<r.s+2.6&&(a.x-r.x)*side>1.05);
  $(side===1?'spotRight':'spotLeft').style.opacity=close?1:0;
 }
 $('clock').textContent=fmt(r.elapsed);$('distance').textContent=((LENGTH-r.s)/1000).toFixed(2)+' KM LEFT';
 $('fill').style.width=100*r.s/LENGTH+'%';
 $('speed').textContent=Math.round(r.speed*3.6);$('gear').textContent=r.speed>.1?r.gear:'N';
 $('rpm').style.width=r.rpm/79+'%';$('impact').style.opacity=r.impact*.63;
 if(r.splits.length>shown){
  const delta=pb?r.splits[shown]-pb.splits[shown]:0;
  $('split').textContent='S'+(shown+1)+'   '+fmt(r.splits[shown])+(pb?'   '+(delta>=0?'+':'')+delta.toFixed(2)+' s':'');
  $('split').style.color=pb?(delta>0?'#ff8e66':'#bafe81'):'white';
  until=r.elapsed+3;shown++;
 }
 if(r.elapsed>=until)$('split').textContent='';
 pace();drawMap();
}
function frame(time){
 const dt=Math.min(.1,Math.max(0,(time-last)*.001));last=time;
 if(state==='paused'||state==='finished'||state==='loading'){requestAnimationFrame(frame);return}
 if(state==='countdown'){
  const digit=Math.ceil(count);count-=dt;
  if(Math.ceil(count)!==digit){$('count').textContent=count<=0?'GO':Math.ceil(count);audio.beep(count<=0)}
  if(count<=0)set('race');
 }
 if(state==='race'){
  autoStart-=dt;carry+=dt;
  const input=controls();
  while(carry>=1/120){raceStep(r,others,input,1/120);carry-=1/120}
  if(r.elapsed>.64)$('count').textContent='';
  audio.update(r,true,others,view);
 }
 if(state!=='home')hud();
 const other=!racing&&pb&&state==='race'?playback(pb,r.elapsed):null;
 const active=state==='home'?0:down('KeyQ')?5:view;
 if(active!==lastView){
  reset=true;rear.classList.toggle('on',active===5);
  if(active!==5&&state!=='home')announceView();
 }
 labelTimer-=dt;
 if(active===5)$('viewLabel').textContent='Rear view';
 else if(labelTimer<=0)$('viewLabel').textContent='';
 render(r,dt,state==='home',active,other,reset,others);reset=false;lastView=active;
 if(r.s>=LENGTH)finish();
 requestAnimationFrame(frame);
}
try{
 render=createView($('view'),()=>{home();requestAnimationFrame(frame)});
}catch(error){
 $('status').textContent='Unable to load the stage. Check WebGL 2 and reload.';
 console.error(error);
}
