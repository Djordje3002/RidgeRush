import {LENGTH} from './stage.js?v=4';
// Web Audio rally mix. Engine impulses repeat over two crank revolutions,
// with a different pressure trace for each cylinder and firing.
export function createAudio(){
 let traffic=[];
 let ctx,bus,motor,pipes,turbo,wind,stones,skid,water,noise,voice,release;
 let muted=false,running=false,duck=0,lastGear=0,lastGas=0,impact=0,landing=0,wet=0;
 const speech=globalThis.speechSynthesis;
 const rand=()=>2*Math.random()-1;
 function gain(to,value=0){
  const g=ctx.createGain();g.gain.value=value;g.connect(to);return g;
 }
 function filter(to,type,hz,q){
  const f=ctx.createBiquadFilter();
  f.type=type;f.frequency.value=hz;f.Q.value=q;f.connect(to);return f;
 }
 function target(param,value,time=.035){
  param.setTargetAtTime(value,ctx.currentTime,time);
 }
 function source(buffer,to,loop=true){
  const src=ctx.createBufferSource();src.buffer=buffer;src.loop=loop;src.connect(to);return src;
 }
 function loop(buffer,to,type,hz,q){
  const level=gain(to),color=filter(level,type,hz,q),src=source(buffer,color);
  src.start(0,Math.random()*buffer.duration);
  return {level:level.gain,hz:color.frequency,rate:src.playbackRate};
 }
 function build(){
  const limit=ctx.createDynamicsCompressor();
  limit.threshold.value=-13;limit.ratio.value=5;limit.knee.value=10;
  limit.attack.value=.004;limit.release.value=.12;limit.connect(ctx.destination);
  bus=gain(limit);
  const mix=filter(bus,'highpass',33,.65);
  const sr=ctx.sampleRate;
  const buffer=length=>ctx.createBuffer(1,Math.round(sr*length),sr);
  const exhaust=buffer(2),pressure=exhaust.getChannelData(0);
  const gravel=buffer(2),chips=gravel.getChannelData(0);
  noise=buffer(2);const hiss=noise.getChannelData(0);
  let tail=0;
  for(let i=0;i<hiss.length;i++){
   hiss[i]=rand();
   tail=Math.random()<.003?Math.random()*.94:tail*.973;
   chips[i]=rand()*(.17+tail);
  }
  // 100 pulses per second at the reference speed of 3,000 RPM.
  for(let i=0;i<200;i++){
   const offset=Math.round(sr*(i+.014*rand())/100);
   const level=[1,.7,.91,.78][i%4]*(.93+.07*rand());
   for(let j=0;j<sr*.029;j++){
    const t=j/sr;
    const pulse=Math.sin(660*t)*Math.exp(-193*t)+.45*Math.sin(1470*t)*Math.exp(-315*t);
    const grit=(Math.sin(2870*t)*.29+rand()*.43)*Math.exp(-490*t);
    pressure[(offset+j+pressure.length)%pressure.length]+=level*(pulse+grit)*Math.min(1,t*5000);
   }
  }
  traffic=Array.from({length:5},()=>{
   const pan=ctx.createStereoPanner?.();
   if(pan)pan.connect(mix);
   return {...loop(exhaust,pan||mix,'lowpass',900,.65),pan};
  });
  motor=loop(exhaust,mix,'lowpass',1400,.4);
  pipes=loop(noise,mix,'bandpass',400,.9);
  turbo=loop(noise,mix,'bandpass',2000,9);
  wind=loop(noise,mix,'lowpass',380,.1);wind.rate.value=.88;
  stones=loop(gravel,mix,'highpass',850,.5);
  skid=loop(noise,mix,'bandpass',1100,2.2);skid.rate.value=1.3;
  water=loop(gravel,mix,'lowpass',1250,2.5);water.rate.value=.48;
 }
 function unlock(){
  clearTimeout(release);
  if(muted)return;
  try{
   if(!ctx){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    ctx=new Audio({latencyHint:'interactive'});build();
   }
   if(ctx.state!=='running')ctx.resume().catch(()=>{});
   target(bus.gain,.86,.016);
  }catch{ctx?.close();ctx=null}
 }
 function stop(){
  running=false;lastGear=lastGas=impact=landing=wet=duck=0;
  if(voice){voice=null;speech.cancel()}
  if(ctx){
   target(bus.gain,0,.012);
   clearTimeout(release);
   release=setTimeout(()=>{if(!running&&ctx.state==='running')ctx.suspend().catch(()=>{})},180);
  }
 }
 function mute(value){
  muted=value;
  if(muted)stop();else unlock();
 }
 function call(text){
  if(muted||!speech||!globalThis.SpeechSynthesisUtterance||!text)return;
  try{
   if(voice){voice=null;speech.cancel()}
   const u=new SpeechSynthesisUtterance(text);
   const voices=speech.getVoices().filter(v=>/^en[-_]/i.test(v.lang)&&v.localService);
   const preferred=voices.find(v=>/Daniel|Samantha|Alex|Karen/i.test(v.name))||
    voices.find(v=>/^en[-_]GB/i.test(v.lang))||voices.find(v=>/^en[-_]US/i.test(v.lang));
   u.lang=preferred?.lang||'en-GB';if(preferred)u.voice=preferred;
   u.rate=1.07;u.pitch=.96;u.volume=1;
   voice=u;
   const dip=()=>{if(voice===u&&ctx)duck=ctx.currentTime+2.7};
   u.onstart=dip;dip();
   u.onend=u.onerror=()=>{if(voice===u){voice=null;duck=0}};
   speech.speak(u);
  }catch{voice=null;duck=0}
 }
 // Short percussive events generated at the actual simulation transition.
 function hit(hz,volume,length,delay=0,tone=false){
  const t=ctx.currentTime+delay;
  const amp=gain(bus);
  const src=tone?ctx.createOscillator():source(noise,filter(amp,'lowpass',hz,3.2),false);
  if(tone){src.frequency.value=hz;src.connect(amp)}
  amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(volume,t+.004);
  amp.gain.exponentialRampToValueAtTime(.0001,t+length);
  if(tone)src.start(t);else src.start(t,Math.random());
  src.stop(t+length+.01);
 }
 function beep(go){
  if(!ctx||muted)return;
  hit(go?1140:765,.21,go ? .75 : .32,0,true);
 }
 function update(r,active,others=[],view=0){
  if(muted||!ctx)return;
  if(!active){if(running)stop();return}
  if(!running){running=true;unlock()}
  // The cabin softens wind and gravel. Low mounts put the tyres closer.
  const cabin=view===1,nearTyres=view===3;
  const rpm=Math.max(900,r.rpm),rev=rpm/7800,load=r.shift?0:r.throttle;
  const v=Math.min(1,r.speed/50),contact=r.air>.035?0:Math.min(1,v*5);
  const slip=Math.min(1,Math.abs(r.slip)*2.9+r.brake*.37+(r.hand ? .7 : 0));
  target(bus.gain,ctx.currentTime<duck ? .24 : .86,.055);
  traffic.forEach((car,i)=>{
   const a=others[i];
   if(!a||a.s>=LENGTH){target(car.level,0);return}
   const gap=a.s-r.s,side=a.x-r.x,dist=Math.hypot(gap,side);
   const closing=(r.speed-a.speed)*gap/(dist+1);
   target(car.level,(.21+.13*a.throttle)/(1+(dist/8)**2));
   target(car.rate,(.91+.03*i)*a.rpm/3000*(1+closing/342));
   target(car.hz,450+1800/(1+dist/9));
   if(car.pan)target(car.pan.pan,side/Math.max(3,dist));
  });
  target(motor.rate,rpm/3000,.021);
  target(motor.level,(.39+.27*load+.12*rev)*(r.shift ? .43 : 1),.015);
  target(motor.hz,(420+rev*(900+load*1700))*(cabin?.61:view===2?1.18:1));
  target(pipes.hz,230+rev*540);
  target(pipes.level,.09+rev*(.14+.25*load));
  target(turbo.hz,900+rev*1680,.115);
  target(turbo.level,rev*rev*(.03+.085*load),.16);
  target(wind.level,v*v*(cabin?.21:nearTyres?.68:.53),.12);target(wind.hz,250+v*520,.14);
  target(stones.level,contact*(.16+.21*v+.15*slip)*(1-.8*r.mud)*(cabin?.5:nearTyres?1.36:1));
  target(stones.rate,.43+v*.96);
  target(water.level,r.mud*contact*(.75+v));
  target(skid.hz,630+v*510+200*slip);
  target(skid.level,contact*slip*(.14+.22*v));
  if(lastGear&&r.gear!==lastGear){
   hit(390,.54,.24);
   if(r.gear>lastGear)hit(1450,.2,.13,.052);
  }
  if(lastGas&&!r.throttle&&rev>.62)hit(2450,.14,.45);
  if(r.impact>impact+.2){hit(200,.96,.57);hit(1950,.41,.32,.025)}
  if(r.landing>landing+.13){hit(185,.95*r.landing,.6);hit(850,.3*r.landing,.35,.047)}
  if(r.mud>.35&&wet<=.35&&contact)hit(2100,.25*contact,.56);
  lastGear=r.gear;lastGas=r.throttle;landing=r.landing;impact=r.impact;wet=r.mud;
 }
 return {unlock,update,call,beep,mute,stop};
}
