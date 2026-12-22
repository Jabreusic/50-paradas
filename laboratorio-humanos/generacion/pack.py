import numpy as np, json, glob, struct, io
from PIL import Image
from pathlib import Path
def mk(f):
 a=json.load(open(f)); name=a['id'];bones=a['bones'];B=bytearray()
 G=dict(asset=dict(version='2.0',generator='Parada 50 | HumanForge / MakeHuman CC0'),nodes=[],scene=0,scenes=[dict(nodes=[0])],meshes=[],materials=[],textures=[],images=[],bufferViews=[],accessors=[])
 def add(k,ob):
  G[k].append(ob);return len(G[k])-1
 def view(data):
  i=add('bufferViews',dict(buffer=0,byteOffset=len(B),byteLength=len(data)));B.extend(data);B.extend(b'\0'*(-len(B)%4));return i
 def acc(x,pos=False,sparse=False):
  x=np.ascontiguousarray(x);n=x.shape[0];k=x.size//n
  q=dict(count=n,type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[k],componentType={'f':5126,'H':5123,'B':5121}[x.dtype.char])
  if pos:q.update(min=x.min(0).tolist(),max=x.max(0).tolist())
  if sparse:
   idx=np.flatnonzero(np.any(x!=0,axis=1)).astype('H')
   if not len(idx):idx=np.array([0],'H')
   q.update(sparse=dict(count=len(idx),indices=dict(bufferView=view(idx.tobytes()),componentType=5123),values=dict(bufferView=view(x[idx].tobytes()))))
  else:q.update(bufferView=view(x.tobytes()))
  return add('accessors',q)
 def texture(path,alpha):
  im=Image.open(path);buf=io.BytesIO();mx=2048 if 'skins/' in path else 1024 if 'clothes-' in path or 'hair-' in path else 512
  im.thumbnail((mx,mx),Image.Resampling.LANCZOS)
  if alpha:
   im.convert('RGBA').save(buf,'PNG');mime='image/png'
  else:
   im.convert('RGB').save(buf,'JPEG',quality=92,subsampling=0);mime='image/jpeg'
  return dict(index=add('textures',dict(source=add('images',dict(bufferView=view(buf.getvalue()),mimeType=mime)))))
 shoe=a['meshes'][-1]
 lift=-float(np.fromfile(shoe['att']['position'],'f').reshape(-1,3)[:,1].min())
 for b in bones:b['v'][1]+=lift
 inv=[]
 for b in bones:
  p=b['p'];v=np.array(b['v']);add('nodes',dict(name=b['name'],translation=(v-(bones[p]['v'] if p>=0 else 0)).tolist()))
  if p>=0:G['nodes'][p].setdefault('children',[]).append(len(inv))
  m=np.eye(4);m[3,:3]=-v;inv.append(m)
 G['skins']=[dict(inverseBindMatrices=acc(np.array(inv,'f')),skeleton=0,joints=list(range(len(bones))))]
 for mesh in a['meshes']:
  m=mesh['name'];hair=m.startswith('hair');alpha=mesh['alpha'];pbr=dict(baseColorFactor=mesh['color']+[1],roughnessFactor=mesh['rough'],metallicFactor=0)
  if mesh.get('map'):pbr.update(baseColorTexture=texture(mesh['map'],alpha or hair))
  mat=dict(name=m,pbrMetallicRoughness=pbr,doubleSided=bool(mesh['side']))
  if alpha:mat.update(alphaMode='BLEND')
  if hair:mat.update(alphaMode='MASK',alphaCutoff=.4)
  if mesh.get('normal'):mat['normalTexture']=dict(**texture(mesh['normal'],False),scale=.73)
  idx=np.fromfile(mesh['indices'],'f').astype(int);keep,ind=np.unique(idx,return_inverse=True)
  at={};prim=dict(attributes=at,indices=acc(ind.astype('H')),material=add('materials',mat));ob=dict(primitives=[prim],name=m)
  attrs={k:np.fromfile(path,'f') for k,path in mesh['att'].items()};n=len(attrs['position'])//3
  attrs['position'].reshape(-1,3)[:,1]+=lift
  if m.startswith('clothes_shoes') and name!='vera':
   P=attrs['position'].reshape(-1,3)
   for side,j in [(1,10),(-1,33)]:
    mask=P[:,0]*side>0
    center=np.array(bones[j]['v'])
    for coord in (0,2):
     P[mask,coord]+=(center[coord]-P[mask,coord])*.42*np.clip((P[mask,1]-.103)/.041,0,1)
  if m.startswith('clothes_shoes'):
   P=attrs['position'].reshape(-1,3)
   sel=P[:,1]<.119
   attrs['skinWeight'].reshape(-1,4)[sel]=[1,0,0,0]
   attrs['skinIndex'].reshape(-1,4)[sel]=np.column_stack([np.where(P[sel,0]>0,10,33),np.zeros((sel.sum(),3))])
  for k,data in attrs.items():
   x=data.reshape(n,-1)[keep].copy()
   if k=='position':pos=x
   if k=='uv':uv=x
   if k=='normal':
    normals=x
    norm=np.linalg.norm(x,axis=1);x[norm<1e-5]=[0,1,0];x/=np.linalg.norm(x,axis=1)[:,None]
   if k=='skinWeight':
    x[x<1e-5]=0;x/=x.sum(1)[:,None];w=x
   if k=='skinIndex':continue
   at[dict(position='POSITION',normal='NORMAL',uv='TEXCOORD_0',color='COLOR_0',skinWeight='WEIGHTS_0')[k]]=acc(x,k=='position')
  if mesh.get('normal'):
   faces=ind.reshape(-1,3)
   i,j,k=faces.T;u,v=uv[j]-uv[i],uv[k]-uv[i];d,e=pos[j]-pos[i],pos[k]-pos[i]
   det=u[:,0]*v[:,1]-u[:,1]*v[:,0];det[np.abs(det)<1e-10]=1
   t=(d*v[:,1:]-e*u[:,1:])/det[:,None];b=(e*u[:,:1]-d*v[:,:1])/det[:,None]
   T=np.zeros_like(pos);U=np.zeros_like(pos)
   for row in (i,j,k):np.add.at(T,row,t);np.add.at(U,row,b)
   T-=(T*normals).sum(1)[:,None]*normals
   zero=np.linalg.norm(T,axis=1)<1e-6
   T[zero]=np.cross(normals[zero],np.where((np.abs(normals[zero,0])<.9)[:,None],[1,0,0],[0,1,0]))
   T/=np.linalg.norm(T,axis=1)[:,None]
   at['TANGENT']=acc(np.column_stack([T,np.where((np.cross(normals,T)*U).sum(1)<0,-1,1)]).astype('f'))
  for key,num in [*at.items(),('index',prim['indices'])]:G['bufferViews'][G['accessors'][num]['bufferView']]['target']=34963 if key=='index' else 34962
  if m=='body' or (m.startswith('clothes_') and 'shoes' not in m):
   from ao import occlude
   v=occlude(pos,normals,ind)
   at['COLOR_0']=acc(np.repeat(v[:,None],3,axis=1))
  if m=='body':
   pbr['baseColorFactor']=[.82,.76,.735,1.] if name not in ('dario','noemi') else [1.,.94,.9,1.]
   pbr['roughnessFactor']=.64
  if m.startswith('teeth'):pbr['baseColorFactor']=[.26,.226,.2,1]
  if hair:pbr['roughnessFactor']=.79
  if m.startswith('eyes'):
   iris=np.minimum(np.linalg.norm(uv-[.717,.296],axis=1),np.linalg.norm(uv-[.296,.717],axis=1))
   v=np.clip((.122-iris)/.013,0,1)[:,None]
   at['COLOR_0']=acc((np.array([.65,.68,.7])*(1-v)+v*([.38,.43,.52] if name=='tomas' else [.165,.19,.25] if name in ['noemi','leo','dario'] else [.33,.36,.39])).astype('f'))
  if 'COLOR_0' in at:G['bufferViews'][G['accessors'][at['COLOR_0']]['bufferView']]['target']=34962
  joints=attrs['skinIndex'].reshape(n,4)[keep].astype('B');joints[w==0]=0;at['JOINTS_0']=acc(joints)
  G['bufferViews'][G['accessors'][at['JOINTS_0']]['bufferView']]['target']=34962
  if mesh['expr']:
   ob['extras']=dict(targetNames=list(mesh['expr']));prim['targets']=[dict(POSITION=acc(np.fromfile(path,'f').reshape(n,3)[keep],True,True)) for path in mesh['expr'].values()]
  G['scenes'][0]['nodes'].append(add('nodes',dict(name=m,mesh=add('meshes',ob),skin=0)))
 G.update(buffers=[dict(byteLength=len(B))]);js=json.dumps(G,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 out=struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(B),len(js),0x4E4F534A)+js+struct.pack('<II',len(B),0x004E4942)+B
 Path('lab/modelos/'+name+'.glb').write_bytes(out);print(name,len(out))
for f in glob.glob('build/*.json'):mk(f)
