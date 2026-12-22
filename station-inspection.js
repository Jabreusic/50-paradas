/* PARADA 50 — stop controller and forward-facing inspection camera. */
(function(root){
  'use strict';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const smooth=t=>t*t*(3-2*t);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const PASSENGER_STOP_Z=-2.15;
  const PASSENGER_ENTRY_Z=-13.1;

  // The station stays live until the driver closes the physical door.
  // Every actor has its own arrival time; the pursuer uses the same passage.
  const OPEN_TIME=.85, CLOSE_TIME=1.05, PASSABLE_FRACTION=.53;
  const KNOCK_PERIOD=1.85,MAX_KNOCKS=3;
  // Integral of the smoothstep speed ramp, used by the moving tunnel.
  function transitProfile(t,entry,cruise,exit){
    t=clamp(t,0,1);const up=.24,flat=.34,down=.42;
    const integral=x=>x*x*x-.5*x*x*x*x;
    if(t<=up){const u=t/up;return {speed:lerp(entry,cruise,smooth(u)),distance:up*(entry*u+(cruise-entry)*integral(u))};}
    const first=up*(entry+cruise)*.5;
    if(t<=up+flat)return {speed:cruise,distance:first+cruise*(t-up)};
    const u=(t-up-flat)/down;
    return {speed:lerp(cruise,exit,smooth(u)),distance:first+cruise*flat+down*(cruise*u+(exit-cruise)*integral(u))};
  }
  // Stable partition: every real person approaches before every impostor.
  // Never use visual traits to infer identity; a completely false group is valid.
  function orderPassengers(people){
    return [...people.filter(p=>!p.isMimic),...people.filter(p=>p.isMimic)];
  }
  // A disguise never swaps models or changes the passenger identity. The same
  // rig slowly changes posture, face and limbs as distance decreases.
  function revealStrength(data,distance){
    if(!data.isMimic)return 0;
    const d=Math.max(0,distance),t=smooth(clamp((7.3-d)/5.9,0,1));
    if(data.reveal==='visible')return lerp(.42,.96,t);
    if(data.reveal==='subtle')return lerp(.015,.42,t);
    return lerp(.0,1,t);
  }
  function waitingPosition(actor,stationElapsed){
    const t=smooth(clamp((stationElapsed-(actor.waitingFrom||0))/.8,0,1));
    const civilian=!actor.data.isMimic,side=actor.index%2===0?-1:1,row=Math.floor(actor.index/2);
    const targetX=actor.data.isPursuer?0:side*(civilian?.60+row*.56:.48+row*.25);
    const targetZ=civilian?-.54:actor.data.isPursuer?-.60:-.72-row*.48;
    return {x:lerp(actor.data.isPursuer?0:side*.13,targetX,t),
      z:lerp(-.37,targetZ,t),walk:(1-t)*.48};
  }
  // The order changes every run, but all nine scenarios are guaranteed.
  function makeStationPlan(maxStops=50,random=Math.random){
    const bag=['safe','trust','mixed','mixed','false','rush','empty','late-civilian','late-monster','infested'];
    const plan=[];
    while(plan.length<maxStops){
      const cycle=bag.slice();
      for(let i=cycle.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[cycle[i],cycle[j]]=[cycle[j],cycle[i]];}
      plan.push(...cycle);
    }
    plan.length=maxStops;
    // Teach the interaction on a quiet first stop; the last stop is playable.
    if(plan[0]!=='safe'){const i=plan.indexOf('safe');if(i>=0)[plan[0],plan[i]]=[plan[i],plan[0]];else plan[0]='safe';}
    // Teach the trust trap early: one lands on stop 3 or 4 of every run.
    if(plan.at(-1)==='infested'){const i=plan.findIndex((kind,i)=>i>0&&kind!=='infested');if(i>=0)[plan[i],plan[maxStops-1]]=[plan[maxStops-1],plan[i]];else plan[maxStops-1]='mixed';}
    if(maxStops>=10){const slot=2+Math.floor(random()*2),i=plan.indexOf('trust');
      if(i!==slot)[plan[slot],plan[i]]=[plan[i],plan[slot]];}
    return plan;
  }
  function scenarioPassengers(stop,kind,random=Math.random){
    const crowd=createPassengers(stop,random).map(p=>({...p}));
    if(kind==='empty')return [];
    if(kind==='late-civilian'||kind==='late-monster'){
      // The platform reads empty: one runner comes out of the dark passage.
      const mimic=kind==='late-monster';
      return [{...crowd[0],isMimic:mimic,isPursuer:false,running:true,protest:false,
        etaOverride:mimic?4.7:5.0,startZOverride:-11,sprintSeconds:1.6,hiddenUntilSprint:true,cueBeforeSprint:1.2,
        gait:mimic?'longArms':'normal',reveal:mimic?'progressive':undefined,
        heat:mimic?.5:.8,uvSignal:mimic?.85:.12}];
    }
    let humans=kind==='safe'||kind==='trust'?crowd.length:kind==='false'||kind==='infested'?0:1+Math.floor(random()*(crowd.length-1));
    if(kind==='rush'){
      const variant=random();if(variant<.28)humans=crowd.length;else if(variant>.78)humans=0;
    }
    if(kind==='infested'){
      while(crowd.length<8){const i=crowd.length;crowd.push({...crowd[i%3],id:stop+'-inf-'+i,modelIndex:(stop+i)%6});}
    }
    const people=crowd.map((p,i)=>{
      const mimic=i>=humans;
      const reveal=kind==='infested'?'visible':mimic?['progressive','subtle','visible'][Math.floor(random()*3)]:undefined;
      return {...p,isMimic:mimic,isPursuer:false,gait:mimic?['longArms','stiffArms','headTilt','reverseKnee','normal'][Math.floor(random()*5)]:random()<.18?'limp':'normal',
        reveal,protest:!mimic&&random()<.12,running:kind==='rush',heat:mimic?.42+random()*.38:.55+random()*.40,
        uvSignal:mimic?.72+random()*.28:.06+random()*.14};
    });
    if(kind==='trust'){
      // Only civilians in sight. The fast one comes behind them, after they
      // board: relaxing at the door is exactly what it is counting on.
      people.push({...crowd[0],id:stop+'-trust-tail',isMimic:true,isPursuer:false,
        running:true,protest:false,startZOverride:-11,sprintSeconds:1.25,
        hiddenUntilSprint:true,trustTail:true,gait:'longArms',
        reveal:'progressive',heat:.55,uvSignal:.85,modelIndex:(stop+3)%6});
    }
    return people;
  }
  // Shared battery model, independent from the render loop and from wagons.
  class UVBattery {
    constructor(){this.charge=100;this.active=false;this.locked=false;this.delay=0;}
    off(){if(this.active){this.active=false;this.delay=1.1;}}
    toggle(){
      if(this.active){this.off();return true;}
      if(this.locked||this.charge<12)return false;
      this.active=true;this.delay=0;return true;
    }
    spend(amount){
      if(this.charge<amount)return false;
      this.charge-=amount;this.active=false;this.delay=1.1;
      if(this.charge<35)this.locked=true;
      return true;
    }
    tick(dt){
      if(!Number.isFinite(dt)||dt<=0)return false;
      if(this.active){
        const used=dt*24;
        if(used>=this.charge){
          const remaining=dt-this.charge/24;this.charge=0;this.active=false;this.locked=true;this.delay=1.1;
          if(remaining>0)this.tick(remaining);return true;
        }
        this.charge-=used;return false;
      }
      const wait=Math.min(dt,this.delay);this.delay-=wait;
      this.charge=Math.min(100,this.charge+11*(dt-wait));
      if(this.charge>=35)this.locked=false;
      return false;
    }
  }
  // Infiltrators stay onboard, and can move between cars to find civilians.
  // A capped loss per infected carriage occurs every third station travelled.
  // Keep victim identity in the result so the census is changed exactly once.
  function threatTier(infiltrators){
    return infiltrators>=6?3:infiltrators>=3?2:infiltrators>=1?1:0;
  }
  function advanceInfiltration(wagons,{allowCrossCar=true,protect=null}={}){
    const total=wagons.reduce((n,w)=>n+w.passengers.filter(p=>p.isMimic).length,0);
    const interval=threatTier(total)>=3?1:threatTier(total)===2?2:3;
    const victims=[];
    for(const wagon of wagons){
      const impostors=wagon.passengers.filter(p=>p.isMimic);
      wagon.hasMonster=impostors.length>0;
      for(const p of impostors)p.exposure=(p.exposure||0)+1;
      if(!impostors.some(p=>p.exposure>=interval&&p.exposure%interval===0))continue;
      const car=wagon.passengers.some(p=>!p.isMimic)?wagon:
        (allowCrossCar?wagons.find(w=>w.passengers.some(p=>!p.isMimic)):null);
      if(!car)continue;
      const index=car.passengers.findIndex(p=>!p.isMimic);
      if(index>=0&&!protect?.())victims.push(car.passengers.splice(index,1)[0]);
    }
    return victims;
  }
  class Route {
    constructor({maxStops=50,createPassengers=()=>[],createThreat=makePursuer,automatic=false,plan=null,random=Math.random}={}){
      this.maxStops=maxStops;this.createPassengers=createPassengers;this.createThreat=createThreat;
      this.automatic=automatic;this.random=random;this.plan=automatic?(plan||makeStationPlan(maxStops,random)):null;
      this.kind=null;this.skipped=0;this.departureStrike=null;this.stationVisits=[];
      // Assemble the entire run up front. The mission is the exact number of
      // real people in this immutable manifest, not an invented target.
      this.manifest=automatic?Array.from({length:maxStops},(_,i)=>{
        const kind=this.plan[i]||'mixed';
        return {stop:i+1,kind,people:scenarioPassengers(i+1,kind,random)};
      }):[];
      this.rescueTarget=this.manifest.reduce((n,s)=>n+s.people.filter(p=>!p.isMimic).length,0);
      // Three sightings, far apart so dread has time to settle between them:
      // the nearest playable platform to stops 13, 28 and 43.
      const platforms=this.manifest.filter(s=>s.stop>=2&&!['infested','late-civilian','late-monster','empty'].includes(s.kind));
      this.sightings=[];
      for(const target of [13,28,43]){
        const best=platforms.filter(s=>!this.sightings.includes(s.stop))
          .sort((a,b)=>Math.abs(a.stop-target)-Math.abs(b.stop-target))[0];
        if(best)this.sightings.push(best.stop);
      }
      this.sightings.sort((a,b)=>a-b);
      this.ending=null;
      // Two passengers, in random stations, carry the two halves of a cure.
      const carrierStops=this.manifest.filter(s=>s.people.some(p=>!p.isMimic)&&s.stop>=3&&s.stop<=46);
      this.carrierStops=[];
      for(let n=0;n<2&&carrierStops.length;n++){
        const pick=carrierStops.splice(Math.floor(this.random()*carrierStops.length),1)[0];
        const person=pick.people.find(p=>!p.isMimic);
        person.carrier=true;person.uvSignal=.55;
        this.carrierStops.push(pick.stop);
      }
      this.watcher={...makePursuer(7),id:'quieto',modelIndex:2,uvSignal:1};
      this.chase=null;this.attack=null;
      this.reports=[];this.rescued=0;this.infiltrated=0;this.lastReport=null;
      this.stop=0;this.target=0;this.phase='ready';this.elapsed=0;this.duration=0;
      this.distance=0;this.speed=0;this.totalDistance=0;this.stationElapsed=0;
      this.doorFraction=0;this.closingFrom=0;this.actors=[];
      this.accepted=0;this.left=0;this.events=[];this.knocks=0;
    }
    get atStation(){return ['opening','open','closing','sealed'].includes(this.phase);}
    get stationVisible(){
      return this.atStation||this.phase==='departing'||this.phase==='passing'||(this.automatic&&this.phase==='travel'&&this.kind!=='infested'&&this.duration-this.elapsed<=1.55);
    }
    get stationOffset(){
      if(this.phase==='departing')return 16*Math.pow(clamp(this.elapsed/this.duration,0,1),2);
      if(this.phase==='passing')return lerp(-16,16,clamp(this.elapsed/this.duration,0,1));
      if(this.automatic&&this.phase==='travel'&&this.stationVisible)return -16*(1-smooth(clamp(1-(this.duration-this.elapsed)/1.55,0,1)));
      return 0;
    }
    get pending(){return this.actors.filter(a=>a.status==='approach'||a.status==='waiting'||a.status==='exiting').length;}
    get canClose(){return this.phase==='opening'||this.phase==='open';}
    get canPurge(){return this.phase==='open'&&this.doorFraction===1;}
    get visibleCount(){
      return this.actors.filter(a=>['approach','waiting','exiting'].includes(a.status)&&
        !(a.data.hiddenUntilSprint&&a.approachFrom!=null&&this.stationElapsed<a.approachFrom)).length;
    }
    get canDepart(){return this.phase==='ready'||this.phase==='sealed';}
    get doorOpen(){return this.doorFraction>.015;}
    begin(phase,duration=0){this.phase=phase;this.elapsed=0;this.duration=duration;}
    next(){
      if(!this.canDepart)return false;
      const left=this.actors.filter(a=>(a.status==='approach'||a.status==='waiting')&&!a.data.isMimic).length;
      if(!this.automatic)this.left+=left;this.actors=[];this.doorFraction=0;this.departureStrike=null;this.attack=null;
      if(this.stop>=this.maxStops){
        this.distance=0;this.speed=0;this.begin('finished');this.events.push({type:'finished',left});return true;
      }
      const previousSpeed=this.speed;this.target=this.stop+1;this.totalDistance=138+(this.target*17)%58;
      this.distance=this.totalDistance;this.speed=0;
      if(this.automatic){
        this.kind=this.manifest[this.target-1].kind;this.stationElapsed=0;
        this.prepareAutomatic(this.target);
      }

      const longLeg=this.story?.duration(this.target);
      this.begin('travel',longLeg||(this.automatic?3.4+(this.target%3)*.30:8.8+(this.target%3)*.65));
      if(longLeg)this.story.begin(this.target,{left:this.left,lost:this.losses||0});
      if(this.automatic){
        this.transit={entry:previousSpeed,cruise:19.5+(this.target%3)*.7,exit:this.kind==='infested'?15:0};
        this.totalDistance=transitProfile(1,this.transit.entry,this.transit.cruise,this.transit.exit).distance*this.duration;
        this.distance=this.totalDistance;this.speed=previousSpeed;
      }
      this.events.push({type:'departed',target:this.target,left});return true;
    }
    advanceRadio(){
      if(this.chase||this.phase!=='travel'||!this.story?.current?.answer)return false;
      // Jump only in the unoccupied tunnel. Keep the entire platform approach.
      this.elapsed=Math.max(this.elapsed,this.duration-3.2);
      return true;
    }
    prepareAutomatic(stop){
      const kind=this.kind,people=this.manifest[stop-1].people.map(p=>({...p}));
      const lanes=[-.43,.66,-.89,.91,0,-1.7,1.7,-2.4];
      const etas=people.map((data,i)=>data.etaOverride??
        (kind==='trust'&&data.isMimic?null:
          (kind==='rush'?2.35:4.15)+i*(kind==='rush'?.72:1.02)+((stop*13+i*7)%11)*.021));
      if(kind==='trust'&&etas.length>1)etas[etas.length-1]=etas[etas.length-2]+1.25;
      this.actors=people.map((data,i)=>({
        data,startZ:data.startZOverride??(kind==='infested'?-3.2-Math.floor(i/3)*1.8:-9.3-i*(kind==='rush'?2.55:.95)),
        startX:kind==='infested'?[-1.6,0,1.6][i%3]+(Math.floor(i/3)%2?.55:0):lanes[i%lanes.length],
        eta:etas[i],
        approachFrom:data.sprintSeconds!=null?etas[i]-data.sprintSeconds:null,
        cueAt:data.cueBeforeSprint!=null&&data.sprintSeconds!=null?
          etas[i]-data.sprintSeconds-data.cueBeforeSprint:null,cued:false,
        status:'approach',index:i,enteredAt:null
      }));
      // Rush groups start farther apart in time, leaving a physical closing window.
    }
    arrive(){
      this.stop=this.target;this.distance=0;this.speed=0;this.stationElapsed=0;this.doorFraction=0;
      if(this.automatic){
        this.stationVisits.push({stop:this.stop,kind:this.kind});
        if(this.kind==='infested'){
          this.skipped++;this.speed=15;this.begin('passing',2.0);this.events.push({type:'skipped',stop:this.stop});this.recordReport(true);return;
        }
        this.events.push({type:'arrived',stop:this.stop,total:this.actors.length});this.begin('opening',OPEN_TIME);return;
      }
      const people=orderPassengers(Array.from(this.createPassengers(this.stop)||[]));
      const lanes=[-.43,.66,-.89,.91,0];
      this.actors=people.map((data,i)=>({
        data,startZ:-9.3-i*.95,startX:lanes[i%lanes.length],
        eta:4.6+i*1.18+((this.stop*13+i*7)%11)*.043,
        status:'approach',index:i,enteredAt:null
      }));
      const tail=this.createThreat?.(this.stop);
      if(tail){
        // The follower begins behind the crowd and cannot overtake it, even at stop 50.
        const last=this.actors.at(-1)?.eta||6.5;
        const gap=Math.max(.85,1.25-Math.min(1.9,this.stop*.033)+((this.stop*7)%9)*.09);
        this.actors.push({data:{...tail,isPursuer:true,isMimic:true},startZ:-16.25,startX:.12,
          eta:Math.max(6.7,last+gap),status:'approach',index:people.length,enteredAt:null});
      }
      this.events.push({type:'arrived',stop:this.stop,total:people.length});this.begin('opening',OPEN_TIME);
    }
    recordReport(skipped=false){
      if(!this.automatic||this.lastReport?.stop===this.stop)return null;
      this.story?.leave();
      const humans=this.actors.filter(a=>!a.data.isMimic);
      const boarded=a=>a.status==='entering'||a.status==='aboard';
      const rescued=humans.filter(boarded).length;
      const abandoned=humans.length-rescued;
      // Count crossings independently of current occupancy. One intruder can
      // board, get expelled and return, even during the very same stop.
      const infiltrators=this.actors.reduce((n,a)=>n+(a.data.isMimic?a.crossings||0:0),0);
      const expelled=this.actors.filter(a=>a.exitAt!=null);
      const returned=expelled.filter(boarded).length;
      const carriers=humans.filter(a=>a.data.carrier);
      const report={stop:this.stop,rescued,abandoned,skipped,boarded:rescued+infiltrators,
        infiltrators,expelled:expelled.length,returned,
        carrierBoarded:carriers.filter(boarded).length,
        carrierLost:carriers.filter(a=>!boarded(a)).length};
      this.reports.push(report);this.lastReport=report;this.rescued+=rescued;this.left+=abandoned;this.infiltrated+=infiltrators;
      this.events.push({type:'stationReport',report});return report;
    }
    launchDeparture(){
      this.recordReport();
      // At the instant of sealing, the train starts moving. The remaining
      // closest mimic can chase the moving door, reach it and land ONE hit.
      const outside=this.platformActors().filter(p=>p.status==='approach'||p.status==='waiting'||p.status==='exiting');
      const candidates=outside.filter(p=>p.data.isMimic).sort((a,b)=>b.z-a.z);
      const runner=candidates.find(p=>p.data.trustTail||this.kind==='late-monster');
      if(runner&&this.stop<this.maxStops)this.chase={data:runner.data,distance:18,time:0,exposure:0};
      const victim=outside.filter(p=>!p.data.isMimic).sort((a,b)=>b.z-a.z)[0]||
        this.actors.filter(a=>!a.data.isMimic&&a.status==='approach').map(a=>({data:a.data,x:a.startX,z:a.startZ}))[0];
      if(victim){
        const hunter=candidates.find(p=>p!==runner&&Math.hypot(p.x-victim.x,p.z-victim.z)<3);
        const x=clamp(victim.x,-2,2),z=clamp(victim.z,-13,-1.25);
        this.attack={victim:victim.data,hunter:hunter?.data||{...makePursuer(this.stop),id:'ambush-'+this.stop},
          x,z,fromX:hunter?.x??x-1.85,fromZ:hunter?.z??z-1.25};
      }
      const lastMonster=outside.length>0&&outside.every(p=>p.data.isMimic)?candidates[0]:null;
      this.departureStrike=null;
      if(lastMonster){
        const reach=clamp(Math.hypot(lastMonster.x,lastMonster.z+.66)/7.2,.14,2.2);
        this.departureStrike={id:lastMonster.data.id,x:lastMonster.x,z:lastMonster.z,reach,hitAt:reach+.23,hit:false};
      }
      this.speed=.75;this.begin('departing',this.attack?2.15:this.departureStrike?Math.max(1.25,this.departureStrike.hitAt+.42):1.15);
      this.events.push({type:'pullingAway',stop:this.stop});
    }
    // UV purge: an infiltrator driven out of the carriage flees onto the
    // platform, then tries to come back in. Close the door on it.
    addExpelled(data){
      if(!this.canPurge||!data?.isMimic)return null;
      const existing=this.actors.find(a=>a.data.id===data.id);
      if(existing&&existing.status!=='entering'&&existing.status!=='aboard')return null;
      const origin=existing?.status==='entering'?this.visualActors().find(p=>p.data.id===data.id):null;
      const actor=existing||{index:this.actors.length};
      Object.assign(actor,{data:{...data,isMimic:true,running:true,expelled:true,hiddenUntilSprint:false},
        startX:1.9,startZ:-4.6,eta:Infinity,status:'exiting',
        exitX:origin?.x??.25,exitZ:origin?.z??.9,enteredAt:null,exitAt:this.stationElapsed,
        approachFrom:null,cueAt:null});
      if(!existing)this.actors.push(actor);
      this.events.push({type:'expelled',candidate:actor.data});
      return actor;
    }
    close(){
      if(!this.canClose)return false;
      this.closingFrom=this.doorFraction;
      this.begin('closing',Math.max(.30,CLOSE_TIME*this.closingFrom));
      this.events.push({type:'closing'});return true;
    }
    // A separate stretch of track precedes the next radio scene.
    pursue(dt,lit){
      const c=this.chase;
      if(!c||this.phase!=='travel')return;
      c.time+=dt;
      c.exposure=Math.max(0,c.exposure+dt*(lit?1:-.35));
      c.distance+=dt*(lit?5:-3.2);
      if(c.exposure>=1.25||c.distance<=2||c.time>=9){
        this.chase=null;
        return c.distance<=2?'caught':'escaped';
      }
    }
    tick(dt,freeSeats=Infinity,lit=false){
      if(!Number.isFinite(dt)||dt<0)return [];
      let remaining=dt;
      let seats=Number.isFinite(freeSeats)?Math.max(0,Math.floor(freeSeats)):Infinity;
      while(remaining>1e-8){
        const step=Math.min(remaining,.05,this.duration>0?Math.max(1e-8,this.duration-this.elapsed):.05);
        remaining-=step;
        if(this.phase==='departing'||this.phase==='passing'){
          this.elapsed+=step;
          if(this.attack&&!this.attack.hit&&this.elapsed>=.52){
            this.attack.hit=true;this.events.push({type:'ambush'});
          }
          if(this.phase==='departing'){
            this.speed=.75+15*clamp(this.elapsed/this.duration,0,1);
            const k=this.departureStrike;
            if(k&&!k.hit&&this.elapsed+1e-8>=k.hitAt){
              k.hit=true;this.knocks++;this.events.push({type:'doorImpact',id:k.id,escape:true});
            }
          }
          if(this.elapsed+1e-8>=this.duration){
            // Every left-behind civilian is counted once; no admission after the seal.
            if(this.phase==='passing')this.actors=[];
            this.begin('sealed');this.next();
          }
          continue;
        }
        if(this.phase==='travel'){
          if(this.chase){
            this.speed=19;
            const candidate=this.chase.data;
            const result=this.pursue(step,lit);
            if(result){
              if(result==='caught'){
                this.infiltrated++;this.accepted++;
                this.lastReport.infiltrators++;
                this.lastReport.boarded++;
              }
              this.events.push({type:'chaseEnd',result,candidate});
            }
            continue;
          }
          this.elapsed+=step;
          // Keep the tunnel moving at cruising speed until the driver replies.
          if(this.story?.pending)this.elapsed=Math.min(this.elapsed,this.duration*.54);
          const t=clamp(this.elapsed/this.duration,0,1);
          if(this.automatic){
            const profile=transitProfile(t,this.transit.entry,this.transit.cruise,this.transit.exit);
            this.distance=Math.max(0,this.totalDistance-profile.distance*this.duration);this.speed=profile.speed;
          }else{
            this.distance=this.totalDistance*(1-smooth(t));
            this.speed=(this.totalDistance/this.duration)*6*t*(1-t);
          }
          if(t>=.9999999)this.arrive();
          continue;
        }
        if(!this.atStation)break;
        const closing=this.phase==='closing';
        this.stationElapsed+=step;this.elapsed+=step;
        // Footsteps first: a late runner is announced by sound well before
        // it bursts out, so it never reads as triggered by the door closing.
        for(const actor of this.actors){
          if(actor.cueAt!=null&&!actor.cued&&this.stationElapsed>=actor.cueAt){
            actor.cued=true;this.events.push({type:'sprinterCue',candidate:actor.data});
          }
        }
        if(this.phase==='opening'){
          this.doorFraction=smooth(clamp(this.elapsed/OPEN_TIME,0,1));
          if(this.elapsed+1e-8>=OPEN_TIME){this.doorFraction=1;this.begin('open');}
        }else if(this.phase==='closing'){
          this.doorFraction=this.closingFrom*(1-smooth(clamp(this.elapsed/this.duration,0,1)));
          if(this.elapsed+1e-8>=this.duration){
            this.doorFraction=0;this.begin('sealed');this.events.push({type:'sealed'});
          }
        }
        // Crossing is evaluated at the visible gate, with a real closing delay.
        // The pursuer can stand in the vestibule even when every seat is occupied.
        for(const actor of this.actors){
          if(actor.status==='exiting'){
            if(this.stationElapsed-actor.exitAt+1e-8>=1.1){
              actor.status='approach';actor.approachFrom=actor.exitAt+1.1;
              actor.eta=actor.approachFrom+2.3;
            }
            continue;
          }
          if(actor.status==='entering'&&this.stationElapsed-actor.enteredAt>=1.35){actor.status='aboard';continue;}
          if(actor.status!=='approach'||this.stationElapsed+1e-8<actor.eta)continue;
          // Test the aperture at the instant of crossing, not at the end of
          // the frame. A slow frame must not change a last-second decision.
          const elapsedAtGate=this.elapsed-(this.stationElapsed-actor.eta);
          const aperture=closing&&this.phase==='closing'
            ?this.closingFrom*(1-smooth(clamp(elapsedAtGate/this.duration,0,1))):this.doorFraction;
          if(aperture>=PASSABLE_FRACTION&&(seats>0||actor.data.isPursuer)){
            actor.status='entering';actor.enteredAt=actor.eta;this.accepted++;
            actor.crossings=(actor.crossings||0)+1;
            if(seats>0)seats--;
            this.events.push({type:'accepted',candidate:actor.data});
          }else{
            actor.status='waiting';actor.waitingFrom=this.stationElapsed;
          }
        }
        // Only closed, blocked doors can be struck. One reactor per leaf,
        // capped in count and volume; no forced reopening or surprise attack.
        if(this.phase==='sealed'&&this.automatic){this.launchDeparture();continue;}
        if(this.phase==='sealed'){
          const occupied=new Set(this.actors.filter(a=>a.reactionAt!=null).map(a=>a.reactionSlot));
          for(const a of this.actors){
            if(a.status!=='waiting'||a.reactionAt!=null||!(a.data.isMimic||a.data.protest)||this.stationElapsed-(a.waitingFrom||0)<.60)continue;
            const slot=[0,1].find(n=>!occupied.has(n));if(slot==null)break;
            a.reactionSlot=slot;occupied.add(slot);
            a.reactionAt=this.stationElapsed+slot*.28;a.reactionFrom=waitingPosition(a,this.stationElapsed);
            a.knockLimit=a.data.isMimic?MAX_KNOCKS:1;a.knocks=0;a.nextImpact=a.reactionAt+1.20;
          }
          for(const a of this.actors){
            if(a.reactionAt==null||a.knocks>=a.knockLimit||this.stationElapsed+1e-8<a.nextImpact)continue;
            a.knocks++;this.knocks++;a.nextImpact+=KNOCK_PERIOD;
            this.events.push({type:'doorImpact',id:a.data.id});
          }
        }
      }
      return this.events.splice(0);
    }
    beginEnding(passengers,taken=false){
      this.ending={passengers:[...passengers],elapsed:0,taken};
      this.doorFraction=1;this.actors=[];
    }
    tickEnding(dt){if(this.ending)this.ending.elapsed+=dt;}
    endingActors(){
      if(!this.ending)return null;
      const poses=[],t=this.ending.elapsed;
      this.ending.passengers.forEach((data,i)=>{
        const start=i*.55,age=t-start;
        if(age<0||age>7)return;
        const u=Math.min(1,age/5.2);
        poses.push({data,x:(i%2?.34:-.34)*(1-u)+((i%3)-1)*1.15*u,
          z:-.55-u*7.6,walk:age<5.2?1:0,velocity:1.62,yaw:Math.PI,
          anomaly:data.isMimic?.95:0,strike:this.ending.taken?.62+.28*Math.sin(age*2.6):data.isMimic?.28:0,hand:'Right',
          status:'exiting',distance:Math.max(0,u*8.4-1.35)});
      });
      return poses;
    }
    visualActors(){
      const parade=this.endingActors();
      if(parade)return parade;
      const poses=this.platformActors();
      if(!this.automatic||!this.stationVisible)return poses;
      const i=this.sightings.indexOf(this.phase==='travel'?this.target:this.stop);
      if(i>=0){
        // He greets you. Slowly. The closer the sighting, the clearer the wave.
        const t=this.stationElapsed;
        const strike=i===2&&t>2.2?.62+.30*Math.sin((t-2.2)*2.4):i===1&&t>3.2?.34:0;
        poses.push({data:this.watcher,x:[1.94,1.38,.57][i]+this.stationOffset,z:[-11,-5.7,-1.55][i],
          walk:0,velocity:0,yaw:-.16,anomaly:.82,strike,hand:'Right',greeting:i>0,
          status:'watching',frozen:true});
      }
      const a=this.attack;
      if(!a||this.phase!=='departing')return poses;
      const t=this.elapsed,x=a.x+this.stationOffset,z=a.z;
      const leap=smooth(clamp(t/.52,0,1)),fall=smooth(clamp((t-.32)/.48,0,1));
      const bite=smooth(clamp((t-.56)/.42,0,1));
      return poses.filter(p=>p.data!==a.victim&&p.data!==a.hunter).concat([
        {data:a.victim,x:x-.55,z,yaw:0,roll:-fall*1.55,y:.14*fall,walk:0,anomaly:0},
        {data:a.hunter,x:lerp(a.fromX+this.stationOffset,x+.48,leap),z:lerp(a.fromZ,z-1.13,leap),
         yaw:lerp(1,0,leap),walk:1-leap,velocity:5*(1-leap),strike:leap*(1-bite),
         pitch:bite*(1.30+.14*Math.sin(14*t)),seated:t>.76,anomaly:1}
      ]);
    }
    platformActors(){
      if(!this.stationVisible)return [];
      if(this.phase==='passing'||(this.phase==='travel'&&this.automatic)){
        // Hidden sprinters stay hidden while the station slides into frame;
        // otherwise the model shows through the glass, then vanishes.
        return this.actors.filter(a=>!a.data.hiddenUntilSprint).map(a=>({data:a.data,x:a.startX+this.stationOffset,z:a.startZ,walk:0,yaw:0,status:'approach',distance:-a.startZ,
          anomaly:revealStrength(a.data,-a.startZ),strike:0,reacting:false,velocity:0}));
      }
      return this.actors.filter(a=>a.status!=='aboard'&&
        !(a.data.hiddenUntilSprint&&a.approachFrom!=null&&this.stationElapsed<a.approachFrom)).map(a=>{
        let x,z,walk=0,yaw=0;
        if(a.status==='exiting'){
          const t=smooth(clamp((this.stationElapsed-a.exitAt)/1.1,0,1));
          x=lerp(a.exitX,1.9,t);z=lerp(a.exitZ,-4.6,t);walk=1;yaw=Math.PI;
        }else if(a.status==='approach'){
          const t=a.approachFrom!=null?
            clamp((this.stationElapsed-a.approachFrom)/Math.max(.01,a.eta-a.approachFrom),0,1):
            clamp(this.stationElapsed/a.eta,0,1);
          x=lerp(a.startX,a.data.isPursuer?0:(a.index%2===0?-.13:.13),smooth(t));
          z=lerp(a.startZ,-.37,t);
          walk=.96;
        }else if(a.status==='entering'){
          const t=clamp((this.stationElapsed-a.enteredAt)/1.35,0,1);
          x=lerp(a.index%2===0?-.13:.13,1.30,smooth(t));
          z=lerp(-.37,1.65,t);walk=1;yaw=.65*smooth(t);
        }else{
          const wait=waitingPosition(a,this.stationElapsed);x=wait.x;z=wait.z;walk=wait.walk;
        }
        let strike=0,reacting=false;
        if(a.reactionAt!=null){
          const t=Math.max(0,this.stationElapsed-a.reactionAt),approach=smooth(clamp(t/.65,0,1));
          x=lerp(a.reactionFrom.x,a.reactionSlot===0?-.38:.38,approach);z=lerp(a.reactionFrom.z,-.66,approach);
          walk=t<.65?.32*(1-approach):0;reacting=t>=.65;
          if(reacting&&t<.65+a.knockLimit*KNOCK_PERIOD){
            const f=(t-.65)%KNOCK_PERIOD;
            strike=f<=.55?smooth(clamp(f/.55,0,1)):1-smooth(clamp((f-.55)/.52,0,1));
          }
        }
        let velocity;
        if(this.phase==='departing'){
          x+=this.stationOffset;
          const k=this.departureStrike;
          if(k?.id===a.data.id){
            const t=this.elapsed,approach=clamp(t/k.reach,0,1),contactX=k.x<0?-.38:.38;
            x=lerp(k.x,contactX,smooth(approach));z=lerp(k.z,-.66,approach);
            walk=t<k.reach?1:0;velocity=t<k.reach?Math.min(6,Math.hypot(k.x,k.z+.66)/k.reach):0;
            const f=t-k.reach;strike=f<0?0:f<=.23?smooth(f/.23):1-smooth(clamp((f-.23)/.24,0,1));
            reacting=t>=k.reach;
            if(t>k.hitAt)x+=this.stationOffset*smooth(clamp((t-k.hitAt)/.42,0,1));
            yaw=0;
          }else{walk=0;velocity=0;}
        }
        const distance=Math.max(0,-z);
        return {data:a.data,x,z,walk,yaw,status:a.status,distance,anomaly:revealStrength(a.data,distance),
          strike,reacting,velocity,hand:(this.departureStrike?.id===a.data.id?this.departureStrike.x<0:a.reactionSlot===0)?'Right':'Left'};
      });
    }
  }
  function makePursuer(stop){
    return {id:stop+'-tail',role:'civilian',isPursuer:true,isMimic:true,
      gait:['stiffArms','longArms','headTilt','reverseKnee'][stop%4],
      height:1.06+(stop%4)*.035,heat:.40+(stop%5)*.078,modelIndex:(stop*5+5)%6,reveal:stop%3===0?'visible':'progressive',
      coat:0x313b38,skin:0x77766b,hair:0x292b29,hairStyle:1,trousers:0x313638};
  }

  const roleColors={civilian:[0x55676a,0x5b5146,0x424e58,0x75665b,0x626750],electrician:[0x555e6c,0x6d674a],technician:[0x506352,0x585c59],worker:[0x735946,0x646d68]};
  const choose=(arr,r)=>arr[Math.floor(r()*arr.length)];
  function createPassengers(stop,random=Math.random){
    const n=3+Math.floor(random()*3);
    const crowd=Array.from({length:n},(_,i)=>{
      const role=choose(['civilian','civilian','civilian','electrician','technician','worker'],random);
      const isMimic=random()<Math.min(.36,.08+stop*.0048);
      // Innocent limps and rigid arms overlap with some mimic behaviour.
      const gait=isMimic?choose(['longArms','stiffArms','headTilt','reverseKnee','normal'],random):
        (random()<.25?choose(['limp','stiffArms','headTilt'],random):'normal');
      return {id:stop+'-'+(i+1),role,isMimic,gait,modelIndex:(stop*5+i)%6,heat:isMimic?(.30+random()*.51):(.48+random()*.49),
        height:.93+random()*.18,coat:choose(roleColors[role],random),skin:choose([0xbe977b,0x886045,0xd3ad91,0x754c38,0xa97f62],random),
        hair:choose([0x302b29,0x48392c,0x251f20,0x665c50],random),hairStyle:Math.floor(random()*3),
        trousers:choose([0x383a3d,0x444c4b,0x343b44,0x514f46],random)};
    });
    // Rare entire false crowds; more common later, without a HUD label.
    const falseCrowd=stop>=4&&random()<(.055+Math.min(50,stop)*.0027);
    crowd.forEach(p=>{
      if(falseCrowd)p.isMimic=true;
      if(p.isMimic){
        const r=random();p.reveal=r<.68?'progressive':r<.85?'subtle':'visible';
      }else p.protest=random()<.15;
    });
    return orderPassengers(crowd);
  }

  // An original articulated human, built as anatomically profiled surfaces.
  // One continuous skinned surface per sleeve/trouser leg avoids floating joints.
  // Identity is derived from ID so the same person has the same body in both CCTV feeds.
  function appearanceProfile(data){
    let seed=2166136261;
    for(const ch of String(data.id||'traveller'))seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    return {build:.88+rand()*.26,waist:.89+rand()*.21,faceWidth:.91+rand()*.17,
      jaw:.80+rand()*.24,nose:.85+rand()*.28,hairStyle:data.hairStyle??Math.floor(rand()*4),
      outfit:data.role&&data.role!=='civilian'?'work':['jacket','sweater','hoodie','shirt'][Math.floor(rand()*4)],
      beard:rand()<.24,phase:rand(),brow:.86+rand()*.22,posture:(rand()-.5)*.037};
  }
  const fabricMaps=new WeakMap();
  function fabricMap(THREE){
    if(fabricMaps.has(THREE))return fabricMaps.get(THREE);
    const size=32,rgba=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const value=Math.round(230+((x+y)%2?7:-5)+4*Math.sin(x*2.1+y*.7));
      const i=(y*size+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=value;rgba[i+3]=255;
    }
    const t=new THREE.DataTexture(rgba,size,size,THREE.RGBAFormat);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(4,6);t.magFilter=THREE.LinearFilter;
    t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
    fabricMaps.set(THREE,t);return t;
  }
  function makePassenger(THREE,data){
    const realistic=root.P50Characters?.make(THREE,data);if(realistic)return realistic;
    const model=new THREE.Group();model.name='Passenger '+data.id;
    const p=appearanceProfile(data),gait=data.gait||'normal';
    const mats=[],geos=[];
    const color=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();
    function mat(c,rough=.86,skin=false){
      const m=new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:0,skinning:skin});
      m.userData.baseColor=c;m.userData.uvSkin=skin;mats.push(m);return m;
    }
    const coatColor=data.coat??0x5d6966,skinColor=data.skin??0xaa8064,pantsColor=data.trousers??0x343b44;
    const coat=mat(coatColor),sleeve=mat(coatColor,.86,true),pants=mat(pantsColor),trouser=mat(pantsColor,.91,true),
      seam=mat(color(coatColor,.61)),lining=mat(color(coatColor,1.28)),skin=mat(skinColor,.73),
      skinShadow=mat(color(skinColor,.74),.83),lip=mat(color(skinColor,.73),.77),
      hair=mat(data.hair??0x312923),shoe=mat(0x25282a,.94),sole=mat(0x373a37),
      eyeWhite=mat(0x96998e,.64),iris=mat(0x34342e,.58),pupil=mat(0x171b1a,.55);
    for(const m of [coat,sleeve,pants,trouser])m.map=fabricMap(THREE);
    function mesh(parent,g,m,x,y,z,name){
      const a=new THREE.Mesh(g,m);geos.push(g);a.position.set(x,y,z);a.name=name;parent.add(a);return a;
    }
    function sphere(parent,m,x,y,z,sx,sy,sz,name){
      const a=mesh(parent,new THREE.SphereGeometry(1,12,8),m,x,y,z,name);a.scale.set(sx,sy,sz);return a;
    }
    function box(parent,m,x,y,z,w,h,d,name){
      return mesh(parent,new THREE.BoxGeometry(w,h,d),m,x,y,z,name);
    }
    // Combine details sharing one material into a single rigid mesh while leaving
    // joints and skinned garments independent. This keeps the two CCTV feeds light.
    function batchRigid(parent){
      const byMat=new Map();
      for(const obj of parent.children){
        if(!obj.isMesh||obj.isSkinnedMesh)continue;
        if(!byMat.has(obj.material))byMat.set(obj.material,[]);
        byMat.get(obj.material).push(obj);
      }
      const v=new THREE.Vector3(),n=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();
      for(const [material,objects] of byMat){
        if(objects.length<2)continue;
        const pos=[],norm=[],uv=[],indices=[];let offset=0;
        for(const obj of objects){
          obj.updateMatrix();normalMatrix.getNormalMatrix(obj.matrix);
          const g=obj.geometry,a=g.attributes.position,b=g.attributes.normal,tex=g.attributes.uv;
          for(let i=0;i<a.count;i++){
            v.fromBufferAttribute(a,i).applyMatrix4(obj.matrix);pos.push(v.x,v.y,v.z);
            n.fromBufferAttribute(b,i).applyMatrix3(normalMatrix).normalize();norm.push(n.x,n.y,n.z);
            uv.push(tex?tex.getX(i):0,tex?tex.getY(i):0);
          }
          if(g.index)for(let i=0;i<g.index.count;i++)indices.push(g.index.getX(i)+offset);
          else for(let i=0;i<a.count;i++)indices.push(i+offset);
          offset+=a.count;parent.remove(obj);g.dispose();const j=geos.indexOf(g);if(j>=0)geos.splice(j,1);
        }
        const combined=new THREE.BufferGeometry();
        combined.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
        combined.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
        combined.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));combined.setIndex(indices);combined.computeBoundingSphere();
        const m=mesh(parent,combined,material,0,0,0,'Batched '+objects[0].name);m.userData.parts=objects.map(o=>o.name);
      }
    }
    // y, half width, half depth, center z. Sorted from high to low.
    // Dense ring profiles create a smooth, closed contour with subtle cloth folds.
    function surface(rings,segments=16,fold=0,weightFn=null){
      const pos=[],uv=[],idx=[],si=[],sw=[];
      for(let j=0;j<rings.length;j++){
        const [y,rx,rz,cz=0]=rings[j];
        for(let k=0;k<=segments;k++){
          const u=k/segments,ang=u*Math.PI*2;
          const wrinkle=1+fold*(Math.sin(ang*3+j*1.7)*.58+Math.cos(ang*5-j*.89)*.42);
          pos.push(Math.cos(ang)*rx*wrinkle,y,cz+Math.sin(ang)*rz*wrinkle);
          uv.push(u,1-j/(rings.length-1));
          if(weightFn){const weights=weightFn(y);si.push(weights[0],weights[1],0,0);sw.push(1-weights[2],weights[2],0,0);}
        }
      }
      const stride=segments+1;
      for(let j=0;j<rings.length-1;j++)for(let k=0;k<segments;k++){
        const a=j*stride+k,b=a+stride;idx.push(a,a+1,b,a+1,b+1,b);
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      if(weightFn){g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));}
      g.computeBoundingSphere();return g;
    }
    function loft(parent,m,rings,segments,fold,name,x=0,y=0,z=0){return mesh(parent,surface(rings,segments,fold),m,x,y,z,name);}
    function joint(parent,x,y,z,name){const g=new THREE.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;}
    function createLimb(parent,x,y,z,len1,len2,rings,m,name){
      const anchor=joint(parent,x,y,z,name+' anchor');
      const blend=.048;
      const g=surface(rings,14,.025,yy=>{
        const amount=smooth(clamp((-yy-len1+blend)/(2*blend),0,1));
        return [0,1,amount];
      });
      geos.push(g);
      const sk=new THREE.SkinnedMesh(g,m);sk.name=name+' continuous garment';sk.frustumCulled=false;anchor.add(sk);
      const upper=new THREE.Bone(),middle=new THREE.Bone(),tip=new THREE.Bone();
      upper.name=name+' proximal';middle.name=name+' joint';tip.name=name+' end';
      middle.position.y=-len1;tip.position.y=-len2;upper.add(middle);middle.add(tip);sk.add(upper);
      anchor.updateMatrixWorld(true);sk.bind(new THREE.Skeleton([upper,middle,tip]));
      // The skeleton may be disposed without sharing resources with other passengers.
      return {anchor,sk,upper,middle,tip,len1,len2};
    }
    const build=p.build,waist=p.waist;
    const hipY=.925,hipOffset=.048;
    const pelvis=joint(model,0,hipY,0,'Pelvis root');
    loft(pelvis,pants,[[.115,.001,.001],[.104,.139*waist,.105],[.035,.165*build,.122,-.014],[-.045,.155*build,.111,-.015],[-.102,.137*build,.086],[-.119,.001,.001]],20,.022,'Shaped hips');
    const torso=joint(pelvis,0,.065,0,'Spine');
    const chest=.163*build,shoulder=.181*build;
    loft(torso,coat,[[.491,.001,.001],[.466,.064,.063],[.438,.116*build,.086],[.402,shoulder,.107,-.012],[.337,chest+.015,.120,.003],[.263,chest,.127,.007],[.175,.138*waist,.113,.009],[.091,.137*waist,.107],[.036,.149*waist,.113],[.005,.155*waist,.113],[-.041,.159*build,.119,-.008],[-.070,.159*build,.114,-.010],[-.082,.149*build,.108,-.010],[-.086,.001,.001,-.010]],24,.026,'Tailored torso');
    loft(torso,skin,[[.555,.035,.037],[.529,.046,.044],[.473,.048,.045],[.444,.062,.048],[.432,.001,.001]],18,0,'Anatomical neck');
    // Cloth neckline, front openings, stitching, and cuffs are distinct surfaces.
    loft(torso,seam,[[.489,.053,.052],[.472,.063,.061],[.452,.077,.07],[.426,.094,.074],[.405,.001,.001]],18,.014,'Collar');
    if(p.outfit==='jacket'||p.outfit==='work'){
      const zipper=new THREE.CatmullRomCurve3([[0,.397,.111],[0,.337,.128],[0,.262,.139],[0,.174,.127],[0,.086,.115],[0,.005,.118],[0,-.059,.111]].map(v=>new THREE.Vector3(...v)));
      mesh(torso,new THREE.TubeGeometry(zipper,28,.0037,5,false),seam,0,0,0,'Continuous zipper');
      box(torso,lining,0,.32,.136,.006,.025,.006,'Zip pull');
      for(const s of [-1,1]){
        let pocket=box(torso,seam,s*.09,.105,.095,.073,.007,.006,'Pocket welt');pocket.rotation.z=s*.26;
      }
      if(p.outfit==='work')box(torso,lining,-.073,.30,.13,.046,.029,.006,'Workwear chest patch');
    }else if(p.outfit==='hoodie'){
      loft(torso,coat,[[.47,.06,.045,-.046],[.42,.126,.079,-.066],[.32,.111,.076,-.075],[.295,.001,.001,-.055]],18,.035,'Folded hood');
      box(torso,seam,0,.095,.116,.16,.008,.009,'Hoodie pocket seam');
      for(const s of [-1,1])box(torso,lining,s*.036,.36,.124,.004,.115,.005,'Hood drawstring');
    }else{
      // The shirt hem is part of the continuous torso surface, not an overlapping ring.
    }
    const head=joint(torso,0,.502,0,'Head pivot');head.scale.set(1.06,1.035,1.05);
    const fw=p.faceWidth,jaw=p.jaw;
    loft(head,skin,[
      [.228,.001,.001,-.005],[.221,.040*fw,.046,-.010],[.205,.067*fw,.066,-.012],
      [.178,.077*fw,.074,-.008],[.148,.078*fw,.076,-.004],[.123,.074*fw,.079,-.004],
      [.101,.073*fw,.074,-.002],[.079,.067*fw*jaw,.073,.002],[.053,.055*fw*jaw,.059,.009],
      [.036,.041*fw*jaw,.048,.012],[.025,.025,.031,.012],[.021,.001,.001,.010]
    ],32,.012,'Sculpted skull and jaw');
    for(const s of [-1,1]){
      const ear=sphere(head,skin,s*.076*fw,.108,-.005,.012,.025,.012,'Ear');
      ear.rotation.z=s*.13;
      sphere(head,skinShadow,s*.083*fw,.107,.003,.004,.013,.008,'Ear inner fold');
      // Small eyes, lids and brows recessed into the face, rather than black dots.
      sphere(head,skinShadow,s*.030*fw,.133,.065,.020,.010,.012,'Eye socket');
      sphere(head,eyeWhite,s*.030*fw,.133,.073,.012,.0044,.0055,'Eye sclera');
      sphere(head,iris,s*.030*fw,.133,.0775,.0049,.0045,.0026,'Iris');
      sphere(head,pupil,s*.030*fw,.133,.080,.0024,.0026,.0015,'Pupil');
      sphere(head,skin,s*.030*fw,.138,.074,.015,.0035,.0065,'Upper eyelid');
      const brow=sphere(head,hair,s*.032*fw,.148,.069,.021*p.brow,.0034,.0065,'Brow');brow.rotation.z=-s*.055;
      sphere(head,skinShadow,s*.011,.096,.091,.006,.0031,.0055,'Nostril');
    }
    loft(head,skin,[[.149,.007,.008,.070],[.133,.010,.010,.075],[.115,.011*p.nose,.016*p.nose,.081],[.103,.017*p.nose,.017*p.nose,.084],[.094,.011,.008,.080],[.090,.001,.001,.075]],18,0,'Nose bridge and tip');
    sphere(head,lip,0,.075,.070,.025,.0037,.008,'Natural lip line');
    sphere(head,skin,0,.066,.068,.019,.005,.008,'Lower lip and chin');
    if(p.beard){
      loft(head,hair,[[.072,.042*fw*jaw,.053,.006],[.051,.056*fw*jaw,.056,.010],[.027,.027,.032,.013],[.022,.001,.001,.009]],24,.035,'Short facial hair');
    }
    const hairHeight=p.hairStyle===2?.014:p.hairStyle===1?.010:.002;
    // Fitted hair cap follows the skull; the front hairline is individually shaped.
    const hairRings=[[.232+hairHeight,.001,.001,-.006],[.224+hairHeight,.041*fw,.050,-.012],[.207+hairHeight,.071*fw,.071,-.010],[.184,.082*fw,.077,-.010],[.161,.077*fw,.074,-.019],[.145,.067*fw,.058,-.029],[.140,.001,.001,-.043]];
    loft(head,hair,hairRings,24,.025,'Scalp hair');
    if(p.hairStyle===1||p.hairStyle===3){
      loft(head,hair,[[.193,.073*fw,.056,-.035],[.143,.080*fw,.058,-.043],[.088,.068*fw,.048,-.042],[.071,.044,.03,-.046],[.067,.001,.001,-.041]],20,.026,'Hair at nape');
    }
    if(p.outfit==='work'){
      loft(head,coat,[[.244,.001,.001],[.232,.056,.052],[.217,.088,.083],[.187,.085,.079],[.182,.001,.001]],24,.025,'Fitted fabric cap');
      const bill= sphere(head,coat,0,.186,.091,.079,.008,.067,'Curved cap peak');bill.rotation.x=-.12;
    }
    const arms=[],legs=[],skeletons=[];
    for(const s of [-1,1]){
      const long=gait==='longArms'?(data.isMimic?1.25:1.10):1;
      const l1=.285*long,l2=.255*long,ar=.052*build,fore=.042*build;
      const arm=createLimb(torso,s*(shoulder-.008),.400,-.008,l1,l2,[
        [.065,.001,.001],[.055,ar*.42,ar*.47],[.035,ar*.84,ar*.88],[0,ar*1.05,ar*1.04],[-l1*.22,ar,ar*.94],[-l1*.52,ar*.91,ar*.88],[-l1*.82,ar*.76,ar*.70],
        [-l1,ar*.70,ar*.73],[-l1-l2*.16,fore*1.08,fore],[-l1-l2*.40,fore,fore*.82],[-l1-l2*.72,fore*.72,fore*.65],[-l1-l2,fore*.61,fore*.57],[-l1-l2-.005,.001,.001]
      ],sleeve,(s<0?'Left':'Right')+' sleeve');
      skeletons.push(arm.sk.skeleton);
      loft(arm.tip,seam,[[.008,fore*.62,fore*.58],[-.014,fore*.62,fore*.58],[-.017,.001,.001]],14,0,'Sleeve cuff');
      // Palm, four small fingertips and thumb; proportions match the wrist.
      loft(arm.tip,skin,[[.007,.018,.014],[-.023,.027,.017],[-.058,.034,.014],[-.094,.024,.012],[-.121,.012,.009],[-.124,.001,.001]],16,.008,'Hand palm');
      for(let f=0;f<4;f++){
        const finger=sphere(arm.tip,skin,(f-1.5)*.014,-.094-(f===1||f===2?.010:0),.003,.0075,.028-(f===3?.007:0),.009,'Finger '+(f+1));finger.rotation.x=-.13;
      }
      const thumb=sphere(arm.tip,skin,-s*.028,-.048,.005,.011,.027,.011,'Thumb');thumb.rotation.z=-s*.48;
      arms.push({...arm,s});
      const upperLen=.425,lowerLen=.43,thigh=.073*build,calf=.051*build;
      const leg=createLimb(pelvis,s*.087*build,-hipOffset,0,upperLen,lowerLen,[
        [.055,.001,.001],[.035,thigh*.79,thigh*.92],[-.013,thigh*1.13,thigh*1.14],[-.10,thigh*1.05,thigh*1.08],[-.23,thigh*.89,thigh*.95],[-.36,thigh*.73,thigh*.77],[-upperLen,thigh*.70,thigh*.75],
        [-upperLen-.06,calf*1.18,calf*1.03],[-upperLen-.15,calf*1.05,calf*1.08,-.007],[-upperLen-.26,calf*.81,calf*.81],[-upperLen-.36,calf*.66,calf*.65],[-upperLen-lowerLen+.015,calf*.68,calf*.64],[-upperLen-lowerLen,.001,.001]
      ],trouser,(s<0?'Left':'Right')+' trouser leg');
      skeletons.push(leg.sk.skeleton);
      // Grounded foot silhouette: ankle, instep, heel, rounded toe and sole.
      loft(leg.tip,shoe,[[.054,.001,.001,-.003],[.041,.038,.052,-.005],[.008,.045,.075,.023],[-.031,.048,.112,.054],[-.050,.047,.112,.053],[-.059,.001,.001,.052]],20,.014,'Shaped shoe upper');
      loft(leg.tip,sole,[[-.046,.046,.111,.053],[-.060,.050,.113,.053],[-.073,.047,.110,.053],[-.076,.001,.001,.053]],20,0,'Shoe sole');
      legs.push({...leg,s});
    }
    batchRigid(head);batchRigid(torso);batchRigid(pelvis);
    for(const a of arms)batchRigid(a.tip);
    for(const l of legs)batchRigid(l.tip);
    model.scale.setScalar(data.height||1);
    let phase=p.phase*Math.PI*2,breath=p.phase*7,motion=0,previousThermal=null;
    function thermal(on){
      if(on===previousThermal)return;previousThermal=on;
      const tint=new THREE.Color().setRGB(lerp(.36,1,data.heat??.73),lerp(.68,.48,data.heat??.73),lerp(.92,.21,data.heat??.73));
      mats.forEach(m=>{m.color.setHex(m.userData.baseColor);if(on)m.color.lerp(tint,.78);});
    }
    function uv(on,strength=1){
      const signal=data.uvSignal??(data.isMimic?.82:.12);
      mats.forEach(m=>{if(m.emissive){m.emissive.setHex(m.userData.uvSkin?(signal>.5?0x20dbc7:0x6750ad):0x5146a1);
        m.emissiveIntensity=on?strength*(m.userData.uvSkin?(signal>.5?.18+signal*.88:.08+signal*.22):.055):0;}});
    }
    function solveLeg(l,z,ankleY,pitch,reverse=false){
      // Sagittal two-bone IK keeps the shoe on the floor during the stance.
      let down=pelvis.position.y-hipOffset-ankleY;
      const reach=clamp(Math.hypot(z,down),.08,l.len1+l.len2-.004);
      let flex=Math.acos(clamp((reach*reach-l.len1*l.len1-l.len2*l.len2)/(2*l.len1*l.len2),-1,1));
      if(reverse)flex=-flex;
      const hip=-Math.atan2(z,down)-Math.atan2(l.len2*Math.sin(flex),l.len1+l.len2*Math.cos(flex));
      l.upper.rotation.set(hip,0,0);l.middle.rotation.set(flex,0,0);l.tip.rotation.set(-hip-flex+pitch,0,0);
    }
    function pose(dt,walk=0,seated=false,velocity,cue={}){
      dt=clamp(Number.isFinite(dt)?dt:0,0,.15);
      breath+=dt*1.55;
      const speed=Number.isFinite(velocity)?clamp(velocity/(data.height||1),0,3.1):1.63*walk;
      const cadence=clamp(.93+speed*.33,.95,1.92);
      motion=dt===0?walk:lerp(motion,walk,1-Math.exp(-dt*10));
      if(seated){
        pelvis.position.set(0,.585,0);pelvis.rotation.set(0,0,0);
        torso.rotation.set(.025+Math.sin(breath)*.009,0,p.posture*.5);
        head.rotation.set(-.025,Math.sin(breath*.31+p.phase)*.055,gait==='headTilt'?.16:p.posture);
        legs.forEach(l=>{l.upper.rotation.set(-1.49,0,l.s*.035);l.middle.rotation.set(1.49,0,0);l.tip.rotation.set(0,0,0);});
        arms.forEach(a=>{a.upper.rotation.set(-.60,0,a.s*.14);a.middle.rotation.set(-.60,0,0);a.tip.rotation.set(.05,0,0);});
        return;
      }
      if(motion>.02)phase+=dt*cadence*Math.PI*2;
      const weight=motion,cycle=(phase/(2*Math.PI))%1;
      pelvis.position.set(Math.sin(phase)*.017*weight,.918-.022*weight+.010*Math.cos(phase*2)*weight,0);
      pelvis.rotation.set(0,Math.sin(phase)*.065*weight,0);
      torso.rotation.set(.025*weight+Math.sin(breath)*.008,-Math.sin(phase)*.095*weight,
        p.posture+Math.sin(phase)*(gait==='limp'?.055:.018)*weight);
      head.rotation.set(-torso.rotation.x*.7,Math.sin(breath*.45+p.phase)*.034,
        gait==='headTilt'?.23: -torso.rotation.z*.68);
      for(const l of legs){
        const t=(cycle+(l.s===1?.5:0))%1,stance=.56;
        let stride=clamp(speed*stance/(cadence*2),.12,.34)*weight;
        if(gait==='limp'&&l.s===1)stride*=.60;
        let z=0,lift=0,pitch=0;
        if(t<stance){z=lerp(stride,-stride,t/stance);pitch=.09*Math.sin(t/stance*Math.PI)*weight;}
        else{const swing=(t-stance)/(1-stance);z=lerp(-stride,stride,smooth(swing));lift=Math.sin(swing*Math.PI)*.095*weight;pitch=-.16*Math.sin(swing*Math.PI)*weight;}
        solveLeg(l,z,.076+lift,pitch,gait==='reverseKnee'&&l.s===1&&weight>.12);
      }
      for(const a of arms){
        const swing=Math.sin(phase+(a.s===1?Math.PI:0))*weight;
        a.upper.rotation.set(gait==='stiffArms'?-.04:swing*.29-.045,0,a.s*(gait==='longArms'?.027:.10));
        a.middle.rotation.set(gait==='stiffArms'?-.025:-.15-Math.max(0,-swing)*.25,0,0);
        a.tip.rotation.set(Math.sin(phase)*.05*weight,0,0);
        const strike=clamp(cue.strike||0,0,1);
        if(strike&&a.s===(cue.hand==='Left'?1:-1)){
          a.upper.rotation.x=lerp(a.upper.rotation.x,-1.33,strike);
          a.middle.rotation.x=lerp(a.middle.rotation.x,-.18,strike);
          a.tip.rotation.x=-.12*strike;
        }
      }
      if(Number.isFinite(cue.anomaly)&&data.isMimic)head.rotation.z+=cue.anomaly*.25;
    }
    function dispose(){skeletons.forEach(s=>s.dispose());geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}
    model.userData.actor={data,profile:p,pose,thermal,uv,dispose,rig:{pelvis,torso,head,arms,legs}};
    pose(0,0);return model;
  }

  function buildCamera(THREE,aspect){
    const scene=new THREE.Scene();scene.name='Door inspection set';scene.background=new THREE.Color(0x0b0f11);
    scene.fog=new THREE.FogExp2(0x0b0f11,.048);
    const camera=new THREE.PerspectiveCamera(63,aspect,.07,43);
    camera.position.set(0,1.43,1.22);camera.lookAt(0,1.04,-6.0);
    const baseCameraPosition=camera.position.clone(),baseCameraRotation=camera.quaternion.clone();
    const reducedMotion=!!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    let shakeEnergy=0,shakeValue=0,previousPhase='',previousSpeed=0;
    function impulse(amount=.45){if(!reducedMotion)shakeEnergy=Math.max(shakeEnergy,clamp(amount,0,1));}
    let seed=87129;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    // Original procedural material maps. No downloads or borrowed game art.
    function wornTexture(kind,base,repeatX,repeatY){
      const cn=document.createElement('canvas');cn.width=cn.height=256;const c=cn.getContext('2d');
      c.fillStyle=base;c.fillRect(0,0,256,256);
      for(let i=0;i<6200;i++){
        const x=rnd()*256,y=rnd()*256,w=1+rnd()*4,h=1+rnd()*3;
        c.fillStyle=rnd()>.52?'rgba(211,206,181,.065)':'rgba(14,21,20,.11)';
        c.fillRect(x,y,w,h);
      }
      for(let i=0;i<40;i++){
        const x=rnd()*256,y=rnd()*256,w=8+rnd()*46,h=18+rnd()*65;
        c.fillStyle=kind==='floor'?'rgba(12,20,18,.10)':'rgba(38,47,39,.13)';
        c.beginPath();c.ellipse(x,y,w*.5,h*.5,rnd()*.8,0,Math.PI*2);c.fill();
      }
      c.lineWidth=1;
      if(kind==='floor'||kind==='wall'){
        const step=kind==='floor'?64:128;
        for(let i=0;i<256;i+=step){
          c.strokeStyle='rgba(9,15,16,.40)';c.beginPath();c.moveTo(i,0);c.lineTo(i,256);c.moveTo(0,i);c.lineTo(256,i);c.stroke();
          c.strokeStyle='rgba(170,177,152,.14)';c.beginPath();c.moveTo(i+2,0);c.lineTo(i+2,256);c.moveTo(0,i+2);c.lineTo(256,i+2);c.stroke();
        }
      }
      for(let i=0;i<13;i++){
        let x=rnd()*256,y=rnd()*256;c.strokeStyle='rgba(15,19,17,.26)';c.beginPath();c.moveTo(x,y);
        for(let j=0;j<5;j++){x+=(rnd()-.5)*24;y+=3+rnd()*14;c.lineTo(x,y);}c.stroke();
      }
      if(kind==='wall'||kind==='concrete'){
        for(let i=0;i<35;i++){c.fillStyle='rgba(29,34,29,.115)';c.fillRect(rnd()*256,rnd()*220,1+rnd()*6,15+rnd()*62);}
        c.fillStyle='rgba(29,36,31,.20)';c.fillRect(0,240,256,16);
      }
      const tex=new THREE.CanvasTexture(cn);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(repeatX,repeatY);
      tex.encoding=THREE.sRGBEncoding;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;return tex;
    }
    const floorTex=wornTexture('floor','#444c48',5,6),wallTex=wornTexture('wall','#737970',5,2),
      concreteTex=wornTexture('concrete','#565d55',2,2),trimTex=wornTexture('concrete','#4a5551',2,1);
    const mats={
      concrete:new THREE.MeshStandardMaterial({color:0xa5a9a0,map:concreteTex,roughness:.94}),
      wall:new THREE.MeshStandardMaterial({color:0xa4aaa0,map:wallTex,roughness:.96}),
      tile:new THREE.MeshStandardMaterial({color:0xa4aaa6,map:floorTex,roughness:.64,metalness:.07}),
      metal:new THREE.MeshStandardMaterial({color:0x384541,map:trimTex,roughness:.64,metalness:.30}),
      edge:new THREE.MeshStandardMaterial({color:0x8f805b,roughness:.89}),
      dark:new THREE.MeshStandardMaterial({color:0x1b2322,roughness:.88}),
      rust:new THREE.MeshStandardMaterial({color:0x6d4d3a,roughness:.97}),
      lamp:new THREE.MeshBasicMaterial({color:0xc0d3b7}),
      pane:new THREE.MeshStandardMaterial({color:0x81a08f,roughness:.25,transparent:true,opacity:.075,depthWrite:false}),
      puddle:new THREE.MeshStandardMaterial({color:0x242e2b,metalness:.25,roughness:.16,transparent:true,opacity:.62,depthWrite:false}),
      trash:new THREE.MeshStandardMaterial({color:0x7a7865,roughness:.98}),
    };
    function box(parent,name,w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y,z);parent.add(m);return m;}
    function tube(parent,name,r,length,x,y,z,axis,mat){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,length,8),mat);m.name=name;m.position.set(x,y,z);
      if(axis==='x')m.rotation.z=Math.PI/2;if(axis==='z')m.rotation.x=Math.PI/2;parent.add(m);return m;
    }
    function lighting(parent,col,intensity,distance,x,y,z){const l=new THREE.PointLight(col,intensity,distance,1.55);l.position.set(x,y,z);parent.add(l);return l;}
    function disc(parent,name,x,z,rx,rz,material){
      const m=new THREE.Mesh(new THREE.CircleGeometry(1,17),material);m.name=name;m.rotation.x=-Math.PI/2;m.position.set(x,.008,z);m.scale.set(rx,rz,1);parent.add(m);return m;
    }
    const portal=new THREE.Group();portal.name='Station inspection hall';scene.add(portal);
    box(portal,'Dirty tiled station floor',12,.12,17.2,0,-.06,-8.6,mats.tile);
    box(portal,'Stained ceiling',12,.16,17.2,0,3.9,-8.6,mats.concrete);
    for(const s of [-1,1]){
      box(portal,'Grimy tiled side wall',.2,3.8,17.2,s*6,1.9,-8.6,mats.wall);
      box(portal,'Dark damp side skirting',.23,.49,17.1,s*5.95,.245,-8.6,mats.concrete);
      for(const z of [-3.5,-8.2,-12.5]){
        box(portal,'Stained structural column',.48,3.8,.65,s*4.55,1.9,z,mats.concrete);
        box(portal,'Column damp foot',.58,.23,.78,s*4.55,.115,z,mats.metal);
        box(portal,'Column faded marking',.49,.18,.66,s*4.55,1.2,z,mats.edge);
      }
      box(portal,'Worn waiting bench',.58,.13,2.4,s*3.75,.47,-5.6,mats.metal);
      box(portal,'Bench rust support',.32,.4,.30,s*3.75,.23,-6.45,mats.rust);
      box(portal,'Bench rust support',.32,.4,.30,s*3.75,.23,-4.75,mats.rust);
      // Worn yellow line breaks irregularly instead of forming a pristine runway.
      for(let i=0;i<8;i++)box(portal,'Worn guidance strip',.075,.012,1.34,s*1.05,.012,-1.5-i*1.55,mats.edge);
      box(portal,'Rear wall side',4.15,3.7,.3,s*3.9,1.85,-15.55,mats.wall);
      tube(portal,'Ceiling utility pipe',.075,16.7,s*3.95,3.58,-8.5,'z',mats.rust);
      tube(portal,'Ceiling conduit',.035,16.7,s*3.78,3.45,-8.5,'z',mats.metal);
      for(const z of [-2.5,-6.6,-11.2,-14.4])tube(portal,'Pipe suspension',.023,.30,s*3.95,3.71,z,'y',mats.metal);
      box(portal,'Weathered equipment cabinet',.38,.90,.60,s*5.72,.48,-9.4,mats.metal);
      for(let i=0;i<6;i++){
        const x=s*(2.0+rnd()*3.3),z=-1.8-rnd()*12.7;
        disc(portal,'Damp floor patch',x,z,.17+rnd()*.65,.23+rnd()*.65,mats.puddle);
      }
      for(let i=0;i<10;i++){
        const x=s*(1.72+rnd()*3.7),z=-1.7-rnd()*12;
        const piece=box(portal,'Discarded paper or debris',.10+rnd()*.18,.012+rnd()*.018,.12+rnd()*.23,x,.026,z,i%3?mats.trash:mats.rust);
        piece.rotation.y=rnd()*Math.PI;
      }
    }
    box(portal,'Far portal lintel',3.7,.78,.35,0,3.31,-15.5,mats.concrete);
    // Deep opening rather than a flat black wall: a dark approach beyond the hall.
    box(portal,'Recessed passage floor',3.45,.10,4,0,-.045,-17.25,mats.tile);
    for(const side of [-1,1])box(portal,'Recessed passage wall',.24,3.0,4,side*1.74,1.50,-17.25,mats.dark);
    box(portal,'Passage darkness',3.5,2.95,.05,0,1.47,-19.25,mats.dark);
    lighting(portal,0x7f9d8d,.68,6,0,2.4,-16.5);
    const fixtures=[];
    for(const [i,z] of [-2.0,-6.1,-10.3,-13.7].entries()){
      box(portal,'Aged fluorescent housing',2.2,.12,.31,0,3.73,z,mats.metal);
      const diffuser=mats.lamp.clone();
      box(portal,'Fluorescent tube',2.0,.055,.22,0,3.64,z,diffuser);
      const baseLevel=[1.8,1.3,1.15,.85][i];
      const light=lighting(portal,i===0?0xd6ddc8:0xb8caaf,baseLevel,9,0,3.22,z);
      fixtures.push({light,diffuser,baseLevel,offset:i*1.97,stable:i===0});
    }
    // Stable inspection light preserves visibility even while distant tubes fade.
    const inspectionLight=lighting(portal,0xe0d9bb,1.3,5.7,0,2.43,-.85);
    box(portal,'Scuffed platform edge',12,.016,.17,0,.016,-.24,mats.edge);
    box(portal,'Drain channel',.08,.012,12,1.62,.014,-7.6,mats.dark);
    const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=96;
    const ctx=signCanvas.getContext('2d');const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.minFilter=THREE.LinearFilter;
    function label(number){
      ctx.fillStyle='#273b38';ctx.fillRect(0,0,512,96);ctx.fillStyle='#c6d1bc';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 43px monospace';ctx.fillText('PARADA '+String(number).padStart(2,'0'),256,43);
      for(let i=0;i<140;i++){ctx.fillStyle=i%4?'rgba(18,23,20,.15)':'rgba(187,185,153,.10)';ctx.fillRect(rnd()*512,rnd()*96,1+rnd()*11,1+rnd()*3);}
      signTexture.needsUpdate=true;
    }
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.65,.42),new THREE.MeshBasicMaterial({map:signTexture}));sign.position.set(0,3.15,-15.28);portal.add(sign);
    label(1);
    // Repeating textured service bays slide past the side window at a speed
    // tied to the train. The platform moves through the same tunnel, not a cut.
    const tunnel=new THREE.Group();tunnel.name='Moving service tunnel';scene.add(tunnel);
    const tunnelBays=[],BAY_WIDTH=3.75,BAY_COUNT=13,SPAN=BAY_WIDTH*BAY_COUNT;
    const tunnelWall=new THREE.MeshStandardMaterial({color:0x626d67,map:concreteTex,roughness:.93});
    const tunnelFloor=new THREE.MeshStandardMaterial({color:0x49514e,map:floorTex,roughness:.88});
    const mutedLamp=new THREE.MeshBasicMaterial({color:0x899d94});
    for(let i=0;i<BAY_COUNT;i++){
      const g=new THREE.Group();g.name='Cable and concrete tunnel bay';tunnel.add(g);
      box(g,'Concrete tunnel wall',BAY_WIDTH+.025,3.82,.22,0,1.88,-4.15,tunnelWall);
      box(g,'Trackside service ledge',BAY_WIDTH,.18,1.76,0,.025,-3.2,tunnelFloor);
      box(g,'Dark drain channel',BAY_WIDTH,.05,.26,0,-.01,-2.25,mats.dark);
      box(g,'Vertical seam',.11,3.65,.12,-1.82,1.82,-3.98,mats.metal);
      box(g,'Electrical conduit',BAY_WIDTH,.075,.075,0,2.93,-3.91,mats.rust);
      box(g,'Lower conduit',BAY_WIDTH,.045,.06,0,2.69,-3.90,mats.metal);
      if(i%2===0){
        box(g,'Service light shield',.57,.25,.20,.62,2.55,-3.96,mats.metal);
        box(g,'Passing lamp',.44,.11,.035,.62,2.55,-3.835,mutedLamp);
      }else if(i%3===0){
        box(g,'Maintenance box',.40,.48,.14,.82,1.36,-3.97,mats.rust);
      }
      g.position.x=(i-(BAY_COUNT-1)/2)*BAY_WIDTH;tunnelBays.push(g);
    }
    lighting(tunnel,0x9eb2a8,.87,8,0,2.8,-1.8);
    lighting(tunnel,0x768e93,.46,6,-4,2.1,-1.7);
    // Dark backing prevents a blank void between the moving platform and tunnel.
    const backing=new THREE.Group();scene.add(backing);
    box(backing,'Deep railway retaining wall',65,4.5,.30,0,2.2,-20.5,mats.dark);
    box(backing,'Trackside ground',65,.22,20,0,-.18,-10.5,mats.dark);
    const vestibule=new THREE.Group();scene.add(vestibule);
    box(vestibule,'Train threshold',3.8,.12,2.4,0,-.055,.90,mats.metal);
    box(vestibule,'Interior left jamb',.38,2.48,.22,-1.29,1.24,.03,mats.metal);
    box(vestibule,'Interior right jamb',.38,2.48,.22,1.29,1.24,.03,mats.metal);
    box(vestibule,'Interior header',2.97,.31,.28,0,2.45,.03,mats.metal);
    const leaves=[];
    for(const side of [-1,1]){
      const g=new THREE.Group();g.name='Inspection door '+side;g.position.set(side*.56,0,0);vestibule.add(g);
      box(g,'Transparent inspection panel',1.08,2.20,.035,0,1.10,0,mats.pane);
      box(g,'Door lower panel',1.08,.17,.085,0,.085,0,mats.metal);
      box(g,'Door upper panel',1.08,.15,.085,0,2.19,0,mats.metal);
      box(g,'Door edge',.055,2.2,.08,-side*.53,1.10,0,mats.metal);
      box(g,'Door side frame',.055,2.2,.08,side*.53,1.10,0,mats.metal);
      leaves.push({g,s:side});
    }
    const cabinLight=lighting(vestibule,0xbecfbe,.72,4,0,2.21,.65);
    const ambient=new THREE.AmbientLight(0x91a39a,.30);scene.add(ambient);
    const uvLamp=new THREE.SpotLight(0x7654ff,0,10,Math.PI*.31,.65,1.45);
    uvLamp.name='Ultraviolet inspection beam';uvLamp.position.set(0,2.20,.24);
    uvLamp.target.position.set(0,1.05,-4.5);scene.add(uvLamp,uvLamp.target);
    const uvGlass=new THREE.MeshBasicMaterial({color:0x232039});
    box(vestibule,'UV emitter',.54,.07,.045,0,2.29,-.12,uvGlass);
    const infestationSign=new THREE.Group();portal.add(infestationSign);
    for(const side of [-1,1]){
      box(infestationSign,'Damaged emergency lamp',.16,.20,.12,side*1.82,2.32,-2.8,new THREE.MeshBasicMaterial({color:0xa02f33}));
      box(infestationSign,'Abandoned safety barricade',.13,.78,1.6,side*2.9,.39,-3.85,mats.rust);
    }
    infestationSign.visible=false;
    let stationNumber=-1,doorFraction=0,lightingTime=0,tunnelScroll=0,uvLevel=0,platformOffset=0;
    let flicker=!reducedMotion;
    const lightProfiles=[
      {color:0xb7d5c7,near:.80,far:.58,ambient:.14},
      {color:0xd6c6a0,near:.66,far:.50,ambient:.13},
      {color:0x9fb9d9,near:.75,far:.41,ambient:.12},
      {color:0xb5c9b3,near:.89,far:.61,ambient:.17},
      {color:0xc9b2af,near:.61,far:.46,ambient:.13}
    ];
    let profile=lightProfiles[0];
    const actors=new Map();
    function update(route,dt,thermalOn,renderActors=true){
      const onPlatform=route.stationVisible??route.atStation,uvOn=!!(route.automatic&&thermalOn);
      platformOffset=route.stationOffset||0;
      portal.visible=onPlatform;portal.position.x=platformOffset;tunnel.visible=!route.attack&&(!route.atStation||Math.abs(platformOffset)>.02);
      infestationSign.visible=route.kind==='infested'&&onPlatform;
      const number=route.phase==='travel'?route.target:route.stop;
      if(onPlatform&&number!==stationNumber){
        stationNumber=number;label(number);
        if(route.automatic){profile=lightProfiles[(number*7+Math.floor(number/3))%lightProfiles.length];
          for(const f of fixtures)f.light.color.setHex(profile.color);inspectionLight.color.setHex(profile.color);}
      }
      lightingTime+=dt;
      uvLevel=uvOn?1:0;uvLamp.intensity=uvOn?5.0:0;
      uvGlass.color.setHex(uvOn?0x9678ff:0x232039);
      const tense=!!route.automatic;
      const title=route.phase==='menu';
      ambient.intensity=title?.11:uvOn?.10:tense?profile.ambient:.30;
      cabinLight.intensity=title?.16:uvOn?.16:tense?.44:.72;
      inspectionLight.intensity=title?.46:uvOn?.25:tense?profile.near:1.3;
      if(tense)scene.fog.density=uvOn?.058:.064;
      // Stationary camera has no artificial idle shaking. Rail vibration is
      // speed dependent, and discrete bumps decay smoothly after a physical event.
      if(tense&&!reducedMotion){
        if(previousPhase!==route.phase){
          if(route.phase==='opening')impulse(.24);
          if(route.phase==='departing')impulse(.40);
          if(route.phase==='passing')impulse(.19);
        }
        const speed=Math.max(0,route.speed||0),rolling=clamp(speed/19,0,1);
        const targetFov=63+rolling*7;
        if(Math.abs(camera.fov-targetFov)>.05){camera.fov+=(targetFov-camera.fov)*.08;camera.updateProjectionMatrix();}
        const acceleration=dt>0?Math.min(1,Math.abs(speed-previousSpeed)/dt/16):0;
        shakeEnergy*=Math.exp(-dt*5.4);
        const amount=rolling*.16+acceleration*.06+shakeEnergy;
        shakeValue=amount;
        const t=lightingTime;
        camera.position.copy(baseCameraPosition);
        camera.position.x+=Math.sin(t*39+Math.sin(t*11))*amount*.068;
        camera.position.y+=Math.sin(t*45)*amount*.052;
        camera.position.z+=Math.sin(t*26)*shakeEnergy*.028;
        camera.quaternion.copy(baseCameraRotation);
        camera.rotateZ(Math.sin(t*31)*amount*.034);camera.rotateX(Math.sin(t*24)*amount*.018);
      }else{shakeValue=0;camera.position.copy(baseCameraPosition);camera.quaternion.copy(baseCameraRotation);}
      previousPhase=route.phase;previousSpeed=route.speed||0;
      tunnelScroll+=Math.max(0,route.speed||0)*dt*.95;
      for(const [i,g] of tunnelBays.entries()){
        g.position.x=((i*BAY_WIDTH+tunnelScroll+SPAN*.5)%SPAN+SPAN)%SPAN-SPAN*.5;
        // Only the actual opening passes the window; the adjacent tunnel stays.
        g.visible=!onPlatform||Math.abs(g.position.x-platformOffset)>7.8;
      }
      for(const f of fixtures){
        const t=lightingTime+f.offset;
        // Slow irregular fades (not strobe flashes); nearby inspection stays steady.
        const dip=Math.pow(Math.max(0,Math.sin(t*.81+Math.sin(t*.22))),8);
        const level=!flicker?1:f.stable?(route.automatic?.93+.07*Math.sin(t*.93):1):clamp(.78+.09*Math.sin(t*2.25)+.07*Math.sin(t*1.38)-dip*.52,.24,1);
        const dim=uvOn?.28:route.automatic?(f.stable?profile.near*.72:profile.far)*(route.kind==='infested'?.65:1):1;
        f.light.intensity=f.baseLevel*level*dim;
        f.diffuser.color.setRGB(.75*level,.83*level,.72*level);
      }
      const visuals=route.visualActors?route.visualActors():(route.current&&route.pose()? [{data:route.current,...route.pose()}]:[]);
      const present=new Set(visuals.map(p=>p.data.id));
      for(const [id,actor] of actors)if(!present.has(id)){
        scene.remove(actor);actor.userData.actor.dispose();actors.delete(id);
      }
      for(const p of visuals){
        let actor=actors.get(p.data.id);
        if(!actor){actor=makePassenger(THREE,p.data);actors.set(p.data.id,actor);scene.add(actor);}
        const prev=actor.userData.lastGround;
        const velocity=Number.isFinite(p.velocity)?p.velocity:prev&&dt>0?Math.hypot(p.x-prev.x,p.z-prev.z)/dt:1.63*p.walk;
        actor.userData.lastGround={x:p.x,z:p.z};
        actor.position.set(p.x,.014+(p.y||0),p.z);
        actor.rotation.set(p.pitch||0,p.yaw,p.roll||0,'YXZ');
        if(renderActors&&(!p.frozen||p.greeting||!actor.userData.fixed))actor.userData.actor.pose(p.frozen&&!p.greeting?0:dt,p.walk,!!p.seated,velocity,{distance:p.distance??Math.max(0,-p.z),anomaly:p.anomaly,strike:p.strike,hand:p.hand,reacting:p.reacting});
        actor.userData.fixed=p.frozen&&!p.greeting;actor.userData.actor.thermal(thermalOn&&!route.automatic);
        const uvRange=clamp(1-(Math.hypot(p.x*.65,p.distance??Math.max(0,-p.z))-1.2)/6.4,0,1);
        actor.userData.actor.uv?.(uvOn,uvRange);
      }
      doorFraction=Number.isFinite(route.doorFraction)?route.doorFraction:lerp(doorFraction,route.doorOpen?1:0,Math.min(1,dt*5.8));
      const impactAge=route.phase==='departing'&&route.departureStrike?.hit?route.elapsed-route.departureStrike.hitAt:Infinity;
      const vibration=impactAge>=0&&impactAge<.45?Math.sin(impactAge*74)*.045*Math.exp(-impactAge*8):0;
      leaves.forEach(({g,s})=>{g.position.x=s*(.56+.98*doorFraction);g.position.z=vibration;});

    }
    return {scene,camera,portal,tunnel,leaves,update,getCandidate:()=>actors.values().next().value||null,
      getActorPositions:()=>Array.from(actors.values()).map(a=>({id:a.userData.actor.data.id,position:a.position.toArray(),asset:a.userData.actor.asset||'procedural',modelIndex:a.userData.actor.modelIndex??null})),
      getDoorFraction:()=>doorFraction,setFlicker:value=>{flicker=!!value;},getFlicker:()=>flicker,
      getLightLevels:()=>fixtures.map(f=>f.light.intensity),impulse,getShake:()=>shakeValue,getUV:()=>({on:uvLevel===1,intensity:uvLamp.intensity}),getTravel:()=>({visible:portal.visible,offset:platformOffset,tunnelScroll,infested:infestationSign.visible})};
  }
  const api={Route,UVBattery,advanceInfiltration,threatTier,makeStationPlan,scenarioPassengers,createPassengers,makePursuer,revealStrength,appearanceProfile,makePassenger,buildCamera,PASSENGER_STOP_Z,PASSENGER_ENTRY_Z,OPEN_TIME,CLOSE_TIME,PASSABLE_FRACTION};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ParadaInspection=api;
})(typeof window!=='undefined'?window:globalThis);
