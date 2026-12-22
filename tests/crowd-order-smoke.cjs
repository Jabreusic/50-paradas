'use strict';
const assert=require('node:assert/strict');
const {Route,createPassengers}=require('../station-inspection');
let seed=9523;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function ordered(people){
 let monsterSeen=false;
 for(const p of people){if(p.isMimic)monsterSeen=true;else assert.equal(monsterSeen,false,'human after monster');}
}
let falseCrowds=0,mixed=0;
for(let stop=1;stop<=50;stop++)for(let n=0;n<30;n++){
 const people=createPassengers(stop,random);
 ordered(people);
 if(people.every(p=>p.isMimic))falseCrowds++;
 else if(people.some(p=>p.isMimic))mixed++;
}
assert.ok(falseCrowds>0&&mixed>0);
console.log('PASS 1,500 generated groups: civilians first, mixed and all-impostor groups preserved');
const shuffled=[{id:'m1',isMimic:true},{id:'h1',isMimic:false},{id:'m2',isMimic:true},{id:'h2',isMimic:false},{id:'h3',isMimic:false}];
const flight=new Route({createPassengers:s=>shuffled.map(p=>({...p,id:s+'-'+p.id}))});
for(let stop=1;stop<=50;stop++){
 assert.ok(flight.next());flight.tick(flight.duration);
 assert.equal(flight.stop,stop);
 ordered(flight.actors.map(a=>a.data));
 const times=flight.actors.map(a=>a.eta);
 assert.ok(times.every((t,i)=>i===0||t>times[i-1]));
 assert.ok(times.at(-1)-times.at(-2)>=.85-1e-8,'pursuer must leave time to close');
 let boarded=[];
 for(let frame=0;frame<300;frame++){
  const active=flight.visualActors().filter(a=>a.status==='approach');
  const humans=active.filter(a=>!a.data.isMimic),monsters=active.filter(a=>a.data.isMimic);
  for(const h of humans)for(const m of monsters)assert.ok(h.z>m.z,'monster overtook approaching human at stop '+stop);
  boarded.push(...flight.tick(.05).filter(e=>e.type==='accepted').map(e=>e.candidate));
 }
 assert.equal(boarded.length,6);
 ordered(boarded);assert.ok(flight.close());flight.tick(2);
}
console.log('PASS all 50 stations: approach positions and arrival order never let a monster overtake a civilian');
const route=new Route({createPassengers:()=>shuffled});
for(let stop=1;stop<=50;stop++){
 assert.ok(route.next());route.tick(route.duration);
 const humans=route.actors.filter(a=>!a.data.isMimic);
 const last=humans.at(-1).eta;
 const events=route.tick(last+.03,10);
 assert.equal(events.filter(e=>e.type==='accepted').length,humans.length);
 assert.ok(events.filter(e=>e.type==='accepted').every(e=>!e.candidate.isMimic));
 assert.ok(route.close());
 const after=route.tick(4,10);
 assert.equal(after.filter(e=>e.type==='accepted').length,0,'closing allowed a monster');
 assert.equal(route.phase,'sealed');
}
assert.ok(route.next());assert.equal(route.left,0);
console.log('PASS closing immediately after the last civilian prevents every threat from boarding across the full route');
const waiting=new Route({createPassengers:()=>shuffled});
waiting.next();waiting.tick(waiting.duration);waiting.tick(15,0);waiting.close();waiting.tick(2,0);
const outside=waiting.visualActors().filter(a=>!a.data.isMimic);
assert.equal(outside.length,3);assert.ok(outside.every(a=>a.status==='waiting'&&Math.abs(a.x)>=.58&&Math.abs(a.z+.54)<.01));
console.log('PASS blocked civilians wait at the sides rather than moving to the back of the crowd');
