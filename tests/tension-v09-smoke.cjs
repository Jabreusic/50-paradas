'use strict';
const assert=require('node:assert/strict');
const {Route,UVBattery,makeStationPlan,scenarioPassengers}=require('../station-inspection');
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}

// Plan: every new event kind is guaranteed, first stop teaches, last is playable.
const plan=makeStationPlan(50,rng(99));
const count=k=>plan.filter(x=>x===k).length;
assert.equal(plan[0],'safe');assert.notEqual(plan[49],'infested');
assert.ok(plan.indexOf('trust')<=3,'first trust trap lands by stop 4');
assert.equal(count('safe'),5);assert.equal(count('trust'),5);
assert.equal(count('mixed'),10);assert.equal(count('false'),5);
assert.equal(count('rush'),5);assert.equal(count('empty'),5);
assert.equal(count('late-civilian'),5);assert.equal(count('late-monster'),5);
assert.equal(count('infested'),5);
console.log('PASS v0.9 plan: safe/trust/mixed/false/rush/empty/late-civilian/late-monster/infested guaranteed');

// Empty and apparently-empty stations.
assert.deepEqual(scenarioPassengers(7,'empty',rng(1)),[]);
const lateCivilian=scenarioPassengers(7,'late-civilian',rng(2));
assert.equal(lateCivilian.length,1);assert.equal(lateCivilian[0].isMimic,false);
assert.equal(lateCivilian[0].running,true);assert.equal(lateCivilian[0].etaOverride,5.0);
const lateMonster=scenarioPassengers(7,'late-monster',rng(3));
assert.equal(lateMonster.length,1);assert.equal(lateMonster[0].isMimic,true);
assert.equal(lateMonster[0].running,true);assert.equal(lateMonster[0].etaOverride,4.7);
const trust=scenarioPassengers(7,'trust',rng(4));
assert.ok(trust.length>=4);
assert.ok(trust.slice(0,-1).every(p=>!p.isMimic),'trust: only civilians in sight');
assert.equal(trust.at(-1).isMimic,true);assert.equal(trust.at(-1).running,true);
console.log('PASS empty, late-civilian, late-monster and trust-trap scenarios generate as designed');

// Trust trap: closing right after the last civilian blocks the fast one;
// relaxing lets it board.
{
  const route=new Route({automatic:true,plan:['trust'],maxStops:1,random:rng(7)});
  route.next();route.tick(route.duration);
  const civilians=route.actors.filter(a=>!a.data.isMimic);
  const tail=route.actors.at(-1);
  assert.equal(tail.data.isMimic,true);
  assert.ok(Math.abs(tail.eta-civilians.at(-1).eta-1.25)<1e-9,'fast one sprints in 1.25s behind last civilian');
  assert.ok(!route.visualActors().some(a=>a.data.trustTail),'tail stays hidden while civilians approach');
  const accepted=route.tick(civilians.at(-1).eta+.03).filter(e=>e.type==='accepted');
  assert.equal(accepted.length,civilians.length);
  assert.ok(accepted.every(e=>!e.candidate.isMimic));
  assert.ok(route.close());
  const after=route.tick(4).filter(e=>e.type==='accepted');
  assert.equal(after.length,0,'closing on time must block the trust-trap monster');
}
{
  const route=new Route({automatic:true,plan:['trust'],maxStops:1,random:rng(7)});
  route.next();route.tick(route.duration);
  const tail=route.actors.at(-1);
  const accepted=route.tick(tail.eta+.03).filter(e=>e.type==='accepted');
  assert.ok(accepted.some(e=>e.candidate.isMimic),'relaxing at the door lets it in');
}
console.log('PASS trust trap punishes relaxing and rewards closing on time');

// Empty station: nobody boards, report reconciles at zero, train can leave.
{
  const route=new Route({automatic:true,plan:['empty'],maxStops:1,random:rng(5)});
  route.next();route.tick(route.duration);
  assert.equal(route.actors.length,0);
  route.tick(2);assert.ok(route.close());
  route.tick(4);
  assert.equal(route.lastReport.rescued,0);assert.equal(route.lastReport.abandoned,0);
}
console.log('PASS empty station boards nobody and departs cleanly');

// Late runners announce themselves with footsteps before sprinting, so they
// never read as activated by the door closing.
{
  const route=new Route({automatic:true,plan:['late-civilian'],maxStops:1,random:rng(11)});
  route.next();route.tick(route.duration);
  const actor=route.actors[0];
  assert.ok(actor.cueAt<actor.approachFrom&&actor.approachFrom<actor.eta);
  assert.ok(actor.cueAt<=2.3,'cue comes early, while the door is still open');
  const events=route.tick(actor.cueAt+.05);
  assert.ok(events.some(e=>e.type==='sprinterCue'),'footsteps cue fires');
  assert.ok(!route.visualActors().some(a=>a.data.id===actor.data.id),'still hidden at cue');
  route.tick(actor.eta-actor.cueAt);
  assert.ok(route.visualActors().some(a=>a.data.id===actor.data.id),'runner visible by arrival');
}
console.log('PASS late runners are telegraphed by footsteps before they sprint');

// Speed: cruise is faster and the leg is shorter than v0.8.
{
  const route=new Route({automatic:true,plan:['safe','safe'],maxStops:2,random:rng(6)});
  route.next();
  assert.ok(route.transit.cruise>=19.5,'cruise speed raised');
  assert.ok(route.duration<=4.0,'travel leg shortened');
}
console.log('PASS travel is faster than v0.8');

// UV: less battery, slower recharge, purge spend locks until 35%.
{
  const uv=new UVBattery();assert.ok(uv.toggle());
  uv.tick(2);assert.equal(Math.round(uv.charge),52);
  assert.equal(uv.tick(52/24),true);assert.ok(uv.locked&&!uv.active);
  uv.tick(1.1);assert.ok(uv.charge<1,'recharge delay holds');
  uv.tick(2);assert.ok(uv.charge<35&&uv.locked);
  uv.tick(1.3);assert.ok(uv.charge>=35&&!uv.locked);
  const purge=new UVBattery();assert.ok(purge.spend(45));
  assert.equal(purge.charge,55);assert.equal(purge.spend(60),false);
  assert.ok(purge.spend(45));assert.equal(purge.charge,10);assert.ok(purge.locked);
}
console.log('PASS UV battery is scarcer and purge spend works');

// Purge: expelled infiltrator flees out, then tries to re-enter.
{
  const route=new Route({automatic:true,plan:['empty'],maxStops:1,random:rng(8)});
  route.next();route.tick(route.duration);route.tick(1);
  const actor=route.addExpelled({id:'inf-1',isMimic:true,modelIndex:0});
  assert.ok(actor);assert.equal(actor.status,'exiting');
  const z0=route.visualActors().find(a=>a.data.id==='inf-1').z;
  route.tick(.55);
  const z1=route.visualActors().find(a=>a.data.id==='inf-1').z;
  assert.ok(z1<z0,'expelled monster moves out onto the platform');
  route.tick(.6);
  assert.equal(actor.status,'approach','then it turns back toward the door');
  const accepted=route.tick(2.5).filter(e=>e.type==='accepted');
  assert.ok(accepted.some(e=>e.candidate.expelled),'open door lets it back in');
}
{
  const route=new Route({automatic:true,plan:['empty'],maxStops:1,random:rng(8)});
  route.next();route.tick(route.duration);route.tick(1);
  route.addExpelled({id:'inf-2',isMimic:true,modelIndex:1});
  route.tick(1.2);assert.ok(route.close());
  const accepted=route.tick(5).filter(e=>e.type==='accepted');
  assert.equal(accepted.length,0,'closing after the purge keeps it out');
}
console.log('PASS UV purge expels the infiltrator and closing the door keeps it out');
// Hidden sprinters must not show through the glass while arriving.
for(const kind of ['trust','late-civilian','late-monster']){
  const route=new Route({automatic:true,plan:[kind],maxStops:1,random:rng(13)});
  route.next();route.tick(route.duration-1);
  assert.equal(route.phase,'travel');assert.equal(route.stationVisible,true);
  assert.ok(!route.visualActors().some(a=>a.data.hiddenUntilSprint),
    kind+': sprinter leaked into the arrival view');
  route.tick(1);
  assert.ok(!route.visualActors().some(a=>a.data.hiddenUntilSprint),
    kind+': sprinter leaked at arrival');
}
console.log('PASS hidden sprinters never show through the glass on arrival');
console.log('10 tension v0.9 checks passed');
