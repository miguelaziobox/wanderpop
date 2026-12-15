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

    arch(i*5,-1.58,12,1.1,5.5)

for i in range(4):disk(0,-1.61-i*.13,15.5,3.9-i*.32,[1,3,1,2][i])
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
# Additional cut paper layers on the west front. Local +Z points up, -Y faces the square.
def panel(k,depth,points):
    faces.append([k,*[[round(x,3),-depth,round(z,3)] for x,z in points]])
def rect(k,d,x,z,w,h):
    panel(k,d,[(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)])
def hoop(x,z,r,R,d,k,n=24):
    for j in range(n):
        def p(i,r):return x+r*cos(2*pi*i/n),z+r*sin(2*pi*i/n)
        panel(k,d,[p(j,r),p(j,R),p(j+1,R)]+([p(j+1,r)] if r else []))
def lancet(x,z,w,h,r,d,k):
    # Pointed archivolts with a common spring line
    for side in (-1,1):
        if r:rect(k,d,x+side*((w+r)*.5),z*.5,w-r,z)
        elif side<0:rect(k,d,x,z*.5,w*2,z)
        def archpt(j,scale):
            a=pi*j/24
            return x+side*scale*(2*cos(a)-1),z+h*(scale/w)*sin(a)/sin(pi/3)
        for j in range(8):
            seq=[archpt(j,r),archpt(j,w),archpt(j+1,w)]+([archpt(j+1,r)] if r else [])
            panel(k,d,seq if side==1 else seq[::-1])

def figure(x,z,s,d):
    rect(1,d,x,z,.98*s,.25*s)
    panel(0,d+.04,[(x-.37*s,z),(x+.37*s,z),(x+.25*s,z+1.6*s),(x-.24*s,z+1.6*s)])
    panel(1,d+.06,[(x-.32*s,z),(x+.1*s,z),(x+.19*s,z+1.41*s)])
    hoop(x,z+1.84*s,0,.26*s,d+.07,1,9)
    rect(3,d+.08,x+.32*s,z+1.22*s,.052*s,1.94*s)
# The deep reveal of the west door, then slim ribs, capitals and bases.
lancet(0,4.76,2.1,3.33,0,2.02,2)
for i in range(6):
    r=2.06+i*.285
    lancet(0,4.76,r+.29,(r+.29)*1.48,r,2.09+i*.067,[3,1,0,1,3,1][i])
    for sign in (-1,1):
        for z,h in [(1.48,.46),(4.76,.31),(5.03,.095)]:rect(1,2.57,sign*(r+.14),z,.34,h)
rect(3,2.05,0,3.58,.096,5)
for x in [-1.6,-1.16,-.72,-.28,.28,.72,1.16,1.6]:
    rect(3,2.042,x,3.46,.045,4.68)
for z in [2.4,4.6]:rect(3,2.054,0,z,4.14,.074)
for sign in [-1,1]:
    x=sign*5.09
    hoop(x,7.19,0,.93,2.08,3,14)
    rect(3,2.08,x,5.34,1.86,3.71)
    hoop(x,7.19,.88,1.09,2.14,1,16)
    rect(3,2.19,x,6.45,1.78,1.9)
    figure(x,3.6,1.68,2.31)
    rect(1,2.31,x,3.28,2.17,.48)
    rect(0,2.29,x,2.16,1.61,1.89)
    for dx in [-1.12,1.12]:rect(1,2.2,x+dx,5.03,.25,5.65)
    figure(sign*6.66,10.48,1.1,2.57)
    for x in [sign*8.15,sign*12.69]:
        for z in [2,8.95,19.93,27.75,28.09]:rect(1,3.13,x,z,.93,.29)
        figure(x,29.52,.83,3.09)
    for j in range(7):
        rect(1,3.11,sign*10.4+(j-3)*.65,21.67,.17,1.05)
    for j in [-1,1]:
        rect(1,3.07,sign*10.4+j*1.59,24.85,.3,4.44)
    # upper tier volutes
    for r in [.86,.63,.36]:hoop(sign*5.49,23.74,r-.12,r,2.41,1,14)
    for j in range(8):rect(1,2.49,sign*(.39+j*.82),10.99,.18,1.21)
rect(1,2.57,0,11.63,14.58,.24)
# Rose and pierced foils
for row in [(3.88,4.14,2.16,1),(3.36,3.5,2.18,3),(3.11,3.27,2.2,1),(.64,.83,2.37,1),(.82,.93,2.36,3)]:
    hoop(0,15.77,*row,36)
hoop(0,15.77,0,3.12,2.16,2,36)
for j in range(12):
    a=j*pi/6
    def polar(x,y):return x*cos(a)-y*sin(a),15.77+x*sin(a)+y*cos(a)
    for x,r in [(2.46,.63),(1.39,.38)]:hoop(*polar(x,0),r-.105,r,2.29,1,12)
    panel(1,2.31,[polar(.72,-.06),polar(2.94,-.08),polar(2.94,.08),polar(.72,.06)])
    hoop(*polar(3.65,0),0,.136,2.28,1,8)
# Raised central tabernacle
rect(0,2.01,0,24.42,5.95,5.06)
rect(3,2.08,0,24.17,2.28,3.06)
hoop(0,25.69,0,1.14,2.1,3)
figure(0,22.94,1.66,2.28)
for sign in [-1,1]:
    for x in [1.49,2.35]:
        rect(1,2.29,sign*x,24.56,.39,4.22)
        rect(1,2.3,sign*x,26.49,.62,.45)
    figure(sign*2.7,27.24,.75,2.4)
    for dz in [0,.38]:
        panel(1,2.36,[(0,27.89+dz),(0,28.32+dz),(sign*3.64,27.11+dz),(sign*3.64,26.64+dz)][::(-sign)])
rect(3,2.44,0,29.25,.25,2.61)
rect(3,2.44,0,29.84,1.44,.22)
# Merge typed faces into one reusable Blender mesh for inspection and export.
vs=[]; fs=[]
for k,*poly in faces:
    fs.append(list(range(len(vs),len(vs)+len(poly))))
    vs.extend(poly)
mesh=bpy.data.meshes.new("West_Front")
mesh.from_pydata(vs,[],fs)
attr=mesh.attributes.new("paper","INT","FACE")
for record,f in zip(attr.data,faces):record.value=f[0]
obj=bpy.data.objects.new("West_Front",mesh)
collection=bpy.data.collections.new("Alcobaca_19")
collection.objects.link(obj)
from pathlib import Path
root=Path(__file__).resolve().parents[2]
bpy.data.libraries.write(str(root/"output/WestFront19.blend"),{collection})
(root/"src/world/abbey.json").write_text(json.dumps(faces,separators=(',',':')))
result={'faces':len(mesh.polygons),'vertices':len(mesh.vertices),'name':obj.name}
