'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const lab=path.resolve(process.argv[2]||path.join(__dirname,'../laboratorio-humanos'));
const T=require(path.join(lab,'vendor/three.min.js'));
global.window=global;global.self=global;global.THREE=T;
global.createImageBitmap=async()=>({width:64,height:64,close(){}});
for(const file of ['GLTFLoader.js','SkeletonUtils.js'])vm.runInThisContext(fs.readFileSync(path.join(lab,'vendor',file),'utf8'));
for(const file of ['passenger-motion.js','human-passengers.js'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
const mesh=a=>{const m=[];a.traverse(o=>{if(o.isSkinnedMesh)m.push(o)});return m;};
(async()=>{
 assert.ok(await P50Characters.preload(T,{loadModel:(url,i)=>new Promise((ok,bad)=>{
  const x=fs.readFileSync(path.join(lab,'modelos',path.basename(url)));
  new T.GLTFLoader().parse(x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength),'',g=>ok(g.scene),bad);
 })}));
 assert.deepEqual(P50Characters.stats(),{templates:6,loads:6,live:0});
 const {makePassenger}=require('../station-inspection');
 const people=Array.from({length:6},(_,modelIndex)=>makePassenger(T,{id:'a'+modelIndex,modelIndex,height:1,heat:.75,isMimic:modelIndex%2===1}));
 const clone=makePassenger(T,{id:'clone',modelIndex:0,height:1,heat:.5});
 const m=mesh(people[0]),c=mesh(clone);
 assert.equal(people[0].userData.actor.asset,'glb');
 assert.equal(m.length,c.length);assert.equal(m[0].geometry,c[0].geometry);assert.notEqual(m[0].skeleton,c[0].skeleton);
 assert.equal(m[0].material,c[0].material);assert.equal(new Set(m.map(x=>x.skeleton)).size,1);
 clone.userData.actor.thermal(true);assert.notEqual(m[0].material,c[0].material);
 clone.userData.actor.thermal(false);assert.equal(m[0].material,c[0].material);
 const body=a=>mesh(a).find(x=>x.name==='body');
 const human=body(people[0]),mimic=body(people[1]),originalHuman=human.material,originalMimic=mimic.material;
 people[0].userData.actor.uv(true,1);people[1].userData.actor.uv(true,1);
 assert.ok(mimic.material.emissiveIntensity>human.material.emissiveIntensity*3);
 assert.notEqual(human.material,originalHuman);assert.notEqual(mimic.material,originalMimic);
 assert.equal(body(clone).material,originalHuman);
 people[1].userData.actor.uv(true,0);assert.equal(mimic.material.emissiveIntensity,0);
 people[0].userData.actor.uv(false);people[1].userData.actor.uv(false);
 assert.equal(human.material,originalHuman);assert.equal(mimic.material,originalMimic);
 console.log('PASS UV fluorescence is private, distance-dependent, stronger in mimics and reversibly restores normal skin');
 console.log('PASS all six actual GLBs parse; cloned geometry and materials are shared, skeleton and thermal state independent');
 function finite(a){a.updateMatrixWorld(true);a.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.isSkinnedMesh){o.skeleton.update();assert.ok(o.skeleton.boneMatrices.every(Number.isFinite));}});}
 for(let i=0;i<6;i++){
  const a=people[i],r=a.userData.actor,mo=r.motion;
  assert.equal(r.modelIndex,i);assert.ok(mo.height>1.4&&mo.height<2.1);
  const root=new T.Group();root.position.set(1000,0,5);root.add(a);a.rotation.y=Math.PI/2;
  for(let f=0;f<60;f++)r.pose(1/60,1,false,1.8,{anomaly:i%2?f/60:0,distance:2});
  finite(a);
  r.pose(0,0,true);finite(a);
  a.position.set(0,0,-.66);a.rotation.y=0;
  r.pose(0,0,false,0,{anomaly:0});finite(a);
  r.pose(0,0,false,0,{anomaly:1,strike:1,hand:'Right'});finite(a);
  const wrist=mo.model.worldToLocal(mo.b.RightHand.getWorldPosition(new T.Vector3()));
  assert.ok(wrist.z>.20,'wrist extends forward');
  r.dispose();
 }
 clone.userData.actor.pose(.1,1,false,1.9);finite(clone);
 clone.userData.actor.dispose();assert.equal(P50Characters.stats().live,0);
 const final=makePassenger(T,{id:'final',modelIndex:0});assert.equal(mesh(final)[0].geometry,m[0].geometry);final.userData.actor.dispose();
 assert.equal(P50Characters.stats().live,0);
 console.log('PASS 6 rigs walk, sit in a rotated carriage, reveal, and strike; finite bone/skin transforms; templates survive disposal');
 console.log('3 GLB checks passed (real geometry/rigs, mocked image decoding; no pixel or FPS assertion)');
})().catch(e=>{console.error(e);process.exitCode=1;});
