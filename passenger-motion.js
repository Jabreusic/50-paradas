/* PARADA 50 • Banco de movimiento, ejes +Y arriba, +Z avance, metros.
   El actor no depende de la ruta, de los monitores ni del reloj del juego. */
(function(T){
'use strict';
const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),Y=V(0,1,0);
const {PI,sin,cos,sqrt,max,min}=Math,TAU=2*PI,clamp=x=>min(1,max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
const aim=(from,to)=>Q().setFromUnitVectors(from.clone().normalize(),to.clone().normalize());
const rotate=(x,y,z)=>Q().setFromEuler(new T.Euler(x,y,z,'YXZ'));
const under=(q,parent)=>parent.clone().invert().multiply(q);
const profiles=[
 // desplazamiento del cuello, inclinación, torsión, brazo dominante, rodilla, desfase
 [.045, .44,-.24, .22,0,.6], [.028,-.32,.57,.46,0,1.2], [.074,-.18,-.43,.28,1,1.8],
 [.030,.53,.52,.35,0,2.4], [.055,-.42,.28,.3,1,3.1], [.052,.25,-.56,.4,0,4.2]
];
const duration={walk:1.08,run:.73,breath:4.4,wait:8,turn:5.6,sit:6};
function gait(mode,height,velocity){
 const run=mode==='run',move=run||mode==='walk';
 const nominal=(run?1.94:1.08)*height/1.72;
 const v=Number.isFinite(velocity)&&move?max(.2,min(3.4,velocity)):nominal/duration[mode];
 const stride=move?nominal*max(.67,min(1.32,v*duration[mode]/nominal)):nominal;
 const d=move?stride/v:duration[mode];
 return {d,run,move,stride,speed:move?v:0,duty:run?.335:.58};
}
function step(u,g,anomaly,side){
 const a=g.duty, swing=u>=a, v=(u-a)/(1-a);
 // La velocidad en la fase de apoyo es exactamente la de la cinta. La
 // interpolación cúbica conserva esa derivada en los dos extremos.
 const z=g.stride*(a/2-u+(swing?ease(v):0));
 let h=swing?sin(PI*v)**2*(g.run?.23:.095)*(1+.42*cos(PI*v))*(1+side*.51*anomaly):0;
 const pitch=swing?sin(PI*v)**2*((g.run?.82:.41)*cos(PI*(v-.12))+.12):0;
 if(swing)h=max(h,.235*max(0,sin(pitch)),.085*max(0,-sin(pitch)));
 return {z,h,pitch,stance:!swing};
}
function solve(a,b,delta,pole){
 const length=delta.length(),n=delta.clone().normalize(),l=a.length(),r=b.length();
 const u=(l*l-r*r+length*length)/(2*length);
 const joint=n.clone().multiplyScalar(u).addScaledVector(pole.addScaledVector(n,-n.dot(pole)).normalize(),sqrt(max(0,l*l-u*u)));
 return [aim(a,joint),aim(b,delta.clone().sub(joint))];
}
class Actor{
 constructor(model,index){
  this.model=model;this.index=index;this.b={};this.base={};this.face=[];this.contacts=[];
  model.traverse(o=>{
   if(o.isBone){this.b[o.name]=o;this.base[o.name]=o.position.clone()}
   if(o.morphTargetInfluences)this.face.push(o);
   if(o.name==='body'){o.geometry.computeBoundingBox();this.height=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).max.y}
  });
  const f=this.base;
  this.legs=['Left','Right'].map((s,i)=>({
    s,side:1-i*2,hip:f[s+'UpLeg'],a:f[s+'Leg'],b:f[s+'Foot'],
    ankle:f.Hips.clone().add(f[s+'UpLeg']).add(f[s+'Leg']).add(f[s+'Foot'])
  }));
  this.seat=this.legs[0].ankle.y+this.legs[0].b.length()-.097;
 }
 pose(t,mode,k,mood='auto',velocity,limp=false){
  const {b,base:f,index:i}=this,p=profiles[i],g=gait(mode,this.height,velocity),{move,run}=g;
  const u=(t/g.d)%1,phase=u*TAU,breath=sin(TAU*t/(4.4-.12*i)+i),wait=mode==='wait',sit=mode==='sit',turn=mode==='turn';
  const a=k*(.86+.14*sin(t*1.8+p[5])), sway=sin(phase),cycle=cos(phase);
  // Offload the right leg during support. IK still plants both soles.
  const relief=limp&&move?max(0,-sin(phase+.35)):0;
  const sideMove=.044*relief+(move?.027*sway:wait?.045*sin(phase):.004*breath);
  const turnPhase=u*8,progress=x=>ease((x-.08)/.84);
  let yaw=0;
  if(turn)yaw=(Math.floor(turnPhase)+progress(turnPhase%1))*PI/4;
  const pelvis=b.Hips;
  pelvis.position.copy(f.Hips);
  pelvis.position.x+=sideMove;
  pelvis.rotation.set(0,yaw+(move?-.085*cycle:0),move?-.043*sway:.02*breath,'YXZ');
  const bend=(i===2?.042:0)+(run?.26:move?.062:sit?.11:.004)+a*(i===2&&!sit?.42:.1);
  const twist=(move?.12*cycle:wait?.1*sin(phase):0)+a*(sit?.12:.34)*sin(3*t+p[5]);
  b.Spine.rotation.set(bend*.45+.01*breath,twist*.68,-sideMove*.9-.092*relief+a*p[1]*.42);
  b.Spine1.rotation.set(bend*.35,twist*.55,a*.1*sin(t*1.4));
  b.Spine2.rotation.set(bend*.2-.023*breath,twist*.34,-a*p[1]*.63);
  b.Spine2.scale.set(1+.009*breath,1+.005*breath,1+.014*breath);
  b.Head.position.copy(f.Head);b.Head.position.y+=p[0]*a;
  const look=wait?.49*sin(phase+.4)*ease(1.8*Math.abs(sway)):turn?.29*sin(PI*turnPhase):.048*sin(1.53*t+i);
  b.Neck.rotation.set(-bend*.45+.035*breath,look*.5+p[2]*a,p[1]*a);
  b.Head.rotation.set(-bend*.45+.035*sin(t*1.86)+a*.19*sin(4*t+p[5]),look*.53-twist*.55+a*p[2]*.65,.022*sin(t*1.35)+p[1]*a*.67);
  let maxY=Infinity;
  const targets=this.legs.map(({side,s,hip,a:L,b:R,ankle},j)=>{
   const v=(u+.5*j)%1, foot=step(v,g,k,side);
   let yawF=0,dx=side*(move?.073:.118)*this.height/1.72;
   if(!move)foot.stance=true;
   const dest=V(dx,ankle.y,ankle.z);
   if(move){
    dest.z+=foot.z;dest.y+=foot.h*(limp&&j===1?.52:1);
    dest.x+=a*(j?-.05:.06)*foot.h*5;
   }else if(sit){
    dest.z+=L.length()+side*.065;dest.x*=1.13;
   }else if(turn){
    const key=Math.floor(turnPhase),local=turnPhase-key;
    const lift=key%2===j,prev=key===0?0:key-1;
    yawF=(lift?prev+(key+1-prev)*progress(local):key)*PI/4;
    if(key===7&&j===0)yawF=7*PI/4;
    if(key===0&&j===0)yawF=(progress(local)-1)*PI/4;
    dest.sub(V(0,0,ankle.z)).applyAxisAngle(Y,yawF).add(V(0,0,ankle.z));
    if(lift)dest.y+=.078*sin(PI*local)**2;
    foot.stance=!lift;
   }
   const hipOffset=hip.clone().applyQuaternion(pelvis.quaternion);
   const x=dest.x-pelvis.position.x-hipOffset.x,z=dest.z-pelvis.position.z-hipOffset.z;
   maxY=min(maxY,dest.y-hipOffset.y+sqrt(max(.001,(L.length()+R.length()-.001)**2-x*x-z*z)));
   return {s,j,side,L,R,hipOffset,dest,yawF,foot};
  });
  pelvis.position.y=min(maxY,f.Hips.y-.044*relief+(sit?this.seat+.089-f.LeftUpLeg.y-f.Hips.y:move?(run?-.048:-.019)-(run?.068:.024)*cos(phase*2-(run?2.1:.42)):.0018*breath-.004));
  this.contacts=[];
  for(const {s,j,side,L,R,hipOffset,dest,yawF,foot} of targets){
   const delta=dest.clone().sub(pelvis.position).sub(hipOffset);
   const pole=V(side*.085,0,1).applyAxisAngle(Y,yawF+((!sit&&p[4]&&j===1)?a*PI:0));
   const [q1,q2]=solve(L,R,delta,pole);
   b[s+'UpLeg'].quaternion.copy(under(q1,pelvis.quaternion));
   b[s+'Leg'].quaternion.copy(under(q2,q1));
   b[s+'Foot'].quaternion.copy(under(rotate(move?foot.pitch:0,yawF+side*.038,0),q2));
   this.contacts.push({s,pos:dest,down:foot.stance,angle:yawF});
   const odd=a*(j===i%2?1:.21)*(sit?.38:1),off=p[5]+j*PI;
   const arm=s+'Arm',el=s+'ForeArm',hand=s+'Hand';
   b[el].position.copy(f[el]).multiplyScalar(1+odd*p[3]*.7);
   b[hand].position.copy(f[hand]).multiplyScalar(1+odd*p[3]);
   const swing=move?-side*cos(phase-.32)*(run?.74:.36):.028*sin(t*1.82+off);
   const angle=(sit?.32:-.105)+swing+odd*.65*sin(t*3.37+off);
   const spread=(i===3||i===1?.255:.183)+.023*breath;
   const flex=(sit?1.13:run?1.16:.31)+.08*sin(t*2.3+off)-odd*(sit?-.76:1.47);
   b[s+'Shoulder'].rotation.set(0,0,side*(.018*breath+odd*.15));
   const upper=aim(f[el],V(side*spread,-cos(angle),sin(angle)));
   const lower=aim(f[hand],V(side*(sit?-.14:.018),-cos(angle+flex),sin(angle+flex)));
   b[arm].quaternion.copy(upper);
   b[el].quaternion.copy(under(lower,upper));
   const fingers=aim(f[s+'HandMiddle1'],V(side*(sit?-.25:-.025),-cos(angle+flex-.12),sin(angle+flex-.12)));
   fingers.premultiply(rotate(0,side*odd*.64,side*odd*.5));
   b[hand].quaternion.copy(under(fingers,lower));
   if(sit){
    // Llevar las muñecas al regazo. El codo se abre hacia fuera.
    const shoulder=b[s+'Shoulder'];
    shoulder.updateWorldMatrix(true,true);
    const sp=this.model.worldToLocal(b[arm].getWorldPosition(V()));
    const wrist=V(side*(Math.abs(hipOffset.x)+.058),this.seat+[.226,.268,.245,.269,.239,.224][i],L.length()*.69);
    wrist.y+=.003*breath+odd*.31*(1+.42*sin(t*2.35+off));
    const [armQ,foreQ]=solve(b[el].position,b[hand].position,wrist.sub(sp),V(side*.53,-1,-.7));
    const localShoulder=under(shoulder.getWorldQuaternion(Q()),this.model.getWorldQuaternion(Q()));
    b[arm].quaternion.copy(under(armQ,localShoulder));
    b[el].quaternion.copy(under(foreQ,armQ));
    const palm=aim(f[s+'HandMiddle1'],V(-side*.36,-.21+odd,.9));
    palm.premultiply(Q().setFromAxisAngle(V(-side*.36,-.21+odd,.9).normalize(),side*.97));
    b[hand].quaternion.copy(under(palm,foreQ));
   }
   for(const digit of ['Index','Middle','Ring','Pinky']){
    for(let n=1;n<4;n++)b[hand+digit+n].rotation.z=-side*(run?.43:.123)*(digit==='Index'?.66:1);
   }
  }
  const blinkTime=(t+.37*i+.8)%(3.66+.217*i);
  const blink=sin(PI*clamp(blinkTime/.158))**2*(1-k);
  const stress=mood==='stress'?1:mood==='auto'?.16+.1*breath:0;
  const alarm=mood==='alert'?1:mood==='auto'?a*.8:0;
  for(const o of this.face){
   const m=o.morphTargetInfluences;
   m[0]=blink;m[1]=alarm*.74*(1-blink);m[2]=stress*.74;m[3]=.29*stress;
   m[4]=mood==='smile'?.64:a*.19;m[5]=.012+.009*breath+alarm*.14;m[6]=-.51+alarm*.39;
  }
  this.speed=g.speed;
 }
 // Slow arm reach/knock in model-local coordinates. No camera motion.
 strike(amount,side='Right'){
  if(amount<=.001)return;
  const b=this.b,f=this.base,arm=b[side+'Arm'],el=b[side+'ForeArm'],hand=b[side+'Hand'];
  if(!arm||!el||!hand)return;
  this.model.updateWorldMatrix(true,true);
  const sp=this.model.worldToLocal(arm.getWorldPosition(V())),current=this.model.worldToLocal(hand.getWorldPosition(V()));
  const sign=side==='Left'?1:-1,reach=el.position.length()+hand.position.length()-.006;
  const contact=V(sign*.10,sp.y-.14,sp.z+reach*.94);
  const target=current.lerp(contact,clamp(amount));
  const delta=target.sub(sp);if(delta.length()>reach)delta.setLength(reach);
  if(delta.length()<.02)return;
  const [q1,q2]=solve(el.position,hand.position,delta,V(sign*.6,-.7,-.24));
  const localParent=under(arm.parent.getWorldQuaternion(Q()),this.model.getWorldQuaternion(Q()));
  arm.quaternion.copy(under(q1,localParent));el.quaternion.copy(under(q2,q1));
  hand.quaternion.copy(under(aim(f[side+'HandMiddle1'],V(0,-.55,.84)),q2));
  for(const digit of ['Index','Middle','Ring','Pinky'])for(let i=1;i<=3;i++){
   const bone=b[side+'Hand'+digit+i];if(bone)bone.rotation.z=-sign*(.22+amount*.85);
  }
 }
}
window.P50GameMotion={Actor,duration,gait};
})(THREE);
