"""Cook front elevations in metres, exterior faces the negative Y axis."""
import hou, json, pathlib, math
root=pathlib.Path(__file__).resolve().parents[2]
obj=hou.node('/obj').createNode('geo','AlcobacaPortals')
sop=obj.createNode('python','Cut_portals')
assert sop.parm('python')
sop.parm('python').set("""
from math import cos,sin,pi
g=hou.pwd().geometry()
for name in ['paper','church']:g.addAttrib(hou.attribType.Prim,name,0)
def pane(p,k):
    poly=g.createPolygon()
    for pt in p:
        v=g.createPoint()
        v.setPosition(pt)
        poly.addVertex(v)
    poly.setAttribValue('paper',k)
    poly.setAttribValue('church',i)
def card(x,z,w,h,d,k):
    pane([(x+w*a/2,-d,z+h*b/2) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],k)
def arch(x,z,r,R,d,k,start=0,end=pi,n=20):
    def p(a,b):return (x+b*cos(a),-d,z+b*sin(a))
    for j in range(n):
        a,b=[start+(end-start)*(j+t)/n for t in (0,1)]
        pane([p(a,r),p(a,R),p(b,R)]+([p(b,r)] if r else []),k)
for i in range(3):
    # Conceição, Misericórdia and Desterro
    base=[.6,2.1,.38][i]
    h=[4.5,3.8,3.7][i]
    r=[1.32,1.1,1.04][i]
    shoulder=base+h-r
    card(0,(base+shoulder)/2,2*r,shoulder-base,.09,3)
    arch(0,shoulder,0,r,.09,3)
    for s in (-1,1):
        for j in range(2 if i!=2 else 4):
            x=s*(r+.15+j*.24)
            card(x,(base+shoulder)/2,.26,shoulder-base,.15+j*.015,j%2)
            card(x,base+.25,.38,.5,.24,1)
            card(x,shoulder,.37,.22,.24,0)
        for j in range(3):
            card(s*r*.5,base+.52+j*(shoulder-base)/3,r*.8,(shoulder-base)/3-.16,.12,4)
        if i==2:
            for j in range(11):card(s*(r+.69),base+.2+j*.21,.48,.095,.25,0)
    for j in range(3):arch(0,shoulder,r+.21*j,r+.21*(j+1),.2+j*.03,[1,0,1][j])
    card(0,shoulder+r+.35,.36,.83,.3,0)
    if i==1:
        card(0,6.35,4.35,.35,.32,1)
        card(0,7.8,1.7,2.6,.12,1)
        card(0,7.8,1.2,2.1,.14,2)
        for x in [-.3,0,.3]:card(x,7.8,.07,2.1,.16,0)
        for z in [7.3,7.8,8.3]:card(0,z,1.25,.075,.17,0)
    z=[9.4,11.38,6.3][i]
    for j in range(3):
        arch(0,z,0,.74-j*.16,.16+j*.05,[1,0,2][j],0,2*pi,12)
    if i==2:
        for x in [-.84,.84]:card(x,6.3,.19,2,.22,1)
        card(0,7.3,2,.23,.22,1)
        arch(0,8.35,0,.55,.13,1)
        card(0,8,.99,.8,.13,1)
""")
out=obj.createNode("null","OUT_PORTALS")
out.setInput(0,sop)
out.setDisplayFlag(True)
out.setRenderFlag(True)
obj.layoutChildren()
out.cook(force=True)
assert not sop.errors(),sop.errors()
geo=out.geometry()
groups=[[],[],[]]
for p in geo.prims():
    coords=[[round(c,4) for c in v.point().position()] for v in p.vertices()]
    assert all(math.isfinite(c) for xyz in coords for c in xyz)
    groups[p.intAttribValue('church')].append([p.intAttribValue('paper'),*coords])
assert all(len(p)>100 for p in groups)
(root/'src/world/portals.json').write_text(json.dumps(groups,separators=(',',':')))
print(out.path(),geo.boundingBox(),len(geo.points()),len(geo.prims()),sop.warnings())
hou.hipFile.save(str(root/'output/Alcobaca_portals.hip'))
