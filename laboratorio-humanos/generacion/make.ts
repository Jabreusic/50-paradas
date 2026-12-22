import {loadHumanPackage,HumanAvatar} from './src/human/runtime';
import {Texture,Vector3} from 'three';
import fs from 'node:fs';
const pkg=await loadHumanPackage('assets',{fetch:async u=>(new Uint8Array(fs.readFileSync(u))).buffer,loadTexture:async u=>Object.assign(new Texture(),{name:u})});
const list=[
['ines',31,0,.46,.49,.4,.14,.13,'young_caucasian_female2','brownlight','ponytail01','#482c24',4,'female_casualsuit01',5,{headOval:.23,cheekBones:.18,chinWidth:-.14,upperLip:.23,eyeBags:.14,browAngle:.12}],
['dario',43,1,.66,.72,.67,.9,.02,'middleage_african_male','brownlight','short01','#241d19',1,'male_casualsuit05',2,{jaw:.25,headSquare:.3,eyeBags:.28,noseWidth:.17,shoulders:.2}],
['tomas',68,1,.54,.37,.41,.04,.1,'old_caucasian_male','grey','short04','#b7b3ad',5,'male_casualsuit01',4,{noseHump:.36,eyeBags:.5,earSize:.16,chinCleft:.3,cheekVolume:-.15}],
['noemi',52,0,.7,.38,.29,.74,.11,'middleage_african_female','brownlight','rehmanpolanski_hair_bun_brown','#32211c',7,'toigo_female_double-breasted_suit',3,{faceFat:.28,headRound:.35,noseLength:-.22,eyeBags:.25,mouthWidth:.2}],
['leo',24,1,.36,.57,.82,.04,.85,'young_asian_male','brownlight','culturalibre_hair_02','#201918',2,'male_casualsuit03',6,{headWidth:-.13,cheekBones:.32,eyeFold:.25,noseDepth:-.13,chinHeight:.17}],
['vera',37,0,.43,.62,.58,.05,.69,'middleage_asian_female','brownlight','toigo_blunt_bob','#2e1917',9,'female_casualsuit02',3,{jaw:-.12,headHeart:.24,noseWidth:-.15,upperLip:.1,cheekVolume:.15}]
];
for(const [id,years,gender,weight,muscle,height,african,asian,skin,eyes,hair,hairColor,eb,outfit,shoes,detail] of list){
 const avatar=new HumanAvatar(pkg), c={age:(years-18)/72,gender,weight,muscle,height,african,asian,caucasian:1-african-asian,skin,eyes,hair,hairColor,eyebrows:'eyebrow00'+eb,eyebrowColor:years>60?'#69605a':'#372421',eyelashes:gender?'eyelashes01':'eyelashes02',clothes:[outfit,'shoes0'+shoes],detail};
 await avatar.setConfig(c);
 const bones=avatar.bones.map((b,i)=>({name:b.name.split(':')[1],p:pkg.manifest.bones[i].parent,v:b.getWorldPosition(new Vector3()).toArray()}));
 if(id==='ines')console.log(bones.slice(0,17));
 let meshes=[];
 avatar.group.traverse(o=>{
  if(!o.isMesh||o.userData.softPass)return;
  const m=o.material,g=o.geometry,name=o.name.replace(/[^a-zA-Z0-9_]/g,'_');
  const write=(k,a)=>{const path='build/'+id+'_'+name+'_'+k;fs.writeFileSync(path,Buffer.from(Float32Array.from(a).buffer));return path};
  const att={};for(let k in g.attributes)att[k]=write(k,g.attributes[k].array);
  let expr={}
  if(o.morphTargetDictionary)for(const [k,keys] of Object.entries({blink:['eyeBlinkLeft','eyeBlinkRight'],alert:['eyeWideLeft','eyeWideRight','browInnerUpLeft','browInnerUpRight'],tension:['browDownLeft','browDownRight','mouthPress','eyeSquintLeft','eyeSquintRight'],unease:['mouthFrown','mouthLeft'],smile:['mouthSmile'],jaw:['jawOpen'],close:['mouthClose']})){
   let arr=new Float32Array(g.attributes.position.array.length);
   for(let key of keys){const a=g.morphAttributes.position[o.morphTargetDictionary[key]].array;for(let i=0;i<a.length;i++)arr[i]+=a[i]}
   expr[k]=write(k,arr);
  }
  meshes.push({name,att,expr,indices:write('index',g.index.array),map:m.map?.name,normal:m.normalMap?.name,color:m.color.toArray(),rough:m.roughness,alpha:m.transparent,cut:m.alphaTest,side:m.side});
 });
 console.log(id,avatar.metrics(),meshes.map(m=>m.name));
 fs.writeFileSync('build/'+id+'.json',JSON.stringify({id,c,years,bones,meshes}));
}
