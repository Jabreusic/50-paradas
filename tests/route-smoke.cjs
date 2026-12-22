'use strict';
const assert=require('node:assert/strict');
const {Route,createPassengers,PASSABLE_FRACTION}=require('../station-inspection.js');
const passenger=(stop,i)=>({id:stop+'-'+i,isMimic:false,role:'civilian',gait:'normal'});
let count=0;
function t(name,fn){fn();count++;console.log('PASS',name);}
const make=()=>new Route({createPassengers:stop=>[1,2,3].map(i=>passenger(stop,i))});
function arrive(r){assert.ok(r.next());let e=r.tick(r.duration);assert.ok(e.some(x=>x.type==='arrived'));assert.equal(r.phase,'opening');}
const boarded=ev=>ev.filter(e=>e.type==='accepted').map(e=>e.candidate);
t('Initial state requires manual start',()=>{
 const r=make();r.tick(100);assert.equal(r.stop,0);assert.equal(r.phase,'ready');assert.equal(r.close(),false);
});
t('Travel is automatic, doors stay closed, arrival opens them',()=>{
 const r=make();r.next();assert.equal(r.next(),false);assert.equal(r.close(),false);r.tick(2);
 assert.ok(r.speed>0&&r.distance>0);assert.equal(r.doorOpen,false);
 r.tick(r.duration-r.elapsed);assert.equal(r.stop,1);assert.equal(r.distance,0);assert.equal(r.speed,0);assert.equal(r.phase,'opening');assert.equal(r.doorFraction,0);
 r.tick(1);assert.equal(r.phase,'open');assert.equal(r.doorFraction,1);assert.equal(r.next(),false);
});
t('Multiple people approach from front, pursuer starts behind the entire crowd',()=>{
 const r=make();arrive(r);let poses=r.visualActors();assert.equal(poses.length,4);
 const tail=poses.find(p=>p.data.isPursuer);assert.ok(poses.filter(p=>!p.data.isPursuer).every(p=>p.z>tail.z&&Math.abs(p.x)<1));
 r.tick(1);assert.ok(r.visualActors().every((p,i)=>p.z>poses[i].z));
});
t('People board automatically and exactly once',()=>{
 const r=make();arrive(r);let e=boarded(r.tick(5.3));assert.equal(e.length,1);assert.equal(e[0].id,'1-1');
 assert.equal(r.accepted,1);assert.equal(r.phase,'open');assert.equal(boarded(r.tick(.2)).length,0);
});
t('Early closing leaves people and threat outside; departure waits for closure',()=>{
 const r=make();arrive(r);const got=boarded(r.tick(5.3));assert.equal(got.length,1);
 assert.ok(r.close());assert.equal(r.next(),false);assert.equal(r.close(),false);assert.equal(r.phase,'closing');
 const e=r.tick(10);assert.equal(r.phase,'sealed');assert.equal(r.doorFraction,0);
 assert.ok(!boarded(e).some(p=>p.isPursuer));assert.equal(r.accepted,1);
 assert.equal(r.visualActors().filter(p=>p.status==='waiting').length,3);
 assert.ok(r.next());assert.equal(r.left,2);
});
t('Closing is physical: someone can cross before the gap becomes too narrow',()=>{
 const r=make();arrive(r);r.tick(r.actors[0].eta-.18);assert.ok(r.close());
 let e=r.tick(.23);assert.ok(r.doorFraction>PASSABLE_FRACTION);assert.equal(boarded(e).length,1);assert.equal(r.next(),false);
 r.tick(2);assert.equal(r.phase,'sealed');assert.ok(r.next());
});
t('Late closing admits the pursuer without a special automatic stop',()=>{
 const r=make();arrive(r);let e=boarded(r.tick(20));assert.equal(e.length,4);assert.equal(e.filter(p=>p.isPursuer).length,1);
 assert.equal(r.phase,'open');assert.equal(r.pending,0);assert.equal(boarded(r.tick(10)).length,0);
 assert.ok(r.close());r.tick(2);assert.ok(r.next());assert.equal(r.left,0);
});
t('With no seats, normal people wait but a threat can get into the vestibule',()=>{
 const r=make();arrive(r);const e=boarded(r.tick(20,0));assert.equal(e.length,1);assert.equal(e[0].isPursuer,true);
 assert.equal(r.pending,3);assert.equal(r.visualActors().length,3);assert.ok(r.close());r.tick(2);assert.ok(r.next());assert.equal(r.left,3);
});
t('Exactly 50 stations, no phantom station 51, departure is always manual',()=>{
 const r=make();for(let i=1;i<=50;i++){arrive(r);assert.equal(r.stop,i);assert.equal(r.target,i);r.tick(1);assert.equal(r.next(),false);assert.ok(r.close());r.tick(15);assert.equal(r.phase,'sealed');}
 assert.ok(r.next());assert.equal(r.phase,'finished');assert.equal(r.stop,50);assert.equal(r.target,50);assert.equal(r.next(),false);assert.equal(r.left,150);
});
t('Seeded passengers have unique IDs, varied traits and ambiguous gait/heat',()=>{
 let seed=17;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const groups=Array.from({length:50},(_,i)=>createPassengers(i+1,rng));
 assert.ok(groups.every(g=>g.length>=3&&g.length<=5));const all=groups.flat();
 assert.equal(new Set(all.map(p=>p.id)).size,all.length);
 assert.ok(all.some(p=>p.isMimic&&p.gait==='normal'));assert.ok(all.some(p=>!p.isMimic&&p.gait!=='normal'));
 assert.ok(all.every(p=>p.height>=.93&&p.height<=1.11));assert.ok(all.some(p=>p.isMimic&&p.heat>.65));assert.ok(all.some(p=>!p.isMimic&&p.heat<.65));
});
console.log(count+' route checks passed');
