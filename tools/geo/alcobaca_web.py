"""Run after geo:extract from repo root. Supply the N39 W009 GLO-30 COG in output/copernicus.tif."""
import json, math
from pathlib import Path
import numpy as np
import rasterio
from pyproj import Transformer
from scipy.ndimage import map_coordinates, distance_transform_edt
from PIL import Image, ImageDraw, ImageFilter

city=Path('public/city-data/alcobaca')
raw=Path('tools/geo/raw_downloads')
def read(p): return json.loads(p.read_text(encoding='utf8'))
def save(name,data): (city/name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
manifest=read(city/'manifest.json')
origin=manifest['mapOrigin']
merc=Transformer.from_crs(4326,3857,always_xy=True)
ox,oy=merc.transform(origin['lon'],origin['lat'])
scale=math.cos(math.radians(origin['lat']))
cols,rows=393,481
x,y=np.meshgrid(np.arange(cols)*8-1680,np.arange(rows)*8-1760)
lon,lat=merc.transform(ox+x/scale,oy+y/scale,direction='INVERSE')
def sample(path,X,Y):
    with rasterio.open(path) as src:
        u,v=(~src.transform)*(X,Y)
        return map_coordinates(src.read(1).astype(float),[v-.5,u-.5],order=1,cval=np.nan)
coarse=sample('output/copernicus.tif',lon,lat)
assert np.isfinite(coarse).all()
X,Y=Transformer.from_crs(4326,3763,always_xy=True).transform(lon,lat)
fine=np.full_like(coarse,np.nan)
for p in (raw/'dgt/mdt').glob('*.tif'):
    z=sample(p,X,Y)
    fine=np.where(z>-50,z,fine)
dist,nearest=distance_transform_edt(np.isnan(fine),return_indices=True)
# Fill occasional single-sample seams, ease residuals out over the next 80 metres.
residual=(fine-coarse)[tuple(nearest)]
datum=read(city/'terrain_grid.json')['originElevationM']
grid=coarse+residual*np.clip(1-dist/11,0,1)-datum
assert np.isfinite(grid).all()
bounds=[lon[0,0],lat[0,0],lon[-1,-1],lat[-1,-1]]
save('urban_grid.json',dict(schemaVersion='1.0.0',cityId='alcobaca',sourceCrs='EPSG:3763 + EPSG:4326 resampled in local Mercator',verticalDatum='Cascais 1938 core / EGM2008 outer surface, approximate transition',originElevationM=datum,stepM=8,cols=cols,rows=rows,boundsWgs84=bounds,elevationsM=np.round(grid.flatten(),2).tolist()))
manifest['terrainGridUrl']='/city-data/alcobaca/urban_grid.json'
credit=dict(name='Copernicus DEM GLO-30',url='https://registry.opendata.aws/copernicus-dem/',license='Copernicus DEM public licence',acquiredAt='2026-12-11',usageRightsVerified=False,notes='Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Outer terrain only.')
manifest['sourceCredits']=[s for s in manifest['sourceCredits'] if s['name']!=credit['name']]+[credit]
(city/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
osm=read(raw/'alcobaca_aoi.json')['elements']
nodes={n['id']:[n['lon'],n['lat']] for n in osm if n['type']=='node'}
graph=read(city/'pedestrian_graph.json')
seen={tuple(sorted([e['from'],e['to']])) for e in graph['edges']}
extra={}
edges=[]
for way in osm:
    h=way.get('tags',{}).get('highway')
    if not h or h=='services' or way['type']!='way': continue
    for a,b in zip(way['nodes'],way['nodes'][1:]):
        ids=['n_'+str(i) for i in [a,b]]
        key=tuple(sorted(ids))
        if key in seen or a not in nodes or b not in nodes: continue
        seen.add(key)
        for k,i in zip(ids,[a,b]):extra[k]=dict(id=k,lon=nodes[i][0],lat=nodes[i][1])
        edges.append({'from':ids[0],'to':ids[1],'highway':h})
save('extra_roads.json',dict(nodes=list(extra.values()),edges=edges))
def local(p):
    u,v=merc.transform(*p)
    return [round((u-ox)*scale,1),round((v-oy)*scale,1)]
atlas=Image.new('L',(3136,3840),255)
draw=ImageDraw.Draw(atlas)
overview={}
for f in sorted((city/'chunks').glob('*.json')):
    chunk=read(f)
    items=[]
    for b in chunk['buildings']:
        rings=[[local(p) for p in r] for r in b['footprint']]
        h=b['heightM']
        items.append([h,b.get('minHeightM',0),rings])
        for step in range(5,-1,-1):
            for j,r in enumerate(rings):
                draw.polygon([(u+1680-h*.093*step,2080-v-h*.08*step) for u,v in r],fill=255 if j else 148+step*9)
    overview[chunk['chunkId']]=items
water=Image.new('L',atlas.size)
green=Image.new('L',atlas.size)
def pixels(line):
    return [(u+1680,2080-v) for u,v in map(local,line)]
for layer,kind,geom in read(Path('output/cover.json')):
    parts=geom['coordinates'] if geom['type'].startswith('Multi') else [geom['coordinates']]
    if layer=='waterway':
        for line in parts: ImageDraw.Draw(water).line(pixels(line),fill=255,width=6 if kind=='river' else 2)
    elif geom['type'].endswith('Polygon'):
        brush=ImageDraw.Draw(water if layer=='water' else green)
        for part in parts:
            for j,ring in enumerate(part):
                brush.polygon(pixels(ring),fill=0 if j else 255 if layer=='water' or kind=='wood' else 155 if kind=='grass' else 75)
Image.merge('RGB',(atlas.filter(ImageFilter.GaussianBlur(1.05)),green,water)).save(city/'shade.png',optimize=True)
import gzip
for p in Path('public/models/houses').glob('house_library_lod*.glb'):
    p.with_suffix('.glb.gzip').write_bytes(gzip.compress(p.read_bytes(),mtime=0))
save('overview.json',overview)
print('extra road segments',len(edges),'buildings',sum(map(len,overview.values())),'grid',bounds,grid.min(),grid.max(),grid[220,210])
