"""Candidate tree groups from open DGT surface heights and vegetation colour, excluding footprints."""
from pathlib import Path
import numpy as np
import rasterio, shapely as sh,json
from rasterio.merge import merge
from scipy.ndimage import maximum_filter,gaussian_filter,map_coordinates
from scipy.spatial import cKDTree
from pyproj import Transformer
from PIL import Image
raw=Path('tools/geo/raw_downloads/dgt')
out=Path('public/city-data/alcobaca')
tr=Transformer.from_crs(4326,3763,always_xy=True)
merc=Transformer.from_crs(4326,3857,always_xy=True)
ox,oy=merc.transform(-8.978628,39.548594)
scale=np.cos(np.radians(39.548594))
def layer(k):return merge(sorted((raw/k).glob('*.tif')))[0][0]
height=layer('mds')-layer('mdt')
with rasterio.open(next((raw/'ortho').glob('*.tif'))) as f:
 r,g,b=f.read(out_shape=(3,1000,1000),resampling=rasterio.enums.Resampling.average).astype(float)
green=gaussian_filter(((g>r*1.04)&(g>b*1.06)&(g>33)).astype(float),.8)
# Reproject the vegetation signal to the existing urban grid bounds.
y,x=np.mgrid[2080:-1760:-2,-1680:1456:2]
X,Y=tr.transform(*merc.transform(ox+x/scale,oy+y/scale,direction='INVERSE'))
mask=map_coordinates(green,[(-12000-Y)/2,(X+74000)/2],order=1)
Image.fromarray(np.uint8(255*mask)).save(out/'vegetation.webp',quality=84)
score=gaussian_filter(height.clip(0,24),.83)*green
i,j=np.where((score==maximum_filter(score,size=5))&(score>2.65)&(green>.52)&(height>3.5)&(height<27))
xx=-73999+j*2
yy=-12001-i*2
x,y=merc.transform(*tr.transform(xx,yy,direction='INVERSE'))
pts=np.column_stack(((x-ox)*scale,(y-oy)*scale))
data=json.loads((out/'overview.json').read_text())
poly=[sh.Polygon(r[0],r[1:]) for chunk in data.values() for _,_,r in chunk]
trees=[]
for path in (out/'chunks').glob('*.json'):
 for t in json.loads(path.read_text(encoding='utf8'))['trees']:
  a,b=merc.transform(*t['position'])
  trees.append([(a-ox)*scale,(b-oy)*scale])
clear=sh.STRtree(poly).query_nearest(sh.points(pts),return_distance=True,all_matches=False)
dist=np.zeros(len(pts))
dist[clear[0][0]]=clear[1]
ok=(dist>3.3)&(cKDTree(trees).query(pts)[0]>4)
records=[[round(float(x),1),round(float(y),1),round(float(h),1)] for (x,y),h in zip(pts[ok],height[i,j][ok])]
(out/'groves.json').write_text(json.dumps(records,separators=(',',':')))
print(len(records))
