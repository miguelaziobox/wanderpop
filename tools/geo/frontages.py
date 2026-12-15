"""Analyse cached street photos at the actual wall planes. Run from the project root.
Outputs derived measurements only. Images and image IDs stay in the local QA directory.
"""
from pathlib import Path
import math, json, collections, functools
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import shapely as sh
a=json.loads(Path("output/city17.json").read_text(encoding="utf-8-sig"))["elements"]
def xy(x,y):return round((x+8.978628)*85842,2),round((y-39.548594)*111319,2)
nd={e["id"]:xy(e["lon"],e["lat"]) for e in a if e["type"]=="node"}
ways={e["id"]:e for e in a if e["type"]=="way"}
def pts(e):return [nd[i] for i in e['nodes']] if 'nodes' in e else [nd[e['id']]] if e['type']=='node' else []
def center(pts):return [round(sum(v)/len(v),1) for v in zip(*pts)]

d=Path('public/city-data/alcobaca')
buildings=[b for f in sorted((d/'chunks').glob('*.json')) for b in json.loads(f.read_text(encoding="utf-8"))["buildings"]]

raw=Path('tools/geo/raw_downloads/mapillary')
imgs=json.loads((raw/'images.json').read_text())
photos=[(im,xy(*im['geometry']['coordinates'])) for im in imgs if (raw/'thumbs'/f"{im['id']}.jpg").exists()]

# Conventional cameras need their own rectilinear projection. Only accept full-width walls.
def facing(i,A,B,h):
    im,(cx,cy)=photos[i]
    if im['is_pano']:return True
    for px,py in (A,B):
        dx,dy=px-cx,py-cy
        a=math.atan2(dx,dy)-math.radians(im['compass_angle'])
        distance=math.hypot(dx,dy)*math.cos(a)
        if distance<5 or math.cos(a)<.866 or h>2.5+distance*.44:return False
    return True
cams=cKDTree([p for i,p in photos])
roads=[w for w in ways.values() if 'highway' in w.get('tags',{}) and len(pts(w))>1]
lines=[sh.LineString(pts(w)) for w in roads]
streets=sh.STRtree(lines)
rings=[[xy(*p) for p in b['footprint'][0]] for b in buildings]
polys=[sh.Polygon(r).buffer(0) for r in rings]
blocks=sh.STRtree(polys)
commercial=set()
for e in a:
    tags=e.get('tags',{})
    if e['type']=='node' and ('shop' in tags or tags.get('amenity') in ('cafe','bar','restaurant','fast_food')):
        p=sh.Point(nd[e['id']])
        j=blocks.nearest(p)
        if p.distance(polys[j])<2:commercial.add(j)
@functools.lru_cache(maxsize=96)
def photo_pixels(i):
    return np.asarray(Image.open(raw/'thumbs'/(photos[i][0]['id']+'.jpg')).convert('RGB'))

def rectify(i,A,B,h):
    im,(cx,cy)=photos[i]
    arr=photo_pixels(i)
    height,width=arr.shape[:2]
    n=int(min(800,math.dist(A,B)*10))
    dx,dy=(np.linspace(A,B,n)-[cx,cy]).T
    dist=np.maximum(1,np.hypot(dx,dy))
    angle=np.arctan2(dx,dy)-math.radians(im['compass_angle'])
    z=np.linspace(h,.4,int(h*10))[:,None]
    if im['is_pano']:
        u=((.5+angle/math.tau)*width).astype(int)%width
        v=((.5-np.arctan2(z-2.5,dist)/math.pi)*height).astype(int)
    else:
        focal=.5*width/math.tan(math.radians(35))
        u=np.clip(width*.5+focal*np.tan(angle),0,width-1).astype(int)
        v=np.clip(height*.5-focal*(z-2.5)/(dist*np.cos(angle)),0,height-1).astype(int)
    return arr[v,u]

def detect(rgb,w,n):
    # The upper storeys are less affected by parked cars and shop glazing.
    r,g,b=rgb.transpose(2,0,1).astype(float)
    gray=ndi.gaussian_filter(.24*r+.63*g+.13*b,1)
    sky=(b>r*1.12)&(b>150)
    green=(g>r*1.08)&(g>b*1.12)
    out={}
    for k in range(n):
        low,high=round(len(gray)*(k+.12)/n),round(len(gray)*(k+.94)/n)
        patch=gray[low:high]
        ignore=(green|sky)[low:high]
        if np.mean(ignore)>.27 or np.std(patch)<18:continue
        pale=np.percentile(patch,74)
        mask=(patch<min(pale*.71,pale-43))&~ignore
        mask=ndi.binary_closing(mask,structure=np.ones((3,3)))
        islands,count=ndi.label(mask)
        centers=[]
        for yy,xx in ndi.find_objects(islands):
            height=(yy.stop-yy.start)/len(patch)
            size=(xx.stop-xx.start)*w/patch.shape[1]
            if not (.32<height<=1 and .45<size<2.9):continue
            if mask[yy,xx].mean()<.58:continue
            x=(xx.start+xx.stop)/2/patch.shape[1]
            if not .48<x*w<w-.48:continue
            centers.append((round(x,3),round(size,1)))
        # A window split by bright muntins often fails the component test.
        # Also test the vertical shadow profile, with narrow gaps closed.
        density=ndi.gaussian_filter1d(mask.mean(axis=0),1.25)
        bands=ndi.binary_closing(density>.35,structure=np.ones(3))
        spans=[]
        for (xx,) in ndi.find_objects(ndi.label(bands)[0]):
            size=(xx.stop-xx.start)*w/patch.shape[1]
            x=(xx.start+xx.stop)/2/patch.shape[1]
            if .47<size<2.77 and .58<x*w<w-.58 and density[xx].max()>.49:
                spans.append((round(x,3),round(size,1)))
        if len(spans)>len(centers):centers=spans
        centers.sort()
        if not centers or (len(centers)==1 and w>6.6):continue
        gaps=np.diff([x*w for x,_ in centers])
        if len(gaps) and (min(gaps)<1.02 or max(gaps)>6.6 or np.mean(gaps)>5.5):continue
        if centers[0][0]*w>4.5 or (1-centers[-1][0])*w>4.5:continue
        out[n-k-1]=centers
    return out

edges={}
picks={}
for j,(building,ring) in enumerate(zip(buildings,rings)):
    if building.get('minHeightM',0)>.2:continue
    for k,A in enumerate(ring):
        B=ring[(k+1)%len(ring)]
        w=math.dist(A,B)
        if w<2.3:continue
        mx,my=M=center([A,B])
        nx,ny=(B[1]-A[1])/w,(A[0]-B[0])/w
        if any(m!=j for m in blocks.query(sh.Point(mx+nx*.65,my+ny*.65),predicate='intersects')):
            edges[j,k]=(-1,0,[])
            continue
        choices=[]
        for m in streets.query(sh.Point(M),predicate='dwithin',distance=53):
            line=lines[m]
            x,y=line.interpolate(line.project(sh.Point(M))).coords[0]
            dist=math.dist(M,(x,y))
            dot=((x-mx)*nx+(y-my)*ny)/max(dist,.01)
            if dot<.35:continue
            penalty=6 if roads[m]['tags']['highway'] in ('footway','path','steps','cycleway') else 0
            choices.append((dist+penalty+9*(1-dot),int(m)))
        score,m=min(choices,default=(100,-1))
        valid=[]
        if w>=3.3 and w<68 and building['heightM']>2.65:
            for i in cams.query_ball_point(M,43):
                x,y=photos[i][1]
                dist=math.dist(M,(x,y))
                if photos[i][0]['is_pano'] and dist>min(32,max(19,w*1.8)):continue
                dot=((x-mx)*nx+(y-my)*ny)/max(.01,dist)
                if dot<.65 or dist<3.6 or not facing(i,A,B,building['heightM']):continue
                valid.append((abs(dist-min(16,max(8,w*.74)))+14*(1-dot),i))
        views=[]
        for _,i in sorted(valid):
            sight=sh.LineString([(mx+nx*.24,my+ny*.24),photos[i][1]])
            if any(l!=j for l in blocks.query(sight,predicate='intersects')):continue
            if any(math.dist(photos[i][1],photos[v][1])<2 for v in views):continue
            views.append(i)
            if len(views)==4:break
        edges[j,k]=(m,score,views)
        for i in views:picks.setdefault(i,[]).append((j,k))
plans={}
for j,b in enumerate(buildings):
    tags=ways.get(int(b['id'][8:]),{}).get('tags',{}) if b['id'].startswith('osm_way_') else {}
    lv=tags.get('building:levels','')
    floors=int(lv) if lv.isdigit() else b['floors']
    rows={k:edges[j,k] for k in range(len(rings[j])) if (j,k) in edges}
    front=min((k for k,(m,s,v) in rows.items() if m>=0),key=lambda k:rows[k][1]-.12*min(18,math.dist(rings[j][k],rings[j][(k+1)%len(rings[j])]))-bool(rows[k][2])*2,default=-1)
    plans[j]={'front':front,'floors':min(8,max(1,floors))}
    shared=[k for k,(m,s,v) in rows.items() if s==0 and m==-1]
    if shared:plans[j]['blind']=shared
    if j in commercial:plans[j]['shop']=True
    # The tall attached roof ways belong to the monastery cloister.
    use=tags.get('building')
    if use=='carport' or (use=='roof' and b['heightM']<10):
        plans[j].update(kind='canopy',floors=1)
    if use in ('service','transformer_tower'):
        plans[j].update(kind='utility',floors=1)
    if b['id']=='osm_way_863622284':
        plans[j].update(kind='kiosk',front=2,floors=1,paint='#f9efdf')
    if use=='greenhouse':
        plans[j].update(kind='glasshouse',floors=1)
samples=collections.defaultdict(list)
for i,targets in sorted(picks.items()):
    for j,k in targets:
        ring=rings[j]
        A,B=ring[k],ring[(k+1)%len(ring)]
        h=min(buildings[j]['heightM'],26)
        rgb=rectify(i,A,B,h)
        detected=detect(rgb,math.dist(A,B),plans[j]['floors'])
        if detected:samples[j,k].append((i,detected))

evidence=[]
for (j,k),s in samples.items():
    plan=plans[j]
    rows={}
    for floor in range(plan['floors']):
        candidates=[(i,det[floor]) for i,det in s if floor in det]
        if not candidates:continue
        def votes(c):
            return sum(len(alt)==len(c) and max(abs(x[0]-y[0]) for x,y in zip(alt,c))<.11 for _,alt in candidates)
        i,best=max(candidates,key=lambda v:votes(v[1]))
        agreed=votes(best)>1
        if not agreed and (len(candidates)>1 or (not floor and len(best)<2)):continue
        rows[floor]=best
        evidence.append([buildings[j]['id'],k,floor,photos[i][0]['id'],agreed])
    if rows:plan.setdefault('rows',{})[k]=rows

report=[]
for m,(r,line) in enumerate(zip(roads,lines)):
    n=math.ceil(line.length/10)+1
    distances=cams.query([line.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,n)])[0]
    walls=[(j,k) for (j,k),(idx,_,_) in edges.items() if idx==m]
    report.append(dict(way=r['id'],name=r['tags'].get('name',''),highway=r['tags']['highway'],
        length=round(line.length),nearbyPhotoPct=round(100*np.mean(distances<18)),
        walls=len(walls),projected=sum(bool(edges[w][2]) for w in walls),
        estimatedRows=sum(len(plans[j].get('rows',{}).get(k,{})) for j,k in walls)))
# Individually compared to panoramas near the square, Rua do Castelo and northern apartments.
# Each tuple gives the street edge, storeys, ground bays, upper bays, wall paper and balcony bays.
reviewed={
    'lid_48':(12,5,3,3,'#f5eede',[]),
    'lid_11':(3,8,7,9,'#e7c495',[2,3,5,6]),
    'lid_116':(20,3,7,7,'#f8ead2',[1,2,4,5]),
    'osm_way_1119643087':(2,2,3,3,'#eeddbd',[]),
    'lid_85':(24,5,5,6,'#ebd6bc',[0,1,2,3,4,5]),
    'osm_way_603347574':(0,4,3,4,'#e4d6c1',[0,1,2]),
    'osm_way_603342669':(2,5,2,2,'#d7ad90',[1]),
    'osm_way_603346149':(0,5,4,4,'#f5f0e2',[0,2]),
    'osm_relation_11797503':(9,2,3,7,'#efd38c',[]),
    'osm_way_865374451':(2,7,4,6,'#eddfca',[0,1,2,3]),
    'osm_way_603306237':(2,2,4,4,'#fff3d8',[0,1,2,3]),
    'osm_way_603306239':(0,3,3,3,'#f3e7d4',[1]),
    'osm_way_603306240':(0,4,4,5,'#ebc57e',[0,1,2,3,4]),
    'osm_way_603306248':(0,3,3,4,'#e1a391',[0,1,2,3]),
    'osm_way_603306249':(0,3,2,3,'#e3ece5',[1]),
    'osm_way_603306250':(0,3,6,8,'#f4e7d4',[]),
    'osm_way_603306251':(0,4,3,4,'#e88d7e',[0,1,2,3]),
    'osm_way_603306252':(0,3,3,4,'#edd5a1',[1,2]),
    'osm_way_603306253':(0,3,3,3,'#fcf2df',[1]),
    'osm_way_603306238':(0,2,3,4,'#d58d80',[0,1,2,3]),
    'osm_way_530379450':(3,3,3,3,'#f8eaca',[0,1]),
    'osm_way_1120544320':(4,3,4,4,'#d18c77',[2,3]),
    'osm_way_1120544321':(10,3,3,3,'#e29889',[]),
    'osm_way_1120313958':(0,2,2,2,'#efb6a2',[0,1]),
    'lid_144':(13,2,3,3,'#e7b958',[0]),
    'osm_way_863971794':(3,5,4,6,'#f5e9d8',[2,4]),
    'osm_way_863971792':(3,5,4,6,'#f2ded4',[1,4]),
}
for j,b in enumerate(buildings):
    if b['id'] not in reviewed:continue
    k,n,ground,upper,paint,balconies=reviewed[b['id']]
    q=plans[j]
    q.update(front=k,floors=n,paint=paint,balconies=balconies,bays=[ground,upper])
    q['blind']=[v for v in q.get('blind',[]) if v!=k]
    if k>=len(rings[j]):raise ValueError('Changed frontage for '+b['id'])
    if b['id'].startswith('osm_way_6033062'):q.update(shop=True)
    if b['id'].endswith('603306238'):q.update(awning=True,shop=True)
    if b['id'].endswith('603306237'):q.update(shop=False)
# Further comparisons against projected views on named streets and access ways.
additional=json.loads(Path(__file__).with_name('frontage_reviews.json').read_text(encoding='utf-8'))
assert not set(additional).intersection(reviewed)
index={b['id']:j for j,b in enumerate(buildings)}
for key,entry in additional.items():
    j=index[key]
    k=entry['front']
    if (j,k) not in edges or edges[j,k][0]<0:
        raise ValueError('Recheck reviewed frontage '+key)
    plans[j].update(entry)
    plans[j]['blind']=[v for v in plans[j].get('blind',[]) if v!=k]
# When direct estimates are absent, reuse the street's measured bay spacing
# only where at least three different buildings contribute to that estimate.
spacing=collections.defaultdict(list)
for j,plan in plans.items():
    k=plan['front']
    if k<0:continue
    edge=edges[j,k][0]
    group=roads[edge]['tags'].get('name') or roads[edge]['id']
    width=math.dist(rings[j][k],rings[j][(k+1)%len(rings[j])])
    rows=plan.get('rows',{}).get(k,{})
    n=plan['bays'][1] if 'bays' in plan else max((len(v) for f,v in rows.items() if f>0),default=0)
    if n>=2 and 2.15<width/n<5.4:spacing[group].append(width/n)
for j,plan in plans.items():
    k=plan['front']
    if k<0 or 'bays' in plan or k in plan.get('rows',{}):continue
    edge=edges[j,k][0]
    group=roads[edge]['tags'].get('name') or roads[edge]['id']
    if len(spacing[group])>=3:plan['pitch']=round(float(np.median(spacing[group])),2)
outer=json.loads(Path(__file__).with_name('outer_plans.json').read_text(encoding='utf8'))
for key,entry in outer.items():
    if key in index and 'bays' not in plans[index[key]]:
        plans[index[key]].update(entry)
out={buildings[j]['id']:plan for j,plan in plans.items()}
summary=dict(inferredSpacing=sum('pitch' in p for p in plans.values()),reviewed=len(reviewed)+len(additional),buildings=len(out),photos=len(photos),panoramas=sum(bool(im['is_pano']) for im,p in photos),ways=len(report),names=len(set(t['name'] for t in report if t['name'])),
    waysNearPhotos=sum(t['nearbyPhotoPct']>0 for t in report),projectedBuildings=len(set(j for (j,k),(_,_,v) in edges.items() if v)),
    projectedWalls=sum(len(v)>0 for _,_,v in edges.values()),withEstimates=sum('rows' in v for v in out.values()),
    rows=len(evidence),multiView=sum(e[-1] for e in evidence),shops=len(commercial))
print(summary)
(d/'frontages.json').write_text(json.dumps(out,separators=(',',':')))
for record in report:record['reviewed']=0
for j,plan in plans.items():
    if 'bays' not in plan:continue
    m=edges[j,plan['front']][0]
    if m>=0:report[m]['reviewed']+=1
Path('output/street-audit.json').write_text(json.dumps(dict(summary=summary,ways=report,evidence=evidence),ensure_ascii=False,indent=1),encoding='utf8')

# Aggregate all way fragments under their mapped name. Unnamed ways are grouped by class.
groups=collections.defaultdict(list)
for t in report:groups[t['name'] or ('Unnamed '+t['highway'])].append(t)
lines=['# Alcobaça street coverage', '',
    'Generated by `tools/geo/frontages.py` from the cached OpenStreetMap extract and Mapillary street photos.',
    'Each of the '+str(len(report))+' mapped ways was sampled at intervals of at most 10 metres. The proximity column measures the share of samples within 18 metres of a camera position, weighted by way length. This does not guarantee a clear view of a wall.',
    'Each unshared wall is assigned to a nearby street facing it where possible. Projected walls are candidates with an unobstructed line to a camera in the building footprint model. Estimates are rows of openings detected in the images before manual overrides. The reviewed column counts façades with hand-adjusted opening layouts. A wall is assigned to its closest compatible way, which can be an unnamed footpath even on a named square.','',
    f"{summary['reviewed']} manually adjusted fronts and {summary['withEstimates']} buildings with automatic estimates overlap on {sum('bays' in p and 'rows' in p for p in plans.values())} buildings. The remaining layouts use building tags, street spacing where available and procedural rules.",'',
    '| Street or unnamed class | Ways | Near imagery | Projected walls | Estimated rows | Reviewed fronts |',
    '|---|---:|---:|---:|---:|---:|']
for name,items in sorted(groups.items()):
    coverage=round(sum(t['length']*t['nearbyPhotoPct'] for t in items)/max(1,sum(t['length'] for t in items)))
    lines.append(f"| {name} | {len(items)} | {coverage}% | {sum(t['projected'] for t in items)} | {sum(t['estimatedRows'] for t in items)} | {sum(t['reviewed'] for t in items)} |")
ext=json.loads(Path(__file__).with_name('outer_counts.json').read_text(encoding='utf8'))
lines+=['','## Outer streets','',
    'DGT Ortos2018 aerial imagery covers the eight named streets with 0% nearby Mapillary coverage. Roof tones are estimates from pixels inside the mapped outlines. Window spacing, balconies, wall colours and storeys without direct evidence are interpretations. The table above measures street cameras only.',
    '', f"The supplementary pass includes {len(outer)} buildings, with {ext['tones']} sampled roof tones. The eastern extension adds {ext['added']} Overture outlines. Each building is assigned once to the nearest of these streets.",
    '', '| Street | Buildings |','|---|---:|']
lines.extend(f'| {name} | {count} |' for name,count in sorted(ext['streets'].items()))
Path('docs/STREET_COVERAGE.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
