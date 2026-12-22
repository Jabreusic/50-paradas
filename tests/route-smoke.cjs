'use strict';
const assert=require('node:assert/strict');
const {Route,createPassengers,PASSENGER_ENTRY_Z,PASSENGER_STOP_Z}=require('../station-inspection.js');
const passenger=(stop,i)=>({id:stop+'-'+i,isMimic:false,role:'civilian',gait:'normal'});
let count=0;
function t(name,fn){fn();count++;console.log('PASS',name);}
const make=()=>new Route({createPassengers:stop=>[passenger(stop,1),passenger(stop,2)]});
t('Initial state waits for explicit departure',()=>{
 const r=make();r.tick(100);assert.equal(r.stop,0);assert.equal(r.phase,'ready');assert.equal(r.accept(),false);assert.equal(r.reject(),false);
});
t('Automated route has closed doors and smooth start/stop',()=>{
 const r=make();assert.equal(r.next(),true);assert.equal(r.next(),false);assert.equal(r.accept(),false);r.tick(2);
 assert.ok(r.speed>0&&r.distance>0);assert.equal(r.doorOpen,false);
 r.tick(20);assert.equal(r.stop,1);assert.equal(r.distance,0);assert.equal(r.speed,0);assert.equal(r.phase,'inspect');
});
t('All approach poses are from same centered far corridor toward fixed line',()=>{
 const r=make();r.next();r.tick(r.duration);assert.equal(r.pose().z,PASSENGER_ENTRY_Z);
 for(let i=0;i<20;i++){let a=r.pose();r.tick(.2);let b=r.pose();assert.equal(b.x,0);assert.ok(b.z>a.z);}
 r.tick(50);assert.equal(r.pose().z,PASSENGER_STOP_Z);assert.equal(r.phase,'inspect');
});
t('Candidate waits until explicit accept or reject',()=>{
 const r=make();r.next();r.tick(25);r.tick(100);assert.equal(r.phase,'inspect');assert.equal(r.accept(false),false);
 assert.equal(r.current.id,'1-1');assert.equal(r.pending,2);
});
t('Accept single passenger and interlock with departure',()=>{
 const r=make();r.next();r.tick(20);assert.ok(r.accept());assert.equal(r.next(),false);assert.equal(r.accept(),false);
 assert.equal(r.doorOpen,true);let ev=r.tick(3.0);assert.equal(ev.filter(e=>e.type==='accepted').length,1);assert.equal(r.phase,'closing');assert.equal(r.doorOpen,false);
 r.tick(8);assert.equal(r.current.id,'1-2');assert.equal(r.phase,'inspect');assert.equal(r.accepted,1);
});
t('Reject leaves gate closed, removes only selected candidate',()=>{
 const r=make();r.next();r.tick(20);assert.ok(r.reject());assert.equal(r.doorOpen,false);const ev=r.tick(3);
 assert.equal(ev.filter(e=>e.type==='rejected').length,1);assert.equal(r.current.id,'1-2');assert.equal(r.rejected,1);
});
t('Skip unresolved station leaves candidates without boarding',()=>{
 const r=make();r.next();r.tick(12);assert.equal(r.phase,'approach');assert.ok(r.next());assert.equal(r.left,2);assert.equal(r.accepted,0);
 r.tick(25);assert.equal(r.stop,2);assert.equal(r.pending,2);
});
t('50 stations exactly, no auto-progress or phantom station 51',()=>{
 const r=make();
 for(let i=1;i<=50;i++){assert.ok(r.next());r.tick(25);assert.equal(r.stop,i);assert.equal(r.target,i);assert.equal(r.phase,'inspect');}
 assert.ok(r.next());assert.equal(r.phase,'finished');assert.equal(r.stop,50);assert.equal(r.target,50);assert.equal(r.next(),false);assert.equal(r.left,100);
});
t('Seeded generated candidates retain distinct IDs, plausible height and ambiguous gait/heat',()=>{
 let seed=17;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const all=Array.from({length:50},(_,i)=>createPassengers(i+1,rng)).flat();assert.equal(new Set(all.map(p=>p.id)).size,all.length);
 assert.ok(all.some(p=>p.isMimic&&p.gait==='normal'));assert.ok(all.some(p=>!p.isMimic&&p.gait!=='normal'));
 assert.ok(all.every(p=>p.height>=.93&&p.height<=1.11));assert.ok(all.some(p=>p.isMimic&&p.heat>.65));assert.ok(all.some(p=>!p.isMimic&&p.heat<.65));
});
console.log(count+' route checks passed');
