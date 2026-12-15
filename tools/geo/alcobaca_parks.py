"""Alcobaça-only map furniture proposals and road names from the OSM city extract.
Run at the repo root after the ground34 bake. The client also checks actual road
edges, trees, buildings and previous furniture. Coordinates are estimates.
"""
import json
import math
import random
import shapely as sh
from alcobaca_setbacks import base, read, root, local

source=json.loads((root/'output/city17.json').read_text(encoding='utf-8-sig'))['elements']
nodes={e['id']:local(e['lon'],e['lat']) for e in source if e['type']=='node'}
ways={e['id']:e for e in source if e['type']=='way'}
output=root/'src/world'
def save(path,data):
    (output/path).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
streets={}
for k,e in ways.items():
    t=e.get('tags',{})
    if t.get('highway') and (t.get('name') or t.get('ref')):
        streets['way/'+str(k)]=t.get('name') or t.get('ref')
edges=[e for f in ('pedestrian_graph','extra_roads') for e in read(base/(f+'.json'))['edges']]
save('alcobacaStreetNames.json',{e['osmId']:streets[e['osmId']] for e in edges if not e.get('name') and e.get('osmId') in streets})
ground=read(base/'ground34.json')
cars=sh.MultiPoint([p[:2] for p in ground['cars']])
water=sh.union_all([sh.LineString([nodes[n] for n in e['nodes']]).buffer(5.5) for e in ways.values()
    if e.get('tags',{}).get('waterway') in ('river','stream','canal') and not e['tags'].get('tunnel')])
rng=random.Random(37)
sites=[]
for k,e in ways.items():
    t=e.get('tags',{})
    parking=t.get('amenity')=='parking' and t.get('parking') not in ('underground','multi-storey')
    if k not in [679469054,402708112,278570753,278657729,402708416,518609770,497484190,1119599131] and not parking:continue
    if e['nodes'][0]!=e['nodes'][-1]:continue
    poly=sh.Polygon([nodes[n] for n in e['nodes']]).buffer(0)
    if poly.area<450 or poly.geom_type!='Polygon' or not sh.box(-1640,-1740,1420,2060).covers(poly):continue
    if k==679469054:park=list(poly.simplify(1.4).exterior.coords)[:-1]
    inset=poly.buffer(-1.75)
    if inset.geom_type!='Polygon' or inset.is_empty:continue
    rim=inset.exterior
    for i in range(math.floor(rim.length/(19 if parking else 11))):
        d=(i+.5)*(19 if parking else 11)
        p=rim.interpolate(d)
        if p.distance(cars)<4.4 or water.intersects(p):continue
        a,b=rim.interpolate(d-1),rim.interpolate(d+1)
        kind=([0,2,3,2,0] if parking else [0,1,2,0,1,3])[i%(5 if parking else 6)]
        sites.append([kind,round(p.x,2),round(p.y,2),round(math.atan2(b.y-a.y,b.x-a.x),3)])
    if k==679469054:
        # Follow the outer river buffer with an irregular line of alder crowns.
        for bank in sh.get_parts(water.buffer(3.2).boundary.intersection(inset)):
            for j in range(int(bank.length/9)):
                p=bank.interpolate(j*9+2)
                if p.distance(cars)>4:sites.append([0,round(p.x,2),round(p.y,2),j%6])
    if not parking:
        x,y,u,v=inset.bounds
        for i in range(int(poly.area/(83 if k==679469054 else 164))):
            p=sh.Point(rng.uniform(x,u),rng.uniform(y,v))
            if inset.contains(p) and not water.intersects(p) and p.distance(cars)>4:
                sites.append([0 if i%4 else 1,round(p.x,2),round(p.y,2),round(i*2.4%6.283,2)])
save('alcobacaParks.json',dict(park=[[round(x,2),round(y,2)] for x,y in park],sites=sites))
print(len(sites),'candidates')
