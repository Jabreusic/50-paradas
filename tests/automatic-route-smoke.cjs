'use strict';
const assert=require('node:assert/strict');
const {Route,makeStationPlan,scenarioPassengers}=require('../station-inspection');
let seed=43878;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const plan=makeStationPlan(50,random);
assert.equal(plan.length,50);assert.equal(plan[0],'safe');assert.notEqual(plan[49],'infested');
for(const kind of ['safe','trust','mixed','false','rush','empty','late-civilian','late-monster','infested'])assert.ok(plan.includes(kind),kind);
assert.equal(plan.filter(k=>k==='infested').length,5);
for(let i=0;i<500;i++){
 const safe=scenarioPassengers(i+1,'safe',random);assert.ok(safe.every(p=>!p.isMimic));
 const mixed=scenarioPassengers(i+1,'mixed',random);assert.ok(mixed.some(p=>p.isMimic)&&mixed.some(p=>!p.isMimic));
 const monsters=scenarioPassengers(i+1,'false',random);assert.ok(monsters.every(p=>p.isMimic));
 const rushing=scenarioPassengers(i+1,'rush',random);assert.ok(rushing.every(p=>p.running));
 let seen=false;for(const p of rushing){if(p.isMimic)seen=true;else assert.equal(seen,false);}
 const infestation=scenarioPassengers(i+1,'infested',random);assert.equal(infestation.length,8);assert.ok(infestation.every(p=>p.isMimic));
}
console.log('PASS 50-stop plan and 2,500 generated groups contain the required scenarios');
const test=new Route({automatic:true,plan:['mixed','infested','safe'],maxStops:3,random});
assert.ok(test.next());let firstEvents=test.tick(test.duration);
assert.equal(test.phase,'opening');assert.equal(test.stop,1);
const humans=test.actors.filter(a=>!a.data.isMimic);
const lastHuman=humans.at(-1).eta;
assert.ok(test.tick(lastHuman+.025).filter(e=>e.type==='accepted').every(e=>!e.candidate.isMimic));
assert.ok(test.close());let pulling=false,hit=0,peak=0,sawTravel=false,sawSkip=false,skipFrames=0;
for(let f=0;f<1100;f++){
 const events=test.tick(.025);
 for(const e of events){
  if(e.type==='pullingAway'){pulling=true;assert.ok(test.speed>0);}
  if(e.type==='doorImpact'){assert.ok(pulling);assert.equal(test.phase,'departing');assert.equal(test.doorFraction,0);assert.equal(e.escape,true);hit++;}
  if(e.type==='accepted')assert.fail('boarded after closing or during skip');
  if(e.type==='skipped'){sawSkip=true;assert.equal(e.stop,2);}
 }
 if(test.phase==='departing'){
  assert.ok(test.speed>0);assert.ok(test.stationVisible);assert.ok(test.stationOffset>=0);
  peak=Math.max(peak,...test.visualActors().map(p=>p.strike));
 }
 if(test.phase==='travel')sawTravel=true;
 if(test.phase==='passing'){skipFrames++;assert.equal(test.doorFraction,0);assert.equal(test.visualActors().length,8);assert.equal(test.canClose,false);}
 if(test.stop===3&&test.phase==='opening')break;
}
assert.ok(pulling&&sawTravel&&sawSkip&&skipFrames>30);
assert.equal(hit,1);assert.ok(peak>.9);assert.equal(test.phase,'opening');assert.equal(test.skipped,1);assert.equal(test.left,0);
console.log('PASS one visible strike while train moves immediately after seal; automatic skip shows eight impostors and never opens');
const full=new Route({automatic:true,plan,random});
let seen=new Set(),hits=0,closed=0,boarded=0,skipped=0,finished=0,frame=0;
full.next();
while(full.phase!=='finished'&&frame++<40000){
 const events=full.tick(.05);
 for(const e of events){
  if(e.type==='arrived'){seen.add(e.stop);}
  if(e.type==='skipped'){seen.add(e.stop);skipped++;}
  if(e.type==='accepted'){assert.equal(e.candidate.isMimic,false,'perfect timing should admit no impostor');boarded++;}
  if(e.type==='doorImpact')hits++;
  if(e.type==='finished')finished++;
 }
 if(full.canClose){
  const pendingHuman=full.actors.some(a=>!a.data.isMimic&&a.status==='approach');
  if(!pendingHuman&&(full.phase==='open'||full.actors.every(a=>a.data.isMimic))){full.close();closed++;}
 }
}
assert.equal(full.phase,'finished');assert.equal(full.stop,50);assert.equal(seen.size,50);assert.equal(closed,45);assert.equal(skipped,5);assert.ok(boarded>24);
assert.equal(full.left,0);assert.ok(hits>10);assert.equal(finished,1);
console.log('PASS full automatic 50-stop run: '+boarded+' rescued, '+skipped+' skipped, '+hits+' escape strikes; no manual advance');
