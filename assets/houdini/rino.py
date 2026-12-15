"""Cook front elevations in metres, exterior faces the negative Y axis."""
import hou, json, pathlib, math
root=pathlib.Path(__file__).resolve().parents[2]
obj=hou.node('/obj').createNode('geo','Palacete_Rino')
sop=obj.createNode('python','Carve_window_surrounds')
assert sop.parm('python')
sop.parm('python').set("""
from math import cos,sin,pi
g=hou.pwd().geometry()
for name in ['paper','pattern']:g.addAttrib(hou.attribType.Prim,name,0)
def pane(p,k):
    poly=g.createPolygon()
    for pt in p:
        v=g.createPoint()
        v.setPosition(pt)
        poly.addVertex(v)
    poly.setAttribValue('paper',k)
    poly.setAttribValue('pattern',i)
def card(x,z,w,h,d,k):
    pane([(x+w*a/2,-d,z+h*b/2) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],k)
def arch(x,z,r,R,d,k,start=0,end=pi,n=20):
    def p(a,b):return (x+b*cos(a),-d,z+b*sin(a))
    for j in range(n):
        a,b=[start+(end-start)*(j+t)/n for t in (0,1)]
        pane([p(a,r),p(a,R),p(b,R)]+([p(b,r)] if r else []),k)
# Blue villa. Library of upper and lower sashes, tower triplet and an oculus.
for i in range(4):
    if i==3:
        for r,R,d,k in [(0,.41,.13,2),(.4,.51,.15,1),(.51,.65,.16,0),(.65,.69,.15,1)]:
            arch(0,0,r,R,d,k,0,2*pi,16)
        card(0,-.55,1.56,.16,.17,0)
        card(0,.68,.22,.21,.17,0)
        continue
    for x in ([-.86,0,.86] if i==2 else [0]):
        w=.62 if i==2 else 1.18
        h=1.86 if i==2 else 2.08
        card(x,h/2,w+.42,h,.07,1)
        card(x,h/2,w,h,.101,2)
        card(x,h/2,.07,h,.129,0)
        card(x,h-.16,w,.09,.13,0)
        card(x,-.07,w+.62,.18,.22,0)
        card(x,-.24,w+.38,.15,.19,1)
        for t in [-1,1]:
            card(x+t*(w/2+.065),h/2,.13,h,.15,0)
            card(x+t*(w/2+.12),h-.05,.29,.19,.19,0)
        if i==0:
            card(x,h+.09,w+.44,.23,.17,0)
            card(x,h+.25,w+.64,.14,.19,1)
        else:
            for inner,outer,d,k in [(0,w/2,.1,2),(w/2,w/2+.12,.14,0),(w/2+.12,w/2+.22,.15,1),(w/2+.22,w/2+.27,.16,0)]:
                arch(x,h,inner,outer,d,k,0,pi,12)
            card(x,h,w+.23,.12,.19,0)
            card(x,h+w/2+.17,.21,.35,.2,0)
    if i==2:arch(0,1.24,1.51,1.63,.19,1)
""")
out=obj.createNode("null","OUT_RINO")
out.setInput(0,sop)
out.setDisplayFlag(True)
out.setRenderFlag(True)
obj.layoutChildren()
out.cook(force=True)
assert not sop.errors(),sop.errors()
geo=out.geometry()
groups=[[],[],[],[]]
for p in geo.prims():
    coords=[[round(c,4) for c in v.point().position()] for v in p.vertices()]
    assert all(math.isfinite(c) for xyz in coords for c in xyz)
    groups[p.intAttribValue('pattern')].append([p.intAttribValue('paper'),*coords])
assert all(len(p)>10 for p in groups)
(root/'src/world/rinoWindows.json').write_text(json.dumps(groups,separators=(',',':')))
print(out.path(),geo.boundingBox(),len(geo.points()),len(geo.prims()),sop.warnings())
hou.hipFile.save(str(root/'output/Palacete_Rino.hip'))
