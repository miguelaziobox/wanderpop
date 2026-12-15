import hou,json,pathlib
root=pathlib.Path(__file__).resolve().parents[2]
obj=hou.node('/obj').createNode('geo','Alcobaca')
sop=obj.createNode('python','Cut_sash')
assert sop.parm('python')
sop.parm('python').set("""
g=hou.pwd().geometry()
g.addAttrib(hou.attribType.Prim,'paper',0)
def card(x,y,z,w,h,k):
    p=g.createPolygon()
    for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
        v=g.createPoint()
        v.setPosition((x+i*w/2,y,z+j*h/2))
        p.addVertex(v)
    p.setAttribValue('paper',k)
card(0,-.025,0,1.42,1.92,3)
card(0,-.044,.02,1.3,1.8,1)
card(0,-.064,0,1,1.55,2)
card(0,-.085,0,.07,1.55,1)
card(0,-.085,.25,1,.075,1)
card(0,-.125,-.92,1.55,.14,3)
for i in [-1,1]:
    card(i*.88,-.038,0,.37,1.67,4)
    for z in [-.58,.58]: card(i*.88,-.07,z,.37,.075,3)
""")
out=obj.createNode('null','OUT_SASH')
out.setInput(0,sop)
out.setDisplayFlag(True)
out.setRenderFlag(True)
obj.layoutChildren()
g=out.geometry()
faces=[[p.intAttribValue('paper'),*[[round(c,4) for c in v.point().position()] for v in p.vertices()]] for p in g.prims()]
assert len(faces)==12
(root/'src/world/sash.json').write_text(json.dumps(faces))
print(out.path(),len(g.points()),len(faces))
hou.hipFile.save(str(root/'output/Alcobaca_sash.hip'))
