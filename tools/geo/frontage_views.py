"""Fill large gaps between the locally cached Mapillary photos. No API credentials required."""
import json, math, sys, urllib.request, concurrent.futures
from pathlib import Path
from PIL import Image
from io import BytesIO
from urllib.parse import urlparse

base=Path(__file__).parent/'raw_downloads/mapillary'
def xy(i):
    x,y=i['geometry']['coordinates']
    return (x+8.978628)*85842,(y-39.548594)*111319
def target(i):
    assert str(i['id']).isdigit()
    return base/'thumbs'/f"{i['id']}.jpg"
def fetch(i):
    url=i['thumb_1024_url']
    host=urlparse(url).hostname or ''
    if not url.startswith('https://') or not host.endswith(('.fbcdn.net','.mapillary.com','.fbsbx.com')):
        return 'host'
    try:
        data=urllib.request.urlopen(url,timeout=12).read(4000000)
        Image.open(BytesIO(data)).verify()
        target(i).write_bytes(data)
        return 'ok'
    except Exception as e:
        return type(e).__name__+str(getattr(e,'code',''))
perspective='--perspective' in sys.argv
images=[i for i in json.loads((base/'images.json').read_text()) if i['is_pano']!=perspective]
points=[xy(i) for i in images if target(i).exists()]
todo=[]
for i in sorted(images,key=lambda i:math.dist(xy(i),(320,410))):
    p=xy(i)
    if not (-1430<p[0]<1190 and -1510<p[1]<1820):continue
    if all(math.dist(p,q)>(12 if perspective else 4 if math.dist(p,(320,410))<65 else 9) for q in points):
        points.append(p)
        todo.append(i)
print('Missing views',len(todo))
if todo:
    print('first',urlparse(todo[0]['thumb_1024_url']).hostname,fetch(todo[0]) if '--fill' in sys.argv else 'dry run')
    if '--fill' in sys.argv and target(todo[0]).exists():
        from collections import Counter
        with concurrent.futures.ThreadPoolExecutor(5) as pool:
            print(Counter(pool.map(fetch,todo[1:])))
