"""
import_terrain.py — Official DGT PT-TM06/ETRS89 (EPSG:3763) DTM/DSM terrain & height
integration pipeline for WanderPop.

Supports:
  - Single GeoTIFF (--dtm / --dsm) OR multi-tile 1km x 1km DGT mosaics placed under:
      tools/geo/raw_downloads/dgt/mdt/*.tif
      tools/geo/raw_downloads/dgt/mds/*.tif
  - Strict EPSG:3763 CRS check and DGT Float32 / NoData=-999 handling.
  - Bilinear/centroid DTM ground elevation (`groundElevationM`, `elevationSource="measured"`).
  - Robust interior-ring + centroid median `DSM - DTM` building height estimation
    (excluding vegetation spikes / invalid samples).
  - Compact LOD `terrain_grid.json` export + manifest linking (`terrainGridUrl`).

IMPORTANT: Never fabricates elevation data when DGT GeoTIFFs are absent.
See docs/dgt-terrain-guide.md for exact Alcobaça 1km tile bounds & download instructions.
"""
from __future__ import annotations

import argparse
import json
from contextlib import ExitStack
from pathlib import Path
from typing import Any


def check_dependencies() -> tuple[bool, list[str]]:
    missing: list[str] = []
    for pkg in ("rasterio", "pyproj", "numpy", "shapely"):
        try:
            __import__(pkg)
        except ImportError:
            missing.append(pkg)
    return len(missing) == 0, missing


def _resolve_tile_inputs(explicit_path: Path | None, tile_dir: Path) -> list[Path]:
    if explicit_path and explicit_path.exists():
        return [explicit_path]
    if tile_dir.exists():
        tifs = sorted(list(tile_dir.glob("*.tif")) + list(tile_dir.glob("*.tiff")))
        return tifs
    return []


def _open_merged_memfile(tile_paths: list[Path]):
    import rasterio  # type: ignore
    from rasterio.io import MemoryFile  # type: ignore
    from rasterio.merge import merge  # type: ignore

    if len(tile_paths) == 1:
        src = rasterio.open(tile_paths[0])
        return None, src

    with ExitStack() as stack:
        datasets = [stack.enter_context(rasterio.open(p)) for p in tile_paths]
        mosaic, out_transform = merge(datasets)
        meta = datasets[0].meta.copy()
        meta.update(
            {
                "driver": "GTiff",
                "height": mosaic.shape[1],
                "width": mosaic.shape[2],
                "transform": out_transform,
            }
        )
    memfile = MemoryFile()
    with memfile.open(**meta) as dst:
        dst.write(mosaic)
    return memfile, memfile.open()


def _is_valid_sample(val: float, nodata: float | None) -> bool:
    import numpy as np  # type: ignore

    if np.isnan(val):
        return False
    if nodata is not None and abs(val - float(nodata)) < 1e-3:
        return False
    # DGT commonly uses -999 or -9999 as NoData
    if val <= -100.0 or val > 2500.0:
        return False
    return True


def run_terrain_import(
    city_id: str,
    dtm_path: Path | None,
    dsm_path: Path | None,
    grid_step_m: float = 8.0,
) -> dict[str, Any]:
    repo_root = Path(__file__).resolve().parents[2]
    city_dir = repo_root / "public" / "city-data" / city_id
    manifest_path = city_dir / "manifest.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"City manifest not found: {manifest_path}")

    ok, missing = check_dependencies()
    if not ok:
        return {
            "status": "MISSING_DEPENDENCIES",
            "missingPackages": missing,
            "installCommand": "pip install -r tools/geo/requirements-geo.txt",
        }

    dgt_root = Path(__file__).resolve().parent / "raw_downloads" / "dgt"
    dtm_tiles = _resolve_tile_inputs(dtm_path, dgt_root / "mdt")
    dsm_tiles = _resolve_tile_inputs(dsm_path, dgt_root / "mds")

    if not dtm_tiles:
        return {
            "status": "MISSING_SOURCE_RASTER",
            "message": "No DGT MDT/DTM GeoTIFF tiles found. Elevation data was NOT invented. See docs/dgt-terrain-guide.md.",
            "expectedMdtDir": str(dgt_root / "mdt"),
            "expectedMdsDir": str(dgt_root / "mds"),
        }

    import numpy as np  # type: ignore
    import pyproj  # type: ignore

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    origin_lon = manifest["mapOrigin"]["lon"]
    origin_lat = manifest["mapOrigin"]["lat"]
    w, s, e, n = manifest["bounds"]

    to_3763 = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:3763", always_xy=True)
    to_4326 = pyproj.Transformer.from_crs("EPSG:3763", "EPSG:4326", always_xy=True)

    ox, oy = to_3763.transform(origin_lon, origin_lat)
    min_x, min_y = to_3763.transform(w, s)
    max_x, max_y = to_3763.transform(e, n)

    updated_buildings = 0
    measured_heights = 0
    nodata_grid_samples = 0
    valid_elevations: list[float] = []

    dtm_mem, dtm_src = _open_merged_memfile(dtm_tiles)
    dsm_mem, dsm_src = _open_merged_memfile(dsm_tiles) if dsm_tiles else (None, None)

    try:
        dtm_crs_str = str(dtm_src.crs)
        if "3763" not in dtm_crs_str:
            raise ValueError(
                f"Expected DGT EPSG:3763 raster CRS, got {dtm_crs_str}"
            )

        dtm_nodata = dtm_src.nodata
        dsm_nodata = dsm_src.nodata if dsm_src is not None else None

        origin_raw = float(next(dtm_src.sample([(ox, oy)]))[0])
        origin_elev = origin_raw if _is_valid_sample(origin_raw, dtm_nodata) else 0.0

        # 1. Ground every footprint on the DTM and measure its height from the DSM using ALL
        #    2 m LiDAR cells inside the exact footprint (holes excluded), not a few samples.
        dtm_arr = dtm_src.read(1).astype("float64")
        dsm_arr = dsm_src.read(1).astype("float64") if dsm_src is not None else None
        r_transform = dtm_src.transform
        if dsm_src is not None and (dsm_src.shape != dtm_src.shape or dsm_src.transform != r_transform):
            raise ValueError("DGT MDS and MDT mosaics must share the same grid")
        valid_dtm = _valid_mask(dtm_arr, dtm_nodata)
        valid_dsm = _valid_mask(dsm_arr, dsm_nodata) if dsm_arr is not None else None

        all_footprints_3763: list[Any] = []
        dropped_ids: set[str] = set()
        lidar_stats = {"grounded": 0, "lidarHeights": 0, "tagHeightsKept": 0, "noElevatedSurface": 0, "outsideLidar": 0}
        chunks_dir = city_dir / "chunks"
        for chunk_file in sorted(chunks_dir.glob("*.json")):
            chunk = json.loads(chunk_file.read_text(encoding="utf-8"))
            changed = False
            for b in chunk.get("buildings", []):
                geom = _footprint_to_3763(b["footprint"], to_3763)
                all_footprints_3763.append(geom)
                res = _sample_footprint(geom, dtm_arr, dsm_arr, valid_dtm, valid_dsm, r_transform)
                if res is None:
                    lidar_stats["outsideLidar"] += 1
                    continue
                ground_min, ground_med, dsm_top = res
                b["groundElevationM"] = round(ground_min - origin_elev, 2)
                b["elevationSource"] = "measured"
                updated_buildings += 1
                lidar_stats["grounded"] += 1
                changed = True

                if b.get("heightFromTag"):
                    lidar_stats["tagHeightsKept"] += 1
                    continue
                if dsm_top is None or dsm_top - ground_med < 2.0:
                    lidar_stats["noElevatedSurface"] += 1
                    b["lidarCheck"] = "no_elevated_surface"
                    if b.get("footprintSource") == "overture":
                        # Gap-fill outline with no raised LiDAR surface (2024): likely an ML
                        # false positive or demolished -> drop. OSM footprints are kept.
                        dropped_ids.add(b["id"])
                    continue
                height = min(80.0, max(2.5, dsm_top - ground_min))
                b["heightM"] = round(height, 2)
                b["heightSource"] = "measured"
                b["heightMethod"] = "lidar_median_dsm_minus_min_dtm"
                b["floors"] = max(1, min(20, round(height / 3.1)))
                measured_heights += 1
                lidar_stats["lidarHeights"] += 1

            if dropped_ids:
                before = len(chunk["buildings"])
                chunk["buildings"] = [x for x in chunk["buildings"] if x["id"] not in dropped_ids]
                changed = changed or len(chunk["buildings"]) != before
            if changed:
                chunk_file.write_text(
                    json.dumps(chunk, separators=(",", ":"), ensure_ascii=False),
                    encoding="utf-8",
                )

        audit = None
        if dsm_arr is not None:
            audit = _audit_uncovered_ndsm(
                dtm_arr, dsm_arr, valid_dtm, valid_dsm, r_transform, all_footprints_3763,
                (min_x, min_y, max_x, max_y), to_4326, city_dir / "qa_uncovered_ndsm.geojson",
            )
        missing_tiles = _missing_tiles(min_x, min_y, max_x, max_y, dtm_tiles)
        if dropped_ids:
            _apply_dropped(city_dir, manifest, dropped_ids)
        lidar_stats["droppedOvertureNoSurface"] = len(dropped_ids)

        # 2. Export compact LOD terrain elevation grid padded 140m outward (clamped to DGT tile bounds)
        b_left, b_bottom, b_right, b_top = dtm_src.bounds
        pad_min_x = max(b_left + 2.0, min_x - 140.0)
        pad_min_y = max(b_bottom + 2.0, min_y - 140.0)
        pad_max_x = min(b_right - 2.0, max_x + 140.0)
        pad_max_y = min(b_top - 2.0, max_y + 140.0)

        xs = np.arange(pad_min_x, pad_max_x + grid_step_m, grid_step_m)
        ys = np.arange(pad_min_y, pad_max_y + grid_step_m, grid_step_m)
        grid_elev: list[float] = []
        for gy in ys:
            samples = list(dtm_src.sample([(float(gx), float(gy)) for gx in xs]))
            for val in samples:
                v = float(val[0])
                if _is_valid_sample(v, dtm_nodata):
                    rel = round(v - origin_elev, 2)
                    grid_elev.append(rel)
                    valid_elevations.append(v)
                else:
                    grid_elev.append(0.0)
                    nodata_grid_samples += 1

        sw_lon, sw_lat = to_4326.transform(float(xs[0]), float(ys[0]))
        ne_lon, ne_lat = to_4326.transform(float(xs[-1]), float(ys[-1]))

        terrain_grid = {
            "schemaVersion": "1.0.0",
            "cityId": city_id,
            "sourceCrs": "EPSG:3763",
            "verticalDatum": "Cascais 1938 (DGT MDT-2m)",
            "originElevationM": round(origin_elev, 2),
            "stepM": grid_step_m,
            "cols": int(len(xs)),
            "rows": int(len(ys)),
            "boundsWgs84": [
                round(sw_lon, 7),
                round(sw_lat, 7),
                round(ne_lon, 7),
                round(ne_lat, 7),
            ],
            "elevationsM": grid_elev,
        }
        (city_dir / "terrain_grid.json").write_text(
            json.dumps(terrain_grid, separators=(",", ":")), encoding="utf-8"
        )
        manifest["terrainGridUrl"] = f"/city-data/{city_id}/terrain_grid.json"
        manifest_path.write_text(
            json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
        )
    finally:
        dtm_src.close()
        if dtm_mem is not None:
            dtm_mem.close()
        if dsm_src is not None:
            dsm_src.close()
        if dsm_mem is not None:
            dsm_mem.close()

    return {
        "status": "OK",
        "cityId": city_id,
        "crs": dtm_crs_str,
        "dtmTileCount": len(dtm_tiles),
        "dsmTileCount": len(dsm_tiles),
        "originElevationM": round(origin_elev, 2),
        "minAbsoluteElevM": round(min(valid_elevations), 2) if valid_elevations else None,
        "maxAbsoluteElevM": round(max(valid_elevations), 2) if valid_elevations else None,
        "validGridSamples": len(valid_elevations),
        "nodataGridSamples": nodata_grid_samples,
        "updatedBuildings": updated_buildings,
        "measuredHeights": measured_heights,
        "terrainGridUrl": f"/city-data/{city_id}/terrain_grid.json",
        "lidar": lidar_stats,
        "uncoveredNdsmAudit": audit,
        "missingTiles": missing_tiles,
    }


def _apply_dropped(city_dir, manifest, dropped_ids):
    """Keep chunk index, footprint overlay and manifest stats consistent after drops."""
    idx_path = city_dir / "chunk_index.json"
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    for entry in idx["chunks"]:
        chunk = json.loads((city_dir / "chunks" / f"{entry['chunkId']}.json").read_text(encoding="utf-8"))
        entry["buildingCount"] = len(chunk["buildings"])
    idx_path.write_text(json.dumps(idx, indent=2, ensure_ascii=False), encoding="utf-8")

    fp_path = city_dir / "footprints.geojson"
    if fp_path.exists():
        fp = json.loads(fp_path.read_text(encoding="utf-8"))
        for f in fp["features"]:
            if f["properties"]["id"] in dropped_ids:
                f["properties"]["rendered"] = False
                f["properties"]["droppedReason"] = "lidar_no_surface"
        fp_path.write_text(json.dumps(fp, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    st = manifest.setdefault("stats", {})
    st["buildingCount"] = st.get("buildingCount", 0) - len(dropped_ids)
    st["overtureBuildingCount"] = st.get("overtureBuildingCount", 0) - len(dropped_ids)
    st["droppedOvertureNoLidarSurface"] = len(dropped_ids)


def _valid_mask(arr, nodata):
    import numpy as np  # type: ignore

    m = np.isfinite(arr) & (arr > -100.0) & (arr < 2500.0)
    if nodata is not None:
        m &= np.abs(arr - float(nodata)) > 1e-3
    return m


def _footprint_to_3763(rings, to_3763):
    from shapely.geometry import Polygon  # type: ignore

    def tf(ring):
        xs, ys = to_3763.transform([p[0] for p in ring], [p[1] for p in ring])
        return list(zip(xs, ys))

    return Polygon(tf(rings[0]), [tf(r) for r in rings[1:] if len(r) >= 3])


def _window_for(geom, transform, shape, pad=2):
    import math

    inv = ~transform
    minx, miny, maxx, maxy = geom.bounds
    c0, r0 = inv * (minx, maxy)
    c1, r1 = inv * (maxx, miny)
    col0 = max(0, int(math.floor(min(c0, c1))) - pad)
    row0 = max(0, int(math.floor(min(r0, r1))) - pad)
    col1 = min(shape[1], int(math.ceil(max(c0, c1))) + pad)
    row1 = min(shape[0], int(math.ceil(max(r0, r1))) + pad)
    if col1 <= col0 or row1 <= row0:
        return None
    return row0, row1, col0, col1


def _sample_footprint(geom, dtm, dsm, valid_dtm, valid_dsm, transform):
    """Returns (ground_min, ground_median, dsm_top_median|None) in absolute metres, or None."""
    import numpy as np  # type: ignore
    from rasterio.features import geometry_mask  # type: ignore
    from rasterio.transform import Affine  # type: ignore
    from scipy.ndimage import binary_erosion  # type: ignore

    win = _window_for(geom, transform, dtm.shape)
    if win is None:
        return None
    r0, r1, c0, c1 = win
    wt = transform * Affine.translation(c0, r0)
    shape = (r1 - r0, c1 - c0)
    touched = geometry_mask([geom], out_shape=shape, transform=wt, invert=True, all_touched=True)
    inner = geometry_mask([geom], out_shape=shape, transform=wt, invert=True, all_touched=False)
    # Footprint must be mostly inside LiDAR coverage
    vd = valid_dtm[r0:r1, c0:c1]
    if touched.sum() == 0 or (touched & vd).sum() < 0.5 * touched.sum():
        return None
    g = dtm[r0:r1, c0:c1][touched & vd]
    ground_min = float(np.percentile(g, 5))
    ground_med = float(np.median(g))
    if dsm is None:
        return ground_min, ground_med, None
    core = binary_erosion(inner, iterations=1) if inner.sum() >= 9 else inner
    if core.sum() < 2:
        core = touched
    sel = core & valid_dsm[r0:r1, c0:c1]
    if sel.sum() < 2:
        return ground_min, ground_med, None
    return ground_min, ground_med, float(np.median(dsm[r0:r1, c0:c1][sel]))


def _missing_tiles(min_x, min_y, max_x, max_y, have_paths):
    """DGT 1 km tile ids are (200 + floor(x/1000))(301 + floor(y/1000)) in EPSG:3763."""
    import math

    have = {p.name.split("-")[2] for p in have_paths if len(p.name.split("-")) > 2}
    missing = []
    for kx in range(math.floor(min_x / 1000), math.floor(max_x / 1000) + 1):
        for ky in range(math.floor(min_y / 1000), math.floor(max_y / 1000) + 1):
            tid = f"{200 + kx}{301 + ky}"
            if tid not in have:
                missing.append(tid)
    return missing


def _audit_uncovered_ndsm(dtm, dsm, valid_dtm, valid_dsm, transform, footprints, aoi_3763, to_4326, out_path):
    """
    Missing-building audit: planar raised LiDAR surfaces (nDSM > 2.5 m, >= 20 m2) that no
    footprint covers. Trees are rejected by a 3x3 DSM roughness test (roofs are planar).
    """
    import numpy as np  # type: ignore
    from rasterio.features import geometry_mask, shapes  # type: ignore
    from scipy import ndimage  # type: ignore

    valid = valid_dtm & valid_dsm
    ndsm = np.where(valid, dsm - dtm, 0.0)
    raised = valid & (ndsm > 2.5)

    covered = geometry_mask(footprints, out_shape=dtm.shape, transform=transform, invert=True, all_touched=True) if footprints else np.zeros(dtm.shape, bool)
    covered = ndimage.binary_dilation(covered, iterations=1)

    # Restrict to the AOI
    minx, miny, maxx, maxy = aoi_3763
    from shapely.geometry import box  # type: ignore

    in_aoi = geometry_mask([box(minx, miny, maxx, maxy)], out_shape=dtm.shape, transform=transform, invert=True)
    lidar_aoi_px = int((in_aoi & valid).sum())

    mean = ndimage.uniform_filter(np.where(valid, dsm, 0.0), size=3)
    mean_sq = ndimage.uniform_filter(np.where(valid, dsm, 0.0) ** 2, size=3)
    rough = np.sqrt(np.maximum(0.0, mean_sq - mean**2))
    planar = rough < 0.5

    cand = raised & ~covered & in_aoi
    labels, n = ndimage.label(cand, structure=np.ones((3, 3), bool))
    px_area = abs(transform.a * transform.e)
    feats = []
    if n:
        idx = np.arange(1, n + 1)
        counts = ndimage.sum(np.ones_like(labels), labels, idx)
        planar_frac = ndimage.mean(planar.astype(float), labels, idx)
        mean_h = ndimage.mean(ndsm, labels, idx)
        keep = {int(i) for i, c, pf in zip(idx, counts, planar_frac) if c * px_area >= 20.0 and pf >= 0.5}
        if keep:
            kept_mask = np.isin(labels, list(keep))
            for geom, val in shapes(labels.astype("int32"), mask=kept_mask, transform=transform):
                lab = int(val)
                ring = geom["coordinates"][0]
                lon, lat = to_4326.transform([p[0] for p in ring], [p[1] for p in ring])
                feats.append(
                    {
                        "type": "Feature",
                        "properties": {
                            "label": lab,
                            "areaM2": round(float(counts[lab - 1] * px_area), 1),
                            "meanNdsmM": round(float(mean_h[lab - 1]), 2),
                            "planarFraction": round(float(planar_frac[lab - 1]), 2),
                        },
                        "geometry": {"type": "Polygon", "coordinates": [[[round(x, 7), round(y, 7)] for x, y in zip(lon, lat)]]},
                    }
                )
    out_path.write_text(json.dumps({"type": "FeatureCollection", "features": feats}, separators=(",", ":")), encoding="utf-8")
    areas = sorted((f["properties"]["areaM2"] for f in feats), reverse=True)
    return {
        "uncoveredBlobs": len(feats),
        "uncoveredBlobsOver50m2": sum(1 for a in areas if a > 50),
        "uncoveredAreaM2": round(sum(areas), 1),
        "largestBlobsM2": areas[:10],
        "lidarCoveredAoiKm2": round(lidar_aoi_px * px_area / 1e6, 3),
        "geojson": out_path.name,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Integrate official DGT EPSG:3763 DTM/DSM rasters into WanderPop chunks."
    )
    parser.add_argument("--city", default="alcobaca")
    parser.add_argument("--dtm", type=Path, default=None)
    parser.add_argument("--dsm", type=Path, default=None)
    parser.add_argument("--step-m", type=float, default=8.0)
    args = parser.parse_args()

    result = run_terrain_import(args.city, args.dtm, args.dsm, grid_step_m=args.step_m)
    print(json.dumps(result, indent=2))
