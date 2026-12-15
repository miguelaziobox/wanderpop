import bpy, math, json
from math import sin,cos,pi
parts=[]
def piece(k):
    obj=bpy.context.object
    obj.name="Alcobaca_"+str(k)
    parts.append((obj,k))
def box(x,y,z,w,d,h,k):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),scale=(w,d,h))
    piece(k)
def cone(x,y,z,r,s,h,k):
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=r,radius2=s,depth=h,location=(x,y,z))
    piece(k)
def disk(x,y,z,r,k):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=.11,rotation=(pi/2,0,0),location=(x,y,z))
    piece(k)
def arch(x,y,z,w,h):
    disk(x,y,z+h-w/2,w/2,2)
    box(x,y,z+(h-w/2)/2,w,.11,h-w/2,2)
    for i in [-1,1]:box(x+i*(w/2+.16),y-.07,z+(h-w/2)/2,.32,.24,h-w/2,1)
    for i in range(11):
        a=i*pi/10
        box(x+cos(a)*(w/2+.15),y-.07,z+h-w/2+sin(a)*(w/2+.15),.38,.22,.33+w*.115,1)
        parts[-1][0].rotation_euler.z=0
        parts[-1][0].rotation_euler.y=-a
box(0,-.6,11.2,26.8,1.8,22.4,0)
for z in [1,9.3,10,20.8,22.4]:box(0,-1.6,z,27,.7,.35,1)
for i in [-1,1]:
    x=i*10.4
    box(x,-.1,14.4,5.9,5,28.8,0)
    for z in [1,9.3,10,20.8,22.4,28.4,29]:box(x,-.1,z,6.45,5.65,.43,1)
    for j in [-1,1]:
        box(x+2.55*j,-2.74,14.5,.57,.55,29,1)
        cone(x+2.6*j,-2.25,30,.43,.06,2,1)
        box(i*(6.55+j*.43),-1.85,10.5,.6,.65,21,1)
    cone(x,0,30.5,3.15,1.5,3,0)
    cone(x,0,33,1.5,.15,2,1)
    cone(x,0,34,.24,.14,1.7,3)
    arch(x,-2.68,23.1,2.4,4.35)
    arch(x,-2.68,12,1.9,5.7)
    arch(x,-2.68,1.7,1.7,4.8)
    arch(i*4.55,-1.58,.2,1.65,5.4)
    arch(i*5,-1.58,12,1.1,5.5)
arch(0,-1.58,0,5.1,8.4)
for i in range(4):disk(0,-1.61-i*.13,15.5,3.9-i*.32,[1,3,1,2][i])
for i in range(12):
    a=pi*i/6
    box(1.65*cos(a),-2.13,15.5+1.65*sin(a),2.85,.13,.155,1)
    parts[-1][0].rotation_euler.y=-a
disk(0,-2.23,15.5,.64,1)
for i in [-1,1]:
    box(i*3.6,-1.6,23.65,7.85,.9,.6,1)
    parts[-1][0].rotation_euler.y=i*.365
box(0,-1,26,.36,.33,3.6,3)
box(0,-1,26.5,2,.33,.32,3)
bpy.context.view_layer.update()
faces=[]
for o,k in parts:
    for p in o.data.polygons:
        faces.append([k,*[[round(c,3) for c in o.matrix_world @ o.data.vertices[v].co] for v in p.vertices]])
result={'faces':faces}
