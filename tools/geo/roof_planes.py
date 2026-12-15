"""Offline roof ridges from real polygons. Requires py_straight_skeleton 0.1.0."""
import sys,json,math
from pathlib import Path
from pyproj import Transformer
from shapely import Polygon
sys.path.insert(0,'output/roof-tools')
from py_straight_skeleton import compute_skeleton
city=Path('public/city-data/alcobaca')
merc=Transformer.from_crs(4326,3857,always_xy=True)
ox,oy=merc.transform(-8.978628,39.548594)
scale=math.cos(math.radians(39.548594))
def xy(p):
    u,v=merc.transform(*p)
    return ((u-ox)*scale,(v-oy)*scale)
def roof(b):
    rings=[[xy(p) for p in r] for r in b['footprint']]
    poly=Polygon(rings[0],rings[1:])
    sk=compute_skeleton(rings[0],rings[1:])
    nodes=[[round(v.position.x,2),round(v.position.y,2),round(v.time,2)] for v in sk.nodes]
    faces=[f[:-1] for f in sk.get_faces()]
    polys=[Polygon([nodes[i][:2] for i in f]) for f in faces]
    if any(not p.is_valid for p in polys) or abs(sum(p.area for p in polys)-poly.area)>max(.02*poly.area,1):return None
    return [nodes,faces]
out={}
for path in sorted((city/'chunks').glob('*.json')):
    for b in json.loads(path.read_text(encoding='utf8'))['buildings']:
        try:
            result=roof(b)
            if result:out[b['id']]=result
        except (RuntimeError, ValueError, IndexError, AssertionError, ZeroDivisionError,KeyError):pass
print(len(out),'roofs', 'abbey', 'osm_way_1120306742' in out)
(city/'roof_planes.json').write_text(json.dumps(out,separators=(',',':')))
