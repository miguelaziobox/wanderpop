"""Run after alcobaca_web.py, before frontages.py. Adds only missing mapped outlines.
Reference inputs: output/city17.json, alcobaca_east.geojson (Overture 2026-11-18.0
bbox -8.96497,39.5473,-8.9616,39.56145), DGT Ortos2018 EPSG:3763 at .625 m.
No street-facing measurements are inferred from the aerial photos.
"""
import json, math, collections, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
from pyproj import Transformer
import shapely as sh
import rasterio
from alcobaca_ic9 import add_ic9

city=Path('public/city-data/alcobaca')
raw=Path('tools/geo/raw_downloads')
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,data,pretty=False):
    p.write_text(json.dumps(data,ensure_ascii=False,indent=2 if pretty else None,
                            separators=None if pretty else (',',':')),encoding='utf8')
def xy(x,y):return (x+8.978628)*85842,(y-39.548594)*111319
def polygon(r):return sh.Polygon([xy(*p) for p in r]).buffer(0)
names=['Praceta da Guiné','Rua 7 de Julho','Rua Assunção Correia','Rua C','Rua da Aliceira',
       'Rua de Quinta da Caçapa','Rua do Eucalipto','Rua do Vale da Cuva']
a=read(Path('output/city17.json'))['elements']
nd={w['id']:xy(w['lon'],w['lat']) for w in a if w['type']=='node'}
roads=[w for w in a if w['type']=='way' and 'highway' in w.get('tags',{}) and len(w['nodes'])>1]
lines=[sh.LineString([nd[i] for i in w['nodes']]) for w in roads]
near=[sh.union_all([l for l,w in zip(lines,roads) if w['tags'].get('name')==name]) for name in names]
all_roads=sh.STRtree(lines)
chunks={f.stem:read(f) for f in (city/'chunks').glob('*.json')}
bld={b['id']:b for c in chunks.values() for b in c['buildings']}
used=[polygon(b['footprint'][0]) for b in bld.values()]
index=read(city/'chunk_index.json')
overview=read(city/'overview.json')
manifest=read(city/'manifest.json')
qa=read(city/'data_quality_report.json')
features=read(city/'footprints.geojson')
tr=Transformer.from_crs(4326,3763,always_xy=True)
def coord(x,y):return tr.transform(-8.978628+x/85842,39.548594+y/111319)
tiles=[]
for i,(x,y,r) in enumerate([(1393,100,225),(1300,1340,120),(-30,-1190,260),(-1330,260,265),(-980,-24,465)]):
    u,v=coord(x,y)
    tiles.append((u-r,v+r,np.asarray(Image.open(raw/f'dgt/dgt20-{i}.png').convert('RGB'))))
with rasterio.open(next((raw/'dgt/ortho').glob('*.tif'))) as f:
    tiles.append((f.bounds.left,f.bounds.top,f.read().transpose(1,2,0)))

def roof_tone(poly):
    # Discard roadside, shadow, bright reflection and vegetation pixels.
    x,y,X,Y=poly.bounds
    U,V=np.meshgrid(np.arange(x,X,.75),np.arange(y,Y,.75))
    inside=sh.contains_xy(poly.buffer(-.85),U,V)
    a,b=coord(U[inside],V[inside])
    for left,top,pic in tiles:
        j,i=((a-left)/.625).astype(int),((top-b)/.625).astype(int)
        if len(i)<8 or min(i)<0 or min(j)<0 or max(i)>=pic.shape[0] or max(j)>=pic.shape[1]:continue
        samples=pic[i,j].astype(float)
        R,G,B=samples.T
        clay=(R>G*1.14)&(G>B*1.03)&(R>90)
        if clay.mean()>.19:
            tone=.71*np.median(samples[clay],axis=0)+.29*np.array([201,93,57])
            return '#%02x%02x%02x'%tuple(tone.astype(int))
        if ((abs(R-G)<19)&(abs(G-B)<22)&(R<115)).mean()>.55:return '#70655c'
        if ((abs(R-G)<22)&(R>140)).mean()>.48:return '#bdb09d'
    return None

changed=set()
for feat in read(raw/'alcobaca_east.geojson')['features']:
    fid='ovt_'+feat['id'].replace('-','')
    if fid in bld:continue
    geom=sh.geometry.shape(feat['geometry'])
    if geom.geom_type!='Polygon' or not geom.is_valid:continue
    ring=list(sh.geometry.polygon.orient(geom).exterior.coords)[:-1]
    poly=polygon(ring)
    x,y=poly.centroid.coords[0]
    if min(l.distance(poly) for l in near)>31 or poly.bounds[2]>1453 or poly.area<23:continue
    if len(all_roads.query(poly,predicate='dwithin',distance=1.05)):continue
    if any(p.intersection(poly).area>1 for p in used if p.intersects(poly)):continue
    key=f'c_{math.floor(x/100)}_{math.floor(y/100)}'
    n=1 if poly.area<78 else 2
    h=round(3.1*n+.32,2)
    b=dict(id=fid,centroid=list(geom.centroid.coords[0]),footprint=[ring],heightM=h,heightSource='estimated',
        heightMethod='outer_residential_estimate',minHeightM=0,floors=n,roofType='gable',roofColor='clay_muted',
        facadeColor='ivory_warm',materialVariant='paper_arched',isLandmark=False,chunkId=key,
        sourceRefs=['overture/'+feat['id']],footprintSource='overture',osmType='overture',areaM2=round(poly.area,1))
    used.append(poly)
    bld[fid]=b
    chunk=chunks.setdefault(key,dict(schemaVersion='1.0.0',cityId='alcobaca',chunkId=key,buildings=[],trees=[]))
    chunk['buildings'].append(b)
    overview.setdefault(key,[]).append([h,0,[[[round(v,1) for v in xy(*p)] for p in ring]]])
    features['features'].append(dict(type='Feature',properties=dict(id=fid,chunkId=key,heightM=h,heightSource='estimated',
        footprintSource='overture',rendered=True),geometry=sh.geometry.mapping(geom)))
    changed.add(key)
if changed:
    for key in sorted(changed):
        c=chunks[key]
        pts=[pt for b in c['buildings'] for pt in b['footprint'][0]]+[t['position'] for t in c['trees']]
        x,y=np.min(pts,axis=0);u,v=np.max(pts,axis=0)
        c.update(bounds=[x,y,u,v],center=[(x+u)/2,(y+v)/2])
        index['chunks']=[e for e in index['chunks'] if e['chunkId']!=key]
        index['chunks'].append(dict(chunkId=key,url=f'/city-data/alcobaca/chunks/{key}.json',bounds=c['bounds'],
            center=c['center'],buildingCount=len(c['buildings']),treeCount=len(c['trees'])))
        save(city/f'chunks/{key}.json',c)
    manifest['stats'].update(buildingCount=len(bld),chunkCount=len(chunks),
        overtureBuildingCount=sum(b['footprintSource']=='overture' for b in bld.values()))
    qa['counts']['buildings']=len(bld)
    for k in ['heightSource','roofType']:qa[k+'Breakdown']=dict(collections.Counter(b[k] for b in bld.values()))
    qa['outerExtension']={'source':'Overture 2026-11-18.0','height':'estimated',
        'added':sum(b.get('heightMethod')=='outer_residential_estimate' for b in bld.values())}
    for path,obj in [('manifest.json',manifest),('chunk_index.json',index),('data_quality_report.json',qa),
                     ('overview.json',overview),('footprints.geojson',features)]:save(city/path,obj,path.endswith('.json') and path!='overview.json')
# Aerial roof observations and inferred residential styles remain separate from façade reviews.
plans={}
tally=collections.Counter()
for key,b in sorted(bld.items()):
    poly=polygon(b['footprint'][0])
    dist,i=min((l.distance(poly),i) for i,l in enumerate(near))
    if dist>20 and b.get('heightMethod')!='outer_residential_estimate':continue
    seed=hashlib.sha256(key.encode()).digest()
    paint=['#f7edd6','#ebdfce','#fff5e3','#eac3a1','#f8eaca','#f2dfb6','#f2e3cf'][seed[0]%7]
    trim=['#596e60','#547789','#814c3c','#ede1c5','#6a6457'][seed[1]%5]
    q=dict(paint=paint,trim=trim,shutters=bool(seed[2]%2),pitch=round(2.85+.22*(seed[3]%5),2))
    tile=roof_tone(poly)
    if tile:q.update(tile=tile)
    if poly.area<50:q.update(kind='utility',floors=1)
    elif i==0:
        q.update(paint='#f2d5b9',trim='#984637',band='c6a889',shutters=False,pitch=3.48,roof='hip',panels=True)
    elif i==5 and key.startswith('osm_way_8196'):
        q.update(floors=2 if poly.area<350 else 3,shutters=False)
    if key=='osm_way_1119710869':q.update(lights=3,roof='gable')
    if key=='ovt_6bb384e7865a421b9ca2e4fc76d99032':q.update(roof='flat',floors=1,shutters=False)
    if key=='ovt_caf7dcc0172c431c85c259c3384e6aa2':q.update(units=5,roof='gable',floors=3)
    if key=='ovt_a7f73f4f0f434719a544d9a07aa0c865':q.update(units=5,roof='gable')
    if i in (2,3,6) and poly.area>=50:
        q.update(roof='gable' if seed[4]%3 else 'cross')
    plans[key]=q
    tally[names[i]]+=1
print(tally,'new',sum(b.get('heightMethod')=='outer_residential_estimate' for b in bld.values()),'tones',sum('tile' in p for p in plans.values()))
save(Path(__file__).with_name('outer_plans.json'),plans,True)
save(Path(__file__).with_name('outer_counts.json'),dict(streets=tally,tones=sum('tile' in p for p in plans.values()),
    added=sum(b.get('heightMethod')=='outer_residential_estimate' for b in bld.values())),True)

# The walkable graph ends west of three of these streets. Render their links
# (including unnamed connectors) without changing the route follower.
extra=read(city/'extra_roads.json')
walk=read(city/'pedestrian_graph.json')
seen={tuple(sorted((e['from'],e['to']))) for g in [walk,extra] for e in g['edges']}
nodes={n['id']:n for n in extra['nodes']}
ll={w['id']:(w['lon'],w['lat']) for w in a if w['type']=='node'}
east=sh.union_all([near[i] for i in [2,3,6]])
for line,w in zip(lines,roads):
    if line.distance(east)>68:continue
    for i,j in zip(w['nodes'],w['nodes'][1:]):
        pair=[f'n_{i}',f'n_{j}']
        key=tuple(sorted(pair))
        if key in seen:continue
        if sh.LineString([nd[i],nd[j]]).distance(east)>75:continue
        for k in (i,j):
            nid=f'n_{k}'
            nodes[nid]=dict(id=nid,lon=ll[k][0],lat=ll[k][1])
        extra['edges'].append({'from':pair[0],'to':pair[1],'highway':w['tags']['highway'],'osmId':'way/'+str(w['id'])})
        seen.add(key)
# Two narrow lanes traced on the aerial between the mapped streets. Keep
# separate provenance and stop at the model edge, outside the routed graph.
for lane in [[(1361,129),(1397,200),(1411.6,232),(1411.6,244),(1418,254)],
             [(1390.79,281.51),(1399,279),(1418,254),(1449,231)]]:
    for a0,b0 in zip(lane,lane[1:]):
        segment=sh.LineString([a0,b0])
        assert not any(segment.distance(p)<1.6 for p in used)
        pair=[]
        for x,y in [a0,b0]:
            nid=f'dgt_{x}_{y}'
            nodes[nid]=dict(id=nid,lon=-8.978628+x/85842,lat=39.548594+y/111319)
            pair.append(nid)
        key=tuple(sorted(pair))
        if key not in seen:
            extra['edges'].append({'from':pair[0],'to':pair[1],'highway':'service','source':'DGT Ortos2018'})
            seen.add(key)
extra['nodes']=list(nodes.values())
add_ic9(extra,a)
save(city/'extra_roads.json',extra)

# Patchy planted areas around the eastern blocks. Estimate canopy only on
# green pixels, away from roads, buildings and previously placed trees.
groves=read(city/'groves.json')
canopy=sh.STRtree(used)
existing=sh.STRtree([sh.Point(x,y) for x,y,_ in groves])
for left,top,pic in tiles[:2]:
    for i in range(6,len(pic)-6,12):
        for j in range(6,pic.shape[1]-6,12):
            r,g,b=pic[i-4:i+5,j-4:j+5].mean(axis=(0,1))
            if not (g>r*1.061 and g>b*1.08 and 30<g<91):continue
            x,y=xy(*tr.transform(left+.625*j,top-.625*i,direction='INVERSE'))
            p=sh.Point(x,y)
            if x<1190 or x>1444 or p.distance(east)>96:continue
            if any(len(tree.query(p,predicate='dwithin',distance=d)) for tree,d in [(canopy,4.2),(all_roads,5),(existing,5)]):continue
            groves.append([round(x,1),round(y,1),round(4+3.1*abs(math.sin(i+j*2)),1)])
save(city/'groves.json',groves)
