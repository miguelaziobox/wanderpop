"""Alcobaça, west front. Run with Python for JSON or Blender -b -P for both.

Local x runs south, d projects into the square, z starts at the landing.
Width from way 1120306742. Other dimensions and profiles are estimates
from the frontal views, not a survey. See docs/ABBEY_VISIT.md.
"""
import json
from math import cos, sin, pi
from pathlib import Path

STONE, LIGHT, DARK, OAK, SHADE = range(5)
faces = []


def face(k, *points):
    # Three uses triangle fans. Keep strips convex, with outward normals.
    poly = []
    for x, d, z in points:
        p = [round(x, 3), round(-d, 3), round(z, 3)]
        if p not in poly:
            poly.append(p)
    if len(poly) >= 3:
        faces.append([k, *poly])


def box(x, d, z, width, depth, h, k=STONE):
    a, b = width/2, depth/2
    low = [(x+u, d+v, z) for u, v in [(-a,b), (a,b), (a,-b), (-a,-b)]]
    high = [(u, v, z+h) for u, v, _ in low]
    face(k, *high)
    face(k, *reversed(low))
    for i in range(4):
        face(k, low[i-1], low[i], high[i], high[i-1])


def panel(k, d, *points):
    face(k, *((x, d, z) for x, z in points))


def rect(k, d, x, z, w, h):
    a, b = x-w/2, x+w/2
    panel(k, d, (a,z), (b,z), (b,z+h), (a,z+h))


def turn(x, d, profile, k, n=8, ribs=False):
    """Horizontal rings, from the foot to the tip."""
    def ring(z, r):
        return [(x+r*cos(a), d-r*sin(a), z)
                for a in ((i+.5)*2*pi/n for i in range(n))]
    row = ring(*profile[0])
    for z, r in profile[1:]:
        above = ring(z, r)
        for i in range(n):
            face(LIGHT if ribs and i%2 else k, row[i-1], row[i], above[i], above[i-1])
        row = above
    if profile[-1][1]:
        face(k, *row)


def band(x, z, inner, outer, k, n=32, arc=2*pi):
    """An annular strip between (radius, projection) pairs."""
    def point(a, pair):
        r, d = pair
        return x+r*cos(a), d, z+r*sin(a)
    for j in range(n):
        a, b = j*arc/n, (j+1)*arc/n
        face(k, point(a,inner), point(a,outer), point(b,outer), point(b,inner))


def arch(x, z, r, h, d, k, surround):
    spring = z+h-r
    rect(k, d, x, z, 2*r, h-r)
    band(x, spring, (0,d), (r,d), k, 12, pi)
    for R, D, colour in surround:
        band(x, spring, (r,d), (R,D), colour, 12, pi)
        for s in (-1, 1):
            a, b = x+s*r, x+s*R
            points = [(a,d,z), (b,D,z), (b,D,spring), (a,d,spring)]
            face(colour, *points[::s])
        r, d = R, D


def portal():
    # A recessed, two-leaf timber door under receding pointed archivolts.
    spring = 4.42
    def curve(s, r, d, j):
        a = j*pi/30
        return s*r*(2*cos(a)-1), d, spring+1.41*r*sin(a)
    rect(OAK, .38, 0, 0, 4.8, spring)
    for s in (-1, 1):
        for j in range(10):
            face(OAK, (0,.38,spring), *[curve(s,2.4,.38,i) for i in (j,j+1)][::s])
        for x in (.61, 1.77):
            for z, h in ((.13,2.67),(3.04,1.14),(4.57,.79)):
                rect(DARK,.41,s*x,z,1.03,h)
                rect(OAK,.44,s*x,z+.085,.88,h-.17)
        arch(s*1.17,0,.78,2.62,.49,DARK,[(.88,.54,OAK)])
    box(0,.5,0,.09,.13,7.23,SHADE)
    box(0,.53,4.27,4.8,.14,.17,SHADE)
    r, d = 2.4, .38
    for i in range(6):
        for step, depth, k in [(.14,.28,SHADE),(.20,.17,LIGHT),(.12,-.04,STONE)]:
            R, D = r+step, d+depth
            for s in (-1, 1):
                for j in range(10):
                    strip = [curve(s,r,d,j),curve(s,R,D,j),curve(s,R,D,j+1),curve(s,r,d,j+1)]
                    face(k, *strip[::s])
                points = [(s*r,d,0),(s*R,D,0),(s*R,D,spring),(s*r,d,spring)]
                face(k, *points[::s])
            r, d = R, D
        for s in (-1, 1):
            x = s*(r-.22)
            turn(x,d-.11,[(0,.27),(.51,.27),(.68,.19),(4.08,.19),(4.27,.28),(4.46,.28)],LIGHT)
            box(x,d-.12,4.36,.53,.58,.17,STONE)


def rose():
    z = 16.23
    band(0,z,(0,2.82),(2.72,2.82),DARK,48)
    # Eight large foils alternate with eight drops. Keep the centre open.
    for i in range(16):
        a = i*pi/8
        def radial(r, t=0):
            return r*cos(a)-t*sin(a), z+r*sin(a)+t*cos(a)
        x, y = radial(2.07 if i%2==0 else 2.21)
        def foil(j, outside):
            t = j*pi/8
            r = (.43 if outside else .215)+.042*cos(4*t)
            if i%2:
                r = (.302 if outside else .12)*(1-.24*cos(t))
            return x+r*cos(a+t), y+r*sin(a+t)
        for j in range(16):
            panel(LIGHT,2.97,foil(j,False),foil(j,True),foil(j+1,True),foil(j+1,False))
        panel(STONE,2.98,radial(1.63,-.17),radial(1.63,.17),radial(1.29))
        for s in (-1,1):
            x,y = radial(1.75,s*.29)
            band(x,y,(0,2.99),(.119,2.99),LIGHT,7)
    for r,R,d,D,k in [(1.4,1.6,3,3,LIGHT),(2.39,2.59,3,3,LIGHT),
                      (2.59,2.8,3,3.04,STONE),(2.8,3.04,3.04,3.24,SHADE),
                      (3.04,3.17,3.24,3.37,LIGHT),(3.17,3.41,3.37,3.42,STONE),
                      (3.41,3.53,3.42,3.56,LIGHT),(3.53,3.76,3.56,2.75,SHADE)]:
        band(0,z,(r,d),(R,D),k,48)


def statue(x,d,z,h):
    """Faceted robe, mantle, bent arms and head on a corbel."""
    def profile(*rows):
        return [(z+u*h,r*h) for u,r in rows]
    turn(x,d,profile((-.19,.06),(-.07,.26),(0,.26)),STONE)
    turn(x,d,profile((0,.212),(.53,.121),(.74,.185),(.82,.08)),LIGHT)
    turn(x,d,profile((.79,.075),(.9,.112),(.98,.094),(1,.038)),STONE)
    panel(STONE,d+.168*h,(x-.18*h,z+.03*h),(x-.05*h,z+.05*h),(x+.07*h,z+.57*h))
    for s in (-1,1):
        points = [(-.02,.52),(.175,.61),(.14,.74),(.015,.6)]
        panel(LIGHT,d+.18*h,*[(x+s*u*h,z+v*h) for u,v in points[::s]])
        panel(STONE,d+.201*h,*[(x+s*u*h,z+v*h) for u,v in
                              [(.07,.01),(.16,.01),(.09,.43)]][::s])
    turn(x,d,profile((.94,.104),(.98,.121),(1.04,.062)),LIGHT)


def pilaster(x,d,z,h,w):
    for y, t, width, depth, k in [(0,.36,1.39,.72,SHADE),(.36,.44,1.27,.7,LIGHT),
                                (.8,h-1.98,1,.48,STONE),(h-1.18,.24,1.12,.64,LIGHT),
                                (h-.94,.66,1.26,.78,STONE),(h-.28,.28,1.49,.94,LIGHT)]:
        box(x,d,z+y,w*width,depth,t,k)
    rect(LIGHT,d+.256,x,z+1,.77*w,h-2.37)
    for s in (-1,1):
        band(x+s*w*.46,z-.59+h,(.068,d+.41),(.2,d+.44),LIGHT,9)
    for j in (-1,0,1):
        u=x+j*w*.24
        panel(LIGHT,d+.405,(u-.14,z+h-.58),(u,z+h-1.11),(u+.14,z+h-.58))


def belfry(x):
    # Four corner piers, open in all four directions. The bell hangs inside.
    mid = -.44
    for s in (-1,1):
        for t in (-1,1):
            box(x+s*2.7,mid+t*2.7,23.58,2.72,2.72,7.8)
        pilaster(x+s*3.04,3.76,23.58,7.91,1.14)
        box(x+s*4.08,mid-3.1,23.58,.42,1.19,7.83,LIGHT)
    for j in range(4):
        def wall(u,v,z):
            a = j*pi/2
            return x+u*cos(a)+v*sin(a),mid+v*cos(a)-u*sin(a),z
        for i in range(12):
            def rim(t,r=1.34,v=4.06):
                a = t*pi/12
                return wall(r*cos(a),v,28.76+r*sin(a))
            a,b = rim(i),rim(i+1)
            face(STONE,b,a,(*a[:2],31.41),(*b[:2],31.41))
            face(SHADE,a,b,rim(i+1,v=1.34),rim(i,v=1.34))
            face(LIGHT,a,rim(i,1.64,4.2),rim(i+1,1.64,4.2),b)
        for s in (-1,1):
            points = [wall(s*1.34,4.06,23.58),wall(s*1.64,4.2,23.58),
                      wall(s*1.64,4.2,28.76),wall(s*1.34,4.06,28.76)]
            face(LIGHT,*points[::s])
    box(x,mid,29.24,.19,.2,2.25,DARK)
    box(x,mid+1,26.67,3.22,.42,.45,OAK)
    box(x,mid+.53,26.69,.24,1.2,2.78,DARK)
    turn(x,mid+1,[(24.64,.94),(24.83,.96),(25.17,.71),(26.3,.52),(26.68,.22)],DARK,12)
    turn(x,mid+1,[(24.21,.06),(24.33,.16),(24.74,.11)],OAK)
    for z,w,h,k in [(31.38,8.52,.46,SHADE),(31.84,8.92,.31,STONE),
                    (32.15,9.48,.26,LIGHT),(32.41,7.82,.73,STONE),(33.14,8,.21,LIGHT)]:
        box(x,mid,z,w,w,h,k)
    turn(x,mid,[(33.35,3.76),(34.04,2.91),(34.84,2.62),(35.46,2.12),
                (35.96,1.05)],STONE,24,True)
    turn(x,mid,[(35.96,1.04),(36.17,.89),(37.38,.89),(37.63,1.12),
                (38.11,.41),(38.53,.61),(39.88,.16),(40.33,0)],STONE,12,True)
    for j in range(-7,8):
        box(x+j*.57,mid+4.4,31.82,.29,.45,.28,LIGHT)
    for s in (-1,1):
        for t in (-1,1):
            u,v = x+s*3.24,mid+t*3.24
            box(u,v,33.35,1.12,1.12,.53)
            turn(u,v,[(33.88,.47),(34.38,.62),(34.57,.22),(35.68,.08),(35.91,0)],LIGHT)


def front():
    box(0,-.08,-1.98,26.8,.72,25.56)
    # Leave the centre recessed up to the point of the arch.
    for s in (-1,1):
        box(s*9.28,1.52,-1.98,8.48,2.52,13.43)
        for i in range(10):
            def top(j):
                a = j*pi/30
                return s*5.16*(2*cos(a)-1),4.42+1.41*5.16*sin(a)
            a,b = top(i),top(i+1)
            panel(STONE,2.78,*[b,a,(a[0],11.46),(b[0],11.46)][::s])
    box(0,1.5,11.44,26.82,2.5,12.12)
    portal()
    rose()
    for z, h, k, depth in [(11.43,.31,LIGHT,3.54),(11.74,1,SHADE,3.27),
                            (12.74,.35,LIGHT,3.62),(21.22,.34,LIGHT,3.48),
                            (21.56,1.29,STONE,3.25),(22.85,.44,SHADE,3.59),(23.29,.3,LIGHT,3.99)]:
        box(0,depth/2,z,27.54,depth,h,k)
    for i in range(-23,24):
        u=i*.57
        panel(STONE,3.29,(u-.25,12.25),(u,11.89),(u+.25,12.25),(u,12.61))
        band(u,12.25,(0,3.32),(.11,3.32),LIGHT,6)
        box(i*.58,3.54,23.01,.26,.48,.29,LIGHT)
    for s in (-1,1):
        x = s*8.97
        for u in (s*6.14, s*12.23):
            pilaster(u,3.04,0,11.48,1.26)
            pilaster(u,3.04,13.09,8.14,1.27)
            box(u,3.15,11.7,2.05,1.04,1.37)
            statue(u,3.66,13.64,3.24)
        for z in (.14,1.26,1.57):
            box(x,2.96,z,8.83,.56,.27,LIGHT)
        arch(x,4.85,1.03,4.46,2.83,SHADE,[(1.19,3.13,STONE)])
        box(x,3.15,4.71,2.22,1.22,.25,LIGHT)
        box(x,3.03,4.18,1.05,.8,.67,STONE)
        statue(x,3.4,5.08,3.09)
        turn(x,3.33,[(8.17,.82),(8.56,1.39),(8.81,1.18),(9.28,1.06),
                     (9.77,.58),(10.75,.23),(11.29,0)],STONE,10,True)
        for t in (-1,1):
            turn(x+t*.95,3.7,[(8.18,.08),(8.8,.23),(10.2,0)],LIGHT)
        arch(x,13.11,.94,4.25,2.82,DARK,[(1.12,3.09,SHADE),(1.32,3.18,LIGHT)])
        for z in (14.2,15.28,16.36):
            rect(SHADE,2.89,x,z,1.89,.062)
        rect(SHADE,2.9,x,13.12,.068,4.22)
        for t in (-1,1):
            panel(LIGHT,2.99,*[(x+t*u,z) for u,z in
                  [(0,18.48),(1.34,17.42),(.18,18.91)]][::t])
        turn(x,3,[(18.53,.1),(18.98,.4),(19.65,.21),(20.3,0)],STONE)
        belfry(x)
    # Marian niche with scrolled shoulders, broken crown and stone cross.
    box(0,1.24,23.58,5.04,3.63,8.08)
    arch(0,25.12,.94,4.77,3.1,SHADE,[(1.11,3.31,LIGHT)])
    statue(0,3.4,25.46,3.05)
    box(0,3.45,24.51,2.3,1,.75,LIGHT)
    turn(0,3.61,[(21.37,.1),(22.29,.86),(23.45,1.11),(24.53,.84)],STONE)
    panel(SHADE,4.75,(-.59,22.64),(0,22.18),(.59,22.64),(.59,23.67),(-.59,23.67))
    for u,z in [(0,22.53),(-.31,22.95),(0,22.95),(.31,22.95),(0,23.36)]:
        rect(LIGHT,4.78,u,z-.12,.2,.24)
    for s in (-1,1):
        pilaster(s*1.83,3.43,23.57,7.99,.89)
        box(s*3.35,2.05,23.58,2.1,2.17,1.61)
        panel(STONE,3.12,*[(s*2.39,24.7),(s*4.32,25.5),(s*2.39,29.3)][::s])
        for x,z,r in [(3.14,25.75,1.2),(1.45,33.39,.8)]:
            band(s*x,z,(0,3.28),(r,3.33),STONE,18)
            for i in range(24):
                def scroll(j,w):
                    a = j*pi/7
                    rad = r*(1-.036*j-w)
                    return s*(x+rad*cos(a)),z+rad*sin(a)
                panel(LIGHT,3.45,*[scroll(i,.14),scroll(i,0),scroll(i+1,0),scroll(i+1,.14)][::s])
        turn(s*1.96,2.64,[(32.32,.82),(33.51,.71),(34.28,.39),(34.83,0)],STONE)
    box(0,1.74,31.54,5.83,4.37,.83)
    box(0,1.74,32.21,6.43,4.67,.24,LIGHT)
    turn(0,2.47,[(32.43,.84),(33.21,.36),(33.36,.41)],LIGHT)
    box(0,2.47,33.32,.29,.34,3.56,LIGHT)
    box(0,2.47,35.63,1.71,.35,.27,LIGHT)


def export_blend(path):
    import bpy
    vertices, polygons = [], []
    for _, *poly in faces:
        polygons.append(list(range(len(vertices),len(vertices)+len(poly))))
        vertices.extend(poly)
    mesh = bpy.data.meshes.new("West_Front")
    mesh.from_pydata(vertices,[],polygons)
    attr = mesh.attributes.new("paper","INT","FACE")
    for record, f in zip(attr.data, faces):
        record.value = f[0]
    collection = bpy.data.collections.new("Alcobaca")
    collection.objects.link(bpy.data.objects.new("West_Front",mesh))
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.data.libraries.write(str(path), {collection})


if __name__ == '__main__':
    import sys
    front()
    root = Path(__file__).resolve().parents[2]
    (root/"src/world/abbey.json").write_text(json.dumps(faces,separators=(',',':')),encoding='utf8')
    if 'bpy' in sys.modules:
        export_blend(root/"output/WestFront.blend")
    print(f"Alcobaca: {len(faces)} faces")
