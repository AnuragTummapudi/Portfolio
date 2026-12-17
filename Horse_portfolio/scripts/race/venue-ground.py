"""Seamless groomed footing. A six-metre tile lit from the same end as the Alpine sun."""
from pathlib import Path
import numpy as np,subprocess
N=1024
r=np.random.default_rng(41871)
z,x=np.indices((N,N),dtype=float)
def grain(size):
 n=r.normal(size=(N,N))
 for i in range(size):
  n=(n+np.roll(n,1,0)+np.roll(n,1,1)+np.roll(n,-1,1)+np.roll(n,-1,0))*.2
 return n/n.std()
soil=grain(1)*.7+grain(4)*.46+grain(11)*.43+grain(30)*.23
furrows=np.cos((x*58+np.cos(2*np.pi*z/1024)*.9+grain(4)*.12)*2*np.pi/N)
soil+=furrows*.64+r.normal(size=soil.shape)*.46
# Gouges and kicked-out clumps at irregular orientations.
def marks(count,w,hoof):
 yy,xx=np.mgrid[-w:w,-w:w]
 for _ in range(count):
  i,j=r.integers(0,N,2)
  ang=r.normal()*(.28 if hoof else 3.14)
  u=(xx*np.cos(ang)-yy*np.sin(ang))/r.uniform(.25*w,.57*w)
  v=(yy*np.cos(ang)+xx*np.sin(ang))/r.uniform(.36*w,.71*w)
  rho=np.hypot(u,v)+r.normal(0,.08,u.shape)
  if hoof:
   dose=-2*np.exp(-1.3*rho*rho)-4.5*np.exp(-35*(rho-.77)**2)*(v>-.41)+2.3*np.exp(-28*(rho-1.08)**2)
  else:
   dose=r.uniform(.8,3.4)*(1-np.clip(rho,0,1)**3)
  soil[(yy+i)%N,(xx+j)%N]+=dose
marks(92,23,True)
marks(6400,6,False)
dx=np.roll(soil,1,1)-np.roll(soil,-1,1)
dz=np.roll(soil,1,0)-np.roll(soil,-1,0)
tone=(soil*.053 +dx*.06-dz*.097+grain(4)*.052)
tile=np.clip(np.array([188,139,93])+tone[:,:,None]*np.array([127,116,99]),25,255).astype('uint8')
dst=Path(__file__).resolve().parents[2]/'public/race/venue-ground.webp'
subprocess.run(['cwebp','-q','79','-o',str(dst),'--','-'],input=f'P6\n{N} {N}\n255\n'.encode()+tile.tobytes(),check=True)
