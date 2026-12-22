'use strict';
const assert=require('node:assert/strict');
const THREE=require(process.argv[2]||'three');
const {makePassenger,appearanceProfile,createPassengers,makePursuer}=require('../station-inspection');
assert.equal(THREE.REVISION,'128');
const sample={id:'test-ordinary',role:'civilian',gait:'normal',height:1,skin:0xaa8064,coat:0x50594d,heat:.76};
function model(p={}){return makePassenger(THREE,{...sample,...p});}
let checks=0;
function t(name,fn){fn();checks++;console.log('PASS',name);}
function update(a){a.updateMatrixWorld(true);a.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});}
function measure(a){
 update(a);let calls=0,triangles=0,skinned=0;const box=new THREE.Box3(),v=new THREE.Vector3();
 a.traverse(o=>{if(!o.isMesh)return;calls++;const g=o.geometry;triangles+=g.index.count/3;
   if(o.isSkinnedMesh){
     skinned++;const w=g.attributes.skinWeight;
     assert.ok(o.skeleton.bones.length===3);for(let i=0;i<w.count;i++)assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5);
   }
   const p=g.attributes.position;for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i);if(o.isSkinnedMesh)o.boneTransform(i,v);v.applyMatrix4(o.matrixWorld);
     assert.ok(Number.isFinite(v.x+v.y+v.z));box.expandByPoint(v);
   }
 });
 return {calls,triangles,skinned,box};
}
function ankles(a){
 update(a);return a.userData.actor.rig.legs.map(l=>l.tip.getWorldPosition(new THREE.Vector3()).toArray());
}
t('Identity and clothing profile persist across CCTV reconstructions',()=>{
 const first=appearanceProfile(sample),later=appearanceProfile({...sample});assert.deepEqual(first,later);
 const people=Array.from({length:12},(_,i)=>appearanceProfile({...sample,id:'person-'+i}));
 assert.ok(new Set(people.map(x=>x.build)).size>8);assert.ok(new Set(people.map(x=>x.outfit)).size>=2);
});
t('Four continuous skinned garments, human-scale proportions and finite deformed vertices',()=>{
 const a=model(),m=measure(a);assert.equal(m.skinned,4);assert.ok(m.box.max.y>1.62&&m.box.max.y<1.85);
 assert.ok(m.box.min.y>=-.03&&m.box.min.y<.03);assert.ok(m.box.max.x-m.box.min.x<.75);
 assert.ok(m.calls<=30);assert.ok(m.triangles<11000);a.userData.actor.dispose();
});
t('Feet stay planted at idle and alternate during a normal gait',()=>{
 const a=model(),actor=a.userData.actor;
 assert.ok(ankles(a).every(x=>Math.abs(x[1]-.076)<.018));
 let min=Infinity,max=0,planted=0;
 for(let f=0;f<120;f++){
   actor.pose(1/60,.95,false,1.7);const feet=ankles(a).map(x=>x[1]);
   min=Math.min(min,...feet);max=Math.max(max,...feet);if(feet.some(y=>Math.abs(y-.076)<.024))planted++;
 }
 assert.ok(min>.055&&max>.13&&max<.19);assert.ok(planted>105);a.userData.actor.dispose();
});
t('Seated pose preserves knees at seat height and shoes near the floor',()=>{
 const a=model();a.userData.actor.pose(0,0,true);update(a);assert.ok(ankles(a).every(x=>x[1]>.05&&x[1]<.1));
 const rig=a.userData.actor.rig;assert.ok(rig.legs.every(l=>l.middle.rotation.x>1.3));
 assert.ok(measure(a).box.max.y<1.5);a.userData.actor.dispose();
});
t('Existing humanoid anomalies are anatomically distinct, no change to route logic',()=>{
 const normal=model(),long=model({gait:'longArms',isMimic:true}),reverse=model({gait:'reverseKnee',isMimic:true}),tilt=model({gait:'headTilt'});
 assert.ok(long.userData.actor.rig.arms[0].len1>normal.userData.actor.rig.arms[0].len1*1.2);
 reverse.userData.actor.pose(.1,.95,false,1.7);assert.ok(reverse.userData.actor.rig.legs[1].middle.rotation.x<0);
 tilt.userData.actor.pose(.1,.95,false,1.7);assert.ok(tilt.userData.actor.rig.head.rotation.z>.20);
 for(const a of [normal,long,reverse,tilt]){measure(a);a.userData.actor.dispose();}
});
t('Thermal mode changes colors reversibly without changing identity or geometry',()=>{
 const a=model(),actor=a.userData.actor;const mesh=[];a.traverse(o=>{if(o.isMesh)mesh.push(o)});
 const colors=mesh.map(m=>m.material.color.getHex()),geos=mesh.map(m=>m.geometry.uuid);
 actor.thermal(true);assert.ok(mesh.some((m,i)=>m.material.color.getHex()!==colors[i]));
 actor.thermal(false);assert.deepEqual(mesh.map(m=>m.material.color.getHex()),colors);assert.deepEqual(mesh.map(m=>m.geometry.uuid),geos);
 a.userData.actor.dispose();
});
t('Generated crowd and pursuer remain within mesh budget with no invalid skinning',()=>{
 let seed=91;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const people=[...createPassengers(31,rng),makePursuer(31)];
 for(const p of people){const a=makePassenger(THREE,p);a.userData.actor.pose(.1,1,false,1.8);const m=measure(a);assert.ok(m.calls<=32&&m.triangles<12000);a.userData.actor.dispose();}
});
console.log(checks+' humanoid checks passed · real Three.js geometry and joint transformations, not a rendered visual benchmark');
