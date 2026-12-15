"""Per-building facade/roof colours from open Mapillary street-level photos (CC-BY-SA).
Reads raw_downloads/mapillary/images.json (mapillary_fetch.py), downloads thumbs to raw_downloads/mapillary/thumbs
(NOT shipped), projects each building's street-facing wall into the photo and takes robust median colours.
Output: public/city-data/alcobaca/house_styles.json  (derived colours only, no photos).
Never use Google imagery; Mapillary only."""
import json, glob, math, pathlib, io, colorsys, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / 'tools/geo/raw_downloads/mapillary'; (RAW / 'thumbs').mkdir(parents=True, exist_ok=True)
imgs = json.load(open(RAW / 'images.json'))
man = json.load(open(ROOT / 'public/city-data/alcobaca/manifest.json'))
lon0, lat0 = man['mapOrigin']['lon'] if isinstance(man['mapOrigin'], dict) else man['mapOrigin'][0], man['mapOrigin']['lat'] if isinstance(man['mapOrigin'], dict) else man['mapOrigin'][1]
KX, KY = 111320 * math.cos(math.radians(lat0)), 110540
loc = lambda lon, lat: ((lon - lon0) * KX, (lat - lat0) * KY)
unloc = lambda x, y: (x / KX + lon0, y / KY + lat0)
CAM_H, HFOV = 2.5, 70.0

# ---- spatial grid of images
G = 40.0; grid = {}
for i in imgs:
    x, y = loc(*i['geometry']['coordinates']); i['_p'] = (x, y)
    grid.setdefault((int(x // G), int(y // G)), []).append(i)
def near_imgs(x, y, r=45):
    out = []
    for gx in range(int((x - r) // G), int((x + r) // G) + 1):
        for gy in range(int((y - r) // G), int((y + r) // G) + 1):
            for i in grid.get((gx, gy), []):
                d = math.hypot(i['_p'][0] - x, i['_p'][1] - y)
                if d <= r: out.append((d, i))
    return out

def hull(pts):
    pts = sorted(set(pts))
    if len(pts) < 3: return pts
    cr = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo = []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    up = []
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
def min_rect(pts):
    h = hull(pts); best = None
    for k in range(len(h)):
        a, b = h[k], h[(k+1) % len(h)]; ang = math.atan2(b[1]-a[1], b[0]-a[0]); c, s = math.cos(ang), math.sin(ang)
        us = [x*c + y*s for x, y in h]; vs = [-x*s + y*c for x, y in h]
        w, d = max(us)-min(us), max(vs)-min(vs)
        if best is None or w*d < best[0]:
            cu, cv = (max(us)+min(us))/2, (max(vs)+min(vs))/2
            best = (w*d, w, d, ang, cu*c - cv*s, cu*s + cv*c)
    return best  # area, w, d, angle, cx, cy

thumbs = {}
def get_thumb(i):
    p = RAW / 'thumbs' / f"{i['id']}.jpg"
    if not p.exists():
        try:
            data = urllib.request.urlopen(i['thumb_1024_url'], timeout=40).read(); p.write_bytes(data)
        except Exception: return None
    try: return np.asarray(Image.open(p).convert('RGB'))
    except Exception: return None

def project(img, arr, cam, tx, ty, z):
    """pixel (u,v) of world point (tx,ty,z) seen from cam; None if outside."""
    H, W = arr.shape[:2]
    dx, dy = tx - cam[0], ty - cam[1]; dist = math.hypot(dx, dy)
    if dist < 2: return None
    bearing = (math.degrees(math.atan2(dx, dy)) + 360) % 360  # compass: 0 = north
    rel = (bearing - img['compass_angle'] + 540) % 360 - 180
    elev = math.atan2(z - CAM_H, dist)
    if img.get('is_pano'):
        u = W * (0.5 + rel / 360.0); v = H * (0.5 - math.degrees(elev) / 180.0)
    else:
        if abs(rel) > HFOV / 2 - 3: return None
        f = (W / 2) / math.tan(math.radians(HFOV / 2))
        u = W / 2 + f * math.tan(math.radians(rel)); v = H / 2 - f * math.tan(elev) / math.cos(math.radians(rel))
    if not (0 <= u < W and 0 <= v < H): return None
    if img.get('is_pano') and v > 0.6 * H: return None  # car hood / tripod in the lower part of panoramas
    return u, v

def patch(arr, pa, pb):
    (u0, v0), (u1, v1) = pa, pb
    x0, x1 = int(min(u0, u1)), int(max(u0, u1)) + 1; y0, y1 = int(min(v0, v1)), int(max(v0, v1)) + 1
    if x1 - x0 < 3 or y1 - y0 < 3: return None
    return arr[y0:y1, x0:x1].reshape(-1, 3).astype(np.float32) / 255.0

def hsv(px):
    mx, mn = px.max(1), px.min(1); v = mx; s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return v, s

def wall_colour(px):
    v, s = hsv(px); r, g, b = px[:, 0], px[:, 1], px[:, 2]
    veg = (g > r * 1.05) & (g > b * 1.05) & (s > 0.18)
    sky = (b > r + 0.03) & (b > g) & (v > 0.55)
    keep = (v > 0.28) & ~veg & ~sky
    if keep.sum() < 0.25 * len(px) or keep.sum() < 12: return None
    return np.median(px[keep], axis=0)

def roof_colour(px):
    v, s = hsv(px); r, g, b = px[:, 0], px[:, 1], px[:, 2]
    sky = ((b > r + 0.02) & (b >= g * 0.98) & (v > 0.45)) | ((v > 0.78) & (s < 0.14))
    veg = (g > r * 1.02) & (g > b * 1.05) & (s > 0.2)
    keep = ~sky & ~veg & (v > 0.18)
    if keep.sum() < 0.35 * len(px) or keep.sum() < 12: return None
    return np.median(px[keep], axis=0)

# ---- per building: choose photos
blds = []
for f in glob.glob(str(ROOT / 'public/city-data/alcobaca/chunks/*.json')):
    blds += json.load(open(f, encoding='utf-8'))['buildings']
plans = []
for b in blds:
    if b.get('minHeightM', 0) > 0.01: continue
    ring = [loc(*p) for p in b['footprint'][0]]
    if len(ring) < 4: continue
    area, w, d, ang, cx, cy = min_rect(ring[:-1] if ring[0] == ring[-1] else ring)
    long_, short = max(w, d), min(w, d)
    if short < 3 or long_ > 140: continue
    cands = []
    for dist, i in near_imgs(cx, cy, 42):
        if dist < 7: continue
        if not i.get('is_pano'):
            brg = (math.degrees(math.atan2(cx - i['_p'][0], cy - i['_p'][1])) + 360) % 360
            off = abs((brg - i['compass_angle'] + 540) % 360 - 180)
            if off > 32: continue
            dist += off * 0.15
        cands.append((dist, i))
    cands.sort(key=lambda t: t[0])
    if not cands: continue
    plans.append((b, (area, w, d, ang, cx, cy), [i for _, i in cands[:2]]))
print('buildings', len(blds), 'with candidate photos', len(plans))

need = {i['id']: i for _, _, ii in plans for i in ii}
print('thumbs to fetch', len(need))
with cf.ThreadPoolExecutor(16) as ex: list(ex.map(get_thumb, need.values()))

import os
from PIL import ImageDraw
DBG = os.environ.get('DBG'); dbgn = 0
samples = []; stat = {'wall': 0, 'roof': 0}
for b, (area, w, d, ang, cx, cy), ii in plans:
    h = b['heightM']
    longAxis = ang if w >= d else ang + math.pi / 2
    L, S = max(w, d), min(w, d)
    ax, ay = math.cos(longAxis), math.sin(longAxis); nx, ny = -ay, ax
    n = max(1, min(14, round(L / 7.5)))
    for k in range(n):
        off = -L / 2 + (k + 0.5) * L / n
        walls, roofs = [], []
        for im in ii:
            arr = get_thumb(im)
            if arr is None: continue
            cam = im['_p']
            # facade side nearer to the camera
            sgn = 1 if ((cam[0] - cx) * nx + (cam[1] - cy) * ny) >= 0 else -1
            px_, py_ = cx + ax * off + nx * sgn * S / 2, cy + ay * off + ny * sgn * S / 2
            seg = (L / n) * 0.35
            a1 = (px_ - ax * seg, py_ - ay * seg); a2 = (px_ + ax * seg, py_ + ay * seg)
            z1 = max(2.4, h - 0.5); z0 = max(1.8, min(max(2.6, h * 0.45), z1 - 1.0))
            pa, pb = project(im, arr, cam, *a1, z0), project(im, arr, cam, *a2, z1)
            if DBG and pa and pb and k == 0 and dbgn < 10 and im.get('is_pano'):
                dbgn += 1; pil = Image.fromarray(arr); dr = ImageDraw.Draw(pil); dr.rectangle([min(pa[0], pb[0]), min(pa[1], pb[1]), max(pa[0], pb[0]), max(pa[1], pb[1])], outline=(255, 0, 0), width=2)
                q0, q1 = project(im, arr, cam, *a1, h + 0.3), project(im, arr, cam, *a2, h + 2.8)
                if q0 and q1: dr.rectangle([min(q0[0], q1[0]), min(q0[1], q1[1]), max(q0[0], q1[0]), max(q0[1], q1[1])], outline=(0, 255, 255), width=2)
                pil.save(RAW / f'dbg_{dbgn}.png')
            if pa and pb:
                p = patch(arr, pa, pb)
                if p is not None:
                    c = wall_colour(p)
                    if c is not None: walls.append(c)
            # roof: just above the eave line
            e0, e1 = project(im, arr, cam, *a1, h + 0.3), project(im, arr, cam, *a2, h + 2.8)
            if e0 and e1:
                p = patch(arr, e0, e1)
                if p is not None:
                    c = roof_colour(p)
                    if c is not None: roofs.append(c)
        if not walls: continue
        wc = np.median(np.array(walls), axis=0)
        # tame photo exposure: lift/clamp luminance, soften saturation (paper look)
        hh, ss, vv = colorsys.rgb_to_hsv(*wc)
        if ss < 0.11:
            vv, ss = 0.95, ss * 0.5  # white/grey plaster: keep it clean white, not dull grey
        else:
            vv = min(0.98, max(0.86, vv * 1.4)); ss = min(ss * 1.6, 0.7)
        wc = colorsys.hsv_to_rgb(hh, ss, vv)
        lon, lat = unloc(px_, py_); entry = {'lon': round(lon, 7), 'lat': round(lat, 7), 'wall': '#%02X%02X%02X' % tuple(int(round(c*255)) for c in wc), 'n': len(walls)}
        if roofs:
            rc = np.median(np.array(roofs), axis=0)
            hh, ss, vv = colorsys.rgb_to_hsv(*rc)
            if not ((hh < 0.11 or hh > 0.96) and ss > 0.32 and len(roofs) >= 1): roofs = []
        if roofs:
            entry['roof'] = '#%02X%02X%02X' % tuple(int(round(c*255)) for c in colorsys.hsv_to_rgb(hh, min(1, ss), min(0.85, max(0.3, vv))))
            stat['roof'] += 1
        samples.append(entry); stat['wall'] += 1
out = {'source': 'Mapillary open street-level imagery (CC-BY-SA 4.0), colours only', 'originLonLat': [lon0, lat0], 'samples': samples}
(ROOT / 'public/city-data/alcobaca/house_styles.json').write_text(json.dumps(out, separators=(',', ':')))
print('samples', len(samples), stat)
