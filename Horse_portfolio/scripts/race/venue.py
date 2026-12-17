"""Run in an isolated Blender instance with --background --factory-startup --python scripts/race/venue.py.
Module local +X is frontage and +Y is depth. Exported nodes retain presentation layout.
"""
import bpy, math, random, bmesh
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
B=bpy.data
C=bpy.context
assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
root=Path(__file__).resolve().parents[2]
C.preferences.filepaths.save_version=0
rng=random.Random(93)
wood='805131'; pale='bc8351'; oak='633e2a'; dark='362a22'; canvas='f7e5bc'; blue='304745'; red='ab3825'; gold='cc9148'; iron='4b4743'
verts=[];faces=[];tints=[]
def poly(v,f,col,fade=1):
 off=len(verts)
 verts.extend(v);faces.extend([tuple(i+off for i in face) for face in f])
 tint=tuple((q/255)**2.2*fade for q in bytes.fromhex(col))+(1,)
 tints.extend([tint]*len(v))
cube=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def bar(a,b,w,h,col):
 a,b=Vector(a),Vector(b)
 f=(b-a).normalized()
 g=(Vector((0,0,1)) if abs(f.z)<.99 else Vector((1,0,0))).cross(f).normalized()
 up=f.cross(g)
 poly([p+i*w*.5*g+j*h*.5*up for p in (a,b) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],cube,col,.8+rng.random()*.26)
def box(x,y,z,w,d,h,c):bar((x-w/2,y,z),(x+w/2,y,z),d,h,c)
def lathe(zr,color,n=24):
 for a,b,c in zip(zr,zr[1:],color):
  if a==b:continue
  points=[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for z,r in (a,b) for i in range(n)]
  poly(points,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c)
def build(name,x,y=0):
 obj=B.objects.new(name,B.meshes.new(name))
 mesh=obj.data
 mesh.from_pydata(verts,[],faces)
 attr=mesh.color_attributes.new(name="Dye",domain="POINT",type="BYTE_COLOR")
 for i,tint in enumerate(tints):attr.data[i].color=tint
 mesh.update()
 C.scene.collection.objects.link(obj)
 obj.location=(x,y,0)
 mesh.materials.append(material)
 verts.clear();faces.clear();tints.clear()
material=B.materials.new("Larch, coated canvas, painted steel")
material.use_nodes=True
node=material.node_tree.nodes.new("ShaderNodeVertexColor")
node.layer_name="Dye"
shader=next(n for n in material.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
material.node_tree.links.new(node.outputs[0],shader.inputs[0])
shader.inputs["Roughness"].default_value=.81
# A gabled cable canopy on a steep stepped timber bank. An aisle runs between modules.
for j in range(7):
 y=.6+j*.93; z=.94+.43*j
 box(0,y,z-.18,11.96,.935,.36,oak)
 box(0,y-.41,z+.02,11.96,.13,.08,pale)
 box(0,y+.1,z+.39,10.56,.36,.09,wood)
 for x in [-4.9,-2,2,4.9]:box(x,y+.12,z+.16,.12,.18,.42,dark)
 for x in [-5.64,5.64]:box(x,y-.22,z-.09,.65,.49,.17,pale)
box(0,.24,.44,11.98,.24,.86,blue)
box(0,6.95,1.82,11.96,.16,3.72,oak)
for h in [1.08,1.55,1.98]:box(0,.02,h,11.96,.088,.1,pale)
for x in [-5.9,-3,0,3,5.9]:box(x,0,1.35,.1,.12,1.46,wood)
def roof(x,y):
 return 6.25+2.3*(1-abs(x)/6)**1.8+.04*(y-3)**2+.04*y
for x in [-5.84,5.84]:
 for y in [.35,6.83]:
  bar((x,y,0),(x,y,roof(x,y)-.20),.21,.24,wood)
  bar((x,y,4.7),(x-(1 if x>0 else -1)*1.84,y,roof(x,y)-.46),.14,.16,pale)
  box(x,y,5,.24,.26,.18,iron)
 bar((x,.35,4.3),(x,3,6.10),.14,.2,wood)
 bar((x,-1.0,6.12),(x,7.5,6.19),.19,.16,wood)
 bar((x,.12,.6),(x,6.84,3.42),.2,.28,dark)
for y in [.35,6.83]:
 bar((0,y,6.16),(0,y,roof(0,y)-.11),.16,.16,wood)
 box(0,y,6.16,11.94,.23,.2,pale)
 for i in range(-4,4):
  a=i*1.45;b=(i+1)*1.45
  bar((a,y,roof(a,y)-.18),(b,y,roof(b,y)-.18),.12,.16,oak)
for i in range(-8,8):
 x=i*.75
 for j in range(9):
  y=j-1.36
  p=[(a,b,roof(a,b)) for a,b in ((x,y),(x+.75,y),(x+.75,y+1),(x,y+1))]
  poly(p+p[::-1],[(0,1,2,3),(4,5,6,7)],canvas,.93+.06*(i%2))
  if not j:
   bar(p[0],p[1],.062,.12,red)
   bar((x,y,roof(x,y)-.16),(x+.75,y,roof(x+.75,y)-.16),.06,.23,canvas)
build('Stand',0)
# Starter's hut and photo timing balcony
for x in [-1.58,1.58]:
 for y in [-1.58,1.58]:
  bar((x,y,0),(x,y,9.7),.25,.25,wood)
  bar((x,y,.42),(-x,y,5.0),.1,.18,pale)
  bar((x,y,.48),(x,-y,5.0),.13,.17,pale)
  bar((x,y,7.6),(x*1.37,y*1.37,9.26),.1,.16,pale)
  bar((x*1.58,y*1.58,9.16),(0,0,11.5),.16,.18,dark)
  box(x,y,7.31,.28,.28,.22,iron)
for z in [4.97,5.22,6.8,7.03,9.15]:
 box(0,0,z,4.76,4.76,.205,pale if z in [5.22,7.03] else dark)
box(0,0,6,3.54,3.54,1.51,blue)
box(0,0,7.45,3.38,3.38,.77,wood)
box(0,0,8.43,2.75,2.75,1.46,'242e2a')
for i in range(4):
 a=i*pi/2;b=a+pi/2
 def corner(ang,r):return (cos(ang)*r-sin(ang)*r,sin(ang)*r+cos(ang)*r,9.19)
 poly([corner(a,2.53),corner(b,2.53),(0,0,11.5)],[(0,1,2)],red)
 bar(corner(a,2.53),corner(b,2.53),.1,.22,oak)
 bar((0,0,11.5),corner(a,2.53),.072,.08,gold)
bar((0,0,11),(0,0,14.65),.12,.12,oak)
build('Officials',11)
# Light paddock awning
for i in range(4):
 x,y=[(-3,-3),(3,-3),(3,3),(-3,3)][i];a,b=-y,x
 bar((x,y,0),(x,y,3.12),.10,.1,iron)
 bar((x,y,2.9),(a,b,2.9),.07,.32,canvas)
 bar((x,y,2.68),(a,b,2.68),.07,.13,blue)
 for k in range(8):
  pts=[((x+(a-x)*t)*r,(y+(b-y)*t)*r,3.05+2.02*(1-r)**2) for t,r in [(0,1-k/8),(1,1-k/8),(1,1-(k+1)/8),(0,1-(k+1)/8)]]
  poly(pts,[(0,1,2,3)],canvas)
 bar((x,y,3.08),(x*1.24,y*1.24,0),.026,.026,iron)
bar((0,0,0),(0,0,5.68),.08,.08,wood)
box(0,0,.39,4,1.26,.82,red)
box(0,0,.85,4.2,1.4,.094,pale)
build('Pavilion',19)
# Drums: rolled rims, chime, two strengthening hoops, ivory centre band & bung.
lathe([(0,.235),(.017,.265),(.04,.265),(.048,.252),(.246,.252),(.252,.266),(.27,.266),(.28,.252),(.318,.252),(.61,.252),(.65,.252),(.658,.266),(.68,.266),(.69,.252),(.89,.252),(.9,.267),(.92,.267),(.92,.235),(.902,.235),(.902,0)], [dark,iron,iron,red,oak,iron,iron,red,canvas,red,oak,iron,iron,red,iron,iron,pale,iron,red])
box(.156,0,.91,.058,.058,.03,iron)
bar((0,0,.89),(0,0,2.52),.033,.033,canvas)
box(0,0,2.52,.062,.062,.046,gold)
build('Drum',25)
for z in [.44,.84,1.27]:box(0,0,z,3.98,.1,.145,canvas if z>1 else pale)
box(-1.97,.1,.71,.145,.16,1.48,wood)
box(-1.97,.1,1.45,.165,.18,.063,iron)
build('Fence',28)
for o in C.scene.objects: print(o.name,len(o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models-src/race/venue.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/race/venue.glb'),export_vertex_color='ACTIVE', export_animations=False)
