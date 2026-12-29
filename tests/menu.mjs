globalThis.location={search:process.argv[2]||''};
import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const dir=new URL('../src/',import.meta.url).href;
const source=readFileSync(new URL('game.js',dir),'utf8').replaceAll("from './","from '"+dir).replace(/import \{createView\}.*/,'const createView=(_c,cb)=>{queueMicrotask(cb);return globalThis.testView};').replace(/import \{createAudio\}.*/,'const createAudio=()=>globalThis.fakeAudio;');
const fields={},events={},storage={},calls=[];
const G=globalThis;
let now=0,frame,ghostSeen=0,cabSeen=0;
const noop=()=>{};
const buttons=['KeyA','KeyD','KeyW','KeyS','Space'].map(key=>({classList:{add:noop,remove:noop},dataset:{key},setPointerCapture:noop}));
G.localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v};
G.addEventListener=(code,handler)=>events[code]=handler;
G.document={body:{dataset:{}},getElementById:id=>fields[id]??={style:{},classList:{add:noop,remove:noop,toggle:noop},blur:noop,setPointerCapture:noop,setAttribute:noop,getContext:()=>new Proxy({},{get:()=>noop})},addEventListener:G.addEventListener,querySelectorAll:()=>buttons};G.requestAnimationFrame=f=>frame=f;
G.performance={now:()=>now};G.fakeAudio={call:call=>calls.push(call),update:noop,beep:noop,unlock:noop,stop:noop,mute:noop};
G.testView=(r,dt,home,mode,other)=>{G.camera=mode;if(mode===1)cabSeen++;if(other&&Math.abs(other.s-r.s)>2.8)ghostSeen++;G.r=r};
const tick=(n=1)=>{for(let i=0;i<n;i++)frame(now+=1000/60)};
const press=code=>events.keydown({code,preventDefault:noop}),release=code=>events.keyup({code});
const stage=()=>document.body.dataset.state;
await import('data:text/javascript;charset=UTF-8,'+encodeURIComponent(source));
tick();assert.equal(stage(),'home');
const expert=location.search.includes('knife');
assert.equal(fields.stageLabel.textContent,expert?'Knife Ridge':'Kamen Pass');
assert.match(fields.scenery.href,expert?/stage=knife/:/stage=pass/);

press('KeyW');tick(250);assert.equal(stage(),'race');assert.ok(r.speed>0);press('KeyC');release('KeyC');tick(30);assert.ok(cabSeen>0);
for(const index of [3,4,5,1]){
 press('Digit'+index);tick();release('Digit'+index);assert.equal(camera,index-1);
 press('KeyQ');tick();assert.equal(camera,5);release('KeyQ');tick();assert.equal(camera,index-1);
}
fields.camera.onclick();tick();assert.equal(camera,1);
fields.rear.onpointerdown({pointerId:18,preventDefault:noop});tick();assert.equal(camera,5);
fields.rear.onpointerup({pointerId:18});tick();assert.equal(camera,1);

press('Escape');release('Escape');const pausedAt=r.s;tick(100);assert.equal(r.s,pausedAt);assert.equal(stage(),'paused');
fields.resume.onclick();press('ArrowUp');tick(20500);assert.equal(stage(),'finished');console.log('Keyboard run',fields.stats.textContent,calls.length,'calls');assert.ok(Object.keys(storage).length);assert.equal(calls.at(-1),'Finish');
assert.equal(calls.filter(c=>c.includes('Hairpin')).length,expert?10:4);

assert.equal(fields.title.textContent,'6th place');
fields.menu.onclick();tick(4);fields.trial.onclick();fields.start.onclick();tick(240);
press('KeyW');tick(20500);release('KeyW');assert.equal(stage(),'finished');assert.equal(Object.keys(storage).length,3);
fields.restart.onclick();tick(240);buttons[2].onpointerdown({pointerId:12,preventDefault:noop});buttons[0].onpointerdown({pointerId:11,preventDefault:noop});tick(130);buttons[0].onpointerup({pointerId:11});tick(20500);assert.equal(stage(),'finished');assert.ok(ghostSeen>0);console.log('Touch run',fields.stats.textContent,ghostSeen,'frames with visible PB ghost');fields.menu.onclick();tick(10);assert.equal(stage(),'home');console.log('Menu',fields.best.textContent);
