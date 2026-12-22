'use strict';
const assert=require('node:assert/strict');
const RadioStory=require('../radio-story');
const {Route,advanceInfiltration}=require('../station-inspection');
const seen=new Set(),finals=new Set();
for(const summary of [{left:0,lost:0},{left:2,lost:0},{left:0,lost:1}]){
  for(let pattern=0;pattern<512;pattern++){
    const s=new RadioStory();
    for(const [i,stop] of RadioStory.stops.entries()){
      const scene=s.begin(stop,summary);
      assert.equal(scene.options.length,2);
      assert.equal(s.pending,true);
      seen.add(scene.title);
      assert.ok(s.duration(stop)>=22&&s.duration(stop)<=30);
      assert.ok(s.choose((pattern>>i)&1));
      assert.equal(s.choose(1),null);
      assert.equal(s.pending,false);
      s.leave();
    }
    assert.equal(s.history.length,9);
    for(const args of [[0,74,74],[0,0,74],[1,55,74]])finals.add(s.ending(...args)[0]);
  }
}
assert.equal(seen.size,12);assert.equal(finals.size,5);
console.log('PASS 512 paths in three passenger histories, 12 scenes and five endings');
{
 const s=new RadioStory(),r=new Route({automatic:true,maxStops:2,plan:['safe','late-civilian']});
 r.story=s;r.next();r.tick(4);r.close();r.tick(50);
 assert.equal(r.phase,'travel');assert.ok(s.pending);assert.equal(r.target,2);
 assert.equal(r.advanceRadio(),false);
 assert.equal(r.doorFraction,0);assert.ok(r.speed>0);assert.equal(r.stationVisible,false);
 assert.ok(s.choose(0));assert.ok(r.advanceRadio());r.tick(3.3);
 assert.equal(r.phase,'opening');r.close();r.tick(8);
 assert.equal(r.phase,'finished');assert.equal(r.reports.length,2);
}
console.log('PASS unlimited decisions, optional skip and arrival');
{
 const s=new RadioStory(),wagons=[{passengers:[{id:1,isMimic:true,exposure:2},{id:2}]}];
 s.begin(6);s.choose(0);s.leave();
 assert.equal(advanceInfiltration(wagons,{protect:()=>s.protect()}).length,0);
 assert.equal(s.guards,0);assert.equal(s.prevented,1);
 for(let i=0;i<3;i++)advanceInfiltration(wagons,{protect:()=>s.protect()});
 assert.equal(wagons[0].passengers.length,1);
 s.begin(35);s.choose(1);assert.equal(s.batteryCap,65);s.leave();
 assert.equal(s.batteryCap,65);s.leave();assert.equal(s.batteryCap,100);
 wagons[0].passengers.push({id:3},{id:4,isMimic:true});s.inspect(wagons);
 assert.equal(s.savedAtGate,1);assert.ok(wagons[0].hasMonster);
 assert.ok(wagons[0].passengers.some(p=>p.id===3));
 const b=new RadioStory();b.begin(6);b.choose(1);
 for(let i=0;i<3;i++){assert.equal(b.drain,.5);b.leave();}
 assert.equal(b.drain,1);
}
console.log('PASS wards, inspection and UV effects');
for(let seed=0;seed<50;seed++){
 let x=seed;
 const r=new Route({automatic:true,random:()=>((x=Math.imul(x,1664525)+1013904223)>>>0)/4294967296});
 r.story=new RadioStory();r.next();
 for(let i=0;i<12000&&r.phase!=='finished';i++){
   r.tick(.12,Infinity,!!r.chase); // perfect play: UV repels the tunnel chase
   if(r.story.pending&&r.elapsed>2)r.story.choose((r.target+seed)%2);
   if(r.canClose&&!r.actors.some(a=>!a.data.isMimic&&a.status==='approach'))r.close();
 }
 assert.equal(r.phase,'finished');assert.equal(r.story.history.length,9);
 assert.equal(r.rescued,r.rescueTarget);assert.equal(r.infiltrated,0);assert.equal(r.reports.length,50);
}
console.log('PASS 50 complete story runs, including infested destinations');
