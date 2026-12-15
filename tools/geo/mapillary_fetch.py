"""Download Mapillary image metadata (open CC-BY-SA street-level imagery) over the building extent.
Token is read from tools/geo/.mapillary_token (never committed/shipped). Output: raw_downloads/mapillary/images.json"""
import json, glob, math, time, urllib.parse, urllib.request, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
tok = (ROOT / 'tools/geo/.mapillary_token').read_text().strip()
lons, lats = [], []
for f in glob.glob(str(ROOT / 'public/city-data/alcobaca/chunks/*.json')):
    for b in json.load(open(f, encoding='utf-8'))['buildings']:
        lons.append(b['centroid'][0]); lats.append(b['centroid'][1])
x0, x1, y0, y1 = min(lons) - .0004, max(lons) + .0004, min(lats) - .0003, max(lats) + .0003
step = 0.003
imgs = {}
fields = 'id,captured_at,compass_angle,geometry,is_pano,thumb_1024_url,width,height'
x = x0
while x < x1:
    y = y0
    while y < y1:
        bb = f'{x},{y},{min(x+step,x1)},{min(y+step,y1)}'
        u = 'https://graph.mapillary.com/images?' + urllib.parse.urlencode({'fields': fields, 'bbox': bb, 'limit': 2000, 'access_token': tok})
        for attempt in range(3):
            try:
                d = json.load(urllib.request.urlopen(u, timeout=60)); break
            except Exception as e:
                time.sleep(2); d = {'data': []}
        for i in d['data']:
            imgs[i['id']] = i
        y += step
    x += step
out = ROOT / 'tools/geo/raw_downloads/mapillary/images.json'
json.dump(list(imgs.values()), open(out, 'w'))
print('images', len(imgs), 'pano', sum(1 for i in imgs.values() if i.get('is_pano')), 'bbox', x0, y0, x1, y1)
