import {sample,notes,LENGTH} from './stage.js';
import {newRun,playback} from './drive.js?v=3';
import {createView} from './view.js?v=3';
import {createAudio} from './audio.js?v=3';

import {grid,raceStep,order} from './race.js?v=3';

const $=id=>document.getElementById(id),audio=createAudio(),keys=new Set(),pointers=new Map();
const fmt=t=>Math.floor(t/60)+':'+(Math.floor(t*100)%6000/100).toFixed(2).padStart(5,'0');
const soloKey='ridgerush.kamen.1';
let racing=true,others=[],key,pb;
const alpine=new URLSearchParams(location.search).get('scenery')==='alpine';
$('landscape').textContent=alpine?'Alpine':'Kamen';
$('scenery').href=alpine?'./':'?scenery=alpine';
$('scenery').title=alpine?'Switch to Kamen scenery':'Switch to Alpine scenery';
function mode(race){
 racing=race;key=race?soloKey+'.race':soloKey;pb=null;
 $('race').setAttribute('aria-pressed',race);
 $('trial').setAttribute('aria-pressed',!race);
 $('action').textContent=race?'Start race':'Start stage';
 $('event').textContent=race?'RACE   /   KAMEN PASS':'SS 01   /   KAMEN PASS';
try{
 const data=JSON.parse(localStorage.getItem(key));
 if(data?.elapsed>0&&data.splits?.length===3&&data.replay?.at(-1)?.[1]===LENGTH)pb=data;
}catch{}
 $('best').textContent=pb?'PB  '+fmt(pb.elapsed)+(race?'':'   /   Ghost ready'):'';
}
mode(true);
let r=newRun(),state='loading',cockpit=false,muted=false,last=0,reset=true,count=3,pausedFrom,carry=0;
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
 clear();others=[];r=newRun();cockpit=false;reset=true;audio.stop();set('home');
 $('camera').classList.remove('on');$('impact').style.opacity=0;
}
function start(){
 if(state==='loading')return;
 audio.stop();audio.unlock();r=newRun();others=racing?grid(r):[];audio.update(r,true,others);reset=true;spoken=-1;shown=0;until=0;count=3;carry=0;autoStart=1.25;
 set('countdown');$('count').textContent='3';audio.beep(false);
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
function camera(){cockpit=!cockpit;reset=true;$('camera').classList.toggle('on',cockpit)}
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
 if(['Enter','Space'].includes(k)&&e.target?.tagName==='BUTTON')return;
 if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Space'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyM')sound();
 else if(k==='Escape'||k==='KeyP')pause();
 else if(k==='KeyC'&&['race','countdown'].includes(state))camera();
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
function controls(){
 const down=k=>keys.has(k)||[...pointers.values()].includes(k);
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
function pace(){
 const idx=notes.findIndex(n=>n.end>=r.s&&n.s+Math.min(38,(n.end-n.s)*.55)>=r.s);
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
 $('instruction').textContent=n.text==='Jump'&&notes[idx+1]?.grade===1?'Jump → '+notes[idx+1].text:n.text;
 $('meters').textContent=ahead>1?Math.ceil(ahead/5)*5+' M':'Now';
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
  audio.update(r,true,others);
 }
 if(state!=='home')hud();
 const other=!racing&&pb&&state==='race'?playback(pb,r.elapsed):null;
 render(r,dt,state==='home',cockpit,other,reset,others);reset=false;
 if(r.s>=LENGTH)finish();
 requestAnimationFrame(frame);
}
try{
 render=createView($('view'),()=>{home();requestAnimationFrame(frame)});
}catch(error){
 $('status').textContent='Unable to load the stage. Check WebGL 2 and reload.';
 console.error(error);
}
