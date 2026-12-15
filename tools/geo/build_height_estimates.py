"""
build_height_estimates.py — Deterministic height, floor, roof & palette inference
from OSM tags with explicit provenance confidence.
"""
from __future__ import annotations

import hashlib
import re
from typing import Any

FACADE_PALETTE = [
    "lime_white",
    "ivory_warm",
    "ochre_soft",
    "terracotta_pink",
    "pale_blue",
    "sandstone_pale",
]

ROOF_PALETTE = [
    "terracotta_classic",
    "terracotta_warm",
    "terracotta_deep",
    "clay_muted",
]

MATERIAL_VARIANTS = [
    "paper_classic",
    "paper_balcony",
    "paper_cornice",
    "wood_trimmed",
    "paper_arched",
]


def stable_hash_int(seed: str) -> int:
    return int(hashlib.sha256(seed.encode("utf-8")).hexdigest()[:8], 16)


def parse_meters(value: str | None) -> float | None:
    if not value:
        return None
    m = re.search(r"(\d+(?:\.\d+)?)", value.replace(",", "."))
    if not m:
        return None
    val = float(m.group(1))
    return val if 2.0 <= val <= 120.0 else None


def parse_floors(value: str | None) -> int | None:
    if not value:
        return None
    m = re.search(r"(\d+)", value)
    if not m:
        return None
    val = int(m.group(1))
    return val if 1 <= val <= 20 else None


def map_roof_type(osm_roof: str | None, building_type: str, area_m2: float, h: int) -> str:
    if osm_roof:
        r = osm_roof.lower().strip()
        if r in ("flat", "terrace"):
            return "flat"
        if r in ("gabled", "gable"):
            return "gable"
        if r in ("hipped", "hip", "half-hipped", "pyramidal"):
            return "hip"
        if r in ("skillion", "shed", "lean_to"):
            return "shed"
        if r in ("complex", "dome", "onion"):
            return "complex"

    if building_type in ("garage", "shed", "kiosk", "roof"):
        return "shed"
    if area_m2 > 450:
        return "hip"
    if area_m2 < 45:
        return "shed" if (h % 3 == 0) else "gable"
    return "hip" if (h % 4 == 0) else "gable"


def infer_building_attributes(
    osm_id: str,
    tags: dict[str, Any],
    area_m2: float,
) -> dict[str, Any]:
    h = stable_hash_int(osm_id)
    building_type = str(tags.get("building", "yes")).lower()

    height_m = parse_meters(tags.get("height"))
    floors = parse_floors(tags.get("building:levels"))
    height_source = "estimated"

    if height_m is not None:
        height_source = "measured"
        if floors is None:
            floors = max(1, min(12, round(height_m / 3.1)))
    elif floors is not None:
        height_source = "derived"
        height_m = round(floors * 3.1 + 0.6, 2)
    else:
        height_source = "estimated"
        if building_type in ("church", "cathedral", "monastery"):
            floors = 4
            height_m = 14.0
        elif building_type in ("civic", "public", "school", "hospital", "hotel"):
            floors = 3
            height_m = 10.2
        elif building_type in ("garage", "shed", "kiosk", "hut"):
            floors = 1
            height_m = 3.2
        elif area_m2 > 300:
            floors = 3
            height_m = 9.6
        elif area_m2 > 110:
            floors = 2 + (h % 2)
            height_m = round(floors * 3.05 + 0.5, 2)
        else:
            floors = 1 + (h % 2)
            height_m = round(floors * 3.0 + 0.4, 2)

    roof_type = map_roof_type(tags.get("roof:shape"), building_type, area_m2, h)
    roof_pitch = 0 if roof_type == "flat" else (14 if roof_type == "shed" else 22 + (h % 8))

    facade_color = FACADE_PALETTE[h % len(FACADE_PALETTE)]
    roof_color = ROOF_PALETTE[(h >> 4) % len(ROOF_PALETTE)]
    material_variant = MATERIAL_VARIANTS[(h >> 8) % len(MATERIAL_VARIANTS)]

    return {
        "heightM": round(float(height_m), 2),
        "heightSource": height_source,
        "floors": int(floors),
        "roofType": roof_type,
        "roofPitchDeg": roof_pitch,
        "roofColor": roof_color,
        "facadeColor": facade_color,
        "materialVariant": material_variant,
    }
