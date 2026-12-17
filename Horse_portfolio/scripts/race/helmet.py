"""Run in a fresh Blender profile: blender -b --factory-startup -P scripts/race/helmet.py
Local dimensions in mm relative to Head on the mounted bind. X left, Y high, Z face.
The assembly exports at the bone origin in metres; each panel keeps its editing mesh.
"""
import bpy, bmesh
from math import cos, sin, pi, sqrt
from pathlib import Path
from mathutils import Vector
if not bpy.app.background:
    raise RuntimeError('Use background Blender only')
base = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Five Lines riding hat'
def shader(name, color, roughness, metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    node=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    node.inputs['Base Color'].default_value=(*color,1)
    node.inputs['Roughness'].default_value=roughness
    node.inputs['Metallic'].default_value=metal
    m.diffuse_color=(*color,1)
    return m
shell=shader('Cap',(.022,.029,.032),.42)
rim=shader('Nubuck',(.009,.008,.007),.7)
inlay=shader('Inlay',(.48,.183,.066),.32,.58)
def obj(name, material, vertices, faces):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    bm=bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(geo);bm.free()
    for poly in geo.polygons: poly.use_smooth=True
    part=bpy.data.objects.new(name,geo)
    scene.collection.objects.link(part)
    geo.materials.append(material)
    return part
def grid(name,mat,rows,cycle=False):
    n=len(rows[0])
    return obj(name,mat,[p for r in rows for p in r],[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(rows)-1) for j in range(n if cycle else n-1)])
def line(name,mat,points,radius,depth=1):
    rows=[]
    for i,p in enumerate(points):
        c=Vector(p)
        direction=(Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])).normalized()
        axis=direction.cross(Vector((1,0,0)) if abs(direction.x)<.96 else Vector((0,0,1))).normalized()
        b=direction.cross(axis)
        rows.append([c+radius*(cos(j*pi/3)*axis+depth*sin(j*pi/3)*b) for j in range(6)])
    grid(name,mat,rows,True)
def cap(a,t,expand=0):
    h=cos(t)
    return ((101+expand)*h*sin(a), 91+(124+expand)*sin(t)+h*h*(21*cos(a)+6*cos(a)**2), 17+(121+expand)*h*cos(a))
# Double wall, rolled rim, dipped nape and a shorter front edge above the brow.
angles=[i*pi/24 for i in range(48)]
grid('Shell',shell,[[cap(a,t,e) for a in angles] for t,e in
  [(pi/2,-8),(.95,-8),(.45,-8),(.03,-8),(-.016,-6),(-.022,-3),(-.012,-1),(.013,0)]+[(j*pi/28,0) for j in range(1,15)]],True)
grid('Harness band',rim,[[cap(a,t,e) for a in angles] for t,e in [(.069,0),(.065,1),(.008,1.5),(-.025,.6),(-.044,-3),(-.044,-10),(-.01,-11)]],True)
grid('Piping',inlay,[[cap(a,t,1) for a in angles] for t in [.063,.076]],True)
# Rounded flexible peak, sculpted lower edge.
def visor(u,v,w):
    f=(1-u*u)**.7
    return (96*u*(1+.05*v),119-22*u*u-v*(9+4*u*u)+w*f,17+110*sqrt(1-.9*u*u)+v*(61*f+4))
grid('Peak',shell,[[visor(i/16,u,v) for i in range(-16,17)] for u,v in
      [(0,0),(.39,2),(.85,1),(.98,0),(1,-2),(.98,-4),(.5,-5),(0,-6)]])
grid('Peak binding',rim,[[visor(i/16,u,v) for i in range(-16,17)] for u,v in [(.96,1),(1.01,-1),(1.01,-4),(.96,-5)]])
def ridge(x,t,d):
    return (x,91+(124+d)*sin(t)+cos(t)**2*(21*cos(t)+6),17+(121+d)*cos(t))
grid('Crown insert',rim,[[ridge(x,t,2-x*x/285) for x in (-19,-14,0,14,19)] for t in [.12+i*.09 for i in range(33)]])
for side in (-1,1):
    line('Satin trim',inlay,[ridge(side*15,t,2) for t in [.12+i*.09 for i in range(33)]],1)
    for k in range(5):
        grid('Air channel',rim,[[cap(side*(.32+.115*k+a), .18+.26*u, d) for a,d in [(-.04,0),(-.028,1.8),(.027,1.8),(.04,0)]] for u in [0,.14,.88,1]])
    # Two webbing forks pass on either side of the ear. Width changes under the chin.
    line('Cheek strap',rim,[(side*x,y,z) for x,y,z in [(87,102,57),(82,71,55),(77,48,47),(72,21,26),(64,-5,21),(59,-26,32),(48,-45,43),(36,-57,50),(18,-60,53),(0,-61,54)]],6.4,.37)
    line('Rear strap',rim,[(side*x,y,z) for x,y,z in [(76,91,-47),(73,66,-41),(69,33,-21),(66,13,3),(64,-5,21)]],6.5,.4)
    line('Keeper',inlay,[(side*x,y,z) for x,y,z in [(66,1,18),(65,-7,22),(63,-10,23)]],8,.42)
    line('Rivet',inlay,[(side*92,97,69),(side*96,97,69)],3.5)
# Two ribbed slots on the upper bridge.
for x in [-6,6]:
    line('Bridge',shell,[ridge(x,.12+i*.13,2.8) for i in range(23)],2.7,.48)
bpy.ops.wm.save_as_mainfile(filepath=str(base/'models-src/race/helmet.blend'))
bpy.ops.export_scene.gltf(filepath=str(base/'public/race/helmet.glb'),export_yup=True,export_animations=False)
print('Riding hat:',len(scene.objects),'parts.',(base/'public/race/helmet.glb').stat().st_size,'bytes')
