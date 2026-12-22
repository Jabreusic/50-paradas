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
  class Route {
    constructor({maxStops=50,createPassengers=()=>[],createThreat=makePursuer}={}){
      this.maxStops=maxStops;this.createPassengers=createPassengers;this.createThreat=createThreat;
      this.stop=0;this.target=0;this.phase='ready';this.elapsed=0;this.duration=0;
      this.distance=0;this.speed=0;this.totalDistance=0;this.stationElapsed=0;
      this.doorFraction=0;this.closingFrom=0;this.actors=[];
      this.accepted=0;this.left=0;this.events=[];
    }
    get atStation(){return ['opening','open','closing','sealed'].includes(this.phase);}
    get pending(){return this.actors.filter(a=>a.status==='approach'||a.status==='waiting').length;}
    get canClose(){return this.phase==='opening'||this.phase==='open';}
    get canDepart(){return this.phase==='ready'||this.phase==='sealed';}
    get doorOpen(){return this.doorFraction>.015;}
    begin(phase,duration=0){this.phase=phase;this.elapsed=0;this.duration=duration;}
    next(){
      if(!this.canDepart)return false;
      const left=this.actors.filter(a=>(a.status==='approach'||a.status==='waiting')&&!a.data.isMimic).length;
      this.left+=left;this.actors=[];this.doorFraction=0;
      if(this.stop>=this.maxStops){
        this.distance=0;this.speed=0;this.begin('finished');this.events.push({type:'finished',left});return true;
      }
      this.target=this.stop+1;this.totalDistance=138+(this.target*17)%58;
      this.distance=this.totalDistance;this.speed=0;
      this.begin('travel',8.8+(this.target%3)*.65);
      this.events.push({type:'departed',target:this.target,left});return true;
    }
    arrive(){
      this.stop=this.target;this.distance=0;this.speed=0;this.stationElapsed=0;this.doorFraction=0;
      const people=Array.from(this.createPassengers(this.stop)||[]);
      const lanes=[-.43,.66,-.89,.91,0];
      this.actors=people.map((data,i)=>({
        data,startZ:-9.3-i*.95,startX:lanes[i%lanes.length],
        eta:4.6+i*1.18+((this.stop*13+i*7)%11)*.043,
        status:'approach',index:i,enteredAt:null
      }));
      const tail=this.createThreat?.(this.stop);
      if(tail){
        // The follower begins behind the crowd, but difficulty changes its pace.
        const last=this.actors.at(-1)?.eta||6.5;
        const gap=1.25- Math.min(1.9,this.stop*.033)+((this.stop*7)%9)*.09;
        this.actors.push({data:{...tail,isPursuer:true,isMimic:true},startZ:-16.25,startX:.12,
          eta:Math.max(6.7,last+gap),status:'approach',index:people.length,enteredAt:null});
      }
      this.events.push({type:'arrived',stop:this.stop,total:people.length});this.begin('opening',OPEN_TIME);
    }
    close(){
      if(!this.canClose)return false;
      this.closingFrom=this.doorFraction;
      this.begin('closing',Math.max(.30,CLOSE_TIME*this.closingFrom));
      this.events.push({type:'closing'});return true;
    }
    tick(dt,freeSeats=Infinity){
      if(!Number.isFinite(dt)||dt<0)return [];
      let remaining=dt;
      let seats=Number.isFinite(freeSeats)?Math.max(0,Math.floor(freeSeats)):Infinity;
      while(remaining>1e-8){
        const step=Math.min(remaining,.05,this.phase==='travel'?Math.max(1e-8,this.duration-this.elapsed):.05);
        remaining-=step;
        if(this.phase==='travel'){
          this.elapsed+=step;
          const t=clamp(this.elapsed/this.duration,0,1);
          this.distance=this.totalDistance*(1-smooth(t));
          this.speed=(this.totalDistance/this.duration)*6*t*(1-t);
          if(t>=.9999999)this.arrive();
          continue;
        }
        if(!this.atStation)break;
        this.stationElapsed+=step;this.elapsed+=step;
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
          if(actor.status==='entering'&&this.stationElapsed-actor.enteredAt>=1.35){actor.status='aboard';continue;}
          if(actor.status!=='approach'||this.stationElapsed+1e-8<actor.eta)continue;
          if(this.doorFraction>=PASSABLE_FRACTION&&(seats>0||actor.data.isPursuer)){
            actor.status='entering';actor.enteredAt=this.stationElapsed;this.accepted++;
            if(seats>0)seats--;
            this.events.push({type:'accepted',candidate:actor.data});
          }else{
            actor.status='waiting';actor.waitingFrom=this.stationElapsed;
          }
        }
      }
      return this.events.splice(0);
    }
    visualActors(){
      if(!this.atStation)return [];
      return this.actors.filter(a=>a.status!=='aboard').map(a=>{
        let x,z,walk=0,yaw=0;
        if(a.status==='approach'){
          const t=clamp(this.stationElapsed/a.eta,0,1);
          x=lerp(a.startX,a.data.isPursuer?0:(a.index%2===0?-.13:.13),smooth(t));
          z=lerp(a.startZ,-.37,t);
          walk=.96;
        }else if(a.status==='entering'){
          const t=clamp((this.stationElapsed-a.enteredAt)/1.35,0,1);
          x=lerp(a.index%2===0?-.13:.13,1.30,smooth(t));
          z=lerp(-.37,1.65,t);walk=1;yaw=.65*smooth(t);
        }else{
          const t=smooth(clamp((this.stationElapsed-(a.waitingFrom||0))/.8,0,1));
          const targetX=a.data.isPursuer?0:(a.index%2===0?-1:1)*(.48+Math.floor(a.index/2)*.25);
          x=lerp(a.data.isPursuer?0:(a.index%2===0?-.13:.13),targetX,t);
          z=lerp(-.37,a.data.isPursuer?-.60:-.72-Math.floor(a.index/2)*.48,t);
          walk=(1-t)*.48;
        }
        return {data:a.data,x,z,walk,yaw,status:a.status};
      });
    }
  }
  function makePursuer(stop){
    return {id:stop+'-tail',role:'civilian',isPursuer:true,isMimic:true,
      gait:['stiffArms','longArms','headTilt','reverseKnee'][stop%4],
      height:1.14+(stop%4)*.045,heat:.40+(stop%5)*.078,
      coat:0x313b38,skin:0x77766b,hair:0x292b29,hairStyle:1,trousers:0x313638};
  }

  const roleColors={civilian:[0x55676a,0x5b5146,0x424e58,0x75665b,0x626750],electrician:[0x555e6c,0x6d674a],technician:[0x506352,0x585c59],worker:[0x735946,0x646d68]};
  const choose=(arr,r)=>arr[Math.floor(r()*arr.length)];
  function createPassengers(stop,random=Math.random){
    const n=3+Math.floor(random()*3);
    return Array.from({length:n},(_,i)=>{
      const role=choose(['civilian','civilian','civilian','electrician','technician','worker'],random);
      const isMimic=random()<Math.min(.36,.08+stop*.0048);
      // Innocent limps and rigid arms overlap with some mimic behaviour.
      const gait=isMimic?choose(['longArms','stiffArms','headTilt','reverseKnee','normal'],random):
        (random()<.25?choose(['limp','stiffArms','headTilt'],random):'normal');
      return {id:stop+'-'+(i+1),role,isMimic,gait,heat:isMimic?(.30+random()*.51):(.48+random()*.49),
        height:.93+random()*.18,coat:choose(roleColors[role],random),skin:choose([0xbe977b,0x886045,0xd3ad91,0x754c38,0xa97f62],random),
        hair:choose([0x302b29,0x48392c,0x251f20,0x665c50],random),hairStyle:Math.floor(random()*3),
        trousers:choose([0x383a3d,0x444c4b,0x343b44,0x514f46],random)};
    });
  }

  // Procedural, original human-shaped articulated meshes. Candidate appearance
  // and gait are persisted after admission instead of swapping to a monster sprite.
  function makePassenger(THREE,data){
    const model=new THREE.Group();model.name='Passenger '+data.id;
    const mats=[],geos=[];
    function mat(c){const m=new THREE.MeshStandardMaterial({color:c,roughness:.91,metalness:0});m.userData.baseColor=c;mats.push(m);return m;}
    const cloth=mat(data.coat??0x5d6966),pants=mat(data.trousers??0x343b44),skin=mat(data.skin??0xaa8064),hair=mat(data.hair??0x312923),shoe=mat(0x25292a),eye=mat(0x242929),collar=mat(0x363b39);
    function mesh(parent,g,m,x,y,z,name){
      const a=new THREE.Mesh(g,m);geos.push(g);a.position.set(x,y,z);a.name=name||'part';parent.add(a);return a;
    }
    function box(p,m,x,y,z,w,h,d,name){return mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z,name);}
    function sphere(p,m,x,y,z,sx,sy,sz,name){const obj=mesh(p,new THREE.SphereGeometry(1,10,7),m,x,y,z,name);obj.scale.set(sx,sy,sz);return obj;}
    function limb(p,m,x,y,z,r1,r2,h,name){return mesh(p,new THREE.CylinderGeometry(r1,r2,h,9),m,x,y,z,name);}
    const pelvis=new THREE.Group();pelvis.position.y=.91;model.add(pelvis);
    sphere(pelvis,pants,0,-.025,0,.155,.13,.105,'Pelvis');
    const torso=new THREE.Group();torso.position.set(0,.08,0);pelvis.add(torso);
    sphere(torso,cloth,0,.24,0,.187,.255,.120,'Torso');
    box(torso,cloth,0,.05,.015,.29,.13,.20,'Coat waist');
    box(torso,collar,0,.29,.105,.018,.25,.01,'Coat seam');
    limb(torso,skin,0,.49,0,.045,.055,.11,'Neck');
    const head=new THREE.Group();head.position.set(0,.575,0);torso.add(head);
    sphere(head,skin,0,.09,0,.090,.121,.086,'Head');
    sphere(head,skin,0,.077,.078,.022,.034,.023,'Nose');
    for(const s of [-1,1]){
      sphere(head,skin,s*.085,.075,0,.017,.031,.018,'Ear');
      sphere(head,eye,s*.034,.11,.076,.011,.007,.008,'Eye');
    }
    box(head,collar,0,.035,.073,.044,.008,.012,'Mouth');
    sphere(head,hair,0,.153,-.014,.092,.070,.087,'Hair');
    if(data.hairStyle===1)sphere(head,hair,0,.09,-.066,.091,.105,.032,'Hair back');
    if(data.hairStyle===2)box(head,hair,0,.175,.015,.155,.038,.137,'Hairline');
    if(data.role!=='civilian'){
      sphere(head,cloth,0,.18,0,.108,.045,.105,'Work cap');
      box(head,cloth,0,.169,.086,.14,.018,.10,'Cap visor');
    }
    const arms=[],legs=[];
    for(const s of [-1,1]){
      const arm=new THREE.Group();arm.position.set(s*.195,.39,0);torso.add(arm);
      const length=data.gait==='longArms'?.34:.263;
      sphere(arm,cloth,0,-.027,0,.064,.076,.067,'Shoulder');
      limb(arm,cloth,0,-length*.48,0,.063,.047,length,'Upper arm');
      const elbow=new THREE.Group();elbow.position.y=-length;arm.add(elbow);
      limb(elbow,cloth,0,-length*.42,0,.043,.031,length*.88,'Forearm');
      sphere(elbow,skin,0,-length*.98,0,.038,.055,.030,'Hand');
      arms.push({arm,elbow,s});
      const hip=new THREE.Group();hip.position.set(s*.091,-.05,0);pelvis.add(hip);
      limb(hip,pants,0,-.19,0,.075,.055,.39,'Thigh');
      const knee=new THREE.Group();knee.position.y=-.39;hip.add(knee);
      limb(knee,pants,0,-.19,0,.053,.041,.39,'Shin');
      box(knee,shoe,0,-.405,.039,.10,.08,.19,'Shoe');legs.push({hip,knee,s});
    }
    model.scale.setScalar(data.height||1);
    let gaitPhase=0,previousThermal=null;
    function thermal(on){
      if(on===previousThermal)return;previousThermal=on;
      const tint=new THREE.Color().setRGB(lerp(.36,1,data.heat??.73),lerp(.68,.48,data.heat??.73),lerp(.92,.21,data.heat??.73));
      mats.forEach(m=>{m.color.setHex(m.userData.baseColor);if(on)m.color.lerp(tint,.78);});
    }
    function pose(dt,walk=0,seated=false){
      gaitPhase+=dt*(walk?6.7:1.45);
      const phase=gaitPhase;
      const gait=data.gait||'normal';
      if(seated){
        pelvis.position.y=.67;torso.rotation.x=.03;torso.rotation.z=0;head.rotation.set(0,0,gait==='headTilt'?.12:0);
        legs.forEach(l=>{l.hip.rotation.x=-Math.PI/2.2;l.knee.rotation.x=1.42;});
        arms.forEach(a=>{a.arm.rotation.x=-.65;a.arm.rotation.z=a.s*.08;a.elbow.rotation.x=-.48;});
        return;
      }
      pelvis.position.y=.91+(walk?Math.abs(Math.sin(phase))*.025:Math.sin(phase)*.005);
      torso.rotation.x=walk?.035:0;torso.rotation.z=gait==='limp'?Math.sin(phase)*.06*walk:Math.sin(phase)*.013*walk;
      head.rotation.z=gait==='headTilt'?.22:Math.sin(phase*.47)*.018;
      head.rotation.y=gait==='headTilt'?Math.sin(phase*.31)*.11:Math.sin(phase*.25)*.035;
      for(const l of legs){
        let stride=Math.sin(phase+(l.s===1?Math.PI:0))*walk;
        if(gait==='limp'&&l.s===1)stride*=.43;
        l.hip.rotation.x=stride*.40;
        l.knee.rotation.x=walk*(gait==='reverseKnee'&&l.s===1?-.28:Math.max(0,-stride)*.48);
      }
      for(const a of arms){
        const stride=Math.sin(phase+(a.s===1?Math.PI:0))*walk;
        a.arm.rotation.x=gait==='stiffArms'?-.06:stride*-.35;
        a.arm.rotation.z=a.s*(gait==='longArms'?.025:.06);
        a.elbow.rotation.x=gait==='stiffArms'?.02:-.12-Math.max(0,stride)*.13;
      }
    }
    function dispose(){geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}
    model.userData.actor={data,pose,thermal,dispose};
    pose(0,0);return model;
  }

  function buildCamera(THREE,aspect){
    const scene=new THREE.Scene();scene.name='Door inspection set';scene.background=new THREE.Color(0x101517);
    scene.fog=new THREE.FogExp2(0x101517,.043);
    const camera=new THREE.PerspectiveCamera(63,aspect,.07,43);
    camera.position.set(0,1.43,1.22);camera.lookAt(0,1.04,-6.0);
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
      const baseLevel=[2.45,1.45,1.30,.95][i];
      const light=lighting(portal,i===0?0xd6ddc8:0xb8caaf,baseLevel,9,0,3.22,z);
      fixtures.push({light,diffuser,baseLevel,offset:i*1.97,stable:i===0});
    }
    // Stable inspection light preserves visibility even while distant tubes fade.
    lighting(portal,0xe0d9bb,2.0,5.7,0,2.43,-.85);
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
    const tunnel=new THREE.Group();scene.add(tunnel);
    box(tunnel,'Tunnel side through door',14,3.8,.15,0,1.8,-3.25,mats.dark);
    const runningLights=[];
    for(let i=0;i<4;i++)runningLights.push(box(tunnel,'Passing lamp',.42,.18,.04,-5+i*3.5,2.6,-3.13,mats.lamp));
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
    lighting(vestibule,0xbecfbe,.72,4,0,2.21,.65);
    scene.add(new THREE.AmbientLight(0x91a39a,.39));
    let stationNumber=-1,doorFraction=0,lightingTime=0;
    let flicker=!(root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    const actors=new Map();
    function update(route,dt,thermalOn){
      const onPlatform=route.atStation;
      portal.visible=onPlatform;tunnel.visible=!onPlatform;
      lightingTime+=dt;
      if(onPlatform&&route.stop!==stationNumber){stationNumber=route.stop;label(route.stop);}
      for(const f of fixtures){
        const t=lightingTime+f.offset;
        // Slow irregular fades (not strobe flashes); nearby inspection stays steady.
        const dip=Math.pow(Math.max(0,Math.sin(t*.81+Math.sin(t*.22))),8);
        const level=f.stable||!flicker?1:clamp(.84+.09*Math.sin(t*2.25)+.07*Math.sin(t*1.38)-dip*.58,.24,1);
        f.light.intensity=f.baseLevel*level;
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
        actor.position.set(p.x,.014,p.z);actor.rotation.y=p.yaw;actor.userData.actor.pose(dt,p.walk);actor.userData.actor.thermal(thermalOn);
      }
      doorFraction=Number.isFinite(route.doorFraction)?route.doorFraction:lerp(doorFraction,route.doorOpen?1:0,Math.min(1,dt*5.8));
      leaves.forEach(({g,s})=>g.position.x=s*(.56+.98*doorFraction));
      runningLights.forEach(l=>{l.position.x+=route.speed*dt*.32;if(l.position.x>6.5)l.position.x-=14;});
    }
    return {scene,camera,portal,tunnel,leaves,update,getCandidate:()=>actors.values().next().value||null,
      getActorPositions:()=>Array.from(actors.values()).map(a=>({id:a.userData.actor.data.id,position:a.position.toArray()})),
      getDoorFraction:()=>doorFraction,setFlicker:value=>{flicker=!!value;},getFlicker:()=>flicker,
      getLightLevels:()=>fixtures.map(f=>f.light.intensity)};
  }
  const api={Route,createPassengers,makePursuer,makePassenger,buildCamera,PASSENGER_STOP_Z,PASSENGER_ENTRY_Z,OPEN_TIME,CLOSE_TIME,PASSABLE_FRACTION};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ParadaInspection=api;
})(typeof window!=='undefined'?window:globalThis);
