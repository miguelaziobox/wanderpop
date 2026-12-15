"""Refresh street furniture and street surfaces after geo:extract and canopy.py.
Input OpenStreetMap API 0.6 map.json bbox -8.996,39.534,-8.963,39.567, DGT 2018 orthophoto."""
from pathlib import Path
import numpy as np,shapely as sh,rasterio
from pyproj import Transformer
import json,math,collections
a=json.loads(Path("output/city17.json").read_text(encoding="utf-8-sig"))["elements"]
merc=Transformer.from_crs(4326,3857,always_xy=True)
ox,oy=merc.transform(-8.978628,39.548594)
scale=math.cos(math.radians(39.548594))
def xy(x,y):
    X,Y=merc.transform(x,y)
    return round((X-ox)*scale,2),round((Y-oy)*scale,2)
nd={e["id"]:xy(e["lon"],e["lat"]) for e in a if e["type"]=="node"}
ways={e["id"]:e for e in a if e["type"]=="way"}
def pts(e):return [nd[i] for i in e['nodes']] if 'nodes' in e else [nd[e['id']]] if e['type']=='node' else []
def center(pts):return [round(sum(v)/len(v),1) for v in zip(*pts)]

d=Path('public/city-data/alcobaca')
buildings=[b for f in (d/'chunks').glob('*.json') for b in json.loads(f.read_text(encoding="utf-8"))["buildings"]]

def write(name,data):(d/name).write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False),encoding='utf8')
out=dict(bridges=[],surfaces={},routes=[],courts=[],art=[],crossings=[],streams=[])
links={}
exclusion=[]
for i,e in ways.items():
    t=e.get('tags',{})
    p=pts(e)
    h=t.get('highway')
    if t.get('sport')=='tennis':
        out['courts'].append(p[:4])
        exclusion.append(sh.Polygon(p))
    if t.get('sport')=='soccer' and t.get('leisure')=='pitch':
        out['field']=p[:4]
        exclusion.append(sh.Polygon(p).buffer(6))
    if t.get('waterway') in ('river','stream','canal') and not t.get('tunnel'):
        out['streams']+=[[u,v,5 if t['waterway']=='river' else 2.4] for u,v in zip(p,p[1:]) if all(-1550<x<1350 and -1680<y<1970 for x,y in (u,v))]
    if not h:continue
    drive=h in ('primary','secondary','tertiary','residential','unclassified','living_street')
    width=3.5 if h=='primary' else 2.7 if h in ('secondary','tertiary') else 2.1 if drive else 1.25
    if t.get('bridge')=='yes':out['bridges'].append([p,width,drive])
    if t.get('surface'):
        out['surfaces']['way/'+str(i)]=t['surface']
    for u,v in zip(e['nodes'],e['nodes'][1:]):links[tuple(sorted([u,v]))]='way/'+str(i)
    line=sh.LineString(p)
    if drive:exclusion.append(line.buffer(width+.65))
    if h in ('footway','pedestrian','path'):
        if 17<line.length<1000 and min(math.hypot(*v) for v in p)<1100:
            out['routes'].append([p,0,t.get('oneway')=='yes'])
for e in a:
    if e['type']!='node':continue
    t=e.get('tags',{})
    if t.get('tourism')=='artwork':out['art'].append([e['id'],*nd[e['id']]])
    if t.get('highway')=='crossing' and t.get('crossing')!='unmarked':
        for w in ways.values():
            if e['id'] in w['nodes'] and w.get('tags',{}).get('highway') in ('primary','secondary','tertiary','residential'):
                p=pts(w)
                k=w['nodes'].index(e['id'])
                u,v=p[max(0,k-1)],p[min(len(p)-1,k+1)]
                out['crossings'].append([*nd[e['id']],round(math.atan2(v[1]-u[1],v[0]-u[0]),4)])
                break
extra=json.loads((d/'extra_roads.json').read_text())
for e in extra['edges']:
    key=tuple(sorted([int(e[k][2:]) for k in ('from','to')]))
    if key in links:e['osmId']=links[key]
write('extra_roads.json',extra)
# Mapped trees are already in the chunks. Keep supplemental crowns clear of carriageways and pitches.
groves=json.loads((d/'groves.json').read_text())
observed=[[x,y,round(4.5+math.sin(x)*.85,1)] for x,y in [(-219,-44),(-204,-30),(-191,-15),(-178,2),(-166,17),(-152,31),(-145,48),(-190,-30),(-176,-16),(-164,-2),(-152,14),(-136,78),(-113,77),(-89,74),(-57,75),(-52,66),(-76,74)]]
# Mature crowns traced from the 2018 park canopy where dense shade defeats the green test.
observed += [[x,y,round(10+3.1*math.sin(y*.57),1)] for x,y in [
(25,510),(31,500),(44,506),(60,497),(67,502),(62,486),(55,478),(75,487),(39,458),(41,448),
(85,474),(102,501),(109,508),(123,502),(127,516),(134,488),(112,481),(122,465),(143,471),
(122,456),(118,442),(109,448),(90,439),(87,448),(129,431),(139,422),(152,449),(150,416),
(156,400),(165,389),(158,382),(178,469),(201,451),(224,415),(218,401),(236,411),
(-97,74),(-85,81),(-60,72),(-130,-109),(-150,-125),(-164,-115),(-178,-101),
(-44,274),(-44,259),(-38,282),(-31,267),(-23,252)]]
# Garden clusters estimated against the Palacete Rino street and aerial references.
observed += [[130,78,8.5],[136,74,7.2],[132,66,8.2],[158,75,7.4],[164,81,8.8],
             [168,92,8.2],[166,104,10.4],[159,118,8.1],[127,108,8.7],[116,102,7.3]]
mapped=[nd[e['id']] for e in a if e.get('tags',{}).get('natural')=='tree']
idx=sh.STRtree(exclusion)
groves=[g for g in groves if not len(idx.query(sh.Point(*g[:2]),predicate='intersects'))]
for tree in observed:
    if len(idx.query(sh.Point(*tree[:2]),predicate='intersects')):continue
    if all(math.dist(tree[:2],p[:2])>(5 if tree[2]>6 else 3.5) for p in groves+mapped):groves.append(tree)
write('groves.json',groves)
# Interior colour samples from the orthophoto. Reject vegetation, deep shade and highlights.
tr=Transformer.from_crs(4326,3763,always_xy=True)
with rasterio.open(next(Path('tools/geo/raw_downloads/dgt/ortho').glob('*.tif'))) as f:
    im=f.read([1,2,3]).astype('float32')
    transform=~f.transform
profiles=json.loads((d/'profiles.json').read_text())
sampled=0
for b in buildings:
    poly=sh.Polygon([[*transform.__mul__(tr.transform(*pt))] for pt in b['footprint'][0]]).buffer(-2)
    if poly.is_empty:continue
    u,v,U,V=map(int,poly.bounds)
    if min(u,v)<0 or U>=im.shape[2] or V>=im.shape[1]:continue
    y,x=np.mgrid[v:V,u:U]
    pixels=im[:,y,x][:,sh.contains_xy(poly,x+.5,y+.5)]
    r,g,z=pixels
    good=pixels[:,(r>86)&(r>g*1.17)&(g>z*1.09)&(r-z>27)]
    if good.shape[1]<max(9,.32*len(r)):continue
    rgb=np.median(good,1)*.71+np.array([220,120,72])*.29
    entry=profiles.setdefault(b['id'],{})
    entry['tile']='#%02x%02x%02x'%tuple(rgb.astype(int))
    sampled+=1
write('profiles.json',profiles)
# Pack mapped green spaces and waterways alongside the vegetation probability.
from rasterio.features import rasterize
from PIL import Image
grass=[sh.Polygon(pts(e)).buffer(0) for e in ways.values() if e.get('tags',{}).get('leisure') in ('garden','park') and len(pts(e))>=4]
grass += [sh.Polygon(ring) for ring in [
 [(175,451),(202,458),(208,432),(193,429),(186,439)],
 [(205,460),(222,464),(233,429),(214,424)],
 [(207,420),(235,427),(245,397),(210,395)],
 [(149,432),(171,445),(162,474),(137,459)]]] 
water=[sh.LineString([u,v]).buffer(width/2) for u,v,width in out['streams']]
water += [sh.Polygon(pts(e)).buffer(0) for e in ways.values() if e.get('tags',{}).get('natural')=='water' and len(pts(e))>=4]
def mask(shapes):
    return rasterize([(geom,255) for geom in shapes],out_shape=(1920,1568),transform=rasterio.transform.from_origin(-1680,2080,2,2),dtype='uint8')
green=np.asarray(Image.open(d/'vegetation.webp').convert('L'))
Image.fromarray(np.stack([green,mask(grass),mask(water)],axis=-1)).save(d/'landscape.webp',lossless=True)
del out['streams']
print('Sampled tile colours',sampled,'trees',len(groves),{k:len(v) for k,v in out.items()})
from traffic import circuits
loops=circuits(ways,nd,[json.loads((d/f).read_text()) for f in ('pedestrian_graph.json','extra_roads.json') if (d/f).exists()])
out['routes'].extend(loops)
write('realm.json',out)
