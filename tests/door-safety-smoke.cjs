'use strict';
const assert=require('node:assert/strict');
const {Route,makeStationPlan}=require('../station-inspection');
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function station(kind){
  const r=new Route({automatic:true,maxStops:1,plan:[kind],random:rng(41)});
  r.next();r.tick(r.duration);return r;
}
for(let i=1;i<=1000;i++){
  const plan=makeStationPlan(50,rng(i));
  assert.equal(plan[0],'safe');
  assert.ok([2,3].includes(plan.indexOf('trust')));
  assert.notEqual(plan.at(-1),'infested');
}
console.log('PASS 1000 plans preserve the first trust trap and a playable finale');
for(const kind of ['late-civilian','late-monster']){
  const r=station(kind);
  r.tick(2.4);assert.equal(r.visibleCount,0);
  r.tick(1.1);assert.equal(r.visibleCount,1);
  r.tick(1.6);assert.equal(r.visibleCount,0);
}
console.log('PASS the queue never reveals a runner before the sprint');
for(const wait of [0,.35,1.5,3.6]){
  const r=station('late-monster'),m=r.actors[0].data;
  assert.equal(r.canPurge,false);assert.equal(r.addExpelled(m),null);
  r.tick(4.8);assert.equal(r.accepted,1);assert.ok(r.canPurge);
  const before=r.visualActors()[0];
  const expelled=r.addExpelled(m);
  assert.equal(r.actors.length,1);
  assert.equal(r.visualActors().length,1);
  assert.equal(r.visualActors()[0].z,before.z);
  assert.equal(r.addExpelled(m),null);
  r.tick(wait);r.close();assert.equal(r.canPurge,false);
  const events=r.tick(6);
  assert.equal(r.phase,'finished');assert.equal(r.lastReport.expelled,1);
  assert.equal(r.lastReport.returned,Number(wait>3.4));
  assert.equal(r.accepted,r.lastReport.infiltrators);
  assert.equal(r.accepted,1+r.lastReport.returned);
  assert.equal(events.filter(e=>e.type==='doorImpact').length,wait>3.4?0:1);
  assert.equal(expelled.data.id,m.id);
}
console.log('PASS same-stop purge reuses the actor, records re-entry and strikes on immediate closure');
for(const dt of [1/144,1/60,1/30,.12]){
  for(const lead of [.50,.51]){
    const r=station('late-civilian');
    r.tick(r.actors[0].eta-lead);r.close();
    while(r.phase!=='finished')r.tick(dt);
    assert.equal(r.rescued,lead===.50?1:0);
    assert.equal(r.rescued+r.left,1);
  }
}
console.log('PASS the same 10 ms closing boundary holds at four frame rates');
for(let seed=1;seed<=100;seed++){
  const r=new Route({automatic:true,random:rng(seed)});
  r.next();
  for(let frame=0;frame<12000&&r.phase!=='finished';frame++){
    r.tick(.12,Infinity,!!r.chase); // perfect play: UV repels the tunnel chase
    if(r.canClose&&!r.actors.some(a=>!a.data.isMimic&&a.status==='approach'))r.close();
  }
  assert.equal(r.phase,'finished');assert.equal(r.reports.length,50);
  assert.equal(r.rescued,r.rescueTarget);assert.equal(r.infiltrated,0);
  assert.equal(r.left,0);assert.equal(r.skipped,5);
}
console.log('PASS 100 full simulated routes allow a perfect rescue at 120 ms per frame');
