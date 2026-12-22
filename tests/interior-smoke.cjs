/* Headless geometry & state tests. Use the exact Three.js r128 dependency:
 * node tests/interior-smoke.cjs /absolute/path/to/three.min.js
 * or npm install --no-save three@0.128.0, then node tests/interior-smoke.cjs
 * No WebGL renderer is mocked as "visual proof": geometry and logic only.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base = path.resolve(__dirname,'..');
const THREE = Object.assign({}, require(process.argv[2] || 'three'));
assert.equal(THREE.REVISION,'128','The check must use Three.js r128');
let activeScene, activeCamera, renderArgs=[], raf=null, now=0;
class RendererStub {
  constructor(){this.info={render:{calls:0,triangles:0}};}
  setPixelRatio(){}
  setSize(w,h){this.width=w;this.height=h;}
  setRenderTarget(t){this.target=t;}
  render(scene,cam){
    activeScene=scene;activeCamera=cam;scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
    renderArgs.push({target:this.target,cam,sceneName:scene.name,cab:scene.getObjectByName('Driver cab')?.visible,wagon:scene.getObjectByName('CCTV carriage set')?.visible});
    let n=0;scene.traverseVisible(o=>{if(o.isMesh||o.isSprite)n++;});this.info.render.calls=n;
  }
}
THREE.WebGLRenderer=RendererStub;
const noop=()=>{};
const ctx2d=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:noop},{get:(o,k)=>k in o?o[k]:noop});
function element(id){
 const handlers={};const obj={id,value:'',textContent:'',innerHTML:'',style:{},dataset:{},hidden:false,
  addEventListener:(type,cb)=>{(handlers[type]??=[]).push(cb)},setAttribute:(k,v)=>{obj[k]=v},
  getContext:()=>ctx2d,trigger:(type,event={})=>(handlers[type]||[]).forEach(fn=>fn(event)),
  querySelector:()=>element('nested'),className:'',tagName:'DIV'};
 return obj;
}
function harness(query,reduceMotion=false){
 const ui=new Map(), listeners={},classes=new Set();
 const document={
  querySelectorAll:()=>[],
  getElementById:id=>{if(!ui.has(id))ui.set(id,element(id));return ui.get(id)},
  createElement:type=>element(type),
  body:{classList:{toggle:(k,b)=>b?classes.add(k):classes.delete(k),add:(...k)=>k.forEach(x=>classes.add(x)),remove:(...k)=>k.forEach(x=>classes.delete(x))}}
 };
 const location={search:query,href:'http://localhost/index.html'+query,assign:noop,reload:noop};
 const world={console, THREE, document, location, URL, URLSearchParams, performance:{now:()=>now},
  innerWidth:1280,innerHeight:720,matchMedia:q=>({matches:reduceMotion&&q.includes('prefers-reduced-motion')}),addEventListener:(t,fn)=>{(listeners[t]??=[]).push(fn)},
  requestAnimationFrame:fn=>{raf=fn;},Math,Uint8ClampedArray};
 world.window=world;
 vm.createContext(world);
 vm.runInContext(fs.readFileSync(path.join(base,'sound.js'),'utf8'),world,{filename:'sound.js'});
 vm.runInContext(fs.readFileSync(path.join(base,'train-interior.js'),'utf8'),world,{filename:'train-interior.js'});
 vm.runInContext(fs.readFileSync(path.join(base,'station-inspection.js'),'utf8'),world,{filename:'station-inspection.js'});
 vm.runInContext(fs.readFileSync(path.join(base,'radio-story.js'),'utf8'),world,{filename:'radio-story.js'});
 const source=fs.readFileSync(path.join(base,'index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
 vm.runInContext(source,world,{filename:'index.html:inline'});
 function frames(n){for(let i=0;i<n;i++){const run=raf;assert.ok(run);now+=16.6667;renderArgs=[];run(now);}}
 function key(k,type='keydown'){(listeners[type]||[]).forEach(fn=>fn({key:k,repeat:false,preventDefault:noop,target:{tagName:'BODY'}}));}
 function click(id){document.getElementById(id).trigger('click');}
 function snap(){return world.PARADA50_INTERIOR_LAB?.snapshot();}
 function text(id){return document.getElementById(id).textContent;}
 function resize(w,h){world.innerWidth=w;world.innerHeight=h;(listeners.resize||[]).forEach(fn=>fn());frames(1);}
 return {world,frames,key,click,snap,text,resize,classes};
}
let count=0;function test(name,fn){fn();count++;console.log('PASS',name)}
const h=harness('?lab=interior');h.frames(10);
const cab=activeScene.getObjectByName('Driver cab'),wagon=activeScene.getObjectByName('CCTV carriage set');
test('Separate 3D cab and CCTV carriage with batch geometry',()=>{
 assert.ok(cab&&wagon);assert.equal(wagon.position.x,1000);
 assert.ok(cab.children.some(o=>o.isInstancedMesh));assert.ok(wagon.children.some(o=>o.isInstancedMesh));
});
test('Lab is stationary and populates four deterministic channels',()=>{
 const s=h.snap();assert.equal(s.labMode,true);assert.equal(s.speed,0);assert.equal(s.stop,1);assert.equal(s.phase,'lab');assert.equal(s.wagon,1);
 assert.equal(s.passengerCounts.join(','),'0,2,4,6');assert.equal(h.classes.has('lab-mode'),true);
});
test('Cab actually renders and CCTV pass excludes cabin',()=>{
 assert.equal(renderArgs.length,3);assert.equal(renderArgs[0].cab,false);assert.equal(renderArgs[0].wagon,true);assert.equal(renderArgs[1].sceneName,'Door inspection set');assert.equal(renderArgs[2].cab,true);assert.equal(renderArgs[2].wagon,false);
 assert.ok(cab.getObjectByName('Live door CCTV'));assert.ok(cab.getObjectByName('Live CCTV'));
});
test('Camera starts at seated driver position and viewport scales',()=>{
 assert.equal(h.snap().cameraPosition[1],1.56);assert.equal(h.snap().canvas.join(','),'1280,720');
 h.resize(390,844);assert.equal(h.snap().canvas.join(','),'390,844');h.resize(1280,720);
});
test('CCTV opens and avoids double render',()=>{
 h.key('v');h.frames(2);assert.equal(h.snap().expanded,true);assert.equal(renderArgs.length,1);
 assert.equal(activeCamera.position.x,1000.91);assert.equal(renderArgs[0].cab,false);assert.equal(renderArgs[0].wagon,true);
});
test('Reverse CCTV angle uses opposite end',()=>{
 h.key('b');h.frames(1);assert.equal(h.snap().angle,1);assert.equal(activeCamera.position.x,999.09);
 assert.ok(activeCamera.position.z>0);
});
test('Channel selection reads actual occupant count',()=>{
 h.key('c');h.frames(1);assert.equal(h.snap().wagon,2);
 assert.equal(wagon.getObjectByName('Visible passengers').children.length,2);
 h.key('c');h.key('c');h.frames(1);assert.equal(h.snap().wagon,4);
 assert.equal(wagon.getObjectByName('Visible passengers').children.length,6);
 assert.ok(h.text('cameraHeader').includes('VAGÓN 04'));
});
test('Opening doors shifts only right-side leaves, no boarding in lab',()=>{
 h.key('e');h.frames(120);let s=h.snap();assert.equal(s.doors,true);assert.ok(s.doorFraction>.999);
 assert.ok(s.doorLeaves.filter(d=>d.side===1).every(d=>Math.abs(d.offset)>.63));
 assert.ok(s.doorLeaves.filter(d=>d.side===-1).every(d=>d.offset===0));
 assert.equal(s.passengerCounts.join(','),'0,2,4,6');
});
test('Closing returns all door leaves to closed positions',()=>{
 h.key('e');h.frames(120);const s=h.snap();assert.equal(s.doors,false);
 assert.ok(s.doorLeaves.every(d=>Math.abs(d.offset)<.001));
});
test('Exterior channel hides interior and wraps',()=>{
 h.key('c');h.frames(1);assert.equal(h.snap().wagon,'ext');assert.equal(renderArgs[0].wagon,false);
 h.key('c');h.frames(1);assert.equal(h.snap().wagon,1);
});
test('Escape restores cabin view, lab cannot accidentally detach wagons',()=>{
 h.key('Escape');h.frames(1);assert.equal(h.snap().expanded,false);
 h.key('x');h.frames(1);assert.equal(h.snap().passengerCounts.length,4);
});
test('Lab remains at station after simulated driving input',()=>{
 h.key('w');h.frames(180);h.key('w','keyup');assert.equal(h.snap().speed,0);assert.equal(h.snap().stop,1);
});
test('Door camera is independent and shows an innocent sample in lab',()=>{
 h.key('d');h.frames(2);assert.equal(h.snap().doorView,true);assert.equal(h.snap().expanded,true);
 assert.equal(renderArgs.length,1);assert.equal(renderArgs[0].sceneName,'Door inspection set');
 assert.equal(h.snap().waitingCandidate[0],0);assert.equal(h.snap().waitingCandidate[2],-2.15);
 h.key('Escape');h.frames(1);
});
const game=harness('?debug=route&mode=classic');game.click('startBtn');game.frames(1);
test('Normal game stays still until next-stop button, no manual driving',()=>{
 game.key('w');game.frames(120);game.key('w','keyup');assert.equal(game.snap().phase,'ready');assert.equal(game.snap().speed,0);
 game.click('routeNext');game.frames(180);assert.equal(game.snap().phase,'travel');assert.ok(game.snap().speed>0);assert.equal(game.snap().doors,false);
});
test('Arrival opens door and reveals multiple actors in the same frontal hall',()=>{
 game.frames(450);let q=game.snap();assert.equal(q.stop,1);assert.equal(q.speed,0);assert.equal(q.phase,'open');
 assert.ok(q.actors.length>=4);assert.ok(q.actors.at(-1).position[2]<q.actors[0].position[2]);
 assert.ok(q.doorFraction>.99);assert.equal(q.doorFraction,q.monitoringDoor);
 const z=q.actors[0].position[2];game.frames(60);assert.ok(game.snap().actors[0].position[2]>z);
});
test('Normal game boards people automatically before manual close',()=>{
 game.frames(174);const q=game.snap();assert.equal(q.phase,'open');assert.ok(q.accepted>=1&&q.accepted<=2);
 assert.equal(q.passengerCounts.reduce((a,b)=>a+b,0),q.accepted);
 const boarded=q.accepted;game.click('routeClose');game.frames(1);assert.equal(game.snap().phase,'closing');
 game.click('routeNext');game.key('x');game.frames(100);assert.equal(game.snap().phase,'sealed');assert.equal(game.snap().doorFraction,0);
 assert.equal(game.snap().monitoringDoor,0);assert.equal(game.snap().passengerCounts.length,4);assert.equal(game.snap().target,1);
 game.frames(850);assert.ok(game.snap().accepted>=boarded);assert.ok(game.snap().actors.some(a=>a.id.endsWith('-tail')));
 const before=game.snap().accepted;game.frames(120);assert.equal(game.snap().accepted,before);
});
test('Only manually advancing after closure starts next stop; camera focus remains manual',()=>{
 game.key('n');game.frames(1);assert.equal(game.snap().phase,'travel');assert.equal(game.snap().target,2);
 game.key('d');game.frames(1);assert.equal(game.snap().doorView,true);assert.equal(renderArgs[0].sceneName,'Door inspection set');
 game.key('v');game.frames(1);assert.equal(game.snap().doorView,false);assert.equal(renderArgs[0].sceneName,'');
});
test('Waiting too long lets the entire group and the pursuer enter',()=>{
 const late=harness('?debug=route&mode=classic');late.click('startBtn');late.click('routeNext');late.key('d');late.frames(2100);
 const q=late.snap();assert.equal(q.phase,'open');assert.ok(q.accepted>=4);assert.equal(q.pending,0);
 assert.equal(q.passengerCounts.reduce((a,b)=>a+b,0),q.accepted);late.click('routeClose');late.frames(90);assert.equal(late.snap().phase,'sealed');
});
test('Distant fixtures vary while nearest light remains stable; optional steady mode',()=>{
 const light=harness('?lab=interior');light.key('d');light.frames(1);let a=light.snap().doorLightLevels;light.frames(100);let b=light.snap().doorLightLevels;
 assert.equal(a[0],b[0]);assert.ok(a.slice(1).some((v,i)=>Math.abs(v-b[i+1])>.02));assert.ok(b.every(n=>n>0));
 light.click('viewLights');light.frames(1);let steady=light.snap().doorLightLevels;light.frames(150);
 assert.equal(light.snap().flicker,false);assert.equal(light.snap().doorLightLevels.join(','),steady.join(','));
});
test('Human lab displays six harmless static comparison samples and optional walking',()=>{
 const demo=harness('?lab=humanos');demo.frames(120);let s=demo.snap();
 assert.equal(s.humanLab,true);assert.equal(s.doorView,true);assert.equal(s.expanded,true);
 assert.equal(s.flicker,false);assert.equal(s.actors.length,1);assert.equal(s.stop,1);
 demo.click('viewWalk');demo.frames(60);assert.equal(demo.snap().sampleWalking,true);
 for(let i=1;i<=5;i++){demo.click('viewSample');demo.frames(2);assert.equal(demo.snap().sampleIndex,i);assert.equal(demo.snap().actors.length,1);}
 demo.click('viewSample');demo.frames(2);assert.equal(demo.snap().sampleIndex,0);
 demo.click('viewWalk');demo.frames(2);assert.equal(demo.snap().sampleWalking,false);assert.equal(demo.snap().accepted,0);
});
const auto=harness('?debug=route');auto.click('startBtn');auto.frames(1);
test('Default gameplay starts traveling immediately and locks into door-only mode',()=>{
 const q=auto.snap();assert.equal(q.phase,'travel');assert.equal(q.doorOnly,true);assert.equal(q.doorView,true);assert.equal(q.expanded,true);
 assert.ok(auto.classes.has('door-only'));assert.equal(renderArgs.length,1);
 for(const k of ['v','d','n','b','c','x','Escape'])auto.key(k);
 assert.equal(auto.snap().paused,true);
 for(const id of ['viewToggle','viewDoor','viewNext','viewAngle','viewDetach','routeNext'])auto.click(id);
 auto.frames(1);assert.equal(auto.snap().doorView,true);assert.equal(auto.snap().expanded,true);assert.equal(auto.snap().target,1);
 auto.key('Escape');assert.equal(auto.snap().paused,false);
});
test('Tunnel scrolls and the first station slides into frame before the doors open',()=>{
 auto.frames(120);const a=auto.snap();assert.ok(a.travel.tunnelScroll>0);assert.equal(a.doors,false);assert.ok(a.shake>0);assert.ok(Number.isFinite(a.doorCamera[0]));
 auto.frames(60);const b=auto.snap();assert.equal(b.travel.visible,true);assert.ok(b.travel.offset<0);assert.equal(b.doors,false);
 auto.frames(140);const c=auto.snap();assert.equal(c.stop,1);assert.equal(c.phase,'open');assert.equal(c.travel.offset,0);assert.ok(c.actors.length>=3);
});
test('Pause freezes the station, battery and door until explicit resume',()=>{
 auto.key('p');const s=auto.snap();assert.ok(s.paused);
 auto.key('u');auto.key('f');auto.key('e');auto.frames(125);
 assert.equal(auto.snap().stationTime,s.stationTime);
 assert.equal(auto.snap().phase,'open');assert.equal(auto.snap().uv.charge,s.uv.charge);
 auto.click('resumeRoute');auto.frames(1);assert.ok(auto.snap().stationTime>s.stationTime);
});
test('UV button lights the actual door scene; mode changes and restores without camera switching',()=>{
 auto.click('routeUV');auto.frames(2);assert.equal(auto.snap().uv.on,true);
 assert.ok(activeScene.getObjectByName('Ultraviolet inspection beam').intensity>0);
 assert.ok(auto.text('routeUV').includes('ON'));assert.equal(auto.snap().doorView,true);
 auto.frames(450);assert.equal(auto.snap().uv.on,false);assert.equal(auto.snap().uv.locked,true);
 assert.ok(auto.snap().uv.charge<35);assert.ok(auto.text('routeUV').includes('RECARGA'));
 auto.key('u');auto.frames(1);assert.equal(auto.snap().uv.on,false);
 auto.frames(110);assert.equal(auto.snap().uv.locked,false);assert.ok(auto.snap().uv.charge>=35);
 auto.key('u');auto.frames(1);assert.equal(auto.snap().uv.on,true);
 auto.key('u');auto.frames(1);assert.equal(auto.snap().uv.on,false);
 assert.equal(activeScene.getObjectByName('Ultraviolet inspection beam').intensity,0);
});
test('One close input seals the door and moves the train to the next station without N',()=>{
 auto.click('routeClose');auto.frames(1);assert.equal(auto.snap().phase,'closing');
 auto.frames(75);assert.equal(auto.snap().phase,'departing');assert.ok(auto.snap().speed>0);assert.equal(auto.snap().doors,false);
 assert.ok(auto.snap().shake>0);
 const m=auto.snap().mission;assert.ok(m.goal>0&&m.rescued>=3);assert.equal(m.lastReport.stop,1);assert.equal(m.lastReport.abandoned,0);
 assert.ok(auto.text('stationDebrief').includes('La puerta cerró')); // no running count during the route
 assert.ok(!/\d+ rescatados/.test(auto.text('stationDebrief')));
 assert.ok(auto.text('uiRescued').includes('/ '+m.goal));assert.equal(auto.text('uiAbandoned'),'?');
 auto.frames(150);assert.equal(auto.snap().phase,'travel');assert.equal(auto.snap().target,2);
 assert.equal(auto.snap().doorView,true);
});
test('Reduced motion preference cancels door-camera vibration without stopping the train',()=>{
 const reduced=harness('?debug=route',true);reduced.click('startBtn');reduced.frames(120);
 const q=reduced.snap();assert.ok(q.speed>0);assert.equal(q.shake,0);assert.deepEqual(Array.from(q.doorCamera),[0,1.43,1.22]);
});
console.log(count+' checks passed with real Three.js geometry; WebGL pixels and device FPS were not tested.');
