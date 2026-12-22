/* PARADA 50 — stop controller and forward-facing inspection camera. */
(function(root){
  'use strict';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const smooth=t=>t*t*(3-2*t);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const PASSENGER_STOP_Z=-2.15;
  const PASSENGER_ENTRY_Z=-13.1;

  class Route {
    constructor({maxStops=50,createPassengers=()=>[]}={}){
      this.maxStops=maxStops;this.createPassengers=createPassengers;
      this.stop=0;this.target=0;this.phase='ready';this.elapsed=0;this.duration=0;
      this.distance=0;this.speed=0;this.totalDistance=0;this.current=null;this.queue=[];
      this.accepted=0;this.rejected=0;this.left=0;this.events=[];
    }
    get atStation(){return !['ready','travel','finished'].includes(this.phase);}
    get pending(){return this.queue.length+(this.current?1:0);}
    get canDecide(){return this.phase==='inspect'&&!!this.current;}
    get canDepart(){return ['ready','approach','inspect','clear'].includes(this.phase);}
    get doorOpen(){return this.phase==='board';}
    begin(phase,duration=0){this.phase=phase;this.elapsed=0;this.duration=duration;}
    next(){
      if(!this.canDepart)return false;
      const left=this.pending;this.left+=left;this.current=null;this.queue=[];
      if(this.stop>=this.maxStops){
        this.distance=0;this.speed=0;this.begin('finished');this.events.push({type:'finished',left});return true;
      }
      this.target=this.stop+1;
      this.totalDistance=138+(this.target*17)%58;
      this.distance=this.totalDistance;this.speed=0;
      this.begin('travel',8.8+(this.target%3)*.65);
      this.events.push({type:'departed',target:this.target,left});
      return true;
    }
    nextCandidate(){
      this.current=this.queue.shift()||null;
      this.begin(this.current?'approach':'clear',this.current?6.1:0);
      if(this.current)this.events.push({type:'approach',candidate:this.current});
    }
    accept(hasSpace=true){
      if(!this.canDecide||!hasSpace)return false;
      this.begin('board',2.9);return true;
    }
    reject(){
      if(!this.canDecide)return false;
      this.begin('reject',2.7);return true;
    }
    tick(dt){
      if(!Number.isFinite(dt)||dt<0)return [];
      let remaining=dt,guard=0;
      while(remaining>1e-8 && this.duration>0&&guard++<32){
        const step=Math.min(remaining,this.duration-this.elapsed);
        this.elapsed+=step;remaining-=step;
        if(this.phase==='travel'){
          const t=clamp(this.elapsed/this.duration,0,1);
          this.distance=this.totalDistance*(1-smooth(t));
          this.speed=(this.totalDistance/this.duration)*6*t*(1-t);
        }
        if(this.elapsed+1e-8<this.duration)break;
        switch(this.phase){
          case 'travel':
            this.stop=this.target;this.distance=0;this.speed=0;
            this.queue=Array.from(this.createPassengers(this.stop)||[]);
            this.events.push({type:'arrived',stop:this.stop,total:this.queue.length});
            this.nextCandidate();break;
          case 'approach':this.begin('inspect');this.events.push({type:'inspection'});break;
          case 'board':
            this.accepted++;
            this.events.push({type:'accepted',candidate:this.current});
            this.current=null;this.begin('closing',.85);break;
          case 'reject':
            this.rejected++;
            this.events.push({type:'rejected',candidate:this.current});
            this.current=null;this.nextCandidate();break;
          case 'closing':this.nextCandidate();break;
          default: remaining=0;break;
        }
      }
      return this.events.splice(0);
    }
    pose(){
      const t=this.duration?clamp(this.elapsed/this.duration,0,1):0;
      if(this.phase==='approach')return {x:0,z:lerp(PASSENGER_ENTRY_Z,PASSENGER_STOP_Z,t),walk:smooth(clamp(t/.07,0,1))*smooth(clamp((1-t)/.085,0,1)),yaw:0};
      if(this.phase==='inspect')return {x:0,z:PASSENGER_STOP_Z,walk:0,yaw:0};
      if(this.phase==='board'){
        // Pause as door opens; then pass camera gently to the side. No cut to a face.
        const p=clamp((t-.17)/.83,0,1);
        return {x:.92*smooth(clamp(p*1.65,0,1)),z:lerp(PASSENGER_STOP_Z,1.35,p),walk:p>0?1:0,yaw:Math.PI/7*smooth(p)};
      }
      if(this.phase==='reject')return {x:lerp(0,-4.5,smooth(t)),z:lerp(PASSENGER_STOP_Z,-6.0,t),walk:1,yaw:-2.28};
      return null;
    }
  }

  const roleColors={civilian:[0x55676a,0x5b5146,0x424e58,0x75665b,0x626750],electrician:[0x555e6c,0x6d674a],technician:[0x506352,0x585c59],worker:[0x735946,0x646d68]};
  const choose=(arr,r)=>arr[Math.floor(r()*arr.length)];
  function createPassengers(stop,random=Math.random){
    const n=2+Math.floor(random()*3);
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
    const scene=new THREE.Scene();scene.name='Door inspection set';scene.background=new THREE.Color(0x111b1e);
    scene.fog=new THREE.FogExp2(0x111b1e,.035);
    const camera=new THREE.PerspectiveCamera(60,aspect,.07,43);
    camera.position.set(0,1.43,1.22);camera.lookAt(0,1.00,-6.4);
    const mats={
      concrete:new THREE.MeshStandardMaterial({color:0x555d58,roughness:.97}),
      wall:new THREE.MeshStandardMaterial({color:0x77807a,roughness:.92}),
      tile:new THREE.MeshStandardMaterial({color:0x363f3d,roughness:.9}),
      metal:new THREE.MeshStandardMaterial({color:0x344546,roughness:.64,metalness:.42}),
      edge:new THREE.MeshStandardMaterial({color:0xa39771,roughness:.86}),
      dark:new THREE.MeshStandardMaterial({color:0x192123,roughness:.88}),
      lamp:new THREE.MeshBasicMaterial({color:0xcadbc8}),
      pane:new THREE.MeshStandardMaterial({color:0x80a69a,roughness:.2,transparent:true,opacity:.065,depthWrite:false}),
    };
    function box(parent,name,w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y,z);parent.add(m);return m;}
    function lighting(parent,col,intensity,distance,x,y,z){const l=new THREE.PointLight(col,intensity,distance,1.5);l.position.set(x,y,z);parent.add(l);return l;}
    const portal=new THREE.Group();portal.name='Station inspection hall';scene.add(portal);
    box(portal,'Open station floor',12,.12,15,0,-.06,-7.55,mats.tile);
    box(portal,'Station ceiling',12,.16,15,0,3.9,-7.5,mats.concrete);
    for(const s of [-1,1]){
      box(portal,'Side wall',.2,3.8,15,s*6,1.9,-7.5,mats.wall);
      box(portal,'Side base',.23,.4,15,s*5.95,.2,-7.5,mats.concrete);
      for(const z of [-3.5,-8.2,-12.5]){
        box(portal,'Structural column',.46,3.8,.65,s*4.55,1.9,z,mats.concrete);
        box(portal,'Column foot',.54,.2,.76,s*4.55,.1,z,mats.metal);
      }
      // Benches tucked out of the approaching lane, facing the open station.
      box(portal,'Waiting bench',.56,.12,2.4,s*3.75,.47,-5.6,mats.metal);
      box(portal,'Bench support',.32,.4,.30,s*3.75,.23,-6.45,mats.concrete);
      box(portal,'Bench support',.32,.4,.30,s*3.75,.23,-4.75,mats.concrete);
      box(portal,'Guidance strip',.07,.012,11.5,s*1.05,.011,-7.1,mats.edge);
      box(portal,'Rear wall side',4.15,3.7,.3,s*3.9,1.85,-14.90,mats.wall);
    }
    box(portal,'Portal lintel',3.7,.78,.35,0,3.31,-14.88,mats.concrete);
    box(portal,'Far passage',3.5,2.95,.05,0,1.47,-15.1,mats.dark);
    for(const z of [-2.3,-6.7,-10.9]){
      box(portal,'Fluorescent housing',2.2,.12,.31,0,3.73,z,mats.metal);
      box(portal,'Fluorescent diffuser',2.0,.055,.22,0,3.64,z,mats.lamp);
      lighting(portal,0xd9e6d3,2.4,10,0,3.29,z);
    }
    lighting(portal,0xc4d9c9,1.45,5,0,2.52,-1.0);
    box(portal,'Inspection line',2.1,.016,.10,0,.012,PASSENGER_STOP_Z,mats.edge);
    box(portal,'Platform edge',12,.016,.17,0,.015,-.24,mats.edge);
    const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=96;
    const ctx=signCanvas.getContext('2d');const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.minFilter=THREE.LinearFilter;
    function label(number){
      ctx.fillStyle='#273b38';ctx.fillRect(0,0,512,96);ctx.fillStyle='#d6e2d2';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 46px monospace';ctx.fillText('PARADA '+String(number).padStart(2,'0'),256,48);
      signTexture.needsUpdate=true;
    }
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.65,.42),new THREE.MeshBasicMaterial({map:signTexture}));sign.position.set(0,3.15,-14.6);portal.add(sign);
    label(1);
    const tunnel=new THREE.Group();scene.add(tunnel);
    box(tunnel,'Tunnel side through door',14,3.8,.15,0,1.8,-3.25,mats.dark);
    const runningLights=[];
    for(let i=0;i<4;i++)runningLights.push(box(tunnel,'Passing lamp',.42,.18,.04,-5+i*3.5,2.6,-3.13,mats.lamp));
    // Inside of the train: framed transparent sliding leaves, low sill and floor.
    const vestibule=new THREE.Group();scene.add(vestibule);
    box(vestibule,'Train threshold',3.8,.12,2.4,0,-.055,.90,mats.metal);
    box(vestibule,'Interior left jamb',.38,2.48,.22,-1.29,1.24,.03,mats.metal);
    box(vestibule,'Interior right jamb',.38,2.48,.22,1.29,1.24,.03,mats.metal);
    box(vestibule,'Interior header',2.97,.31,.28,0,2.45,.03,mats.metal);
    const leaves=[];
    for(const s of [-1,1]){
      const g=new THREE.Group();g.name='Inspection door '+s;g.position.set(s*.56,0,0);vestibule.add(g);
      box(g,'Transparent inspection panel',1.08,2.20,.035,0,1.10,0,mats.pane);
      box(g,'Door lower panel',1.08,.17,.085,0,.085,0,mats.metal);
      box(g,'Door upper panel',1.08,.15,.085,0,2.19,0,mats.metal);
      box(g,'Door edge',.055,2.2,.08,-s*.53,1.10,0,mats.metal);
      box(g,'Door side frame',.055,2.2,.08,s*.53,1.10,0,mats.metal);
      leaves.push({g,s});
    }
    lighting(vestibule,0xbecfbe,.72,4,0,2.21,.65);
    scene.add(new THREE.AmbientLight(0x9facaa,.64));
    let candidate=null,candidateId=null,stationNumber=-1,doorFraction=0;
    function setCandidate(data){
      if(candidate){scene.remove(candidate);candidate.userData.actor.dispose();candidate=null;}
      candidateId=data?.id??null;
      if(data){candidate=makePassenger(THREE,data);scene.add(candidate);}
    }
    function update(route,dt,thermalOn){
      const onPlatform=route.atStation;
      portal.visible=onPlatform;tunnel.visible=!onPlatform;
      if(onPlatform&&route.stop!==stationNumber){stationNumber=route.stop;label(route.stop);}
      if(route.current?.id!==candidateId && (route.current||candidate))setCandidate(route.current);
      if(candidate){const p=route.pose();candidate.visible=!!p;
        if(p){candidate.position.set(p.x,.014,p.z);candidate.rotation.y=p.yaw;candidate.userData.actor.pose(dt,p.walk);candidate.userData.actor.thermal(thermalOn);}
      }
      doorFraction=lerp(doorFraction,route.doorOpen?1:0,Math.min(1,dt*5.8));
      leaves.forEach(({g,s})=>g.position.x=s*(.56+.98*doorFraction));
      runningLights.forEach((l,i)=>{l.position.x+=route.speed*dt*.32;if(l.position.x>6.5)l.position.x-=14;});
    }
    return {scene,camera,portal,tunnel,leaves,update,getCandidate:()=>candidate,getDoorFraction:()=>doorFraction};
  }
  const api={Route,createPassengers,makePassenger,buildCamera,PASSENGER_STOP_Z,PASSENGER_ENTRY_Z};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ParadaInspection=api;
})(typeof window!=='undefined'?window:globalThis);
