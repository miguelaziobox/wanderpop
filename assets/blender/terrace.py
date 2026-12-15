"""Produce a metre-scale, palette indexed café terrace from a blank Blender scene."""
import bpy, json, math
from math import sin,cos,pi
from pathlib import Path
assert bpy.context.mode=='OBJECT' and bpy.context.scene.unit_settings.scale_length==1
def face(k,pts):
    cards.append([k,*[[round(float(v),3) for v in p] for p in pts]])
def piece(k):
    obj=bpy.context.object
    obj.name='WanderPop_terrace_'+str(k)
    bpy.context.view_layer.update()
    mesh=obj.data
    mesh.calc_loop_triangles()
    for tri in mesh.loop_triangles:
        face(k,[obj.matrix_world@mesh.vertices[i].co for i in tri.vertices])
def drum(x,y,z,r,s,h,k,n=8):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=s,depth=h,location=(x,y,z))
    piece(k)
def board(x,y,z,w,d,h,k):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),scale=(w,d,h))
    piece(k)
cards=[]
drum(0,0,1.44,.05,.04,3.06,0)
drum(0,0,.78,.62,.62,.09,1,12)
drum(0,0,.08,.33,.23,.22,0)
for i in [-1,1]:
    board(i*.82,0,.44,.47,.52,.085,1)
    for j in [-1,1]:
        board(i*.82,j*.2,.2,.39,.055,.48,0)
    board(i*1.03,0,.72,.07,.53,.49,2)
for i in range(12):
    a,b=i*pi/6,(i+1)*pi/6
    pt=lambda angle,r,z:(r*cos(angle),r*sin(angle),z)
    k=3 if i%2 else 4
    face(k,[(0,0,2.95),pt(a,1.73,2.42),pt(b,1.73,2.42)])
    face(k,[pt(a,1.73,2.42),pt(a,1.73,2.2),pt(b,1.73,2.2),pt(b,1.73,2.42)])
drum(0,0,3,.09,.04,.16,0)
cafe=cards
cards=[]
drum(0,0,.36,.19,.12,1,0)
drum(0,0,2.15,.095,.06,3.15,0)
drum(0,0,3.76,.13,.34,.2,0)
drum(0,0,4.08,.24,.31,.52,5,6)
drum(0,0,4.46,.43,.075,.27,0,6)
drum(0,0,4.65,.08,.04,.22,0)
root=Path.cwd()
(root/'src/world/terrace.json').write_text(json.dumps([cafe,cards],separators=(',',':')))
result={'cafe':len(cafe),'lantern':len(cards)}
