/* PARADA 50 — original procedural train interiors. Three.js r128+. */
(function (root) {
  'use strict';

  function build(THREE, opts) {
    const { scene, cctvTarget, doorTarget, wagonLabelTextures } = opts;
    const TAU = Math.PI * 2;
    const cabinGroup = new THREE.Group();
    cabinGroup.name = 'Driver cab';
    scene.add(cabinGroup);
    const cctvWagonGroup = new THREE.Group();
    cctvWagonGroup.name = 'CCTV carriage set';
    cctvWagonGroup.position.set(1000, 0, 0);
    scene.add(cctvWagonGroup);

    function surfaceTexture(base, type) {
      const cn = document.createElement('canvas');
      cn.width = cn.height = 128;
      const ctx = cn.getContext('2d');
      ctx.fillStyle = base; ctx.fillRect(0, 0, 128, 128);
      // Deterministic wear: no random changes during play.
      let seed = 412;
      const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let n = 0; n < 2900; n++) {
        const x = rand() * 128, y = rand() * 128;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.055)';
        ctx.fillRect(x, y, 1 + rand() * 3, 1);
      }
      if (type === 'rubber') {
        ctx.fillStyle = 'rgba(0,0,0,.13)';
        for (let y = 2; y < 128; y += 8) for (let x = 2; x < 128; x += 8) {
          ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill();
        }
      } else if (type === 'metal') {
        ctx.fillStyle = 'rgba(255,255,255,.045)';
        for (let y = 0; y < 128; y += 3) ctx.fillRect(0, y, 128, 1);
      } else if (type === 'fabric') {
        ctx.fillStyle = 'rgba(255,255,255,.06)';
        for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1, 128);
        for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
      }
      const tex = new THREE.CanvasTexture(cn);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
      return tex;
    }
    function mat(color, roughness = .75, metalness = .08, map = null) {
      return new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
    }
    const wall = mat(0xffffff, .76, .12, surfaceTexture('#657470', 'metal'));
    const rim = mat(0x404b4c, .5, .48);
    const steel = mat(0x98a8a7, .44, .65);
    const dark = mat(0x20292c, .77, .18);
    const black = mat(0x0f1619, .93, .01);
    const cabDash = mat(0x374345, .68, .14);
    const rubber = mat(0xffffff, .96, .01, surfaceTexture('#293130', 'rubber'));
    const panelMat = mat(0xffffff, .8, .06, surfaceTexture('#a49f89', 'metal'));
    const lowerMat = mat(0x425b57, .8, .1);
    const trim = mat(0x8b806b, .65, .25);
    const seatMat = mat(0xffffff, .94, .02, surfaceTexture('#5d3c3b', 'fabric'));
    const driverSeatMat = mat(0x332f2b, .96);
    const glass = new THREE.MeshStandardMaterial({ color: 0x6f918a, transparent: true, opacity: .08, roughness: .18, metalness: .05, depthWrite: false });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xd8e7d3 });
    const amber = new THREE.MeshBasicMaterial({ color: 0xe6ac5d });
    const green = new THREE.MeshBasicMaterial({ color: 0x99d5a6 });
    const red = new THREE.MeshBasicMaterial({ color: 0xd54240 });
    const geometryCache = new Map();
    function box(parent, name, sx, sy, sz, x, y, z, material) {
      const key = [sx, sy, sz].join('/');
      let geo = geometryCache.get(key);
      if (!geo) { geo = new THREE.BoxGeometry(sx, sy, sz); geometryCache.set(key, geo); }
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = name; mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    }
    function cyl(parent, name, r, length, x, y, z, material, axis = 'y') {
      const key='cylinder/'+r+'/'+length;
      let geo=geometryCache.get(key);
      if(!geo){geo=new THREE.CylinderGeometry(r,r,length,12);geometryCache.set(key,geo);}
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = name; mesh.position.set(x, y, z);
      if (axis === 'x') mesh.rotation.z = Math.PI / 2;
      if (axis === 'z') mesh.rotation.x = Math.PI / 2;
      parent.add(mesh); return mesh;
    }
    function torus(parent, name, radius, tube, x, y, z, material) {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 12), material);
      mesh.name = name; mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    }
    function textTexture(lines, bg = '#202829', fg = '#e3ddc7', w = 320, h = 96) {
      const cn = document.createElement('canvas'); cn.width = w; cn.height = h;
      const ctx = cn.getContext('2d');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = fg; ctx.globalAlpha = .25; ctx.strokeRect(4, 4, w - 8, h - 8); ctx.globalAlpha = 1;
      const a = typeof lines === 'string' ? [lines] : lines;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fg;
      a.forEach((line, i) => {
        const size = Math.max(12, Math.min(h / (a.length + .45) * .72, (w - 20) / Math.max(1, line.length) * 1.65));
        ctx.font = 'bold ' + size + 'px monospace';
        ctx.fillText(line, w / 2, (i + .5) * h / a.length, w - 18);
      });
      const t = new THREE.CanvasTexture(cn); t.minFilter = THREE.LinearFilter;
      return t;
    }
    function sign(parent, name, lines, width, height, x, y, z, yaw = 0, pitch = 0, bg, fg) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({map:textTexture(lines, bg, fg), side: THREE.FrontSide}));
      mesh.name = name; mesh.position.set(x, y, z); mesh.rotation.set(pitch, yaw, 0);
      parent.add(mesh); return mesh;
    }
    function light(parent, color, intensity, range, x,y,z) {
      const l = new THREE.PointLight(color, intensity, range, 1.8);
      l.position.set(x,y,z); parent.add(l); return l;
    }

    // Cab envelope. The window covers the front width and the right-side view
    // remains open to the real platform, without floor/wall/console occlusion.
    box(cabinGroup,'Cab floor',2.72,.11,2.64,0,.105,.01,rubber);
    box(cabinGroup,'Cab ceiling',2.72,.14,2.64,0,2.31,.01,wall);
    box(cabinGroup,'Front sill',2.64,1.02,.14,0,.61,-1.22,wall);
    box(cabinGroup,'Front header',2.64,.21,.14,0,2.10,-1.22,wall);
    for (const x of [-1.25,0,1.25]) box(cabinGroup,'Windshield pillar',x === 0 ? .065 : .13,1.23,.17,x,1.58,-1.22,rim);
    for (const x of [-.63,.63]) box(cabinGroup,'Windshield',1.16,.98,.012,x,1.57,-1.205,glass);
    for (const s of [-1,1]) {
      const x = s*1.34;
      box(cabinGroup,'Side lower panel',.11,1.02,2.64,x,.61,.01,wall);
      box(cabinGroup,'Side header',.12,.22,2.64,x,2.105,.01,wall);
      for (const z of [-1.19,.24,1.23]) box(cabinGroup,'Side window pillar',.16,1.09,.12,x,1.57,z,rim);
      for (const z of [-.47,.74]) box(cabinGroup,'Side glass',.012,.88,z < 0 ? 1.28 : .84,x,1.58,z,glass);
      box(cabinGroup,'Side window sill',.18,.055,2.53,x-s*.025,1.12,.01,rim);
      box(cabinGroup,'Side upper trim',.17,.05,2.5,x-s*.025,2.02,.01,rim);
      // Beneath the windows: maintenance panels with actual seam and screws.
      for (const z of [-.53,.64]) {
        box(cabinGroup,'Cab equipment hatch',.035,.48,.65,x-s*.067,.55,z,cabDash);
        for(const dz of [-.28,.28]) cyl(cabinGroup,'Panel fastener',.014,.02,x-s*.092,.72,z+dz,steel,'x');
      }
    }
    // Rear bulkhead is made of jambs rather than a box painted as a door.
    for(const s of [-1,1]) box(cabinGroup,'Rear jamb',.77,2.16,.13,s*.96,1.18,1.24,wall);
    box(cabinGroup,'Rear lintel',1.11,.27,.15,0,2.12,1.24,wall);
    box(cabinGroup,'Cab access door',1.03,1.93,.07,0,1.10,1.20,dark);
    box(cabinGroup,'Door viewing recess',.52,.32,.025,0,1.67,1.154,black);
    box(cabinGroup,'Door glass',.49,.29,.016,0,1.67,1.138,glass);
    box(cabinGroup,'Door grip',.07,.26,.075,.37,1.04,1.12,steel);
    sign(cabinGroup,'Cab access placard',['CABINA','ACCESO RESTRINGIDO'],.58,.16,0,1.36,1.153,Math.PI);
    // Driver's chair is behind the fixed first-person eye, never in its sightline.
    cyl(cabinGroup,'Chair pedestal',.14,.30,0,.30,.77,rim);
    box(cabinGroup,'Chair cushion',.52,.12,.53,0,.54,.78,driverSeatMat);
    box(cabinGroup,'Chair back',.53,.78,.12,0,.98,1.04,driverSeatMat);
    for (const s of [-1,1]) box(cabinGroup,'Armrest',.09,.10,.40,s*.31,.80,.75,dark);
    box(cabinGroup,'Cabinet base',.32,.67,.64,-1.11,.49,.72,dark);
    box(cabinGroup,'Cabinet top',.35,.04,.67,-1.11,.85,.72,rim);
    // Desk: work surface, angled instrument fascia, seams and equipment housings.
    box(cabinGroup,'Console base',2.55,.62,.64,0,.61,-.78,dark);
    box(cabinGroup,'Console desk',2.61,.12,.78,0,.957,-.64,cabDash);
    box(cabinGroup,'Console edge',2.62,.055,.04,0,.98,-.23,rim);
    for (const x of [-.89,.0,.89]) box(cabinGroup,'Console cabinet panel',.73,.36,.035,x,.63,-.44,wall);
    for (let x=-1.09;x<1.11;x+=.24) box(cabinGroup,'Vent',.16,.016,.075,x,.96,-.30,black);
    const fascia = new THREE.Group(); fascia.name = 'Instrument fascia'; fascia.position.set(-.38,1.12,-.95); fascia.rotation.x = -.30; cabinGroup.add(fascia);
    box(fascia,'Instrument fascia housing',1.38,.30,.15,0,0,0,dark);
    box(fascia,'Instrument face',1.34,.265,.014,0,0,.082,rim);
    // Accurate analog dial (0–140 km/h). The caller rotates the needle.
    const gaugeCanvas = document.createElement('canvas'); gaugeCanvas.width=gaugeCanvas.height=256;
    const gc=gaugeCanvas.getContext('2d'); gc.fillStyle='#121b1b';gc.fillRect(0,0,256,256);
    gc.strokeStyle='#526464';gc.lineWidth=5;gc.beginPath();gc.arc(128,128,117,0,TAU);gc.stroke();
    for(let i=0;i<=14;i++){
      const angle=(120 + (i/14)*300)*Math.PI/180;
      const inner=i%2===0?87:100;
      gc.strokeStyle=i>11?'#c58466':'#d9e1ce';gc.lineWidth=i%2===0?3:1.5;
      gc.beginPath();gc.moveTo(128+Math.cos(angle)*inner,128+Math.sin(angle)*inner);
      gc.lineTo(128+Math.cos(angle)*111,128+Math.sin(angle)*111);gc.stroke();
      if(i%2===0){gc.fillStyle='#d9e1ce';gc.font='15px monospace';gc.textAlign='center';gc.textBaseline='middle';
        gc.fillText(i*10,128+Math.cos(angle)*72,128+Math.sin(angle)*72);}
    }
    gc.fillStyle='#a1af9b';gc.font='bold 15px monospace';gc.textAlign='center';gc.fillText('km/h',128,195);
    const gaugeTex=new THREE.CanvasTexture(gaugeCanvas);
    const gaugeWell = cyl(fascia,'Speedometer bezel',.138,.04,-.48,0,.10,black,'z');
    const gaugeFace=new THREE.Mesh(new THREE.CircleGeometry(.124,32),new THREE.MeshBasicMaterial({map:gaugeTex}));
    gaugeFace.position.set(-.48,0,.126);fascia.add(gaugeFace);
    const needlePivot=new THREE.Group();needlePivot.position.set(-.48,0,.132);fascia.add(needlePivot);
    box(needlePivot,'Pointer',.012,.102,.008,0,.046,0,red);
    cyl(fascia,'Needle hub',.014,.016,-.48,0,.143,dark,'z');
    // Live dashboard (not a decoration standing in for a mechanic).
    const dashboardCanvas=document.createElement('canvas');dashboardCanvas.width=512;dashboardCanvas.height=192;
    const dashboardCtx=dashboardCanvas.getContext('2d');
    const dashboardTex=new THREE.CanvasTexture(dashboardCanvas);
    dashboardTex.minFilter=THREE.LinearFilter;
    box(fascia,'LCD bezel',.61,.25,.05,.19,0,.105,black);
    const dashboardMesh=new THREE.Mesh(new THREE.PlaneGeometry(.565,.205),new THREE.MeshBasicMaterial({map:dashboardTex}));
    dashboardMesh.position.set(.19,0,.133);fascia.add(dashboardMesh);
    let lastDashboardKey='';
    function updateDashboard(data){
      const key=[data.speed,data.distance,data.battery,data.doors,data.stop].join('|');
      if(key===lastDashboardKey)return;lastDashboardKey=key;
      const ctx=dashboardCtx;
      ctx.fillStyle='#102320';ctx.fillRect(0,0,512,192);
      ctx.strokeStyle='#46645a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(256,12);ctx.lineTo(256,180);ctx.stroke();
      ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle='#89b49b';ctx.font='bold 20px monospace';
      ctx.fillText('VELOCIDAD',16,15);ctx.fillText('ANDÉN',273,15);
      ctx.font='bold 56px monospace';ctx.fillStyle='#cef2c8';ctx.fillText(String(data.speed).padStart(3,'0'),16,39);
      ctx.font='bold 38px monospace';ctx.fillText(data.distance+' m',273,42);
      ctx.fillStyle=data.doors?'#e6ac5d':'#91bda0';ctx.font='bold 19px monospace';
      ctx.fillText(data.doors?'PUERTAS ABIERTAS':'PUERTAS CERRADAS',16,113);
      ctx.fillText('PARADA '+data.stop.toString().padStart(2,'0'),273,113);
      ctx.fillStyle='#a7c7ae';ctx.fillText('TÉRMICA '+data.battery+'%',16,153);
      dashboardTex.needsUpdate=true;
    }
    const interactiveObjects=[];
    const throttleBase=box(cabinGroup,'Traction controller base',.26,.06,.38,-.90,1.04,-.53,black);
    box(cabinGroup,'Traction slot',.065,.018,.28,-.9,1.08,-.53,rim);
    const throttleLever=new THREE.Group();throttleLever.position.set(-.9,1.08,-.52);cabinGroup.add(throttleLever);
    box(throttleLever,'Controller lever',.033,.19,.033,0,.093,0,steel);
    box(throttleLever,'Controller grip',.12,.055,.075,0,.19,0,driverSeatMat);
    sign(cabinGroup,'Traction label',['TRACCIÓN','W / S'],.24,.09,-.90,1.015,-.25,0,-Math.PI/2);
    function button(name, action, col, x, label){
      box(cabinGroup,name+' mount',.21,.045,.20,x,1.04,-.68,black);
      const b=cyl(cabinGroup,name,.075,.055,x,1.09,-.68,mat(col,.5,.12));
      b.userData.action=action;interactiveObjects.push(b);
      sign(cabinGroup,name+' label',label,.22,.085,x,1.025,-.48,0,-Math.PI/2);
      return b;
    }
    const doorBtn=button('Door switch','doors',0x4c927c,-.25,['PUERTAS','E']);
    const thermalBtn=button('Thermal switch','thermal',0x629bac,.02,['TÉRMICA','T']);
    // Safety cover is an open mechanical rim, does not intercept the clickable switch.
    const hazardFrame=box(cabinGroup,'Uncouple safety surround',.30,.042,.26,.39,1.04,-.68,trim);
    for (const s of [-1,1]) box(cabinGroup,'Guard rail',.035,.14,.26,.39+s*.14,1.11,-.68,trim);
    const uncoupleBtn=box(cabinGroup,'Uncouple switch',.13,.095,.13,.39,1.09,-.68,mat(0xb5423b,.62,.05));
    uncoupleBtn.userData.action='uncouple';interactiveObjects.push(uncoupleBtn);
    sign(cabinGroup,'Uncouple legend',['DESACOPLE','X'],.27,.09,.39,1.023,-.46,0,-Math.PI/2,'#3b291f','#efd39a');
    const wagonLeds=[];
    for(let i=0;i<4;i++){
      const x=-.27+i*.15;
      box(cabinGroup,'Status indicator housing',.12,.035,.1,x,1.02,-.34,black);
      const led=box(cabinGroup,'Wagon '+(i+1)+' lamp',.065,.025,.045,x,1.05,-.34,green.clone());wagonLeds.push(led);
      sign(cabinGroup,'Wagon label '+(i+1),'0'+(i+1),.10,.05,x,1.015,-.25,0,-Math.PI/2);
    }
    // CCTV stack: screen, physical bezel, visual channel label and a shelf.
    const monitor = new THREE.Group();monitor.name='CCTV monitor assembly';monitor.position.set(.86,1.57,-.78);monitor.rotation.y=-.30;cabinGroup.add(monitor);
    box(monitor,'CRT housing',.86,.59,.31,0,0,0,dark);
    box(monitor,'CRT front bezel',.81,.55,.05,0,0,.17,black);
    const monitorScreen=new THREE.Mesh(new THREE.PlaneGeometry(.73,.43),new THREE.MeshBasicMaterial({map:cctvTarget.texture}));
    monitorScreen.position.set(0,.025,.199);monitor.add(monitorScreen);monitorScreen.name='Live CCTV';monitorScreen.userData.action='focusWagonCam';interactiveObjects.push(monitorScreen);
    sign(monitor,'CCTV controls','VAGONES  ·  V C B',.58,.063,-.06,-.243,.199);
    box(monitor,'CCTV power LED',.04,.027,.012,.34,-.24,.201,green);
    box(cabinGroup,'Monitor pedestal',.25,.24,.24,.86,1.16,-.76,rim);
    box(cabinGroup,'Monitor shelf',.83,.055,.40,.85,1.285,-.78,dark);
    // The second physical monitor is a dedicated camera through the boarding
    // door. Both feeds remain independent; clicking either opens that feed.
    if(doorTarget){
      const inspectionMonitor=new THREE.Group();inspectionMonitor.name='Door camera monitor';
      inspectionMonitor.position.set(-.86,1.57,-.78);inspectionMonitor.rotation.y=.30;cabinGroup.add(inspectionMonitor);
      box(inspectionMonitor,'Door CRT housing',.86,.59,.31,0,0,0,dark);
      box(inspectionMonitor,'Door CRT bezel',.81,.55,.05,0,0,.17,black);
      const screen=new THREE.Mesh(new THREE.PlaneGeometry(.73,.43),new THREE.MeshBasicMaterial({map:doorTarget.texture}));
      screen.position.set(0,.025,.199);screen.name='Live door CCTV';screen.userData.action='focusDoorCam';inspectionMonitor.add(screen);interactiveObjects.push(screen);
      sign(inspectionMonitor,'Door monitor label','PUERTA  ·  D',.58,.063,-.06,-.243,.199);
      box(inspectionMonitor,'Door monitor LED',.04,.027,.012,.34,-.24,.201,green);
      box(cabinGroup,'Door monitor pedestal',.23,.24,.24,-.86,1.16,-.76,rim);
    }
    const nextSwitch=box(cabinGroup,'Automatic departure button',.20,.07,.15,.76,1.075,-.39,mat(0x638f75,.48,.05));
    nextSwitch.userData.action='nextStop';interactiveObjects.push(nextSwitch);
    sign(cabinGroup,'Departure legend',['SIG. PARADA','N'],.27,.085,.76,1.023,-.265,0,-Math.PI/2);
    // Overhead electrical panels, switches, radio and low-glare cab lighting.
    box(cabinGroup,'Overhead equipment',1.4,.19,.34,-.35,2.105,-.94,dark);
    sign(cabinGroup,'Electrical legend','CUADRO ELÉCTRICO',.78,.09,-.56,2.09,-.758);
    for(let i=0;i<5;i++){
      box(cabinGroup,'Breaker switch',.052,.075,.035,.02+i*.11,2.087,-.75,rim);
      box(cabinGroup,'Breaker lamp',.025,.022,.015,.02+i*.11,2.145,-.75,green);
    }
    box(cabinGroup,'Cab lamp housing',.18,.055,.73,-.69,2.22,.30,rim);
    box(cabinGroup,'Cab lamp diffuser',.14,.025,.69,-.69,2.183,.30,new THREE.MeshBasicMaterial({color:0xd4b382}));
    box(cabinGroup,'Radio body',.35,.19,.24,-1.02,1.18,-.88,black);
    for(let i=0;i<5;i++)box(cabinGroup,'Radio speaker grille',.19,.012,.009,-1.05,1.14+i*.026,-.751,rim);
    cyl(cabinGroup,'Radio volume',.035,.035,-.89,1.18,-.736,steel,'z');
    // Wiper mounted along windshield. Original game still animates this pivot.
    const wiperPivot=new THREE.Group();wiperPivot.position.set(-.62,1.10,-1.175);cabinGroup.add(wiperPivot);
    box(wiperPivot,'Wiper arm',.025,.62,.016,0,.31,0,black);
    box(wiperPivot,'Wiper blade',.32,.025,.02,.11,.60,0,black);
    const alarmBeaconMesh=cyl(cabinGroup,'Cab status lamp',.055,.075,-1.04,2.11,-.53,red.clone());
    const alarmLight=light(cabinGroup,0xcd5844,0,2.1,-1.04,2.03,-.49);
    const cabinLight=light(cabinGroup,0xf5d5aa,.80,4.6,-.65,2.03,.18);
    const cabinFill=light(cabinGroup,0xa6bdaf,.50,4.1,.65,1.8,.65);

    // Passenger carriage. Clear 1.6m aisle, actual paired sliding doors at each
    // end of a central six-seat section. The far and near bulkheads both exist.
    box(cctvWagonGroup,'Carriage floor',3.22,.10,11.08,0,-.02,0,rubber);
    box(cctvWagonGroup,'Carriage ceiling',3.22,.12,11.08,0,2.67,0,panelMat);
    const seatPositions=[-2.10,0,2.10]; // each side, one visual seat / game passenger
    const doorLeaves=[];
    const wagonWindowLights=[];
    const hangingStraps=[];
    for (const s of [-1,1]){
      const x=s*1.61;
      box(cctvWagonGroup,'Carriage upper side',.13,.40,11,x,2.43,0,panelMat);
      box(cctvWagonGroup,'Central side window base',.14,1.00,6.27,x,.50,0,lowerMat);
      for(const z of [-3.12,3.12])box(cctvWagonGroup,'Door/window partition',.14,2.23,.15,x,1.115,z,panelMat);
      // Windows have real recessed dark openings with metal seals and a faint pane.
      for(const z of seatPositions){
        box(cctvWagonGroup,'Window lower frame',.17,.095,1.92,x,1.04,z,rim);
        box(cctvWagonGroup,'Window upper frame',.17,.095,1.92,x,1.98,z,rim);
        for(const dz of [-.97,.97])box(cctvWagonGroup,'Window mullion',.17,.88,.09,x,1.51,z+dz,rim);
        box(cctvWagonGroup,'Window glazing',.012,.84,1.80,x+s*.02,1.51,z,glass);
        box(cctvWagonGroup,'Window reveal',.014,.84,1.80,x+s*.15,1.51,z,black);
        // Seating islands, rather than a bench passing in front of doors.
        box(cctvWagonGroup,'Seat pedestal',.36,.39,1.43,s*1.27,.21,z,dark);
        box(cctvWagonGroup,'Seat cushion',.57,.12,1.55,s*1.22,.48,z,seatMat);
        box(cctvWagonGroup,'Seat backrest',.12,.48,1.55,s*1.43,.76,z,seatMat);
        for(const dz of [-.78,.78]){
          box(cctvWagonGroup,'Seat armrest post',.035,.25,.035,s*1.0,.66,z+dz,steel);
          box(cctvWagonGroup,'Seat armrest',.30,.045,.045,s*1.16,.79,z+dz,steel);
        }
      }
      // End vestibules: door opening width 1.42m; leaves retract toward adjacent pockets.
      for (const z of [-4.05,4.05]){
        for(const dz of [-.86,.86])box(cctvWagonGroup,'Door pocket',.17,2.22,.32,x,1.11,z+dz,panelMat);
        box(cctvWagonGroup,'Door upper track',.15,.11,1.68,x,2.14,z,steel);
        box(cctvWagonGroup,'Door threshold',.27,.045,1.60,x-s*.025,.046,z,trim);
        for (let d of [-1,1]){
          const leaf=new THREE.Group();leaf.name='Sliding door leaf';leaf.position.set(x-s*.025,0,z+d*.35);cctvWagonGroup.add(leaf);
          box(leaf,'Sliding panel lower',.10,1.06,.69,0,.55,0,panelMat);
          box(leaf,'Sliding panel upper',.10,.39,.69,0,1.92,0,panelMat);
          for(const dz of [-.29,.29])box(leaf,'Door glass frame',.11,.66,.10,0,1.40,dz,rim);
          box(leaf,'Door glass',.012,.66,.47,-s*.005,1.40,0,glass);
          box(leaf,'Door glass dark exterior',.012,.66,.47,s*.055,1.40,0,black);
          box(leaf,'Door edge seal',.11,2.12,.026,0,1.08,-d*.335,black);
          box(leaf,'Door handle',.075,.22,.04,-s*.075,.93,-d*.23,steel);
          doorLeaves.push({mesh:leaf,closedZ:z+d*.35,direction:d,side:s});
        }
        const yaw=-s*Math.PI/2;
        sign(cctvWagonGroup,'Door warning','NO APOYARSE',.62,.13,x-s*.10,2.26,z,yaw,0,'#3c432e','#e3d6a7');
      }
      for(const z of [-5.25,5.25])box(cctvWagonGroup,'Carriage end side infill',.14,2.22,.52,x,1.11,z,panelMat);
      for(const z of [-.9,.9])box(cctvWagonGroup,'Central side trim',.15,.045,2.16,x-s*.02,.94,z,trim);
      // Handrails are over seats; lower aisle remains clear.
      cyl(cctvWagonGroup,'Overhead handrail',.025,6.55,s*.70,2.23,0,steel,'z');
      for(const z of [-2.94,2.94])cyl(cctvWagonGroup,'End stanchion',.035,2.25,s*.81,1.155,z,steel);
      for(const z of [-2.4,-1.2,0,1.2,2.4]){
        const g=new THREE.Group();g.name='Suspended grip';g.position.set(s*.70,2.23,z);cctvWagonGroup.add(g);
        box(g,'Grip strap',.028,.22,.04,0,-.115,0,dark);
        torus(g,'Grab ring',.069,.012,0,-.245,0,trim);hangingStraps.push(g);
      }
      for(const z of [-2.1,0,2.1]){
        const beam=box(cctvWagonGroup,'Passing tunnel light',.025,.14,.38,x+s*.12,1.66,z,amber.clone());
        wagonWindowLights.push(beam);
      }
      const yaw=-s*Math.PI/2;
      sign(cctvWagonGroup,'Carriage route map',['LÍNEA DE EVACUACIÓN','01 ─────── 25 ─────── 50'],2.30,.24,x-s*.083,2.24,0,yaw,0,'#dbd8c6','#334849');
      sign(cctvWagonGroup,'Emergency handle legend','EMERGENCIA',.52,.11,x-s*.10,1.81,s*2.77,yaw,0,'#572b29','#f0d7c0');
      box(cctvWagonGroup,'Emergency pull recess',.06,.25,.14,x-s*.095,1.605,s*2.77,dark);
      box(cctvWagonGroup,'Emergency pull handle',.10,.075,.095,x-s*.145,1.60,s*2.77,red);
    }
    // End bulkheads with central door, window, handle and safety signage.
    let wagonSignMesh=null;
    for(const s of [-1,1]){
      const z=s*5.45;
      for(const x of [-1.08,1.08])box(cctvWagonGroup,'End bulkhead side',1.06,2.61,.14,x,1.30,z,panelMat);
      box(cctvWagonGroup,'Bulkhead lintel',1.10,.46,.14,0,2.39,z,panelMat);
      box(cctvWagonGroup,'Inter-car door',1.02,2.15,.12,0,1.08,z,dark);
      box(cctvWagonGroup,'Inter-car observation panel',.51,.49,.015,0,1.55,z-s*.068,black);
      box(cctvWagonGroup,'Inter-car glazing',.47,.45,.016,0,1.55,z-s*.080,glass);
      box(cctvWagonGroup,'Inter-car door handle',.07,.23,.10,.37,1.10,z-s*.13,steel);
      sign(cctvWagonGroup,'Inter-car door notice','PASO ENTRE VAGONES',.84,.12,0,.72,z-s*.078,s===1?Math.PI:0);
      const sg=new THREE.Mesh(new THREE.PlaneGeometry(.80,.25),new THREE.MeshBasicMaterial({map:wagonLabelTextures[3]}));
      sg.position.set(0,2.36,z-s*.082);sg.rotation.y=s===1?Math.PI:0;cctvWagonGroup.add(sg);
      if(s===1)wagonSignMesh=sg;
      // Share material between both end signs so selecting a channel updates both.
      if(s===1 && cctvWagonGroup.userData.nearSign)cctvWagonGroup.userData.nearSign.material=sg.material;
      else cctvWagonGroup.userData.nearSign=sg;
      // CCTV dome represents the real opposite corner camera position.
      const dome=new THREE.Mesh(new THREE.SphereGeometry(.10,12,8),black);
      dome.position.set(s*.94,2.48,-s*4.95);cctvWagonGroup.add(dome);
    }
    const tubeFixture=box(cctvWagonGroup,'Main fluorescent diffuser',.21,.055,6.15,0,2.57,0,lightMat);
    for(const z of [-4.23,4.23]){
      box(cctvWagonGroup,'Vestibule lamp case',.25,.08,.86,0,2.56,z,rim);
      box(cctvWagonGroup,'Vestibule lamp lens',.20,.045,.80,0,2.50,z,lightMat);
    }
    for(const z of [-2.15,2.15]){
      box(cctvWagonGroup,'Vent grille housing',.50,.035,.54,.82,2.57,z,dark);
      for(let i=0;i<6;i++)box(cctvWagonGroup,'Vent grille',.43,.02,.04,.82,2.54,z-.22+i*.08,rim);
    }
    const cctvWagonLight=light(cctvWagonGroup,0xd5e1ca,2.0,11,0,2.30,0);
    light(cctvWagonGroup,0xc6d9c8,1.45,8,0,2.30,-3.8);
    light(cctvWagonGroup,0xc6d9c8,1.45,8,0,2.30,3.8);
    const cctvPassengerSprites=new THREE.Group();cctvPassengerSprites.name='Visible passengers';cctvWagonGroup.add(cctvPassengerSprites);

    function setDoors(openFraction) {
      // Train serves stations on the right; opposite doors remain shut.
      for(const d of doorLeaves)d.mesh.position.z=d.closedZ+(d.side===1?d.direction*.64*openFraction:0);
    }
    function setCamera(cam,angle){
      const side=angle===1?-1:1;
      cam.position.set(1000+side*.91,2.37,-side*4.89);
      cam.lookAt(1000-side*.12,1.19,side*3.6);
      cam.fov=82;cam.updateProjectionMatrix();
    }
    function setThermal(on){
      // Existing game controls passenger coloration. A restrained neutral
      // illumination keeps architectural details and silhouettes readable.
      cctvWagonLight.color.setHex(on?0xb4c9d1:0xd5e1ca);
    }
    // Batch static repeating fixtures while leaving doors, controls, lights and
    // raycast targets as independent objects. This reduces interior draw calls
    // without flattening the actual articulated pieces.
    function batchStatic(parent, exclusions) {
      const buckets = new Map();
      for (const obj of parent.children) {
        if (!obj.isMesh || exclusions.has(obj) || obj.material.transparent) continue;
        const k=obj.geometry.uuid+'|'+obj.material.uuid;
        if (!buckets.has(k)) buckets.set(k,[]);
        buckets.get(k).push(obj);
      }
      for(const group of buckets.values()){
        if(group.length<3) continue;
        const mesh=new THREE.InstancedMesh(group[0].geometry,group[0].material,group.length);
        mesh.name='Static fixtures · '+group[0].name;mesh.frustumCulled=false;
        group.forEach((obj,i)=>{obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);parent.remove(obj);});
        mesh.instanceMatrix.needsUpdate=true; parent.add(mesh);
      }
    }
    batchStatic(cabinGroup,new Set([...interactiveObjects,...wagonLeds,alarmBeaconMesh]));
    batchStatic(cctvWagonGroup,new Set([...wagonWindowLights,wagonSignMesh,cctvWagonGroup.userData.nearSign,tubeFixture]));
    updateDashboard({speed:0,distance:210,battery:100,doors:false,stop:1});
    return { cabinGroup,cctvWagonGroup,interactiveObjects,wagonLeds,throttleLever,
      needlePivot,wiperPivot,alarmBeaconMesh,alarmLight,cabinLight,cabinFill,
      cctvWagonLight,tubeFixture,wagonSignMesh,wagonWindowLights,hangingStraps,
      cctvPassengerSprites,doorLeaves,seatPositions,setDoors,setCamera,setThermal,updateDashboard };
  }
  root.ParadaTrainInterior = { build };
})(window);
