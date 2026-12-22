/* Original game adapter for the six CC0 rigged passengers in laboratorio-humanos.
   Geometry and texture resources belong to the preloaded templates. Clones own
   bone transforms and materials; disposing one actor cannot dispose another. */
(function(root){
 'use strict';
 const ids=['ines','dario','tomas','noemi','leo','vera'];
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 let templates=[],pending=null,live=0,loads=0;
 const hash=id=>{let n=2166136261;for(const ch of String(id))n=Math.imul(n^ch.charCodeAt(0),16777619)>>>0;return n;};
 const indexOf=data=>Number.isInteger(data.modelIndex)?((data.modelIndex%ids.length)+ids.length)%ids.length:hash(data.id||'person')%ids.length;
 function shrinkTexture(tex,maxSize,seen){
   if(!tex||seen.has(tex))return;seen.add(tex);
   const im=tex.image;if(!im||!im.width||!im.height)return;
   tex.anisotropy=2;
   if(Math.max(im.width,im.height)<=maxSize||!root.document)return;
   const size=maxSize/Math.max(im.width,im.height),canvas=root.document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(im.width*size));canvas.height=Math.max(1,Math.round(im.height*size));
   const ctx=canvas.getContext('2d');if(!ctx||typeof ctx.drawImage!=='function')return;
   ctx.drawImage(im,0,0,canvas.width,canvas.height);tex.image=canvas;tex.needsUpdate=true;
 }
 function prepare(T,model,index,maxTexture){
   let sharedSkeleton=null;const seen=new Set();
   model.traverse(o=>{
     if(!o.isSkinnedMesh)return;
     if(!sharedSkeleton)sharedSkeleton=o.skeleton;else o.skeleton=sharedSkeleton;
     o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;
     const m=o.material;if(m.transparent){m.depthWrite=false;o.renderOrder=2;}
     if(o.name.startsWith('eyes_')){m.roughness=.26;o.renderOrder=1;}
     if(o.name.startsWith('clothes_female_casualsuit')){
       const col=o.geometry.getAttribute('color'),pos=o.geometry.getAttribute('position');
       if(col)for(let v=0;v<pos.count;v++)if(pos.getY(v)>(index===5?.87:.84)){
         const ao=col.getX(v);col.setXYZ(v,ao*(index===5?.3:.9),ao*(index===5?.77:.56),ao*(index===5?.42:.45));
       }
       if(col)col.needsUpdate=true;
     }
     for(const prop of ['map','normalMap','roughnessMap','metalnessMap','alphaMap','aoMap'])shrinkTexture(m[prop],maxTexture,seen);
   });
   model.updateMatrixWorld(true);
   if(!sharedSkeleton||sharedSkeleton.bones.length!==52)throw Error('Esqueleto incompatible: '+ids[index]);
   return model;
 }
 function preload(T,{base='laboratorio-humanos/modelos/',mobile=false,onProgress=()=>{},loadModel}={}){
   if(templates.length===ids.length)return Promise.resolve(true);
   if(pending)return pending;
   const next=new Array(ids.length);let done=0,cursor=0;
   const load=loadModel||((url)=>new Promise((resolve,reject)=>new T.GLTFLoader().load(url,g=>resolve(g.scene),undefined,reject)));
   const worker=async()=>{while(cursor<ids.length){
     const i=cursor++,model=await load(base+ids[i]+'.glb',i);
     next[i]=prepare(T,model,i,mobile?1024:2048);loads++;onProgress(++done,ids.length);
   }};
   pending=Promise.allSettled([worker(),worker()]).then(results=>{const fail=results.find(r=>r.status==='rejected');if(fail)throw fail.reason;templates=next;return true;}).catch(err=>{
     // No late upgrades of actors mid-journey. Failure leaves the existing
     // procedural fallback available and is reported explicitly in the menu.
     templates=[];console.error('Modelos de pasajeros:',err);return false;
   }).finally(()=>{pending=null;});
   return pending;
 }
 function make(T,data){
   if(templates.length!==ids.length||!root.P50GameMotion||!T.SkeletonUtils)return null;
   const i=indexOf(data),model=T.SkeletonUtils.clone(templates[i]),wrapper=new T.Group();
   wrapper.name='Passenger '+data.id;wrapper.add(model);
   // One independent skeleton per passenger, shared by its clothing/face meshes.
   let skel=null;const materials=[];
   model.traverse(o=>{
     if(!o.isSkinnedMesh)return;
     if(!skel)skel=o.skeleton;else o.skeleton=skel;
     o.frustumCulled=false;o.castShadow=false;
     const normal=o.material;
     // Only the thermal material is private; ordinary materials and textures
     // are shared for all clones. Thermal mode must visibly override albedo.
     const hot=new T.MeshBasicMaterial({color:0xffffff,skinning:true,morphTargets:!!o.morphTargetInfluences,
       transparent:normal.transparent,alphaTest:normal.alphaTest,depthWrite:normal.depthWrite,side:normal.side});
     if(normal.transparent||normal.alphaTest>0){
       hot.map=normal.map;hot.alphaMap=normal.alphaMap;
       // Preserve cut-out hair/eyelashes but the heat color remains obvious on body/clothes.
     }
     materials.push({o,normal,hot,fluor:null,skin:o.name==='body'||o.name.startsWith('eyes_')});
   });
   const motion=new root.P50GameMotion.Actor(model,i);
   const scale=clamp(data.height||1,.89,1.35);wrapper.scale.setScalar(scale);live++;
   let clock=(hash(data.id||'person')%1000)/1000*3,cycle=clock,elapsed=1,lastMode='',lastAnomaly=-1,lastStrike=-1,lastThermal=null,disposed=false;
   function pose(dt,walk=0,seated=false,velocity=undefined,cue={}){
     dt=clamp(Number.isFinite(dt)?dt:0,0,.15);clock+=dt;elapsed+=dt;
     const v=Number.isFinite(velocity)?Math.max(0,velocity/scale):1.65*walk;
     const mode=seated?'sit':walk>.12&&v>.16?(v>2.55?'run':'walk'):'wait';
     const anomaly=clamp(Number.isFinite(cue.anomaly)?cue.anomaly:data.isMimic?(data.reveal==='subtle'?.42:.83): data.gait&&data.gait!=='normal'?.10:0,0,1);
     const strike=clamp(cue.strike||0,0,1);
     const moving=mode==='walk'||mode==='run',g=root.P50GameMotion.gait(mode,motion.height,v);
     if(moving)cycle+=dt/g.d;
     const limit=(cue.distance??0)>7?1/15:seated?1/15:1/30;
     const change=mode!==lastMode;
     if(!change&&dt>0&&elapsed<limit&&Math.abs(strike-lastStrike)<.10&&Math.abs(anomaly-lastAnomaly)<.08)return;
     elapsed=0;lastMode=mode;lastAnomaly=anomaly;lastStrike=strike;
     motion.pose(moving?cycle*g.d:clock,mode,anomaly,strike>.04?'stress':'auto',moving?v:undefined);
     if(strike>.01&&!seated)motion.strike(strike,cue.hand==='Left'?'Left':'Right');
     // The floor remains the reference; the adapted seated pose already keeps
     // shoes grounded. Lift very short models just enough to meet the bench.
     model.position.y=seated?clamp(.54-(motion.seat+.09)*scale,-.045,.075)/scale:0;
     wrapper.updateMatrixWorld(true);
   }
   function thermal(on){
     if(lastThermal===on)return;lastThermal=on;
     const heat=clamp(data.heat??.75,0,1);
     const c=new T.Color().setRGB(.20+.80*heat,.43+.24*(1-heat),.93-.78*heat);
     for(const {o,normal,hot} of materials){hot.color.copy(c);o.material=on?hot:normal;}
   }
   let uvActive=false;
   function uv(on,strength=1){
     const power=clamp(strength,0,1),signal=clamp(data.uvSignal??(data.isMimic?.82:.12),0,1);
     if(!on&&!uvActive)return;
     for(const m of materials){
       if(!on){m.o.material=m.normal;continue;}
       if(!m.fluor)m.fluor=m.normal.clone();
       const f=m.fluor;
       if(f.emissive){
         f.emissive.setHex(m.skin?(signal>.5?0x20dbc7:0x6750ad):0x5146a1);
         f.emissiveIntensity=power*(m.skin?(signal>.5?.18+signal*.88:.08+signal*.22):.055);
       }
       m.o.material=f;
     }
     uvActive=on;
   }
   function dispose(){if(disposed)return;disposed=true;live--;for(const {hot,fluor} of materials){hot.dispose();fluor?.dispose();}skel?.dispose();}
   wrapper.userData.actor={data,pose,thermal,uv,dispose,modelIndex:i,asset:'glb',motion};pose(0,0,false);return wrapper;
 }
 root.P50Characters={preload,make,indexOf,ready:()=>templates.length===ids.length,stats:()=>({templates:templates.length,loads,live})};
})(typeof window!=='undefined'?window:globalThis);
