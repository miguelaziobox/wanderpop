"""Bake Alcobaca-only road setbacks from the exact vehicle triangles exported by
ROAD_EXPORT=1 node_modules/.bin/vitest run tests/unit/roads32.test.ts.
Source chunks, street centrelines and observed attributes remain untouched.
"""
import json
import math
from pathlib import Path
import numpy as np
import shapely as s

root=Path(__file__).resolve().parents[2]
base=root/'public/city-data/alcobaca'
def read(p):
    return json.loads(p.read_text(encoding="utf-8"))
origin=read(base/'manifest.json')['mapOrigin']
lat=math.radians(origin['lat'])
R=6378137*math.cos(lat)
def local(x,y):
    return (R*math.radians(x-origin['lon']),R*(math.asinh(math.tan(math.radians(y)))-math.asinh(math.tan(lat))))

def buildings():
    for path in sorted((base/'chunks').glob('*.json')):
        for b in read(path)['buildings']:
            rings=[[local(*point) for point in r] for r in b['footprint']]
            yield b,s.Polygon(rings[0],rings[1:])

def outlines(poly):
    poly=s.orient_polygons(poly)
    return [[[round(x,3),round(y,3)] for x,y in list(r.coords)[:-1]]
            for r in [poly.exterior,*poly.interiors]]

def correspondence(p,cut):
    # Reconnect facade observations to their closest surviving wall.
    old=list(p.exterior.coords)
    new=list(cut.exterior.coords)
    result=[]
    for a,b in zip(old,old[1:]):
        length=math.dist(a,b)
        def cost(i):
            c,d=new[i:i+2]
            diff=abs((a[0]-b[0])*(c[1]-d[1])-(a[1]-b[1])*(c[0]-d[0]))
            return math.dist(a,c)+math.dist(b,d)+diff/max(.01,math.dist(c,d))
        result.append(min(range(len(new)-1),key=cost))
    return result

def bake():
    tri=s.polygons(np.fromfile(root/'output/deck32.bin').reshape(-1,3,3)[:,:,:2])
    index=s.STRtree(tri)
    overview=read(base/'overview.json')
    patches={}
    conflicts=0
    for b,raw in buildings():
        p=raw.buffer(0)
        hits=index.query(p,predicate='dwithin',distance=1.7)
        if not len(hits):
            # Long or concave lots can fit an oriented library box beyond
            # their actual walls. Keep these on the exact polygon too.
            if len(index.query(p.minimum_rotated_rectangle,predicate='dwithin',distance=.9)):
                patches[b['id']]=True
            continue
        chunk=b['chunkId']
        items=overview[chunk]
        slot=min(range(len(items)),key=lambda i:p.centroid.distance(s.Polygon(items[i][2][0]).centroid))
        assert p.centroid.distance(s.Polygon(items[slot][2][0]).centroid)<.35,b['id']
        road=s.union_all(tri[hits])
        conflicts+=p.intersects(road)
        clearance=.75
        if p.distance(road)>clearance:
            # Keep the original footprint here, but avoid oversized library variants.
            patches[b['id']]=True
            continue
        safe=p.difference(road.buffer(clearance,quad_segs=3))
        parts=sorted((q for q in s.get_parts(safe) if q.area>1),key=lambda q:-q.area)
        assert parts,b['id']
        # A few LiDAR bridge labels cover road decks. Keep substantial wings
        # only; don't turn isolated corner fragments into tiny towers.
        parts=[q for i,q in enumerate(parts) if i==0 or q.area>max(5,p.area*.03)]
        shapes=[]
        for q in parts:
            shape=s.orient_polygons(q.simplify(.105,preserve_topology=True))
            if shape.distance(road)<.58:shape=s.orient_polygons(q)
            rings=outlines(shape)
            rounded=s.Polygon(rings[0],rings[1:])
            assert rounded.is_valid and not len(index.query(rounded,predicate='intersects')),b['id']
            shapes.append(rings)
        patches[b['id']]={'chunk':chunk,'slot':slot,'shapes':shapes,
            'edges':correspondence(raw,s.Polygon(shapes[0][0]))}
    dest=root/'src/world/alcobacaSetbacks.json'
    dest.write_text(json.dumps(patches,separators=(',',':')),encoding='utf-8')
    print('Intersecting footprints',conflicts,'setbacks',sum(v is not True for v in patches.values()),'including nearby',len(patches))
if __name__=='__main__':bake()
