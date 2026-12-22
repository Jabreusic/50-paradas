(function(T){
'use strict';
const $=id=>document.getElementById(id), stage=$('stage'),{Actor,duration}=P50Motion;
const ids=['ines','dario','tomas','noemi','leo','vera'],names=['Inés','Darío','Tomás','Noemí','Leo','Vera'],ages=[31,43,68,52,24,37];
const anomalies=['Cuello ladeado','Brazo pendular','Rodilla invertida','Torsión del tronco','Paso cruzado','Hombro dislocado'];
const motions={walk:'Marcha',run:'Carrera',breath:'Respiración',wait:'Espera',turn:'Giro',sit:'Sentado'};
const state={index:-1,mode:2,anim:'breath',view:'full',dark:false,t:0,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches};
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
stage.appendChild(renderer.domElement);
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.info.autoReset=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.025,60);
const controls=new T.OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.14;controls.minDistance=.25;controls.maxDistance=18;controls.maxPolarAngle=1.69;controls.minPolarAngle=.12;
const hemi=new T.HemisphereLight(0xf3faff,0xcdb298,.54);
scene.add(hemi);
function sun(x,y,z){const l=new T.DirectionalLight(0xffffff,1);l.position.set(x,y,z);scene.add(l);return l}
const key=sun(-2.2,3.6,3.3),fill=sun(3,1,2),rim=sun(1,2,-2.5);
key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-2,right:2,bottom:-1.7,top:2.35,near:.1,far:11});key.shadow.normalBias=.007;key.shadow.bias=-.00025;
function lighting(){
 const d=state.dark;stage.classList.toggle('dark',d);$('light').textContent=d?'◑  Andén oscuro':'◐  Luz de estudio';
 key.position.set(d?-1.5:-2.2,d?4:3.6,d?1.1:3.3);key.color.setHex(d?0xc7e6e8:0xffead7);key.intensity=d?.87:1.32;
 fill.color.setHex(d?0x8dacc8:0xc4dfff);fill.intensity=d?.26:.29;
 rim.intensity=d?1.65:.91;rim.color.setHex(d?0x80d3e6:0xe8f4ff);
 hemi.intensity=d?.29:.5;renderer.toneMappingExposure=d?.88:.92;
}
function canvasMap(size,paint){
 const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);return new T.CanvasTexture(c)
}
const grid=canvasMap(512,(c,n)=>{
 c.fillStyle='#697174';c.fillRect(0,0,n,n);
 let seed=71;
 for(let i=0;i<26000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;c.fillStyle=i%2?'#11111113':'#eeeeee10';c.fillRect(seed%512,(seed>>>12)%512,1,1)}
 c.fillStyle='#90989a';for(let i=0;i<4;i++){c.fillRect(128*i,0,1,512);c.fillRect(0,128*i,512,1)}
 c.fillStyle='#b6bfc0';for(let x=0;x<512;x+=128)for(let y=0;y<512;y+=128){c.fillRect(x-6,y,13,1);c.fillRect(x,y-6,1,13)}
});
grid.wrapS=grid.wrapT=T.RepeatWrapping;grid.repeat.set(10,10);grid.encoding=T.sRGBEncoding;grid.anisotropy=4;
const fade=canvasMap(256,(c,n)=>{let g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'white');g.addColorStop(.2,'white');g.addColorStop(.56,'#777');g.addColorStop(1,'black');c.fillStyle=g;c.fillRect(0,0,n,n)});
const floor=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshStandardMaterial({map:grid,alphaMap:fade,roughness:.95,transparent:true,depthWrite:false,color:0x888e91}));
floor.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 floorUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n floorUV=uv;');
 shader.fragmentShader='varying vec2 floorUV;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>','diffuseColor.a*=texture2D(alphaMap,floorUV).g;');
};
floor.rotation.x=-Math.PI/2;floor.position.y=-.001;floor.receiveShadow=true;floor.renderOrder=-5;scene.add(floor);
const contactMap=canvasMap(128,(c,n)=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#000d');g.addColorStop(.4,'#0008');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,n,n)});
function contact(){
 const obj=new T.Mesh(new T.PlaneGeometry(.3,.49),new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false}));
 obj.rotation.order='YXZ';obj.rotation.x=-Math.PI/2;obj.renderOrder=-1;scene.add(obj);return obj;
}
const pads=Array.from({length:4},contact);
function bench(){
 const o=new T.Group(),m=new T.MeshStandardMaterial({color:0x343b3c,roughness:.58,metalness:.27});
 for(const [x,y,z,w,h,d] of [[0,-.025,-.08,.57,.05,.42],[0,.19,-.278,.56,.32,.035],[-.22,-.25,-.06,.036,.45,.32],[.22,-.25,-.06,.036,.45,.32]]){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.receiveShadow=mesh.castShadow=true;o.add(mesh)
 }
 scene.add(o);return o;
}
const seats=[bench(),bench()];
let actors=[],bytes=0,tri=0,estimate=0,serial=0,mobile=false,split=false,ready=false;
function quality(){
 mobile=$('quality').value==='low'||($('quality').value==='auto'&&(matchMedia('(pointer:coarse)').matches||innerWidth<780));
 renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.15:1.75));renderer.shadowMap.enabled=!mobile;
 scene.traverse(o=>{if(o.material)o.material.needsUpdate=true});
}
function layout(){
 const w=stage.clientWidth,h=stage.clientHeight;
 renderer.setSize(w,h);split=state.mode===2&&['face','feet'].includes(state.view);
 camera.aspect=w/h/(split?2:1);camera.updateProjectionMatrix();
 actors.forEach(({model},j)=>{model.position.x=state.mode===2&&!split?(j-.5)*(w/h<1?.79:1.08):0});
 $('labels').children[0].hidden=state.mode===1;$('labels').children[1].hidden=state.mode===0;
}
function frame(view=state.view){
 state.view=view;layout();if(!actors.length)return;
 const act=actors[0],h=act.height,sit=state.anim==='sit',top=h-(sit?act.base.Hips.y-(act.seat+.089-act.base.LeftUpLeg.y):0);
 let y=top*.51,z=Math.max(top*(sit?2.39:2.16),(state.mode===2?1.08:.62)/(.315*camera.aspect)),x=.11;
 camera.fov=35;
 if(view==='face'){y=top-.12;z=Math.max(.74,.47/camera.aspect);x=.055}
 if(view==='feet'){y=.21;z=Math.max(1.01,1.19/camera.aspect);x=.46}
 if(view==='far'){z=12;x=0}
 if(view==='door'){z=6;camera.fov=63;x=0;y=1.04}
 camera.updateProjectionMatrix();camera.position.set(x,view==='door'?1.43:y+(view==='face'?.01:view==='feet'?.1:.15),z);
 controls.target.set(0,y,view==='face'?.055:0);controls.update();
 document.querySelectorAll('[data-view]').forEach(btn=>btn.classList.toggle('on',btn.dataset.view===view));
}
function release(){
 const used=new Set(),free=x=>{if(x&&!used.has(x)){used.add(x);x.dispose?.()}};
 for(let a of actors){
  scene.remove(a.model);a.model.traverse(o=>{if(o.isMesh){free(o.geometry);free(o.skeleton);free(o.material.map);free(o.material.normalMap);free(o.material)}});
 }
 actors=[];
}
async function fetchModel(id){
 if(window.P50Packed){
  const data=window.P50Packed[id];
  let raw;
  if(Uint8Array.fromBase64)raw=Uint8Array.fromBase64(data);
  else {const chars=atob(data);raw=new Uint8Array(chars.length);for(let i=0;i<chars.length;i++)raw[i]=chars.charCodeAt(i)}
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 const r=await fetch('modelos/'+id+'.glb');if(!r.ok)throw Error(r.status);return r.arrayBuffer();
}
async function select(i){
 if(i===state.index&&ready)return;
 const token=++serial;ready=false;$('status').hidden=false;$('status').textContent='Cargando a '+names[i]+'…';
 try{
  const buf=await fetchModel(ids[i]);if(token!==serial)return;
  const gltf=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(buf,'',resolve,reject));
  if(token!==serial)return;
  release();state.index=i;bytes=buf.byteLength;
  const src=gltf.scene;tri=0;estimate=0;const tips=[];
  let skeleton;
  src.traverse(o=>{
   if(!o.isSkinnedMesh)return;
   if(!skeleton)skeleton=o.skeleton;else o.skeleton=skeleton;
   o.frustumCulled=false;const m=o.material,geo=o.geometry;
   o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;tri+=geo.index.count/3;
   for(const attr of [geo.index,...Object.values(geo.attributes),...(geo.morphAttributes.position||[])])estimate+=attr.array.byteLength;
   if(m.transparent){m.depthWrite=false;o.renderOrder=2}
   if(o.name.startsWith('eyes_')){m.roughness=.26;o.renderOrder=1}
   if(o.name.startsWith('clothes_female_casualsuit')){
    // Matizar el tejido de cada camiseta a partir de su posición en reposo.
    const col=geo.getAttribute('color'),pos=geo.getAttribute('position');
    for(let v=0;v<pos.count;v++)if(pos.getY(v)>(i===5?.87:.84)){
     const ao=col.getX(v);col.setXYZ(v,ao*(i===5?.3:.9),ao*(i===5?.77:.56),ao*(i===5?.42:.45));
    }
   }
   if(o.name.startsWith('hair_')){
    const soft=o.clone();soft.material=m.clone();soft.material.transparent=true;soft.material.depthWrite=false;soft.material.alphaTest=.045;soft.castShadow=false;soft.renderOrder=4;soft.name='soft';tips.push(soft);
   }
   for(const map of [m.map,m.normalMap])if(map){map.anisotropy=2;estimate+=map.image.width*map.image.height*4*4/3}
  });
  tips.forEach(o=>src.add(o));
  const twin=T.SkeletonUtils.clone(src);
  let rig;twin.traverse(o=>{if(o.isSkinnedMesh){if(!rig)rig=o.skeleton;else o.skeleton=rig}});
  actors=[new Actor(src,i),new Actor(twin,i)];actors.forEach(a=>scene.add(a.model));
  $('file').textContent='EXPEDIENTE  0'+(i+1)+' / 06';$('name').textContent=names[i];$('sub').textContent=ages[i]+' años  ·  '+actors[0].height.toFixed(2).replace('.',',')+' m';
  $('aname').textContent=anomalies[i];$('status').hidden=true;
  Array.from($('persons').children).forEach((b,n)=>b.classList.toggle('on',i===n));
  ready=true;frame();draw();stats();
 }catch(e){console.error(e);$('status').textContent='No se pudo leer el GLB. Abre la edición autónoma o sirve esta carpeta por HTTP.'}
}
function draw(){
 if(!actors.length)return;
 renderer.info.reset();let n=0;
 const show=j=>state.mode===2||state.mode===j;
 const visible=j=>{
  const actor=actors[j],o=actor.model;
  const on=show(j)&&(!split||j===n);
  for(const child of o.children){
   if(child.name==='soft')child.visible=!mobile||state.view==='face'||camera.position.distanceTo(controls.target)<1.65;
   if(child.name.startsWith('teeth_')||child.name.startsWith('tongue_'))child.visible=!mobile||state.view==='face'||camera.position.distanceTo(controls.target)<2.2;
  }
  o.visible=on;seats[j].visible=on&&state.anim==='sit';
  if(seats[j].visible){seats[j].scale.y=actor.seat/.47;seats[j].position.set(o.position.x,actor.seat,-.015)}
  for(let k=0;k<2;k++){
   const pad=pads[j*2+k];pad.visible=on;
   if(on){const {pos,angle}=actor.contacts[k];pad.position.set(o.position.x+pos.x+.05*Math.sin(angle),.002,pos.z+.05*Math.cos(angle));pad.rotation.y=angle;pad.material.opacity=Math.max(.06,1-(pos.y-actor.legs[k].ankle.y)*5)}
  }
 };
 actors.forEach((a,j)=>{if(show(j))a.pose(state.t,state.anim,j*Number($('intensity').value)/100,$('face').value)});
 const active=actors[state.mode===1?1:0];grid.offset.y=-state.t*active.speed/2;
 const w=stage.clientWidth,h=stage.clientHeight;
 renderer.setScissorTest(split);
 for(n=0;n<(split?2:1);n++){
  if(split){renderer.setViewport(n*w/2,0,w/2,h);renderer.setScissor(n*w/2,0,w/2,h)}
  else renderer.setViewport(0,0,w,h);
  visible(0);visible(1);
  if(state.view==='face'){
   const a=actors[split?n:state.mode],b=a.b.Head;
   const center=b.localToWorld(new T.Vector3(0,.079,.052));
   center.sub(new T.Vector3(0,a.height-.12-(state.anim==='sit'?a.base.Hips.y-(a.seat+.089-a.base.LeftUpLeg.y):0),.055));
   camera.position.add(center);renderer.render(scene,camera);camera.position.sub(center);camera.updateMatrixWorld();
  }else renderer.render(scene,camera);
 }
 $('time').textContent=(state.t%duration[state.anim]).toFixed(2)+' s';
 $('seek').value=(state.t/duration[state.anim]%1)*1000;
 $('measure').textContent=camera.position.distanceTo(controls.target).toFixed(1).replace('.',',')+' m';
}
let fps=0,count=0,t0=performance.now(),last=t0,dirty=true;
function stats(){
 const r=renderer.info;
 const data=[[state.playing?(fps||'–'):'Pausa',state.playing?'FPS':''],[tri.toLocaleString('es-DO'),'tri / modelo'],[r.render.calls,'draw calls'],[r.memory.textures,'texturas'],[(estimate/1048576).toFixed(1),'MiB est.'],[(bytes/1048576).toFixed(1),'MiB GLB'],[r.render.triangles.toLocaleString('es-DO'),'tri dibujados']];
 $('stats').innerHTML=data.map(([v,u])=>'<span><b>'+v+'</b> '+u+'</span>').join('');
}
function tick(now){
 requestAnimationFrame(tick);let dt=Math.min(.1,(now-last)*.001);last=now;
 if(!ready||document.hidden)return;
 controls.update();
 if(state.playing||dirty){
  if(state.playing)state.t+=dt*Number($('speed').value);
  draw();count++;dirty=false;
 }
 if(now-t0>=750){fps=Math.round(count*1000/(now-t0));count=0;t0=now;stats()}
}
function play(yes){state.playing=yes;dirty=true;$('play').textContent=yes?'Ⅱ':'▶';$('play').ariaLabel=yes?'Pausar':'Reproducir'}
function mode(m){
 state.mode=m;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',+b.dataset.mode===m));$('intensity').disabled=!m;frame();dirty=true;
}
function motion(anim){
 const sit=(state.anim==='sit')!==(anim==='sit');state.anim=anim;state.t=0;
 Array.from($('motions').children).forEach(b=>b.classList.toggle('on',b.dataset.anim===anim));if(sit)frame();dirty=true;
}
ids.forEach((id,i)=>{
 const el=document.createElement('button');el.innerHTML='<img alt="" src="'+(window.P50Thumb?.[id]||'retratos/'+id+'.jpg')+'">'+names[i];
 el.onclick=()=>select(i);$('persons').appendChild(el)
});
for(const [id,label] of Object.entries(motions)){
 const el=document.createElement('button');el.textContent=label;el.dataset.anim=id;el.onclick=()=>motion(id);$('motions').appendChild(el);
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{frame(b.dataset.view);dirty=true});
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>mode(+b.dataset.mode));
$('quality').onchange=()=>{quality();layout();dirty=true};
$('light').onclick=()=>{state.dark=!state.dark;lighting();dirty=true};
$('play').onclick=()=>play(!state.playing);
$('step').onclick=()=>{play(false);state.t+=1/60;dirty=true};
$('seek').oninput=()=>{play(false);state.t=Number($('seek').value)*.001*duration[state.anim];dirty=true};
$('intensity').oninput=()=>{$('amt').textContent=$('intensity').value+' %';dirty=true};
$('face').onchange=()=>dirty=true;
controls.addEventListener('change',()=>dirty=true);
new ResizeObserver(()=>{frame();dirty=true}).observe(stage);
document.addEventListener('visibilitychange',()=>{last=t0=performance.now();count=0});
window.addEventListener('keydown',e=>{if(e.code==='Space'&&!/BUTTON|INPUT|SELECT/.test(e.target.tagName)){e.preventDefault();play(!state.playing)}});
quality();lighting();motion(state.anim);play(state.playing);select(0);requestAnimationFrame(tick);
window.P50Lab={get actors(){return actors},get ready(){return ready},state,select,mode,motion,frame,draw,play,renderer,scene,camera,lighting,controls};
})(THREE);
