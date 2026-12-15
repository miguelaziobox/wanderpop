"""Phase 12 — gap-fill building footprints measured from DGT LiDAR + DGT orthophoto.

Where neither OSM nor Overture has a footprint, buildings are derived from *measured*
public data, never traced from proprietary imagery:

  * DGT MDS/MDT 2 m (LiDAR): nDSM = MDS − MDT marks everything standing > 2.5 m.
  * DGT Ortos 2018 RGB (public WMS, no fees/constraints): an excess-green index rejects
    trees/hedges that the height alone can't tell apart from roofs.

Pipeline (0.5 m working grid over the LiDAR mosaic):
  1. bilinear nDSM > 2.5 m, not vegetation, not within 1 m of an existing footprint
  2. morphological opening (removes walls, poles, thin hedges) and closing
  3. terraced blocks are split where the roof surface steps by > 2.5 m between adjacent
     2 m LiDAR cells (house-to-house height changes; pitched-roof slopes stay below this)
  4. each part is orthogonalised to its block's dominant direction (rectangle when it
     fills ≥ 88 % of its minimum rotated rectangle), clipped against existing footprints
  5. emitted as `footprintSource: "lidar"`; heights/ground are measured later by
     import_terrain exactly like every other footprint.
"""

from __future__ import annotations

import io
import json
import math
import sys
import urllib.request
from pathlib import Path
from typing import Any

import numpy as np

ORTHO_WMS = (
    "https://cartografia.dgterritorio.gov.pt/ortos2018/service?SERVICE=WMS&VERSION=1.3.0"
    "&REQUEST=GetMap&LAYERS=Ortos2018-RGB&STYLES=&CRS=EPSG:3763&FORMAT=image/png"
)
ORTHO_RES_M = 0.625  # the WMS only serves scales coarser than 1:2000
ORTHO_TILE_M = 1000

FINE_M = 0.5
MIN_NDSM_M = 2.5
VEG_EXG_N = 0.04  # normalised excess green (2G − R − B)/(R+G+B), 2.5 m mean
STEP_SPLIT_M = 1.8  # Alcobaça tile roofs (≤ 35°) rise ≤ 1.4 m per 2 m cell
MIN_COMPONENT_M2 = 30.0
MIN_PART_M2 = 15.0
MIN_WIDTH_M = 2.5
MAX_COMPONENT_ROUGHNESS_M = 0.85  # median 3x3 plane residual; 90 % of known roofs < 0.83
MAX_COMPONENT_EXG_N = 0.01  # median greenness; 90 % of known roofs < 0.005
MAX_RAISED_VEG_FRACTION = 0.35  # share of the raised blob that is green canopy
ORTHO_GRID_M = 1.0
EXISTING_BUFFER_M = 1.0


# --------------------------------------------------------------------------- inputs
def _dgt_mosaic(dgt_root: Path, kind: str):
    import rasterio  # type: ignore
    from rasterio.merge import merge  # type: ignore

    paths = sorted((dgt_root / kind).glob("*.tif"))
    if not paths:
        return None, None
    ds = [rasterio.open(p) for p in paths]
    try:
        arr, transform = merge(ds)
    finally:
        for d in ds:
            d.close()
    return arr[0].astype("f8"), transform


def fetch_orthophoto(bounds: tuple[float, float, float, float], out_path: Path, force: bool = False) -> Path:
    """Download the DGT 2018 orthophoto mosaic for EPSG:3763 bounds (cached)."""
    import rasterio  # type: ignore
    from PIL import Image  # type: ignore
    from rasterio.transform import from_origin  # type: ignore

    if out_path.exists() and not force:
        return out_path
    x0, y0, x1, y1 = bounds
    x0 = math.floor(x0 / ORTHO_TILE_M) * ORTHO_TILE_M
    y0 = math.floor(y0 / ORTHO_TILE_M) * ORTHO_TILE_M
    x1 = math.ceil(x1 / ORTHO_TILE_M) * ORTHO_TILE_M
    y1 = math.ceil(y1 / ORTHO_TILE_M) * ORTHO_TILE_M
    px = int(round(ORTHO_TILE_M / ORTHO_RES_M))
    nx = int((x1 - x0) / ORTHO_TILE_M)
    ny = int((y1 - y0) / ORTHO_TILE_M)
    img = np.zeros((3, ny * px, nx * px), np.uint8)
    for ty in range(ny):
        for tx in range(nx):
            bx = x0 + tx * ORTHO_TILE_M
            by = y0 + ty * ORTHO_TILE_M
            url = f"{ORTHO_WMS}&BBOX={bx},{by},{bx + ORTHO_TILE_M},{by + ORTHO_TILE_M}&WIDTH={px}&HEIGHT={px}"
            with urllib.request.urlopen(url, timeout=180) as r:
                data = r.read()
            a = np.array(Image.open(io.BytesIO(data)).convert("RGB"))
            if a.shape[:2] != (px, px):
                raise RuntimeError(f"Unexpected ortho tile shape {a.shape} from DGT WMS")
            r0 = (ny - 1 - ty) * px
            img[:, r0 : r0 + px, tx * px : (tx + 1) * px] = a.transpose(2, 0, 1)
            print(f"  ortho tile {tx},{ty} ok")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(
        out_path,
        "w",
        driver="GTiff",
        width=img.shape[2],
        height=img.shape[1],
        count=3,
        dtype="uint8",
        crs="EPSG:3763",
        transform=from_origin(x0, y1, ORTHO_RES_M, ORTHO_RES_M),
        compress="deflate",
    ) as dst:
        dst.write(img)
    return out_path


# --------------------------------------------------------------------------- geometry helpers
def _disk(r: int) -> np.ndarray:
    y, x = np.mgrid[-r : r + 1, -r : r + 1]
    return (x * x + y * y) <= r * r + 0.5


def _dominant_angle(poly) -> float:
    """Dominant edge direction in [0, 90) degrees, length-weighted with ±3° smoothing."""
    hist = np.zeros(90)
    rings = [poly.exterior] + list(poly.interiors)
    for ring in rings:
        c = np.asarray(ring.coords)
        d = np.diff(c, axis=0)
        lens = np.hypot(d[:, 0], d[:, 1])
        angs = (np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 90.0).astype(int) % 90
        np.add.at(hist, angs, lens)
    kern = np.ones(7)
    sm = np.convolve(np.concatenate([hist[-3:], hist, hist[:3]]), kern, mode="valid")
    return float(np.argmax(sm))


def _orthogonalise(poly, angle_deg: float, snap_deg: float = 20.0):
    """Regularise an outline to its block direction.

    Edges within `snap_deg` of the dominant direction (or its perpendicular) become exactly
    parallel/perpendicular, placed on their length-weighted mean offset; consecutive
    near-collinear edges merge; other edges (angled or curved facades) keep their
    measured endpoints. Returns None when the result would distort the shape.
    """
    from shapely import affinity  # type: ignore
    from shapely.geometry import Polygon  # type: ignore

    mrr = poly.minimum_rotated_rectangle
    if mrr.area > 0 and poly.area / mrr.area >= 0.85:
        return mrr
    c = poly.centroid
    rot = affinity.rotate(poly, -angle_deg, origin=c)
    pts = np.asarray(rot.exterior.coords)[:-1]
    if len(pts) < 3:
        return None
    edges = []  # (kind, value, p0, p1, length)  kind: 'h' (y=value) | 'v' (x=value) | 'f'
    for i in range(len(pts)):
        p0, p1 = pts[i], pts[(i + 1) % len(pts)]
        d = p1 - p0
        L = float(np.hypot(*d))
        if L < 1e-6:
            continue
        a = math.degrees(math.atan2(d[1], d[0])) % 180.0
        if min(a, 180 - a) <= snap_deg:
            edges.append(["h", (p0[1] + p1[1]) / 2, p0, p1, L])
        elif abs(a - 90) <= snap_deg:
            edges.append(["v", (p0[0] + p1[0]) / 2, p0, p1, L])
        else:
            edges.append(["f", 0.0, p0, p1, L])
    # short off-axis edges are rounded corners left by the morphology: drop them so the
    # neighbouring walls meet at a sharp corner
    if sum(1 for e in edges if e[0] != "f") >= 3:
        edges = [e for e in edges if not (e[0] == "f" and e[4] < 3.0)]
    # merge consecutive same-axis edges whose offsets are within 0.6 m
    merged: list[list[Any]] = []
    for e in edges:
        if merged and merged[-1][0] == e[0] != "f" and abs(merged[-1][1] - e[1]) < 0.6:
            m = merged[-1]
            m[1] = (m[1] * m[4] + e[1] * e[4]) / (m[4] + e[4])
            m[3] = e[3]
            m[4] += e[4]
        else:
            merged.append(list(e))
    if len(merged) > 2 and merged[0][0] == merged[-1][0] != "f" and abs(merged[0][1] - merged[-1][1]) < 0.6:
        last = merged.pop()
        m = merged[0]
        m[1] = (m[1] * m[4] + last[1] * last[4]) / (m[4] + last[4])
        m[2] = last[2]
        m[4] += last[4]
    if len(merged) < 3:
        return None

    def line(e):
        if e[0] == "h":
            return np.array([0.0, e[1]]), np.array([1.0, 0.0])
        if e[0] == "v":
            return np.array([e[1], 0.0]), np.array([0.0, 1.0])
        d = e[3] - e[2]
        return e[2].astype(float), d / np.hypot(*d)

    out = []
    for i in range(len(merged)):
        a, b = merged[i], merged[(i + 1) % len(merged)]
        orig = b[2]
        if a[0] != "f" and a[0] == b[0]:
            # parallel axis edges with an offset: insert a perpendicular jog at the junction
            if a[0] == "h":
                out += [(orig[0], a[1]), (orig[0], b[1])]
            else:
                out += [(a[1], orig[1]), (b[1], orig[1])]
            continue
        (pa, da), (pb, db) = line(a), line(b)
        den = da[0] * db[1] - da[1] * db[0]
        if abs(den) < 1e-6:
            out.append(tuple(orig))
            continue
        t = ((pb[0] - pa[0]) * db[1] - (pb[1] - pa[1]) * db[0]) / den
        q = pa + t * da
        out.append(tuple(q) if np.hypot(*(q - orig)) < 3.0 else tuple(orig))
    res = Polygon(out)
    if not res.is_valid or res.is_empty:
        return None
    res = affinity.rotate(res, angle_deg, origin=c)
    if abs(res.area - poly.area) / poly.area > 0.12:
        return None
    return res


def _largest(geom):
    if geom.is_empty:
        return None
    if geom.geom_type == "Polygon":
        return geom
    polys = [g for g in getattr(geom, "geoms", []) if g.geom_type == "Polygon"]
    return max(polys, key=lambda g: g.area) if polys else None


# --------------------------------------------------------------------------- extraction
def extract_missing_buildings(
    dgt_root: Path,
    ortho_path: Path | None,
    existing_polys_lonlat: list[Any],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    import pyproj  # type: ignore
    import rasterio  # type: ignore
    from rasterio import features  # type: ignore
    from rasterio.enums import Resampling  # type: ignore
    from rasterio.warp import reproject  # type: ignore
    from scipy import ndimage  # type: ignore
    from shapely import STRtree  # type: ignore
    from shapely.geometry import shape  # type: ignore
    import shapely  # type: ignore
    from shapely.ops import unary_union  # type: ignore

    from building_footprints import normalize_polygon

    stats: dict[str, Any] = {"status": "skipped"}
    dtm, t2 = _dgt_mosaic(dgt_root, "mdt")
    dsm, t2s = _dgt_mosaic(dgt_root, "mds")
    if dtm is None or dsm is None or dtm.shape != dsm.shape or t2 != t2s:
        stats["reason"] = "LiDAR MDT/MDS mosaics missing or misaligned"
        return [], stats

    valid2 = (dtm > -100) & (dsm > -100)
    ndsm2 = np.where(valid2, dsm - dtm, 0.0)
    h2, w2 = ndsm2.shape
    f = int(round(abs(t2.a) / FINE_M))
    H, W = h2 * f, w2 * f
    tf = t2 * rasterio.Affine.scale(1.0 / f)

    # bilinear nDSM on the fine grid (pixel-centre aligned)
    ii = (np.arange(H) + 0.5) / f - 0.5
    jj = (np.arange(W) + 0.5) / f - 0.5
    ndsm = ndimage.map_coordinates(ndsm2, np.meshgrid(ii, jj, indexing="ij"), order=1, mode="nearest")
    valid = np.repeat(np.repeat(valid2, f, 0), f, 1)

    # vegetation from the orthophoto (excess green, 2.5 m mean)
    veg = np.zeros((H, W), bool)
    if ortho_path is not None and Path(ortho_path).exists():
        rgb = np.zeros((3, H, W), np.float32)
        with rasterio.open(ortho_path) as src:
            for b in range(3):
                reproject(
                    source=rasterio.band(src, b + 1),
                    destination=rgb[b],
                    dst_transform=tf,
                    dst_crs="EPSG:3763",
                    resampling=Resampling.bilinear,
                )
        tot = rgb.sum(0) + 1.0
        exg_n = ndimage.uniform_filter((2 * rgb[1] - rgb[0] - rgb[2]) / tot, 5)
        veg = exg_n > VEG_EXG_N
        stats["orthophoto"] = "DGT Ortos2018 RGB"
    else:
        stats["orthophoto"] = "missing (height-only classification)"

    # DSM roughness (plane-fit residual, 3x3 at 2 m) — canopy is rough, roofs are not
    k = 3
    yy, xx = np.mgrid[-1:2, -1:2].astype("f8")
    m = ndimage.uniform_filter(dsm, k)
    m2 = ndimage.uniform_filter(dsm * dsm, k)
    sx = ndimage.correlate(dsm, xx, mode="nearest")
    sy = ndimage.correlate(dsm, yy, mode="nearest")
    var = m2 - m * m - (sx * sx + sy * sy) / ((xx * xx).sum() * k * k)
    rough2 = np.sqrt(np.maximum(var, 0))
    # only where the whole 3x3 window is raised: eave drops at the edge are not roughness
    interior2 = ndimage.binary_erosion(valid2 & (ndsm2 > MIN_NDSM_M), structure=np.ones((3, 3)))
    rough = np.repeat(np.repeat(rough2, f, 0), f, 1)
    interior = np.repeat(np.repeat(interior2, f, 0), f, 1)

    # roof steps between adjacent 2 m cells (house-to-house height changes)
    step2 = np.zeros_like(valid2)
    for ax in (0, 1):
        d = np.abs(np.diff(dsm, axis=ax)) > STEP_SPLIT_M
        if ax == 0:
            step2[:-1] |= d
            step2[1:] |= d
        else:
            step2[:, :-1] |= d
            step2[:, 1:] |= d
    step = np.repeat(np.repeat(step2, f, 0), f, 1)

    # existing footprints → 3763 → mask (+1 m)
    t3763 = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:3763", always_xy=True)
    t4326 = pyproj.Transformer.from_crs("EPSG:3763", "EPSG:4326", always_xy=True)

    def shp_transform(tr, geom):
        return shapely.transform(geom, lambda xy: np.column_stack(tr.transform(xy[:, 0], xy[:, 1])))

    to3763, to4326 = t3763, t4326
    existing = [shp_transform(to3763, p) for p in existing_polys_lonlat]
    covered = np.zeros((H, W), bool)
    if existing:
        covered = features.rasterize(
            [(p.buffer(EXISTING_BUFFER_M), 1) for p in existing],
            out_shape=(H, W),
            transform=tf,
            fill=0,
            all_touched=True,
        ).astype(bool)

    import os

    if os.environ.get("LIDAR_BLD_CALIBRATE") and "exg_n" in locals():
        lab_fp = features.rasterize(
            [(p.buffer(-1.0), i + 1) for i, p in enumerate(existing) if not p.buffer(-1.0).is_empty],
            out_shape=(H, W), transform=tf, fill=0,
        )
        sel = (lab_fp > 0) & (ndsm > MIN_NDSM_M) & valid
        ids = np.unique(lab_fp[sel])
        lab_fp = np.where(sel, lab_fp, 0)
        q = [5, 10, 25, 50, 75, 90, 95]
        for name, arr in (("exg_n", exg_n), ("rough", rough)):
            med = ndimage.median(arr, lab_fp, ids)
            print("ROOFS", name, np.round(np.percentile(med, q), 3))
        vf = ndimage.mean((exg_n > VEG_EXG_N).astype(float), lab_fp, ids)
        print("ROOFS vegfrac", np.round(np.percentile(vf, q), 3))
        raised = valid & (ndsm > MIN_NDSM_M) & ~covered
        rl, rn = ndimage.label(ndimage.binary_opening(raised, structure=_disk(3)))
        rid = np.arange(1, rn + 1)
        rs = ndimage.sum(np.ones_like(rl), rl, rid) * FINE_M * FINE_M
        big = rid[rs >= MIN_COMPONENT_M2]
        for name, arr in (("exg_n", exg_n), ("rough", rough)):
            med = ndimage.median(arr, rl, big)
            print("UNCOVERED", name, np.round(np.percentile(med, q), 3))
        vf = ndimage.mean((exg_n > VEG_EXG_N).astype(float), rl, big)
        print("UNCOVERED vegfrac", np.round(np.percentile(vf, q), 3))

    cand = valid & (ndsm > MIN_NDSM_M) & ~veg & ~covered
    cand = ndimage.binary_opening(cand, structure=_disk(3))
    cand = ndimage.binary_closing(cand, structure=_disk(2))
    cand &= ~covered
    lab, n = ndimage.label(cand)
    px_area = FINE_M * FINE_M
    sizes = ndimage.sum(np.ones_like(lab), lab, np.arange(1, n + 1)) * px_area
    ids = np.arange(1, n + 1)
    # median interior roughness per component (NaN-free: narrow rows have no interior → 0)
    lab_int = np.where(interior, lab, 0)
    rough_med = np.zeros(n)
    if n:
        has_int = ndimage.sum(np.ones_like(lab_int), lab_int, ids) > 0
        rm = ndimage.median(rough, lab_int, ids)
        rough_med = np.where(has_int, np.nan_to_num(rm), 0.0)
    has_ortho = "exg_n" in locals()
    exg_med = ndimage.median(exg_n, lab, ids) if (n and has_ortho) else np.zeros(n)
    # share of canopy in the raised blob each component belongs to (trees break up into
    # many small non-green shadow pieces; their parent blob is mostly green)
    raised_lab, _ = ndimage.label(valid & (ndsm > MIN_NDSM_M) & ~covered)
    blob_veg = ndimage.mean(veg.astype(float), raised_lab, np.arange(1, raised_lab.max() + 1))
    comp_blob = ndimage.maximum(raised_lab, lab, ids) if n else np.array([])

    tree = STRtree(existing) if existing else None
    accepted: list[Any] = []
    rej = {"small": 0, "rough": 0, "vegetation": 0, "thin": 0, "overlap": 0}
    objs = ndimage.find_objects(lab)
    for ci in range(n):
        if sizes[ci] < MIN_COMPONENT_M2:
            rej["small"] += 1
            continue
        if rough_med[ci] > MAX_COMPONENT_ROUGHNESS_M:
            rej["rough"] += 1
            continue
        if exg_med[ci] > MAX_COMPONENT_EXG_N or blob_veg[int(comp_blob[ci]) - 1] > MAX_RAISED_VEG_FRACTION:
            rej["vegetation"] += 1
            continue
        sl = objs[ci]
        pad = 2
        r0, r1 = max(0, sl[0].start - pad), min(H, sl[0].stop + pad)
        c0, c1 = max(0, sl[1].start - pad), min(W, sl[1].stop + pad)
        comp = lab[r0:r1, c0:c1] == ci + 1
        sub_tr = tf * rasterio.Affine.translation(c0, r0)

        # split terraces at roof steps; leftover pixels go to the nearest part
        cut = ndimage.binary_dilation(step[r0:r1, c0:c1] & comp, structure=np.ones((3, 3)))
        core = comp & ~cut
        plab, pn = ndimage.label(core)
        if pn > 1:
            psz = ndimage.sum(np.ones_like(plab), plab, np.arange(1, pn + 1)) * px_area
            for pi, s in enumerate(psz):
                if s < MIN_PART_M2:
                    plab[plab == pi + 1] = 0
        if plab.max() == 0:
            plab = comp.astype(np.int32)
        else:
            _, (ir, ic) = ndimage.distance_transform_edt(plab == 0, return_indices=True)
            plab = np.where(comp, plab[ir, ic], 0)

        comp_poly = unary_union(
            [shape(g) for g, v in features.shapes(comp.astype(np.uint8), mask=comp, transform=sub_tr) if v == 1]
        )
        angle = _dominant_angle(_largest(comp_poly.simplify(1.0)) or comp_poly)
        for pid in np.unique(plab):
            if pid == 0:
                continue
            pm = plab == pid
            geoms = [shape(g) for g, v in features.shapes(pm.astype(np.uint8), mask=pm, transform=sub_tr) if v == 1]
            part = _largest(unary_union(geoms))
            if part is None or part.area < MIN_PART_M2:
                rej["small"] += 1
                continue
            ortho = _orthogonalise(part.simplify(0.75), angle)
            # curved terraces don't square up: follow the measured outline instead
            if (
                ortho is None
                or ortho.symmetric_difference(part).area / part.area > 0.2
            ):
                ortho = part.simplify(0.8)
                rej.setdefault("keptCurved", 0)
                rej["keptCurved"] += 1
            # never overlap OSM/Overture or earlier LiDAR parts
            blockers = []
            if tree is not None:
                blockers += [existing[i] for i in tree.query(ortho) if existing[i].intersects(ortho)]
            blockers += [a for a in accepted if a.intersects(ortho)]
            if blockers:
                ortho = ortho.difference(unary_union(blockers))
                rej["overlap"] += int(ortho.is_empty)
            ortho = _largest(ortho.buffer(0)) if not ortho.is_empty else None
            if ortho is None or ortho.area < MIN_PART_M2:
                rej["small"] += 1
                continue
            if ortho.buffer(-MIN_WIDTH_M / 2).is_empty:
                rej["thin"] += 1
                continue
            accepted.append(ortho)

    # deterministic order (north→south, west→east)
    accepted.sort(key=lambda p: (-round(p.centroid.y, 1), round(p.centroid.x, 1)))
    feats: list[dict[str, Any]] = []
    for i, p in enumerate(accepted):
        parts = normalize_polygon(shp_transform(to4326, p), 39.5)
        if not parts:
            continue
        ll = max(parts, key=lambda g: g.area)
        feats.append(
            {
                "osmRef": f"lidar/{i + 1}",
                "osmType": "lidar",
                "kind": "building",
                "tags": {"building": "yes"},
                "polygon": ll,
                "areaM2": round(p.area, 1),
                "footprintSource": "lidar",
                "renderParent": True,
            }
        )
    stats = {
        "status": "ok",
        "orthophoto": stats.get("orthophoto"),
        "candidateComponents": int(n),
        "lidarAdded": len(feats),
        "lidarAddedAreaM2": round(sum(f["areaM2"] for f in feats), 1),
        "rejected": rej,
    }
    return feats, stats


def lidar_bounds_3763(dgt_root: Path) -> tuple[float, float, float, float] | None:
    import rasterio  # type: ignore

    xs0, ys0, xs1, ys1 = [], [], [], []
    for p in sorted((dgt_root / "mds").glob("*.tif")):
        with rasterio.open(p) as d:
            b = d.bounds
            xs0.append(b.left), ys0.append(b.bottom), xs1.append(b.right), ys1.append(b.top)
    if not xs0:
        return None
    return min(xs0), min(ys0), max(xs1), max(ys1)


if __name__ == "__main__":
    # Dev check: python extract_lidar_buildings.py <city-data dir> <out geojson>
    import glob

    from shapely.geometry import Polygon, mapping  # type: ignore

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    city_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    dgt_root = Path(__file__).resolve().parent / "raw_downloads" / "dgt"
    polys = []
    for fpath in glob.glob(str(city_dir / "chunks" / "*.json")):
        for b in json.load(open(fpath, encoding="utf-8"))["buildings"]:
            if b.get("footprintSource", "osm") == "lidar":
                continue
            polys.append(Polygon(b["footprint"][0], b["footprint"][1:]))
    bounds = lidar_bounds_3763(dgt_root)
    ortho = fetch_orthophoto(bounds, dgt_root / "ortho" / "ortos2018_lidar_extent.tif") if bounds else None
    feats, st = extract_missing_buildings(dgt_root, ortho, polys)
    print(json.dumps(st, indent=2))
    out.write_text(
        json.dumps(
            {
                "type": "FeatureCollection",
                "features": [
                    {"type": "Feature", "properties": {"ref": f["osmRef"], "areaM2": f["areaM2"]}, "geometry": mapping(f["polygon"])}
                    for f in feats
                ],
            }
        ),
        encoding="utf-8",
    )
