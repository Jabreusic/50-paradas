// Parada 50 · mezcla local. Ningún reloj de audio controla la simulación.
window.P50Sound=(()=>{
  'use strict';
  const names={master:'General',train:'Tren',ambient:'Ambiente',fx:'Efectos',ui:'Botones',radio:'Radio y relato'};
  const levels={master:85,train:80,ambient:70,fx:90,ui:55,radio:100,mute:false};
  const key='p50.mix.1', buses={}, buffers={}, active=new Map(), loops=new Map();
  const samples='ui motor rails brake air open close hit knock step0 step1 step2 step3 platform creak drip breath'.split(' ');
  let ctx, live=false, voice=null, revision=0, nextDetail=0, quietUntil=0, braking=false, step=0;
  const random=(a,b)=>a+(b-a)*Math.random();
  try {
    const stored=JSON.parse(localStorage.getItem(key));
    for(const k in names)if(Number.isFinite(stored?.[k]))levels[k]=Math.max(0,Math.min(100,stored[k]));
    levels.mute=stored?.mute===true;
  }catch{}
  function apply(){
    for(const k in buses)buses[k].gain.setTargetAtTime(k==='master'&&levels.mute?0:levels[k]/100,ctx.currentTime,.012);
    for(const input of document.querySelectorAll('.mix input')){
      const k=input.name;
      if(k==='mute')input.checked=levels.mute;
      else {input.value=levels[k];input.nextElementSibling.textContent=levels[k]+'%';}
    }
  }
  for(const root of document.querySelectorAll('.mix')){
    root.innerHTML='<summary>Sonido</summary>'+Object.entries(names).map(([k,label])=>
      '<label>'+label+'<input type="range" name="'+k+'" min="0" max="100"><output></output></label>').join('')+
      '<label>Silenciar<input type="checkbox" name="mute"></label>';
    root.addEventListener('input',({target:t})=>{
      levels[t.name]=t.name==='mute'?t.checked:t.valueAsNumber;
      apply();
      try{localStorage.setItem(key,JSON.stringify(levels));}catch(e){console.warn('Audio: ajustes temporales',e);}
    });
    root.addEventListener('toggle',()=>{if(root.open)root.scrollIntoView({block:'nearest'});});
  }
  apply();
  async function load(name){
    try{
      const response=await fetch('audio/'+name+'.mp3');
      if(!response.ok)throw Error('HTTP '+response.status);
      buffers[name]=await ctx.decodeAudioData(await response.arrayBuffer());
    }catch(e){console.warn('Audio omitido: '+name,e);}
  }
  function start(){
    if(!window.AudioContext&&!window.webkitAudioContext)return;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        for(const k in names){
          buses[k]=ctx.createGain();
          buses[k].connect(k==='master'?ctx.destination:buses.master);
        }
        apply();
        const t=performance.now();
        for(const name of samples)load(name).then(()=>{
          if(name==='ui'&&live&&ctx.state==='running'&&performance.now()-t<300)
            play('ui','ui',.34);
        });
      }
      live=true;
      ctx.resume().catch(console.warn);
    }catch(e){console.warn('Audio no disponible',e);}
  }
  function fade(v){
    if(!v)return;
    v.gain.gain.setTargetAtTime(0,ctx.currentTime,.009);
    v.src.stop(ctx.currentTime+.05);
  }
  function play(name,bus,vol,rate=1,pan=0,slot=name,loop=false){
    if(!live||!buffers[name])return;
    const src=ctx.createBufferSource(),gain=ctx.createGain();
    src.buffer=buffers[name];src.loop=loop;src.playbackRate.value=rate;
    gain.gain.value=vol;src.connect(gain);
    if(pan&&ctx.createStereoPanner){
      const p=ctx.createStereoPanner();p.pan.value=pan;gain.connect(p);p.connect(buses[bus]);
    }else gain.connect(buses[bus]);
    const map=loop?loops:active;
    fade(map.get(slot));
    const v={src,gain};map.set(slot,v);
    src.onended=()=>{if(map.get(slot)===v)map.delete(slot);};
    src.start(0,loop?random(0,src.buffer.duration):0);
    return v;
  }
  function bed(name,bus,level,rate){
    const v=loops.get(name)||(level>0&&play(name,bus,0,rate,0,name,true));
    if(!v)return;
    const now=ctx.currentTime;
    if(!level&&v.gain.gain.value<.0001){loops.delete(name);fade(v);return;}
    v.gain.gain.setTargetAtTime(level,now,name==='platform'?.24:.105);
    v.src.playbackRate.setTargetAtTime(rate,now,.13);
  }
  function cut(slot){fade(active.get(slot));active.delete(slot);}
  function event(e){
    if(!live)return;
    switch(e.type){
      case 'departed':braking=false;nextDetail=random(3,7);break;
      case 'arrived':
        cut('brake');cut('detail');
        nextDetail=random(2,5);quietUntil=0;
        play('air','train',.19,1.14);
        play('open','train',.48,1.32,0,'door');break;
      case 'closing':
        cut('detail');cut('step');cut('air');
        play('close','train',.62,1.02,0,'door');break;
      case 'pullingAway':case 'sealed':cut('step');break;
      case 'doorImpact':
        play('hit','fx',e.escape ? .86 : .5,random(.74,.87));
        play('knock','fx',.52,.86);break;
      case 'accepted':
        if(e.candidate.isMimic)play('breath','fx',.17,random(.73,.94));
        break;
    }
  }
  function tick(r,dt){
    if(!live)return;
    const speed=Math.min(1,r.speed/21),station=r.phase==='open'||r.phase==='opening';
    const empty=['empty','late-monster','late-civilian'].includes(r.kind);
    const duck=voice ? .48 : 1;
    if(r.phase==='travel'&&r.kind!=='infested'&&!braking&&r.duration-r.elapsed<=1.55){
      braking=true;play('brake','train',.26,1.08);
    }
    nextDetail-=dt;quietUntil-=dt;
    if(nextDetail<=0&&(station||r.phase==='travel')){
      nextDetail=random(5,12);
      if(station&&empty&&Math.random()<.48)quietUntil=random(2,4.5);
      else if(!voice)play(station?'drip':'creak',station?'ambient':'train',random(.065,.15),random(.74,1),random(-.65,.65),'detail');
    }
    const quiet=station&&quietUntil>0;
    bed('motor','train',quiet?0:duck*(.043+.19*speed),.71+.36*speed);
    bed('rails','train',duck*.33*speed,.68+.39*speed);
    bed('platform','ambient',station&&!quiet ? .14 : r.phase==='passing' ? .07 : 0,.87+.025*(r.stop%6));
  }
  function foot(running,near){
    step=(step+1+Math.floor(Math.random()*3))%4;
    play('step'+step,'fx',(.052+near*near*.52)*(running?1.16:1),random(.87,1.06)*(running?1.09:.91),random(-.14,.14),'step');
  }
  function stopRadio(){
    revision++;
    if(voice){voice.onended=null;voice.stop();voice=null;}
  }
  function radio(clips){
    stopRadio();
    if(!live||!clips)return;
    const id=revision,queue=[].concat(clips);
    async function next(delay=0){
      if(id!==revision||!queue.length)return;
      try{
        const data=Uint8Array.from(atob(queue.shift().split(',')[1]),c=>c.charCodeAt(0));
        const clip=await ctx.decodeAudioData(data.buffer);
        if(id!==revision)return;
        voice=ctx.createBufferSource();voice.buffer=clip;voice.connect(buses.radio);
        voice.onended=()=>{if(id===revision){voice=null;next(.26);}};
        voice.start(ctx.currentTime+delay);
      }catch(e){console.warn('Audio de radio',e);next();}
    }
    next();
  }
  function stop(){
    live=false;stopRadio();
    for(const map of [active,loops]){map.forEach(fade);map.clear();}
  }
  return {start,stop,event,foot,tick,radio,stopRadio,
    pause:()=>ctx?.suspend().catch(console.warn),
    click:()=>play('ui','ui',.34,random(.84,1.03)),
    loss:()=>play('knock','fx',.27,.65),
    purge:()=>play('air','fx',.38,1.45),
    detach:()=>play('hit','train',.68,.6),
    get context(){return ctx;},get narration(){return buses.radio;}};
})();
