'use strict';
const assert=require('node:assert/strict');
const {Route,UVBattery,advanceInfiltration}=require('../station-inspection');
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
const goals=new Set();
for(let seed=1;seed<=32;seed++){
 const r=new Route({automatic:true,random:rng(seed)});
 const humans=r.manifest.flatMap(s=>s.people).filter(p=>!p.isMimic);
 assert.equal(r.rescueTarget,humans.length);
 assert.equal(new Set(humans.map(p=>p.id)).size,humans.length);
 assert.ok(r.manifest.filter(s=>s.kind==='infested').every(s=>s.people.every(p=>p.isMimic)));
 goals.add(r.rescueTarget);
}
assert.ok(goals.size>10);
console.log('PASS 32 random missions: the stated target exactly matches unique civilians in the 50-station manifest; '+goals.size+' different targets');
const route=new Route({automatic:true,random:rng(1887)});
route.next();let frame=0;
while(route.phase!=='finished'&&frame++<40000){
 route.tick(.05);
 if(!route.canClose)continue;
 // Deliberately abandon some people and admit some impostors.
 if(route.stop%4===0){if(route.phase==='open')route.close();}
 else if(route.stop%4===1){if(route.pending===0)route.close();}
 else if(!route.actors.some(a=>!a.data.isMimic&&a.status==='approach'))route.close();
}
assert.equal(route.phase,'finished');assert.equal(route.reports.length,50);
assert.equal(new Set(route.reports.map(r=>r.stop)).size,50);
assert.equal(route.rescued+route.left,route.rescueTarget);
assert.equal(route.accepted,route.rescued+route.infiltrated);
assert.ok(route.left>0&&route.infiltrated>0&&route.rescued>0);
for(const report of route.reports){
 const expected=route.manifest[report.stop-1].people.filter(p=>!p.isMimic).length;
 assert.equal(report.rescued+report.abandoned,expected);
 assert.equal(report.boarded,report.rescued+report.infiltrators);
 if(report.skipped)assert.equal(report.boarded,0);
}
console.log('PASS reports reconcile every real civilian exactly once: '+route.rescued+' rescues, '+route.left+' abandoned, '+route.infiltrated+' infiltrators');
const wagons=[{passengers:[{id:'m',isMimic:true,exposure:0}]},{passengers:[{id:'h1'},{id:'h2'},{id:'h3'}]}];
assert.deepEqual(advanceInfiltration(wagons),[]);assert.deepEqual(advanceInfiltration(wagons),[]);
assert.deepEqual(advanceInfiltration(wagons).map(v=>v.id),['h1']);
assert.deepEqual(advanceInfiltration(wagons),[]);assert.deepEqual(advanceInfiltration(wagons),[]);
assert.deepEqual(advanceInfiltration(wagons).map(v=>v.id),['h2']);
assert.equal(wagons[0].passengers.length,1);assert.equal(wagons[1].passengers.length,1);
assert.equal(wagons[0].hasMonster,true);assert.equal(wagons[1].hasMonster,false);
assert.deepEqual(advanceInfiltration([{passengers:[{id:'human'}]}]),[]);
console.log('PASS consequences of infiltration occur every third station, without duplicating victims');
const uv=new UVBattery();assert.ok(uv.toggle());assert.equal(uv.tick(2),false);assert.equal(uv.charge,52);
assert.equal(uv.tick(52/24),true);assert.ok(uv.charge<.01&&!uv.active&&uv.locked);
assert.equal(uv.toggle(),false);
uv.tick(1.1);assert.ok(uv.charge<.01);
uv.tick(2);assert.ok(uv.charge>=21.9&&uv.charge<35&&uv.locked);assert.equal(uv.toggle(),false);
uv.tick(1.3);assert.ok(uv.charge>=35&&!uv.locked);
assert.ok(uv.toggle());uv.tick(.5);const remaining=uv.charge;uv.off();uv.tick(.5);assert.equal(uv.charge,remaining);
uv.tick(12);assert.equal(uv.charge,100);
console.log('PASS UV drains faster, cuts out, locks until 35%, delays recharge and refills when off');
