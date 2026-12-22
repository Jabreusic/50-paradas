'use strict';
const assert=require('node:assert/strict');
const {Route,createPassengers,makePursuer,revealStrength}=require('../station-inspection');
let seed=36121;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let full=0,mixed=0,normal=0;
for(let s=1;s<=50;s++)for(let run=0;run<10;run++){
 const group=createPassengers(s,rng);
 const num=group.filter(p=>p.isMimic).length;
 if(num===group.length)full++;else if(num>0)mixed++;else normal++;
 assert.equal(new Set([...group,makePursuer(s)].map(p=>p.modelIndex)).size,group.length+1);
 group.filter(p=>p.isMimic).forEach(p=>assert.ok(['progressive','subtle','visible'].includes(p.reveal)));
}
assert.ok(full>10&&mixed>10&&normal>10);
console.log('PASS seeded route produces entire false crowds, mixed crowds and ordinary crowds; models differ');
const mimic={isMimic:true,reveal:'progressive'};
assert.equal(revealStrength(mimic,10),0);assert.equal(revealStrength(mimic,.5),1);
let prev=0;
for(let z=10;z>=0;z-=.01){const k=revealStrength(mimic,z);assert.ok(k>=prev);prev=k;}
assert.ok(revealStrength({...mimic,reveal:'visible'},9)>.4);
assert.ok(revealStrength({...mimic,reveal:'subtle'},.4)<.5);
assert.equal(revealStrength({isMimic:false,gait:'normal'},.6),0);
console.log('PASS continuous distance-based revelation and ambiguous signals');
const route=new Route({createPassengers:()=>[ {id:'human',isMimic:false,protest:true},{id:'mimic',isMimic:true,reveal:'progressive'}, {id:'m2',isMimic:true}],createThreat:()=>null});
route.next();route.tick(10,6);assert.ok(route.atStation);
route.close();let impacts={},peak=0,everNear=false;
for(let i=0;i<400;i++){
 const events=route.tick(.05,6);
 for(const e of events){
   if(e.type==='doorImpact'){assert.equal(route.phase,'sealed');impacts[e.id]=(impacts[e.id]||0)+1;}
   assert.notEqual(e.type,'accepted');
 }
 for(const p of route.visualActors()){
  assert.ok(p.strike>=0&&p.strike<=1);
  if(p.strike>.9){assert.ok(Math.abs(p.z+.66)<.03&&Math.abs(Math.abs(p.x)-.38)<.03);everNear=true;}
  peak=Math.max(peak,p.strike);
 }
}
assert.ok(everNear&&peak>.9);
assert.deepEqual(impacts,{human:1,mimic:3});
assert.equal(route.doorFraction,0);assert.equal(route.knocks,4);
assert.equal(route.accepted,0);assert.equal(route.pending,3);assert.ok(route.next());assert.equal(route.visualActors().length,0);
assert.equal(route.tick(3,6).filter(e=>e.type==='doorImpact').length,0);
console.log('PASS visible strikes only after closing; max two reactors, human once and mimic three times; departure ends reactions');
console.log('3 threat checks passed');
