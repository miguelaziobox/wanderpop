"""Derived roof hypotheses from Portuguese DGT DSM, façade accent samples from cached Mapillary panoramas."""
from pathlib import Path
import math,json,collections
import numpy as np
from PIL import Image
from pyproj import Transformer
import shapely as sh
import rasterio
from rasterio.merge import merge
from scipy.spatial import cKDTree

city=Path('public/city-data/alcobaca')
raw=Path('tools/geo/raw_downloads')
read=lambda p: json.loads(p.read_text(encoding='utf8'))
dsm,aff=merge(sorted((raw/'dgt/mds').glob('*.tif')))
tr=Transformer.from_crs(4326,3763,always_xy=True)
osm={str(e['id']):e.get('tags',{}) for e in read(raw/'alcobaca_aoi.json')['elements'] if e['type']=='way'}
panos=[i for i in read(raw/'mapillary/images.json') if i.get('is_pano') and (raw/'mapillary/thumbs'/f"{i['id']}.jpg").exists()]
centres=np.array([tr.transform(*i['geometry']['coordinates']) for i in panos])
tree=cKDTree(centres)
def accent(poly):
    center=np.array(poly.centroid.coords[0])
    for d,i in zip(*tree.query(center,k=5)):
        if not 7<d<31:continue
        pano=panos[i]
        dx,dy=center-centres[i]
        rel=(math.degrees(math.atan2(dx,dy))-pano['compass_angle']+540)%360-180
        with Image.open(raw/'mapillary/thumbs'/f"{pano['id']}.jpg") as im:
            w,h=im.size
            u=int(w*(.5+rel/360))
            radius=min(65,int(w*math.atan(2.9/d)/math.tau))
            rgb=np.asarray(im.convert('RGB'))[int(h*(.5-math.atan(3.2/d)/math.pi)):int(h*.50),np.arange(u-radius,u+radius)%w,:].reshape(-1,3).astype(float)
        # Sample only mid-dark painted details, excluding strong greens and sky.
        val=rgb.max(1)
        r,g,b=rgb.T
        keep=(val>38)&(val<154)&(val-rgb.min(1)>17)&(g<r*1.35)&(b<r*1.65)
        if keep.sum()>28:
            c=np.median(rgb[keep],axis=0)
            return ['#875139','#496952','#537584'][c.argmax()]
    return None

def measure(poly):
    x,y,X,Y=poly.bounds
    u,v=(~aff)*(x,Y)
    U,V=(~aff)*(X,y)
    if min(u,v)<0 or U>dsm.shape[2] or V>dsm.shape[1]:return
    rows,cols=np.mgrid[int(v):int(V)+1,int(u):int(U)+1]
    xx,yy=aff*(cols+.5,rows+.5)
    valid=sh.contains_xy(poly.buffer(-.85),xx,yy)
    if valid.sum()<11:return
    pts=np.stack([xx[valid],yy[valid]],1)
    z=dsm[0,rows[valid],cols[valid]].astype(float)
    if not np.all(np.isfinite(z)) or z.min()<0:return
    # Compare horizontal, one-slope, ridge (both axes) and inset hip models.
    spread=np.percentile(z,85)-np.percentile(z,15)
    if spread<.53:return ['flat',0]
    rect=poly.minimum_rotated_rectangle
    coords=np.array(rect.exterior.coords[:4])
    sides=np.diff(coords,axis=0)
    axis=sides[np.argmax(np.linalg.norm(sides,axis=1))]
    axis/=np.linalg.norm(axis)
    along,across=((pts-coords.mean(0))@np.array([axis,[-axis[1],axis[0]]]).T).T
    models=[('hip',sh.distance(poly.boundary,sh.points(pts))),('gable',-abs(across)),('cross',-abs(along)),('shed',across),('shed',-across),('shed',along),('shed',-along)]
    best=(np.inf,None,None)
    for k,(name,q) in enumerate(models):
        if np.ptp(q)<1: continue
        m=np.clip(np.polyfit(q,z,1)[0],.09,.75)
        residual=z-m*q
        score=np.mean(np.minimum(abs(residual-np.median(residual)),1.6))
        if score<best[0]:best=(score,name,m,k)
    if best[0]<min(.68,.77*np.mean(abs(z-np.median(z)))):
        fit=[best[1],round(best[2],2)]
        if best[1]=='shed':
            x,y=axis
            dx,dy=[(-y,x),(y,-x),(x,y),(-x,-y)][best[3]-3]
            fit.append(round(float(np.arctan2(dy,dx)),4))
        return fit

out={}
counts=collections.Counter()
for f in sorted((city/'chunks').glob('*.json')):
    for b in read(f)['buildings']:
        rings=[[tr.transform(*p) for p in r] for r in b['footprint']]
        poly=sh.Polygon(rings[0],rings[1:])
        if not poly.is_valid:continue
        tags=osm.get(b['id'][8:],{}) if b['id'].startswith('osm_way_') else {}
        entry={}
        fit=measure(poly)
        if fit:
            entry['form'],entry['slope']=fit[:2]
            if len(fit)>2:entry['axis']=fit[2]
        explicit=tags.get('roof:shape')
        if explicit in ('hipped','gabled','flat','skillion'):
            entry.update(form={'hipped':'hip','gabled':'gable','flat':'flat','skillion':'shed'}[explicit],slope=.37)
        trim=accent(poly)
        if trim:entry['trim']=trim
        kind=tags.get('building','')
        if kind in ('retail','commercial','hotel','industrial','apartments','warehouse','garage','garages','school','church') or tags.get('shop'):
            entry['use']='retail' if tags.get('shop') else kind
        if entry:out[b['id']]=entry
        counts[entry.get('form','unknown')]+=1
print(counts,'trim',sum('trim' in e for e in out.values()),'CTT',out.get('osm_way_280914512'))
(city/'profiles.json').write_text(json.dumps(out,separators=(',',':')))
