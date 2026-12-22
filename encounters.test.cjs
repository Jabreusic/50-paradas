const assert=require('node:assert/strict');
const {Route,revealStrength}=require('./station-inspection.js');
assert.equal(revealStrength({gait:'limp',isMimic:false},0),0);
for(const lit of [false,true]){
  const r=new Route({automatic:true,maxStops:2,plan:['late-monster','safe']});
  r.next();r.tick(r.duration);r.tick(3.4);r.close();r.tick(1.1);
  assert(r.chase);
  r.tick(r.duration-r.elapsed);
  assert.equal(r.phase,'travel');
  const events=r.tick(lit?1.4:5.2,Infinity,lit);
  assert.equal(events.find(e=>e.type==='chaseEnd').result,lit?'escaped':'caught');
  assert.equal(r.infiltrated,lit?0:1);
  assert(!r.chase);
  assert.equal(r.target,2);
}
for(let i=0;i<100;i++){
  const r=new Route({automatic:true});
  let seen=[],attacks=0;
  r.next();
  for(let j=0;j<300&&r.phase!=='finished';j++){
    if(r.phase==='opening'||r.phase==='open'){
      const watcher=r.visualActors().find(p=>p.frozen);
      if(watcher)seen.push(watcher.z);
      r.close();
    }
    if(r.phase==='departing'&&r.lastReport.abandoned){
      assert(r.attack);attacks++;
      assert(!r.attack.victim.isMimic&&r.attack.hunter.isMimic);
    }
    r.tick(Math.max(.01,r.duration-r.elapsed));
  }
  assert.equal(r.phase,'finished');
  assert.deepEqual(seen,[-11,-5.7,-1.55]);
  assert(r.sightings.length===3&&r.sightings[1]-r.sightings[0]>=8&&r.sightings[2]-r.sightings[1]>=8,
    'watcher sightings spread out: '+r.sightings);
  assert.equal(r.reports.length,50);
  assert.equal(r.rescued+r.left,r.rescueTarget);
  assert(attacks>0);
}
console.log('100 routes, both chase outcomes, watcher, ambush and rescue counts OK');
