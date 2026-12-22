// Ejecutar en la consola con await comprobarApoyos(). La prueba recorre los seis expedientes.
window.comprobarApoyos=async function(){
 const l=window.P50Lab,prev={...l.state},results=[],V=THREE.Vector3;
 l.play(false);
 for(let i=0;i<6;i++){
  await l.select(i);
  if(!l.ready||l.state.index!==i)throw Error('GLB '+i);
  for(const [j,actor] of l.actors.entries()){
   const shoe=actor.model.children.find(o=>o.name.startsWith('clothes_shoes'));
   const P=shoe.geometry.attributes.position, idx=[[],[]];
   for(let v=0;v<P.count;v++)if(P.getY(v)<.038)idx[P.getX(v)>0?0:1].push(v);
   for(const [anim,d] of Object.entries(P50Motion.duration)){
    const N=120,r={i,j,anim,N,drift:0,ground:0,low:0,contacts:0};
    const last=[null,null],v=new V(),buf=new V();
    for(let s=0;s<=N;s++){
     let t=d*s/N;actor.pose(t,anim,j);actor.model.updateMatrixWorld(true);
     for(const [k,contact] of actor.contacts.entries()){
      let minY=Infinity;
      for(const id of idx[k])minY=Math.min(minY,shoe.boneTransform(id,buf).y);
      if(!isFinite(minY))throw Error('Coordenada inválida');
      r.low=Math.min(r.low,minY);
      if(!contact.down){last[k]=null;continue}
      r.contacts++;r.ground=Math.max(r.ground,Math.abs(minY));
      shoe.boneTransform(idx[k][0],v);v.z+=t*actor.speed;
      if(last[k])r.drift=Math.max(r.drift,last[k].distanceTo(v));else last[k]=new V();
      last[k].copy(v);
     }
    }
    results.push(r)
   }
  }
 }
 await l.select(prev.index);l.motion(prev.anim);l.state.t=prev.t;l.mode(prev.mode);l.frame(prev.view);l.play(prev.playing);l.draw();return results;
};
