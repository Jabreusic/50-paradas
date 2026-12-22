from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
import numpy as np
def occlude(v,n,f):
 scene=EmbreeScene()
 mesh=TriangleMesh(scene,np.ascontiguousarray(v,'f'),np.ascontiguousarray(f.reshape(-1,3),'i'))
 total=np.zeros(len(v));wt=total.copy()
 for j in range(96):
  y=(j+.5)/48-1;k=j*2.399963;r=(1-y*y)**.5;d=np.array([r*np.cos(k),y,r*np.sin(k)],'f')
  dot=n@d;mask=dot>.025
  points=v[mask]+n[mask]*.0008
  hit=scene.run(points,np.tile(d,(len(points),1)),dists=np.full(len(points),.065,'f'))
  total[mask]+=dot[mask]*(hit>=0);wt[mask]+=dot[mask]
 ao=total/(wt+1e-7)
 for _ in range(2):
  m=f.reshape(-1,3);avg=ao[m].mean(1)
  ao=ao*.55+.45*np.bincount(f,weights=np.repeat(avg,3),minlength=len(ao))/np.maximum(1,np.bincount(f,minlength=len(ao)))
 return np.clip(1-ao*.86,.21,1).astype('f')
