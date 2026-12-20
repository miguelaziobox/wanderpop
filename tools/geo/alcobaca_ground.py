"""Alcobaça terrain inlays. Run from repository root with Shapely >=2.1.
Uses the OSM map extract from public_realm.py and Phase 32 deck export.
Binary records: material plus three XY pairs in sixteenths of a metre from
the urban grid SW corner, all little-endian uint16. Heights stay dynamic.
"""
import json, math, random
import shapely as sh
import numpy as np
from shapely import affinity
from alcobaca_setbacks import base, read, root, local

source=json.loads((root/'output/city17.json').read_text(encoding='utf-8-sig'))['elements']
nodes={e['id']:local(e['lon'],e['lat']) for e in source if e['type']=='node'}
ways={e['id']:e for e in source if e['type']=='way'}
bounds=sh.box(-1678,-1758,1454,2078)
grid=read(base/'urban_grid.json')
assert grid['cols']==393 and grid['rows']==481 and grid['stepM']==8
assert math.dist(local(*grid['boundsWgs84'][:2]),(-1680,-1760))<.01
rng=random.Random(34)
union=sh.union_all
def polygons(g):
    return [p for p in sh.get_parts(g) if p.geom_type=='Polygon' and p.area>.02]

def oriented(p):
    pts=list(p.minimum_rotated_rectangle.exterior.coords)
    a,b=max(zip(pts,pts[1:]),key=lambda t:math.dist(*t))
    return math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))%180

def turn(p,angle):
    return affinity.rotate(p,angle,origin=(0,0))

residential=[]; lots=[]; spaces=[]; lawns=[]; gardens=[]; fields=[]; squares=[]; exclusion=[]
for id,e in ways.items():
    t=e.get('tags',{})
    if len(e['nodes'])<4 or e['nodes'][0]!=e['nodes'][-1]:continue
    p=sh.Polygon([nodes[n] for n in e['nodes']]).buffer(0).intersection(bounds)
    if p.area<1:continue
    if t.get('amenity')=='parking' and t.get('parking') not in ('underground','multi-storey'):
        lots.append((id,p,t))
    elif t.get('amenity')=='parking_space':spaces.append((p,t))
    elif t.get('leisure') in ('garden','park'):gardens.append(p)
    elif t.get('landuse')=='residential':residential.append(p)
    elif t.get('landuse') in ('meadow','grass') or t.get('natural')=='grassland':lawns.append(p)
    elif t.get('landuse') in ('orchard','allotments','farmland'):fields.append(p)
    elif t.get('highway')=='pedestrian' and t.get('area')=='yes':squares.append(p)
    elif t.get('leisure') in ('pitch','track','swimming_pool') or t.get('natural')=='water':exclusion.append(p)

# Buffer the actual street graph. Exclude paths and estimated unnamed rural
# lanes from sidewalk generation. Honour explicit sides in the OSM way direction.
buildings=union([sh.Polygon(r[0],r[1:]).buffer(0) for group in read(base/'overview.json').values() for _,_,r in group])
built=buildings.buffer(42,quad_segs=2).simplify(.4)
masks=[];walks=[];verges=[]
graph=read(base/'pedestrian_graph.json')
extra=read(base/'extra_roads.json')
points={n['id']:local(n['lon'],n['lat']) for n in graph['nodes']+extra['nodes']}
seen=set()
for e in graph['edges']+extra['edges']:
    a,b=e['from'],e['to']
    if (b,a) in seen or (a,b) in seen:continue
    seen.add((a,b))
    h=e['highway']
    line=sh.LineString([points[a],points[b]])
    if line.length<.025:continue
    w={'primary':3.5,'secondary':2.7,'tertiary':2.7,'residential':2.1,'unclassified':2.1,'steps':.83,'footway':.83,'path':.83}.get(h,1.45)
    if h=='trunk_link':w=2.1 if e['lanes']==1 else 3.5
    masks.append(line.buffer(w+.30,quad_segs=4))
    if h=='trunk_link':
        # Grass shoulders, no pavement on the access road.
        verges.append(line.buffer(w+2,quad_segs=4))
        continue
    way=ways.get(int((e.get('osmId') or '0').split('/')[-1]),{})
    t=way.get('tags',{})
    side=t.get('sidewalk','')
    if side in ('no','none','separate') or t.get('bridge') or w<2:continue
    if not side and (not line.intersects(built) or (h=='unclassified' and not e.get('name'))):continue
    width=1.65 if w>=2.7 else 1.28
    if side in ('left','right'):
        direction=1 if side=='left' else -1
        ids=way['nodes']
        if int(a[2:]) in ids and int(b[2:]) in ids and ids.index(int(a[2:]))>ids.index(int(b[2:])):direction*=-1
        walks.append(line.buffer(direction*(w+width+.4),single_sided=True))
    else:walks.append(line.buffer(w+width+.4,quad_segs=4))
    if w>=2.7:verges.append(line.buffer(w+width+1.6,quad_segs=4))
print('Mapped lots, spaces, gardens, grass, fields',len(lots),len(spaces),len(gardens),len(lawns),len(fields),flush=True)
realm=read(base/'realm.json')
water=union([sh.LineString([nodes[n] for n in e['nodes']]).buffer(5.45 if e['tags']['waterway']=='river' else 2.85,quad_segs=2)
    for e in ways.values() if e.get('tags',{}).get('waterway') in ('river','stream','canal') and not e['tags'].get('tunnel')])
reserve=union(exclusion+[water,buildings,sh.Polygon(realm['field']).buffer(18)]+[sh.Polygon(p) for p in realm['courts']])
streets=union(masks).simplify(.075)
# Include curved shoulders that deviate from the original survey lines.
deck=sh.polygons(np.fromfile(root/'output/deck32.bin').reshape(-1,3,3)[:,:,:2])
index=sh.STRtree(deck)

# Quantization can move a vertex by 4.5 cm, reserve an extra margin.
inner=streets.buffer(-.095,quad_segs=2)
sh.prepare(inner)
gaps=deck[~sh.covers(inner,deck)]
if len(gaps):streets=union([streets,union(gaps).buffer(.17,quad_segs=3)])
free=bounds.difference(reserve).difference(streets)
print('Street mask ready',len(gaps),flush=True)

# Cut each paper polygon at every terrain diagonal. Every internal vertex
# samples the same triangle as the DGT mesh, even on steep slopes.
xx,yy=np.meshgrid(np.arange(-1680,1456,8),np.arange(-1760,2080,8))
xy=np.column_stack([xx.ravel(),yy.ravel()])
cells=sh.polygons(np.concatenate([xy[:,None,:]+[[0,0],[8,0],[8,8]],xy[:,None,:]+[[0,0],[8,8],[0,8]]]))
tree=sh.STRtree(cells)
records=[]
def emit(kind,g):
    pieces=polygons(g)
    if not pieces:return
    q,k=tree.query(pieces,predicate='intersects')
    cuts=sh.intersection(cells[k],np.array(pieces,dtype=object)[q])
    cuts=cuts[sh.area(cuts)>.001]
    tris=sh.get_parts(sh.constrained_delaunay_triangles(cuts))
    if not len(tris):return
    pts=sh.get_coordinates(tris).reshape(-1,4,2)[:,:3]
    coords=np.rint((pts+[1680,1760])*16).astype(np.int32)
    u=coords[:,1]-coords[:,0];v=coords[:,2]-coords[:,0]
    det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
    coords[det<0]=coords[det<0,::-1]
    out=coords[det!=0].reshape(-1,6)
    records.append(np.column_stack([np.full(len(out),kind),out]).astype('<u2'))
    print(kind,len(out),int(g.area),flush=True)

parking=union([p for _,p,_ in lots]+[p for p,_ in spaces])
sidewalk=union(walks+squares).simplify(.09).intersection(free).difference(parking)
sidewalk=union([p for p in polygons(sidewalk) if p.area>2])
emit(1,sidewalk)
green=free.difference(union([sidewalk,parking]))
garden=union(gardens).intersection(green)
emit(2,garden)
grass=union(lawns+verges).intersection(green).difference(garden)
emit(3,grass)
farms=union(fields).intersection(green).difference(union([grass,garden]))
emit(4,farms)
# Estimate planted yards in the outlying OSM residential blocks. Keep a
# paved apron around houses and a strip for gates next to the sidewalks.
outer=union(residential).intersection(built).difference(sh.Point(0,0).buffer(540))
yard=outer.intersection(green).difference(union([grass,garden,farms]))
yard=yard.difference(buildings.buffer(1.45,quad_segs=1)).difference(sidewalk.buffer(.9,quad_segs=1))
yard=yard.buffer(-1.6,quad_segs=1).buffer(1.5,quad_segs=1).simplify(.24).intersection(yard)
yards=union([p for p in polygons(yard) if p.area>32])
emit(9,yards)
emit(5,parking.intersection(free))

# Perimeter plantings stay inside gardens, away from public paths and
# buildings. Existing sculpted gardens and the monastery cloisters keep
# their hand-placed features.
beds=[]
for p in polygons(garden.buffer(-2.2)):
    if p.area<150:continue
    for d in np.arange(3,p.exterior.length,9.5):
        pt=p.exterior.interpolate(d)
        x,y=pt.x,pt.y
        if -130<x<300 and -240<y<421:continue
        if rng.random()<.54 and all(math.dist((x,y),b[:2])>5 for b in beds):
            beds.append([round(x,2),round(y,2),round(rng.uniform(.68,1.35),2)])
# Narrow cut-paper contour at the lawn edge.
emit(6,garden.difference(garden.buffer(-.44,quad_segs=2)))
# Retain individual mapped charging/accessible spaces. Additional bays are
# estimates fitted to the usable surface, with a 5.7 m internal aisle.
marked=union([p for p,t in spaces])
emit(7,marked.intersection(free))
lines=[];cars=[];bays=0
for p,t in spaces:lines.append(p.boundary.buffer(.074,quad_segs=1))
# Retain a planted tree pit instead of striping through a mapped trunk.
trees=[local(*pt) for pt in read(root/'src/world/treePositions.json')]
trees.extend((x,y) for x,y,*_ in read(base/'groves.json'))
pits=union([sh.Point(x,y).buffer(1.24,quad_segs=3) for x,y in trees if parking.contains(sh.Point(x,y))])
islands=pits.intersection(parking).intersection(free).difference(marked)
emit(10,islands)
occupied=union([marked.buffer(.12),pits])
for id,p,t in sorted(lots,key=lambda e:e[1].area):
    if id==459593529:continue # orthophoto row already rendered by StreetLife
    angle=oriented(p)
    usable=turn(p.intersection(free).difference(occupied),-angle)
    occupied=union([occupied,p])
    if usable.is_empty:continue
    x,y,u,v=usable.bounds
    # Fit the grid with most whole bays. Never draw partial parking spaces.
    best=[]
    sh.prepare(usable)
    for shift in [0,2.4,5.1,7.8,10.2]:
        candidates=[]
        for row in np.arange(y+.2-shift,v-4.8,15.7):
            for depth in [row,row+10.7]:
                if depth<y or depth+4.8>v:continue
                for pos in np.arange(x+.18,u-2.5,2.55):
                    if sh.covers(usable,sh.box(pos-.08,depth-.08,pos+2.63,depth+4.88)):
                        candidates.append((pos,depth))
        if len(candidates)>len(best):best=candidates
    for pos,depth in best:
        bays+=1
        stripe=sh.LineString([(pos,depth),(pos,depth+4.8),(pos+2.55,depth+4.8),(pos+2.55,depth)])
        lines.append(turn(stripe.buffer(.065,quad_segs=1),angle))
        if rng.random()<.24:
            c=turn(sh.Point(pos+1.275,depth+2.4),angle)
            cars.append([round(c.x,2),round(c.y,2),round(math.radians(angle)+rng.choice([-1,1])*math.pi/2,4)])
emit(8,union(lines).intersection(free))
print('Estimated bays, parked cars, plantings',bays,len(cars),len(beds),flush=True)
data=np.concatenate(records)
assert np.all(data[:,1::2]<=3136*16) and np.all(data[:,2::2]<=3840*16)
# Reject any quantization drift onto drivable pavement.
points=data[:,1:].reshape(-1,3,2)/16- [1680,1760]
hits=index.query(sh.polygons(points),predicate='intersects')[0]
assert len(hits)==0,len(hits)
data.tofile(base/'ground34.bin')
(base/'ground34.json').write_text(json.dumps(dict(cars=cars,beds=beds,bays=bays),separators=(',',':')),encoding='utf8')
