"""WanderPop procedural house generator v2 (runs inside Houdini; embedded in the HDA `wanderpop::house`).

Matches the reference boards (WanderPop_ANTIGRAVITY_COMPLETE_V3/01_REFERENCE_IMAGES/06_*, 07_*):
  * barrel-tile roofs built as real corrugated rows (scalloped tile ends at the eave), ridge / hip /
    verge roll tiles, layered eave (tiles | cardboard core | light-wood board) and visible soffits
  * recessed windows (stone surround, sash, glazing bars, sill, head moulding) and shutters
  * arched double doors with fanlight, panelled leaves, keystone and stone step
  * stone balconies with corbels and iron balusters, eave cornices, corner quoins, block plinth
  * A6: shopfront in sage wood, striped awning with scalloped valance, baroque pediment, oculus,
    finials, paper-cut potted plants

Still web-lightweight: LOD0 (far) ~100-300 tris, LOD1 (mid) ~1-2.2k, LOD2 (near) ~2-4k; no per-house
textures — tint lives in vertex colour (with baked occlusion), wear comes from 2 shared masks.

Units metres, Y up, facade (street side) +Z, origin = centre of ground footprint.
"""
import math
import random

MAT_NAMES = ["plaster", "trim", "roof", "door", "metal", "glass", "stone", "wood", "awning", "cardboard", "plant"]
MAT = {n: i for i, n in enumerate(MAT_NAMES)}

PALETTE_WALLS = ["#F1E4C7", "#E9C47A", "#E2A38F", "#B8C29A", "#B4C7CC", "#D3C9B5", "#F4EEDF"]
WALL_WEIGHTS = [26, 20, 12, 8, 10, 10, 14]
ROOFS = ["#D4693E", "#C95A35", "#DA7A4A", "#CC6440"]
DOORS = ["#5F8456", "#6F9163", "#4E7148", "#7A946A"]
SASH = {"sage": "#7A9A6C", "cream": "#EFE6D2", "white": "#F6F2E8"}
C = {
    "trim": "#EEE3CB", "stone": "#C9BDA2", "stone_dark": "#B3A68A", "metal": "#3E5C4A", "glass": "#95B3BF", "glass_top": "#95B3BF",
    "glass_bot": "#95B3BF", "wood": "#D9B88A", "cardboard": "#C9A274", "awning_a": "#F2E6C6", "awning_b": "#DDA544",
    "pot": "#C9764C", "leaf": "#7E9A5B", "leaf2": "#93AE6A",
}
UV_METRES = 4.0


def hex_rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def mul(c, k):
    return (min(1.0, c[0] * k), min(1.0, c[1] * k), min(1.0, c[2] * k))


def mix(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def jitter(c, rng, amount=0.035):
    k = 1.0 + rng.uniform(-amount, amount)
    return (min(1.0, c[0] * k), min(1.0, c[1] * (k + rng.uniform(-0.012, 0.012))), min(1.0, c[2] * (k + rng.uniform(-0.012, 0.012))))


# ----------------------------------------------------------------------------- vectors
def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def scl(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)


UP = (0.0, 1.0, 0.0)


def newell(pts):
    n = [0.0, 0.0, 0.0]
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        n[0] += (a[1] - b[1]) * (a[2] + b[2])
        n[1] += (a[2] - b[2]) * (a[0] + b[0])
        n[2] += (a[0] - b[0]) * (a[1] + b[1])
    return tuple(n)


# ----------------------------------------------------------------------------- mesh
class Mesh:
    """faces: (points, point colours, matclass, part, uvs|None, normals|None)."""

    def __init__(self):
        self.faces = []
        self.meta = {}

    def face(self, pts, outward, mat, col, part, shade=None, uvs=None, nrm=None, cols=None):
        if len(pts) < 3:
            return
        n = newell(pts)
        if dot(n, n) < 1e-14:
            return
        if dot(n, outward) < 0:
            pts = pts[::-1]
            uvs = uvs[::-1] if uvs else uvs
            nrm = nrm[::-1] if nrm else nrm
            cols = cols[::-1] if cols else cols
        if cols is None:
            cols = [col] * len(pts)
        if shade:
            cols = [shade(p, c) for p, c in zip(pts, cols)]
        self.faces.append((pts, cols, MAT[mat], part, uvs, nrm))

    def tri_count(self):
        return sum(len(f[0]) - 2 for f in self.faces)


class Frame:
    """Facade frame: u along t, v up (world y offset), w along outward normal n, origin O."""

    def __init__(self, O, t, n):
        self.O, self.t, self.n = O, t, n

    def P(self, u, v, w):
        return add(add(add(self.O, scl(self.t, u)), (0.0, v, 0.0)), scl(self.n, w))


def lbox(m, F, u0, u1, v0, v1, w0, w1, mat, col, part, shade=None, faces="ftlr"):
    P = F.P
    t, n = F.t, F.n
    c = {(a, b, d): P(u, v, w) for a, u in ((0, u0), (1, u1)) for b, v in ((0, v0), (1, v1)) for d, w in ((0, w0), (1, w1))}
    if "f" in faces:
        m.face([c[0, 0, 1], c[1, 0, 1], c[1, 1, 1], c[0, 1, 1]], n, mat, col, part, shade)
    if "t" in faces:
        m.face([c[0, 1, 0], c[1, 1, 0], c[1, 1, 1], c[0, 1, 1]], UP, mat, col, part, shade)
    if "b" in faces:
        m.face([c[0, 0, 0], c[1, 0, 0], c[1, 0, 1], c[0, 0, 1]], (0, -1, 0), mat, col, part, shade)
    if "l" in faces:
        m.face([c[0, 0, 0], c[0, 1, 0], c[0, 1, 1], c[0, 0, 1]], scl(t, -1), mat, col, part, shade)
    if "r" in faces:
        m.face([c[1, 0, 0], c[1, 1, 0], c[1, 1, 1], c[1, 0, 1]], t, mat, col, part, shade)
    if "k" in faces:  # back
        m.face([c[0, 0, 0], c[1, 0, 0], c[1, 1, 0], c[0, 1, 0]], scl(n, -1), mat, col, part, shade)


def fquad(m, F, u0, u1, v0, v1, w, mat, col, part, cols=None, shade=None):
    pts = [F.P(u0, v0, w), F.P(u1, v0, w), F.P(u1, v1, w), F.P(u0, v1, w)]
    m.face(pts, F.n, mat, col, part, shade, cols=cols)


def fpoly(m, F, prof, w, mat, col, part, shade=None, cols=None):
    m.face([F.P(u, v, w) for u, v in prof], F.n, mat, col, part, shade, cols=cols)


def arch_profile(u0, u1, v0, v1, arch, segs=6):
    """Opening outline (counter-clockwise from bottom-left): arch 0 straight, 1 segmental, 2 round."""
    if arch <= 0:
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    w = u1 - u0
    rise = w * (0.5 if arch >= 2 else 0.2)
    base = v1 - rise
    pts = [(u0, v0), (u1, v0), (u1, base)]
    cx = (u0 + u1) / 2
    for k in range(1, segs):
        a = math.pi * k / segs
        pts.append((cx + math.cos(a) * w / 2, base + math.sin(a) * rise))
    pts.append((u0, base))
    return pts


def ring(m, F, outer, inner, w0, w1, mat, col, part, shade=None, skip_bottom=True, outer_sides=True):
    """Surround between two matching outlines (same point count); front face + inner reveal + outer side."""
    nseg = len(outer)
    for i in range(nseg):
        j = (i + 1) % nseg
        if skip_bottom and i == 0:
            continue
        fq = [F.P(*outer[i], w1), F.P(*outer[j], w1), F.P(*inner[j], w1), F.P(*inner[i], w1)]
        m.face(fq, F.n, mat, col, part, shade)
        # inner reveal faces point toward the opening centre
        mid_in = ((inner[i][0] + inner[j][0]) / 2, (inner[i][1] + inner[j][1]) / 2)
        cu = sum(p[0] for p in inner) / nseg
        cv = sum(p[1] for p in inner) / nseg
        hint = add(scl(F.t, cu - mid_in[0]), (0, cv - mid_in[1], 0))
        m.face([F.P(*inner[i], w0), F.P(*inner[j], w0), F.P(*inner[j], w1), F.P(*inner[i], w1)], hint, mat, col, part, shade)
        if not outer_sides:
            continue
        mid_out = ((outer[i][0] + outer[j][0]) / 2, (outer[i][1] + outer[j][1]) / 2)
        hint_o = add(scl(F.t, mid_out[0] - cu), (0, mid_out[1] - cv, 0))
        m.face([F.P(*outer[i], w0), F.P(*outer[j], w0), F.P(*outer[j], w1), F.P(*outer[i], w1)], hint_o, mat, col, part, shade)


def roll(m, p0, p1, radius, col, rng, part, seg_len=None, segs=3, lift=0.0):
    """Half-round roll tile(s) along p0->p1 (ridge / hip / verge). seg_len => individual tiles."""
    d = norm(sub(p1, p0))
    side = norm(cross(d, UP)) if abs(d[1]) < 0.99 else (1.0, 0.0, 0.0)
    upv = norm(cross(side, d))
    if upv[1] < 0:
        upv = scl(upv, -1)
        side = scl(side, -1)
    L = math.sqrt(dot(sub(p1, p0), sub(p1, p0)))
    n_t = max(1, int(round(L / seg_len))) if seg_len else 1
    for k in range(n_t):
        t0, t1 = L * k / n_t, L * (k + 1) / n_t + (0.04 if seg_len else 0.0)
        t1 = min(t1, L)
        r = radius * (1.0 + (0.06 if k % 2 else 0.0)) if seg_len else radius
        cc = jitter(col, rng, 0.08) if seg_len else col
        a0 = add(add(p0, scl(d, t0)), scl(upv, lift))
        a1 = add(add(p0, scl(d, t1)), scl(upv, lift))
        prof = [(math.cos(math.pi * i / segs), math.sin(math.pi * i / segs)) for i in range(segs + 1)]
        ring0 = [add(a0, add(scl(side, c * r), scl(upv, s * r))) for c, s in prof]
        ring1 = [add(a1, add(scl(side, c * r), scl(upv, s * r))) for c, s in prof]
        nrm = [norm(add(scl(side, c), scl(upv, s))) for c, s in prof]
        for i in range(segs):
            mid = norm(add(nrm[i], nrm[i + 1]))
            m.face([ring0[i], ring1[i], ring1[i + 1], ring0[i + 1]], mid, "roof", cc, part, nrm=[nrm[i], nrm[i], nrm[i + 1], nrm[i + 1]],
                   cols=[mul(cc, 0.86 + 0.14 * prof[i][1]), mul(cc, 0.86 + 0.14 * prof[i][1]), mul(cc, 0.86 + 0.14 * prof[i + 1][1]), mul(cc, 0.86 + 0.14 * prof[i + 1][1])])
        m.face(ring0, scl(d, -1), "roof", mul(cc, 0.7), part + "_end")  # visible tile end (downhill)


# ----------------------------------------------------------------------------- roof plane
def a_range_at(outline, b):
    xs = []
    for i in range(len(outline)):
        (a0, b0), (a1, b1) = outline[i], outline[(i + 1) % len(outline)]
        if (b0 - b) * (b1 - b) <= 0 and b0 != b1:
            xs.append(a0 + (a1 - a0) * (b - b0) / (b1 - b0))
    return (min(xs), max(xs)) if xs else None


def top_at(outline, a):
    best = None
    for i in range(len(outline)):
        (a0, b0), (a1, b1) = outline[i], outline[(i + 1) % len(outline)]
        if a0 != a1 and (a0 - a) * (a1 - a) <= 0:
            bb = b0 + (b1 - b0) * (a - a0) / (a1 - a0)
            best = bb if best is None else max(best, bb)
    return max(best or 0.0, 0.0)


def tile_plane(m, poly, roof_c, rng, q, wall_line_b=None):
    """Corrugated barrel-tile plane. poly: 3D convex polygon, first edge = eave (A->B)."""
    A, B = poly[0], poly[1]
    r = norm(sub(B, A))
    n = norm(newell(poly))
    if n[1] < 0:
        n = scl(n, -1)
    s = cross(n, r)
    cen = scl(tuple(map(sum, zip(*poly))), 1.0 / len(poly))
    if dot(s, sub(cen, A)) < 0:
        s = scl(s, -1)
    outline = [(dot(sub(p, A), r), dot(sub(p, A), s)) for p in poly]

    def P(a, b, h):
        return add(add(add(A, scl(r, a)), scl(s, b)), scl(n, h))

    amin = min(o[0] for o in outline)
    amax = max(o[0] for o in outline)
    cw, segs, amp, tb = q["cw"], q["segs"], q["amp"], q["tb"]
    if q["flat"]:
        m.face([P(a, b, 0.0) for a, b in outline], n, "roof", roof_c, "roof",
               uvs=[(a / UV_METRES, b / UV_METRES) for a, b in outline])
    else:
        ncols = max(1, int(math.ceil((amax - amin) / cw - 1e-6)))
        for k in range(ncols):
            a0 = amin + k * cw
            a1 = min(amax, a0 + cw)
            if a1 - a0 < 0.03:
                continue
            colk = jitter(roof_c, rng, 0.075)
            smp = []
            for i in range(segs + 1):
                a = a0 + (a1 - a0) * i / segs
                ph = math.pi * i / segs
                h = amp * math.sin(ph)
                dh = amp * math.pi / (a1 - a0) * math.cos(ph)
                smp.append((a, h, norm(sub(n, scl(r, dh))), top_at(outline, a)))
            for i in range(segs):
                (aA, hA, nA, tA), (aB, hB, nB, tB) = smp[i], smp[i + 1]
                if tA < 0.03 and tB < 0.03:
                    continue
                cA, cB = mul(colk, 0.80 + 0.20 * hA / amp), mul(colk, 0.80 + 0.20 * hB / amp)
                m.face([P(aA, 0, hA), P(aB, 0, hB), P(aB, tB, hB), P(aA, tA, hA)], n, "roof", colk, "roof_tiles",
                       uvs=[(aA / UV_METRES, 0.0), (aB / UV_METRES, 0.0), (aB / UV_METRES, tB / UV_METRES), (aA / UV_METRES, tA / UV_METRES)],
                       nrm=[nA, nB, nB, nA], cols=[cA, cB, cB, cA])
            if top_at(outline, (a0 + a1) / 2) > 0.1:  # scalloped tile ends at the eave
                m.face([P(a, 0, h) for a, h, _, _ in smp], scl(s, -1), "roof", mul(colk, 0.62), "tile_ends")
    # layered eave edge: light-wood board over a cardboard core
    m.face([P(amin, 0, 0), P(amax, 0, 0), P(amax, 0, -0.045), P(amin, 0, -0.045)], scl(s, -1), "wood", hex_rgb(C["wood"]), "eave_board")
    m.face([P(amin, 0, -0.045), P(amax, 0, -0.045), P(amax, 0, -tb), P(amin, 0, -tb)], scl(s, -1), "cardboard", hex_rgb(C["cardboard"]), "eave_core")
    # soffit under the overhang
    if wall_line_b:
        rng_b = a_range_at(outline, wall_line_b)
        if rng_b:
            m.face([P(amin, 0, -tb), P(amax, 0, -tb), P(rng_b[1], wall_line_b, -tb), P(rng_b[0], wall_line_b, -tb)],
                   scl(n, -1), "wood", mul(hex_rgb(C["wood"]), 0.78), "soffit")
    # rake / top edges get the same layered board
    for i in range(1, len(outline)):
        (a0, b0), (a1, b1) = outline[i], outline[(i + 1) % len(outline)]
        if abs(a0 - a1) < 1e-4 and abs(b1 - b0) > 0.05:  # rake (vertical in plane coords)
            out = scl(r, 1 if a0 > (amin + amax) / 2 else -1)
            m.face([P(a0, b0, 0), P(a1, b1, 0), P(a1, b1, -tb), P(a0, b0, -tb)], out, "cardboard", hex_rgb(C["cardboard"]), "rake_board")
            if q["verge"]:
                inset = -0.06 if a0 > (amin + amax) / 2 else 0.06
                roll(m, P(a0 + inset, min(b0, b1), amp * 0.5), P(a0 + inset, max(b0, b1), amp * 0.5), q["roll_r"] * 0.8, roof_c, rng, "verge",
                     seg_len=q["roll_seg"])
        elif abs(b0 - b1) < 1e-4 and b0 > 0.05 and q.get("top_board"):  # shed top edge
            m.face([P(a0, b0, 0), P(a1, b1, 0), P(a1, b1, -tb), P(a0, b0, -tb)], s, "cardboard", hex_rgb(C["cardboard"]), "top_board")
    return dict(r=r, s=s, n=n, P=P, outline=outline)


# ----------------------------------------------------------------------------- parameters
DEFAULTS = dict(
    archetype="A2", width=6.5, depth=10.0, floors=3, floorHeight=2.85, roofType="gable", roofPitch=30.0,
    ridgeAxis="x", bays=0, doorBay=0, doorStyle="arch", balconyMode="all", balconyFloors=1, shutters=0, chimney="capped",
    chimneyPos=0.3, cornerChamfer=0.0, sideWindows=1, shopfront=0, pediment=0, lod=2, seed=1,
    wallColor="", roofColor="", rowhouse=0, plinthHeight=0.6, quoins=0, sash="auto", plants=0,
)

PRESETS = {
    "A1": dict(width=4.6, depth=9.0, floors=3, roofType="gable", ridgeAxis="x", bays=1, doorStyle="panel", balconyMode="center",
               balconyFloors=1, chimney="capped", rowhouse=1, quoins=0, plants=0),
    "A2": dict(width=6.6, depth=10.0, floors=3, roofType="gable", ridgeAxis="x", bays=2, doorStyle="arch", balconyMode="all",
               balconyFloors=2, chimney="capped", quoins=1),
    "A3": dict(width=8.2, depth=6.2, floors=2, roofType="gable", ridgeAxis="x", bays=3, doorStyle="panel", balconyMode="center",
               balconyFloors=1, shutters=1, chimney="capped"),
    "A4": dict(width=5.6, depth=15.0, floors=2, roofType="gable", ridgeAxis="z", bays=2, doorStyle="arch", balconyMode="center",
               balconyFloors=1, chimney="simple", quoins=1),
    "A5": dict(width=8.2, depth=8.2, floors=3, roofType="hip", ridgeAxis="x", bays=3, doorStyle="arch", balconyMode="center",
               balconyFloors=1, shutters=1, cornerChamfer=2.3, chimney="capped", quoins=1),
    "A6": dict(width=9.5, depth=10.0, floors=2, roofType="gable", ridgeAxis="x", bays=3, doorStyle="arch", balconyMode="none",
               shopfront=1, pediment=1, chimney="capped", quoins=1, plants=1),
    "S1": dict(width=6.0, depth=7.0, floors=1, roofType="shed", ridgeAxis="x", bays=2, doorStyle="panel", balconyMode="none", chimney="none"),
    "F1": dict(width=7.0, depth=7.0, floors=2, roofType="flat", ridgeAxis="x", bays=2, doorStyle="panel", balconyMode="none", chimney="none"),
}


def merged(params):
    p = dict(DEFAULTS)
    p.update(PRESETS.get(params.get("archetype", p["archetype"]), {}))
    p.update({k: v for k, v in params.items() if v is not None})
    return p


def quality(lod):
    if lod <= 0:
        return dict(flat=True, cw=1.0, segs=1, amp=0.0, tb=0.12, verge=False, roll_r=0.0, roll_seg=None, sash=False, bars=False,
                    surround=False, balusters=0.0, quoins=False, ridge=False, head=False, panels=False, plinth_blocks=False)
    if lod == 1:
        return dict(flat=False, cw=0.36, segs=3, amp=0.075, tb=0.12, verge=False, roll_r=0.12, roll_seg=None, sash=False, bars=True,
                    surround=True, balusters=0.2, quoins=True, ridge=True, head=False, panels=False, plinth_blocks=False)
    return dict(flat=False, cw=0.27, segs=4, amp=0.07, tb=0.12, verge=True, roll_r=0.12, roll_seg=0.42, sash=True, bars=True,
                surround=True, balusters=0.12, quoins=True, ridge=True, head=True, panels=True, plinth_blocks=True)


# ----------------------------------------------------------------------------- generator
def build_house(params):
    p = merged(params)
    rng = random.Random(int(p["seed"]) * 7919 + 13)
    lod = int(p["lod"])
    q = quality(lod)
    W, D = float(p["width"]), float(p["depth"])
    floors = int(p["floors"])
    fh = float(p["floorHeight"]) * rng.uniform(0.97, 1.03)
    g_extra = 0.35  # taller ground floor
    floor_y = [0.0] + [g_extra + fh * i for i in range(1, floors + 1)]
    wallH = floor_y[-1]
    ph = float(p["plinthHeight"])

    wall_hex = p["wallColor"] or rng.choices(PALETTE_WALLS, WALL_WEIGHTS)[0]
    wall_c = jitter(hex_rgb(wall_hex), rng, 0.025)
    trim_c = jitter(hex_rgb(C["trim"]), rng, 0.02)
    roof_c = jitter(hex_rgb(p["roofColor"] or rng.choice(ROOFS)), rng, 0.04)
    door_c = hex_rgb(rng.choice(DOORS))
    sash_key = p["sash"] if p["sash"] in SASH else rng.choices(["sage", "cream", "white"], [55, 25, 20])[0]
    sash_c = hex_rgb(SASH[sash_key])
    metal_c = hex_rgb(C["metal"])
    stone_c = jitter(hex_rgb(C["stone"]), rng, 0.03)
    wood_c = hex_rgb(C["wood"])
    g_top = g_bot = hex_rgb(C["glass"])  # flat opaque painted-paper pane (reference boards: no gradient)

    def shade(pt, col):
        y = pt[1]
        k = 1.0
        if y < 1.0:
            k *= 0.80 + 0.20 * (y / 1.0)
        if wallH - 0.6 < y <= wallH + 0.02:
            k *= 0.86 + 0.14 * max(0.0, (wallH - y) / 0.6)
        return mul(col, k)

    m = Mesh()

    # ---- footprint (convex) -----------------------------------------------------------
    hw, hd = W / 2, D / 2
    ch = min(float(p["cornerChamfer"]), W * 0.4, D * 0.4)
    if ch > 0.1:
        fp = [(-hw, hd), (hw - ch, hd), (hw, hd - ch), (hw, -hd), (-hw, -hd)]
        kinds = ["front", "chamfer", "side", "back", "side"]
    else:
        fp = [(-hw, hd), (hw, hd), (hw, -hd), (-hw, -hd)]
        kinds = ["front", "side", "back", "side"]
    edges = []
    for i in range(len(fp)):
        a, b = fp[i], fp[(i + 1) % len(fp)]
        t = norm((b[0] - a[0], 0.0, b[1] - a[1]))
        n = (t[2], 0.0, -t[0])
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if n[0] * mid[0] + n[2] * mid[1] < 0:
            n = scl(n, -1)
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        edges.append(dict(F=Frame((a[0], 0.0, a[1]), t, n), t=t, n=n, L=L, kind=kinds[i]))

    # ---- roof decision first (eave walls get cornices) --------------------------------
    rtype = p["roofType"] if ch <= 0.1 or p["roofType"] in ("hip", "flat") else "hip"
    along_x = p["ridgeAxis"] == "x" or (p["ridgeAxis"] == "auto" and W >= D)
    Lr, Sr = (W, D) if along_x else (D, W)
    if rtype == "hip" and Sr > Lr:
        along_x = not along_x
        Lr, Sr = Sr, Lr
    ridge_dir = (1.0, 0.0, 0.0) if along_x else (0.0, 0.0, 1.0)

    # ---- plinth + walls -----------------------------------------------------------------
    for e in edges:
        F, L = e["F"], e["L"]
        if q["plinth_blocks"] and e["kind"] in ("front", "chamfer", "side"):
            u = 0.0
            row = 0
            while u < L - 1e-3:
                bw = min(L - u, rng.uniform(0.55, 0.95))
                for (v0, v1) in ((0.0, ph * 0.5), (ph * 0.5, ph)):
                    off = 0.0 if row % 2 == 0 else 0.0
                    cc = jitter(stone_c, rng, 0.07)
                    uu0 = u + (0.0 if v0 == 0 else min(bw * 0.4, 0.25))
                    uu1 = min(L, u + bw + (0.0 if v0 == 0 else min(bw * 0.4, 0.25)))
                    lbox(m, F, uu0, uu1, v0, v1 - 0.015, 0.0, 0.06, "stone", cc, "plinth", shade, faces="f")
                u += bw
                row += 1
            lbox(m, F, 0.0, L, 0.0, ph, 0.0, 0.055, "stone", stone_c, "plinth_body", shade, faces="t")
        else:
            lbox(m, F, 0.0, L, 0.0, ph, 0.0, 0.06, "stone", stone_c, "plinth", shade, faces="ft")
        ys = sorted({ph, 1.0, max(1.1, wallH - 0.6), wallH})
        for y0, y1 in zip(ys[:-1], ys[1:]):
            if y1 - y0 > 1e-3:
                fquad(m, F, 0.0, L, y0, y1, 0.0, "plaster", wall_c, "wall", shade=shade)

    # ---- facade parts ---------------------------------------------------------------------
    def window(F, uc, v0, ww, wh, shutters=False, head=False, arch=0):
        sw = 0.15  # surround width
        if q["surround"]:
            outer = arch_profile(uc - ww / 2 - sw, uc + ww / 2 + sw, v0 - sw, v0 + wh + sw, arch)
            inner = arch_profile(uc - ww / 2, uc + ww / 2, v0 - sw, v0 + wh, arch)
            inner = [(u, max(vv, v0)) if vv < v0 else (u, vv) for u, vv in inner]
            ring(m, F, outer, inner, 0.0, 0.11, "trim", trim_c, "win_surround", shade, skip_bottom=False, outer_sides=lod >= 2)
            depth = 0.02
        else:
            depth = 0.03
        gl = arch_profile(uc - ww / 2, uc + ww / 2, v0, v0 + wh, arch)
        gcols = [mix(g_bot, g_top, (vv - v0) / wh) for _, vv in gl]
        fpoly(m, F, gl, depth, "glass", g_top, "glass", cols=gcols)
        if q["sash"]:
            s = 0.055
            for (u0, u1, a0, a1) in ((uc - ww / 2, uc - ww / 2 + s, v0, v0 + wh - (ww / 2 if arch == 2 else 0)),
                                     (uc + ww / 2 - s, uc + ww / 2, v0, v0 + wh - (ww / 2 if arch == 2 else 0)),
                                     (uc - ww / 2, uc + ww / 2, v0, v0 + s)):
                lbox(m, F, u0, u1, a0, a1, depth, depth + 0.035, "trim" if sash_key != "sage" else "door", sash_c, "sash", faces="f")
            if arch == 0:
                lbox(m, F, uc - ww / 2, uc + ww / 2, v0 + wh - s, v0 + wh, depth, depth + 0.035, "trim" if sash_key != "sage" else "door", sash_c, "sash", faces="f")
        if q["bars"]:
            bar_m = "trim" if sash_key != "sage" else "door"
            lbox(m, F, uc - 0.022, uc + 0.022, v0, v0 + wh - (ww / 2 if arch == 2 else 0), depth, depth + 0.04, bar_m, sash_c, "glazing_bar", faces="f")
            for fr in ((0.36, 0.68) if wh > 1.4 else (0.52,)):
                vv = v0 + wh * fr
                lbox(m, F, uc - ww / 2, uc + ww / 2, vv - 0.018, vv + 0.018, depth, depth + 0.04, bar_m, sash_c, "glazing_bar", faces="f")
        if q["surround"]:  # sill
            lbox(m, F, uc - ww / 2 - 0.22, uc + ww / 2 + 0.22, v0 - sw - 0.09, v0 - sw + 0.01, 0.0, 0.2, "trim", trim_c, "sill", shade, faces="ftblr" if lod >= 2 else "ftb")
        if head and q["head"]:
            lbox(m, F, uc - ww / 2 - 0.24, uc + ww / 2 + 0.24, v0 + wh + sw, v0 + wh + sw + 0.11, 0.0, 0.17, "trim", trim_c, "head", shade, faces="ftblr")
        if shutters:
            for sgn in (-1, 1):
                x0 = uc + sgn * (ww / 2 + sw + 0.02)
                u0, u1 = (x0 - 0.42, x0) if sgn < 0 else (x0, x0 + 0.42)
                lbox(m, F, u0, u1, v0 - 0.04, v0 + wh + 0.04, 0.0, 0.05, "door", door_c, "shutter", shade, faces="flr" if lod >= 1 else "f")
                if q["panels"]:
                    for k in range(5):  # louvre bands
                        vv = v0 + (wh + 0.08) * (k + 0.5) / 5 - 0.04
                        fquad(m, F, u0 + 0.05, u1 - 0.05, vv - 0.06, vv + 0.06, 0.052, "door", mul(door_c, 0.82), "louvre")

    def balcony(F, uc, v0, bw):
        dep = 0.68
        lbox(m, F, uc - bw / 2, uc + bw / 2, v0 - 0.14, v0, 0.0, dep, "trim", trim_c, "balcony_slab", shade, faces="ftblr")
        if lod == 0:
            return
        lbox(m, F, uc - bw / 2 + 0.05, uc + bw / 2 - 0.05, v0 - 0.22, v0 - 0.14, 0.0, dep - 0.08, "trim", mul(trim_c, 0.93), "balcony_mould", faces="fblr")
        for sgn in (-1, 1):  # corbels
            u = uc + sgn * (bw / 2 - 0.22)
            lbox(m, F, u - 0.07, u + 0.07, v0 - 0.48, v0 - 0.22, 0.0, dep * 0.6, "trim", mul(trim_c, 0.95), "corbel", shade, faces="fblr")
        rh = 0.92
        fr = dep - 0.06
        lbox(m, F, uc - bw / 2 + 0.03, uc + bw / 2 - 0.03, v0 + rh - 0.045, v0 + rh, fr - 0.04, fr + 0.02, "metal", metal_c, "rail_top", faces="ftb")
        lbox(m, F, uc - bw / 2 + 0.03, uc + bw / 2 - 0.03, v0 + 0.08, v0 + 0.11, fr - 0.03, fr, "metal", metal_c, "rail_bottom", faces="ft")
        nb = max(3, int((bw - 0.1) / q["balusters"]))
        for k in range(nb + 1):
            ub = uc - bw / 2 + 0.05 + (bw - 0.10) * k / nb
            lbox(m, F, ub - 0.014, ub + 0.014, v0, v0 + rh, fr - 0.025, fr, "metal", metal_c, "baluster", faces="flr" if lod >= 2 else "f")
        for sgn in (-1, 1):
            u = uc + sgn * (bw / 2 - 0.04)
            lbox(m, F, u - 0.02, u + 0.02, v0 + rh - 0.045, v0 + rh, 0.0, fr, "metal", metal_c, "rail_side", faces="tlr")
            lbox(m, F, u - 0.02, u + 0.02, v0, v0 + rh, fr - 0.04, fr, "metal", metal_c, "rail_post", faces="flr")
            n_side = 1 if lod == 1 else 3
            for k in range(1, n_side + 1):
                w = fr * k / (n_side + 1)
                lbox(m, F, u - 0.012, u + 0.012, v0, v0 + rh, w - 0.012, w + 0.012, "metal", metal_c, "baluster", faces="lr")

    def door(F, uc, dw, dh, arch):
        sw = 0.2
        outer = arch_profile(uc - dw / 2 - sw, uc + dw / 2 + sw, 0.0, dh + sw, arch)
        inner = arch_profile(uc - dw / 2, uc + dw / 2, 0.0, dh, arch)
        if lod >= 1:
            ring(m, F, outer, inner, 0.0, 0.13, "trim", trim_c, "door_surround", shade, outer_sides=lod >= 2)
        dpth = 0.03
        if arch == 2 and lod >= 1:
            base = dh - dw / 2
            leaf = [(uc - dw / 2, 0.0), (uc + dw / 2, 0.0), (uc + dw / 2, base), (uc - dw / 2, base)]
            fpoly(m, F, leaf, dpth, "door", door_c, "door_leaf", shade=shade)
            fan = [pt for pt in inner if pt[1] >= base - 1e-6]
            fan = [(uc + dw / 2, base)] + [pt for pt in inner[3:]] + [(uc - dw / 2, base)]
            fpoly(m, F, fan, dpth, "glass", g_top, "fanlight", cols=[mix(g_bot, g_top, 0.7)] * len(fan))
            lbox(m, F, uc - dw / 2, uc + dw / 2, base - 0.05, base + 0.02, dpth, dpth + 0.04, "door", mul(door_c, 0.9), "transom", faces="f")
            for ang in (math.pi / 4, math.pi / 2, 3 * math.pi / 4):  # radial fanlight bars
                r = dw / 2
                tip = (uc + math.cos(ang) * r, base + math.sin(ang) * r)
                d = norm((tip[0] - uc, 0.0, tip[1] - base))
                pts = [(uc - d[2] * 0.02, base + d[0] * 0.02), (uc + d[2] * 0.02, base - d[0] * 0.02),
                       (tip[0] + d[2] * 0.02, tip[1] - d[0] * 0.02), (tip[0] - d[2] * 0.02, tip[1] + d[0] * 0.02)]
                fpoly(m, F, pts, dpth + 0.03, "door", mul(door_c, 0.9), "fan_bar")
            top_leaf = base
        else:
            fpoly(m, F, inner, dpth, "door", door_c, "door_leaf", shade=shade)
            top_leaf = dh - (dw * 0.2 if arch == 1 else 0.0)
        if lod >= 1:
            lbox(m, F, uc - 0.018, uc + 0.018, 0.04, top_leaf - 0.02, dpth, dpth + 0.03, "door", mul(door_c, 0.8), "door_split", faces="f")
            lbox(m, F, uc - dw / 2 - 0.3, uc + dw / 2 + 0.3, 0.0, 0.16, 0.0, 0.5, "stone", stone_c, "door_step", shade, faces="ftlr")
        if q["panels"]:
            for sgn in (-1, 1):
                l0, l1 = (uc - dw / 2 + 0.09, uc - 0.07) if sgn < 0 else (uc + 0.07, uc + dw / 2 - 0.09)
                for (a0, a1) in ((0.18, top_leaf * 0.42), (top_leaf * 0.5, top_leaf - 0.1)):
                    fquad(m, F, l0, l1, a0, a1, dpth + 0.006, "door", mul(door_c, 0.84), "door_panel")
                    lbox(m, F, l0, l1, a1 - 0.03, a1, dpth, dpth + 0.025, "door", mul(door_c, 1.08), "door_panel_rail", faces="ft")
            lbox(m, F, uc + 0.06, uc + 0.1, 1.0, 1.08, dpth, dpth + 0.06, "metal", (0.75, 0.66, 0.42), "knob", faces="f")
        if arch and lod >= 1:  # keystone
            ktop = dh + sw + 0.05
            key = [(uc - 0.13, dh - 0.04), (uc + 0.13, dh - 0.04), (uc + 0.17, ktop), (uc - 0.17, ktop)]
            ring_key = key
            fpoly(m, F, ring_key, 0.16, "trim", mul(trim_c, 1.02), "keystone", shade=shade)
            for i in range(4):
                a, b = key[i], key[(i + 1) % 4]
                hint = add(scl(F.t, (a[0] + b[0]) / 2 - uc), (0, (a[1] + b[1]) / 2 - (dh + ktop) / 2, 0))
                m.face([F.P(*a, 0.0), F.P(*b, 0.0), F.P(*b, 0.16), F.P(*a, 0.16)], hint, "trim", trim_c, "keystone", shade)

    def potted_plant(F, u, w):
        """Paper-cut potted plant: octagonal pot + two crossed leaf cut-outs (reference board 07)."""
        segs = 8
        r0, r1, hgt = 0.16, 0.21, 0.36
        pot_c = jitter(hex_rgb(C["pot"]), rng, 0.05)
        c0 = F.P(u, 0.0, w)
        ringb = [add(c0, (math.cos(2 * math.pi * i / segs) * r0, 0.0, math.sin(2 * math.pi * i / segs) * r0)) for i in range(segs)]
        ringt = [add(c0, (math.cos(2 * math.pi * i / segs) * r1, hgt, math.sin(2 * math.pi * i / segs) * r1)) for i in range(segs)]
        for i in range(segs):
            j = (i + 1) % segs
            m.face([ringb[i], ringb[j], ringt[j], ringt[i]], sub(scl(add(ringb[i], ringb[j]), 0.5), c0), "stone", pot_c, "pot")
        m.face(ringt, UP, "stone", mul(pot_c, 0.6), "pot_soil")
        leaf_c = jitter(hex_rgb(rng.choice([C["leaf"], C["leaf2"]])), rng, 0.06)
        blob = [(math.cos(2 * math.pi * i / 10) * (0.36 + 0.07 * ((i * 7) % 3)), 0.55 + math.sin(2 * math.pi * i / 10) * (0.42 + 0.06 * ((i * 5) % 3))) for i in range(10)]
        for ang in (0.0, math.pi / 2):
            dvec = (math.cos(ang), 0.0, math.sin(ang))
            pts = [add(add(c0, scl(dvec, bx)), (0.0, hgt - 0.05 + by, 0.0)) for bx, by in blob]
            m.face(pts, cross(dvec, UP), "plant", leaf_c, "leaves")

    door_arch = {"arch": 2, "segment": 1}.get(p["doorStyle"], 0)
    bays_front = int(p["bays"]) if int(p["bays"]) > 0 else max(1, int(round(W / 3.0)))
    shutters_on = bool(int(p["shutters"]))
    for e in edges:
        F, L, kind = e["F"], e["L"], e["kind"]
        is_main = kind in ("front", "chamfer")
        if kind == "side" and not int(p["sideWindows"]):
            continue
        if kind == "back" and lod == 0:
            continue
        nb = bays_front if kind == "front" else (1 if kind == "chamfer" else max(1, int(round(L / 3.4))))
        bay_w = L / nb
        for fl in range(floors):
            base_y = floor_y[fl]
            for bi in range(nb):
                uc = bay_w * (bi + 0.5)
                if kind == "side" and int(p["rowhouse"]):
                    continue
                has_door = is_main and fl == 0 and bi == (int(p["doorBay"]) % nb if kind == "front" else 0)
                if has_door:
                    door(F, uc, min(1.35, bay_w * 0.52), 2.55, door_arch)
                    if int(p["plants"]) and lod >= 2:
                        potted_plant(F, uc - min(1.35, bay_w * 0.52) / 2 - 0.55, 0.35)
                        potted_plant(F, uc + min(1.35, bay_w * 0.52) / 2 + 0.55, 0.35)
                    continue
                if kind == "front" and int(p["shopfront"]) and fl == 0:
                    sw_ = bay_w * 0.8
                    outer = [(uc - sw_ / 2 - 0.14, 0.45), (uc + sw_ / 2 + 0.14, 0.45), (uc + sw_ / 2 + 0.14, 2.75), (uc - sw_ / 2 - 0.14, 2.75)]
                    inner = [(uc - sw_ / 2, 0.45), (uc + sw_ / 2, 0.45), (uc + sw_ / 2, 2.62), (uc - sw_ / 2, 2.62)]
                    ring(m, F, outer, inner, 0.0, 0.12, "door", door_c, "shop_frame", shade)
                    lbox(m, F, uc - sw_ / 2, uc + sw_ / 2, 0.45, 0.9, 0.0, 0.08, "door", mul(door_c, 0.9), "shop_base", shade, faces="ft")
                    fquad(m, F, uc - sw_ / 2, uc + sw_ / 2, 0.9, 2.62, 0.03, "glass", g_top, "shop_glass",
                          cols=[g_bot, g_bot, mix(g_bot, g_top, 0.9), mix(g_bot, g_top, 0.9)])
                    for k in (1, 2):
                        uu = uc - sw_ / 2 + sw_ * k / 3
                        lbox(m, F, uu - 0.03, uu + 0.03, 0.9, 2.62, 0.03, 0.08, "door", door_c, "shop_mullion", faces="flr")
                    lbox(m, F, uc - sw_ / 2, uc + sw_ / 2, 2.1, 2.15, 0.03, 0.08, "door", door_c, "shop_transom", faces="ft")
                    if lod >= 1:  # striped awning with scalloped valance
                        stripes = 6 if lod >= 2 else 4
                        aw0, aw1 = uc - sw_ / 2 - 0.25, uc + sw_ / 2 + 0.25
                        for si in range(stripes):
                            u0s = aw0 + (aw1 - aw0) * si / stripes
                            u1s = aw0 + (aw1 - aw0) * (si + 1) / stripes
                            col = hex_rgb(C["awning_a"] if si % 2 == 0 else C["awning_b"])
                            pts = [F.P(u0s, 3.05, 0.02), F.P(u1s, 3.05, 0.02), F.P(u1s, 2.6, 1.05), F.P(u0s, 2.6, 1.05)]
                            m.face(pts, add(F.n, UP), "awning", col, "awning")
                            val = [F.P(u0s, 2.6, 1.05), F.P(u1s, 2.6, 1.05), F.P((u0s + u1s) / 2, 2.38, 1.05)]
                            m.face(val, F.n, "awning", col, "valance")
                            m.face([F.P(u0s, 2.6, 1.05), F.P(u1s, 2.6, 1.05), F.P(u1s, 2.5, 1.05), F.P(u0s, 2.5, 1.05)], F.n, "awning", col, "valance")
                    continue
                v0 = base_y + (0.95 if fl == 0 else 0.6)
                wh = 1.35 if fl == 0 else 1.6
                ww = min(1.05, bay_w * 0.42)
                bal_floors = int(p["balconyFloors"])
                do_bal = is_main and 1 <= fl <= bal_floors and p["balconyMode"] != "none" and (
                    p["balconyMode"] == "all" or (bi == nb // 2))
                if do_bal:
                    v0 = base_y + 0.12
                    wh = 2.15
                    ww = min(1.0, bay_w * 0.45)
                    balcony(F, uc, v0, ww + 0.75)
                if kind in ("side", "back"):
                    ww, wh = 0.82, 1.2 if fl > 0 else 1.05
                    v0 = base_y + (1.0 if fl == 0 else 0.7)
                window(F, uc, v0, ww, wh, shutters=shutters_on and is_main and not do_bal, head=is_main and fl > 0)
        # string course + eave cornice on the walls under the eaves
        if lod >= 1 and is_main and floors > 1:
            for fl in range(1, floors):
                lbox(m, F, 0.0, L, floor_y[fl] - 0.07, floor_y[fl] + 0.06, 0.0, 0.08, "trim", trim_c, "string_course", shade, faces="ftb")
        eave_wall = rtype in ("hip", "flat") or abs(dot(e["t"], ridge_dir)) > 0.7
        if lod >= 1 and eave_wall and rtype != "flat":
            # kept below the roof underside so it never pierces the tile valleys
            lbox(m, F, 0.0, L, wallH - 0.56, wallH - 0.42, 0.0, 0.09, "trim", trim_c, "cornice", shade, faces="fbt")
            lbox(m, F, 0.0, L, wallH - 0.42, wallH - 0.36, 0.0, 0.17, "trim", trim_c, "cornice", shade, faces="fbt")

    # quoins on the facade corners
    if int(p["quoins"]) and q["quoins"]:
        corners = []
        for e in edges:
            if e["kind"] in ("front", "chamfer"):
                corners.append((e["F"], 0.0, 1))
                corners.append((e["F"], e["L"], -1))
        nq = int((wallH - ph - 0.4) / 0.48)
        for F, u_end, direction in corners:
            for k in range(nq):
                wq = 0.42 if k % 2 == 0 else 0.27
                v0 = ph + k * 0.48
                u0, u1 = (u_end, u_end + wq) if direction > 0 else (u_end - wq, u_end)
                cc = jitter(trim_c, rng, 0.04)
                lbox(m, F, u0, u1, v0 + 0.02, v0 + 0.46, 0.0, 0.035, "trim", cc, "quoin", shade, faces="f" + ("l" if direction > 0 else "r") if lod >= 2 else "f")

    # ---- roof -------------------------------------------------------------------------------
    pitch = math.radians(float(p["roofPitch"]))
    tanp = math.tan(pitch)

    def RW(l, s, y):
        return (l, y, s) if along_x else (s, y, l)

    oe, og = 0.45, 0.3
    y_e = wallH - tanp * oe
    ridge_y = wallH + tanp * (Sr / 2)
    top = ridge_y
    b_wall = oe / math.cos(pitch)
    wall_c_g = wall_c

    if rtype == "gable":
        for s_sgn in (-1, 1):
            poly = [RW(-(Lr / 2 + og), s_sgn * (Sr / 2 + oe), y_e), RW(Lr / 2 + og, s_sgn * (Sr / 2 + oe), y_e),
                    RW(Lr / 2 + og, 0.0, ridge_y), RW(-(Lr / 2 + og), 0.0, ridge_y)]
            if s_sgn > 0:
                poly = [poly[1], poly[0], poly[3], poly[2]]
            tile_plane(m, poly, roof_c, rng, q, b_wall)
        for l_sgn in (-1, 1):
            tri = [RW(l_sgn * Lr / 2, -Sr / 2, wallH), RW(l_sgn * Lr / 2, Sr / 2, wallH), RW(l_sgn * Lr / 2, 0.0, ridge_y)]
            m.face(tri, RW(l_sgn, 0, 0), "plaster", wall_c_g, "gable", shade)
            if lod >= 1:  # gable-end overhang underside
                for s_sgn in (-1, 1):
                    m.face([RW(l_sgn * Lr / 2, s_sgn * (Sr / 2 + oe), y_e - q["tb"]), RW(l_sgn * (Lr / 2 + og), s_sgn * (Sr / 2 + oe), y_e - q["tb"]),
                            RW(l_sgn * (Lr / 2 + og), 0.0, ridge_y - q["tb"]), RW(l_sgn * Lr / 2, 0.0, ridge_y - q["tb"])], (0, -1, 0), "wood",
                           mul(hex_rgb(C["wood"]), 0.78), "gable_soffit")
        if q["ridge"]:
            roll(m, RW(-(Lr / 2 + og), 0.0, ridge_y), RW(Lr / 2 + og, 0.0, ridge_y), q["roll_r"], roof_c, rng, "ridge", seg_len=q["roll_seg"], lift=q["amp"] * 0.4)
    elif rtype == "hip":
        lr = max(Lr - Sr, 0.0)
        ee, el = Sr / 2 + oe, Lr / 2 + oe
        r1, r2 = RW(-lr / 2, 0.0, ridge_y), RW(lr / 2, 0.0, ridge_y)
        for s_sgn in (-1, 1):
            poly = [RW(-el, s_sgn * ee, y_e), RW(el, s_sgn * ee, y_e), r2, r1] if lr > 0.01 else [RW(-el, s_sgn * ee, y_e), RW(el, s_sgn * ee, y_e), r2]
            tile_plane(m, poly, roof_c, rng, q, b_wall)
        for l_sgn in (-1, 1):
            rr = r1 if l_sgn < 0 else r2
            tile_plane(m, [RW(l_sgn * el, -ee, y_e), RW(l_sgn * el, ee, y_e), rr], roof_c, rng, q, b_wall)
            if q["ridge"]:
                for s_sgn in (-1, 1):
                    roll(m, RW(l_sgn * el, s_sgn * ee, y_e), rr, q["roll_r"], roof_c, rng, "hip_roll", seg_len=q["roll_seg"], lift=q["amp"] * 0.4)
        if q["ridge"] and lr > 0.05:
            roll(m, r1, r2, q["roll_r"], roof_c, rng, "ridge", seg_len=q["roll_seg"], lift=q["amp"] * 0.4)
    elif rtype == "shed":
        yb = wallH + tanp * Sr
        ee = Sr / 2 + oe
        q2 = dict(q, top_board=True)
        tile_plane(m, [RW(Lr / 2 + og, ee, y_e), RW(-(Lr / 2 + og), ee, y_e), RW(-(Lr / 2 + og), -ee, yb + tanp * oe), RW(Lr / 2 + og, -ee, yb + tanp * oe)],
                   roof_c, rng, q2, b_wall)
        for l_sgn in (-1, 1):
            m.face([RW(l_sgn * Lr / 2, Sr / 2, wallH), RW(l_sgn * Lr / 2, -Sr / 2, wallH), RW(l_sgn * Lr / 2, -Sr / 2, yb)], RW(l_sgn, 0, 0), "plaster", wall_c, "gable", shade)
        m.face([RW(-Lr / 2, -Sr / 2, wallH), RW(Lr / 2, -Sr / 2, wallH), RW(Lr / 2, -Sr / 2, yb), RW(-Lr / 2, -Sr / 2, yb)], RW(0, -1, 0), "plaster", wall_c, "back_wall", shade)
        top = yb + tanp * oe
    else:  # flat roof with parapet and coping
        F0 = Frame((0.0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 0.0, 1.0))
        lbox(m, F0, -W / 2, W / 2, wallH - 0.02, wallH + 0.12, -D / 2, D / 2, "roof", mul(roof_c, 0.75), "flat_slab", faces="t")
        th, pph = 0.18, 0.55
        for (u0, u1, w0, w1) in [(-W / 2, W / 2, D / 2 - th, D / 2), (-W / 2, W / 2, -D / 2, -D / 2 + th),
                                 (-W / 2, -W / 2 + th, -D / 2, D / 2), (W / 2 - th, W / 2, -D / 2, D / 2)]:
            lbox(m, F0, u0, u1, wallH, wallH + pph, w0, w1, "plaster", wall_c, "parapet", shade, faces="ftlrkb")
            lbox(m, F0, u0 - 0.05, u1 + 0.05, wallH + pph, wallH + pph + 0.08, w0 - 0.05, w1 + 0.05, "trim", trim_c, "coping", faces="ftlrkb")
        if lod >= 1:
            e = edges[0]
            lbox(m, e["F"], 0.0, e["L"], wallH - 0.3, wallH - 0.15, 0.0, 0.16, "trim", trim_c, "cornice", shade, faces="ftb")
        top = wallH + pph + 0.08

    # ---- pediment (A6) ----------------------------------------------------------------------
    if int(p["pediment"]):
        e = edges[0]
        F, L = e["F"], e["L"]
        Fp = Frame(add(F.O, (0.0, wallH, 0.0)), F.t, F.n)
        segs = 9 if lod >= 2 else 5
        peak = 1.75
        crown = [(L * 0.5 + math.cos(math.pi * k / segs) * L * 0.28, 0.72 + math.sin(math.pi * k / segs) * peak * 0.62) for k in range(segs + 1)]
        # concave curls between shoulders and crown
        curl_r = [(L * 0.86, 0.58), (L * 0.80, 0.70)]
        curl_l = [(L * 0.20, 0.70), (L * 0.14, 0.58)]
        prof = [(0.0, 0.0), (L, 0.0), (L, 0.4)] + curl_r + crown + curl_l + [(0.0, 0.4)]
        pivot = (L / 2, 0.25)
        fpv = Fp.P(pivot[0], pivot[1], 0.3)
        front = [Fp.P(u, v, 0.3) for u, v in prof]
        for i in range(len(front)):
            m.face([fpv, front[i], front[(i + 1) % len(front)]], F.n, "plaster", wall_c, "pediment", shade)
        for i in range(1, len(prof)):
            a, b = prof[i], prof[(i + 1) % len(prof)]
            hint = add(scl(F.t, (a[0] + b[0]) / 2 - L / 2), (0.0, (a[1] + b[1]) / 2 - 0.4, 0.0))
            m.face([Fp.P(*a, 0.0), Fp.P(*b, 0.0), Fp.P(*b, 0.3), Fp.P(*a, 0.3)], hint, "plaster", wall_c, "pediment_side", shade)
        # moulded coping along the crown
        if lod >= 1:
            for i in range(3, len(prof) - 1):
                a, b = prof[i], prof[i + 1]
                d = norm((b[0] - a[0], 0.0, b[1] - a[1]))
                nx, ny = -d[2], d[0]
                pts = [Fp.P(a[0], a[1], 0.34), Fp.P(b[0], b[1], 0.34), Fp.P(b[0] + nx * 0.1, b[1] + ny * 0.1, 0.34), Fp.P(a[0] + nx * 0.1, a[1] + ny * 0.1, 0.34)]
                m.face(pts, F.n, "trim", trim_c, "pediment_coping")
        # oculus
        cu, cv, ro = L / 2, 1.2, 0.34
        osegs = 12 if lod >= 2 else 8
        outer = [(cu + math.cos(2 * math.pi * i / osegs) * (ro + 0.12), cv + math.sin(2 * math.pi * i / osegs) * (ro + 0.12)) for i in range(osegs)]
        inner = [(cu + math.cos(2 * math.pi * i / osegs) * ro, cv + math.sin(2 * math.pi * i / osegs) * ro) for i in range(osegs)]
        for i in range(osegs):
            j = (i + 1) % osegs
            m.face([Fp.P(*outer[i], 0.38), Fp.P(*outer[j], 0.38), Fp.P(*inner[j], 0.38), Fp.P(*inner[i], 0.38)], F.n, "trim", trim_c, "oculus")
        m.face([Fp.P(u, v, 0.33) for u, v in inner], F.n, "glass", mix(g_bot, g_top, 0.5), "oculus_glass")
        # finials on the shoulders
        if lod >= 1:
            for u in (0.15, L - 0.15):
                lbox(m, Fp, u - 0.14, u + 0.14, 0.4, 0.62, 0.05, 0.33, "trim", trim_c, "finial_base", faces="ftlr")
                c0 = Fp.P(u, 0.8, 0.19)
                rr = 0.15
                oct_pts = [add(c0, v) for v in ((rr, 0, 0), (-rr, 0, 0), (0, rr, 0), (0, -rr, 0), (0, 0, rr), (0, 0, -rr))]
                for a, b, c in ((0, 2, 4), (4, 2, 1), (1, 2, 5), (5, 2, 0), (0, 4, 3), (4, 1, 3), (1, 5, 3), (5, 0, 3)):
                    tri = [oct_pts[a], oct_pts[b], oct_pts[c]]
                    cen = scl(add(add(tri[0], tri[1]), tri[2]), 1 / 3)
                    m.face(tri, sub(cen, c0), "trim", trim_c, "finial_ball")
        top = max(top, wallH + 0.72 + peak * 0.62)

    # ---- chimney ------------------------------------------------------------------------------
    chim = p["chimney"]
    if chim != "none" and rtype in ("gable", "hip", "shed"):
        s_c = -(Sr / 2) * (0.32 if rtype != "shed" else 0.2)
        l_c = Lr * (float(p["chimneyPos"]) - 0.5)
        roof_y = wallH + tanp * (Sr / 2 - abs(s_c)) if rtype != "shed" else wallH + tanp * (Sr / 2 - s_c)
        base_y, top_y = roof_y - 0.3, (ridge_y if rtype != "shed" else top) + 0.95
        cx, _, cz = RW(l_c, s_c, 0.0)
        Fc = Frame((cx, 0.0, cz), (1.0, 0.0, 0.0), (0.0, 0.0, 1.0))
        cs = 0.3
        lbox(m, Fc, -cs, cs, base_y, top_y, -cs, cs, "plaster", mul(wall_c, 0.97), "chimney", shade, faces="ftlrk")
        if lod >= 1:
            lbox(m, Fc, -cs - 0.05, cs + 0.05, top_y - 0.35, top_y - 0.25, -cs - 0.05, cs + 0.05, "trim", trim_c, "chimney_band", faces="ftblrk")
        if chim in ("capped", "vented"):
            lbox(m, Fc, -cs - 0.1, cs + 0.1, top_y, top_y + 0.1, -cs - 0.1, cs + 0.1, "trim", trim_c, "chimney_cap", faces="ftblrk")
            if lod >= 1:  # little tiled hat on four posts
                for (u, w) in ((-cs + 0.05, -cs + 0.05), (cs - 0.05, -cs + 0.05), (-cs + 0.05, cs - 0.05), (cs - 0.05, cs - 0.05)):
                    lbox(m, Fc, u - 0.04, u + 0.04, top_y + 0.1, top_y + 0.38, w - 0.04, w + 0.04, "trim", trim_c, "chimney_post", faces="lrfk")
                apex_l = Fc.P(-cs - 0.16, top_y + 0.62, 0.0)
                apex_r = Fc.P(cs + 0.16, top_y + 0.62, 0.0)
                for sgn in (-1, 1):
                    m.face([Fc.P(-cs - 0.16, top_y + 0.38, sgn * (cs + 0.16)), Fc.P(cs + 0.16, top_y + 0.38, sgn * (cs + 0.16)), apex_r, apex_l],
                           (0.0, 1.0, sgn * 1.0), "roof", mul(roof_c, 0.95), "chimney_hat")
                    m.face([Fc.P(sgn * (cs + 0.16), top_y + 0.38, -(cs + 0.16)), Fc.P(sgn * (cs + 0.16), top_y + 0.38, cs + 0.16),
                            apex_r if sgn > 0 else apex_l], (sgn * 1.0, 0.0, 0.0), "roof", mul(roof_c, 0.8), "chimney_hat_end")
                top = max(top, top_y + 0.62)
        if chim == "vented" and lod >= 1:
            fquad(m, Fc, -0.12, 0.12, top_y - 0.2, top_y - 0.05, cs + 0.001, "glass", (0.15, 0.13, 0.12), "vent")

    m.meta = dict(archetype=p["archetype"], width=W, depth=D, floors=floors, wallHeight=round(wallH, 3), height=round(top, 3),
                  roofType=rtype, lod=lod, seed=int(p["seed"]), wallColor=wall_hex, sash=sash_key)
    return m


# ----------------------------------------------------------------------------- Houdini output
def mesh_to_houdini(mesh, geo):
    import hou

    geo.clear()
    cd = geo.addAttrib(hou.attribType.Point, "Cd", (1.0, 1.0, 1.0))
    nn = geo.addAttrib(hou.attribType.Point, "N", (0.0, 1.0, 0.0))
    uv = geo.addAttrib(hou.attribType.Point, "uv", (0.0, 0.0, 0.0))
    mc = geo.addAttrib(hou.attribType.Prim, "matclass", 0)
    pt = geo.addAttrib(hou.attribType.Prim, "part", "")
    seed_off = (mesh.meta.get("seed", 1) * 0.6180339) % 1.0
    for pts, cols, mat, part, uvs, nrm in mesh.faces:
        n = norm(newell(pts))
        if uvs is None:
            if abs(n[1]) > 0.5:
                uvs = [(q[0] / UV_METRES + seed_off, q[2] / UV_METRES + seed_off * 0.7) for q in pts]
            else:
                tg = norm(cross(UP, n))
                uvs = [(dot(q, tg) / UV_METRES + seed_off, q[1] / UV_METRES + seed_off * 0.7) for q in pts]
        else:  # roof rows keep u aligned with the tile columns; v gets a per-house offset only
            uvs = [(u_, v_ + seed_off * 0.37) for u_, v_ in uvs]
        nrm = nrm or [n] * len(pts)
        pp = []
        for qp, c, uvq, nq in zip(pts, cols, uvs, nrm):
            p = geo.createPoint()
            p.setPosition(qp)
            p.setAttribValue(cd, c)
            p.setAttribValue(nn, nq)
            p.setAttribValue(uv, (uvq[0], uvq[1], 0.0))
            pp.append(p)
        poly = geo.createPolygon()
        for p in pp:
            poly.addVertex(p)
        poly.setAttribValue(mc, mat)
        poly.setAttribValue(pt, part)
    return geo


def build_into(geo, params):
    mesh = build_house(params)
    mesh_to_houdini(mesh, geo)
    return mesh.meta
