"""Build the WanderPop procedural house kit INSIDE Houdini (run via the Houdini MCP `execute`, or hython).

Creates:
  wanderpop_house.hda          SOP asset  wanderpop::house  (Python-SOP generator + parameters + presets)
  wanderpop_houses.hip         /obj/wp_gallery (all archetypes, cooked from the HDA) + /mat shared materials
  exports/*.glb                per-archetype LOD0/LOD1 + gallery + variants (meters, Y-up, +Z facade)
  wanderpop_materials.json     runtime material classes + mask channel usage
"""
import importlib.util
import json
import math
import os
import random
import struct

import hou

ROOT = "E:/_apps/WanderPop/assets/houdini"
EXPORTS = ROOT + "/exports"
os.makedirs(EXPORTS, exist_ok=True)

spec = importlib.util.spec_from_file_location("wp_house_generator", ROOT + "/wp_house_generator.py")
wp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wp)
GEN_SRC = open(ROOT + "/wp_house_generator.py", encoding="utf-8").read()

# ------------------------------------------------------------------------------------------
# 1. Shared material classes (runtime shader reads these; glTF carries them in extras)
# ------------------------------------------------------------------------------------------
MATERIALS = {
    # maps (3 total, all shared by every house, linear data):
    #   shared = packed_RGBA_shared_masks.png (R fibers, G wash, B roughness, A cardboard edge)
    #   wear   = wp_wear_mask_512.png         (R dirt, G scratches/chips, B grain, A roof tiles)
    #   relief = wp_relief_512.png            (R stucco, G ashlar, B boards, A gloss variation)
    # look: metalness / envIntensity (HDRI reflection strength) / rv (roughness variation from relief.A) /
    #       bump {map: relief channel or "wearA", depth: metres of relief for height 0..1} /
    #       streak (vertical rain streaks) / damp (rising damp near ground) / blotch (large-scale tone patches)
    "plaster": dict(roughness=0.93, shared={"R": 0.05, "G": 0.08}, wear={"R": 0.13, "G": 0.08, "B": 0.05},
                    look=dict(metalness=0.0, envIntensity=0.30, rv=0.07, bump=dict(map="R", depth=0.045), streak=0.5, damp=0.55, blotch=0.6)),
    "trim":    dict(roughness=0.86, shared={"R": 0.04, "G": 0.05}, wear={"R": 0.10, "G": 0.14, "B": 0.06},
                    look=dict(metalness=0.0, envIntensity=0.35, rv=0.08, bump=dict(map="R", depth=0.03), streak=0.35, damp=0.4, blotch=0.4)),
    "roof":    dict(roughness=0.52, shared={"G": 0.10}, wear={"R": 0.22, "A": 0.35}, doubleSided=True,
                    look=dict(metalness=0.0, envIntensity=0.70, rv=0.22, bump=dict(map="wearA", depth=0.06), streak=0.0, damp=0.0, blotch=0.6)),
    "door":    dict(roughness=0.48, shared={"R": 0.05}, wear={"R": 0.08, "G": 0.20}, chipRevealHex="#D9B88A",
                    look=dict(metalness=0.0, envIntensity=0.60, rv=0.16, bump=dict(map="B", depth=0.02), streak=0.0, damp=0.3, blotch=0.25)),
    "metal":   dict(roughness=0.36, shared={"R": 0.03}, wear={"R": 0.12, "G": 0.14},
                    look=dict(metalness=0.8, envIntensity=1.10, rv=0.15, bump=dict(map="none", depth=0.0), streak=0.0, damp=0.0, blotch=0.0)),
    "glass":   dict(roughness=0.62, shared={"R": 0.04}, wear={"R": 0.06},
                    look=dict(metalness=0.0, envIntensity=0.30, rv=0.0, bump=dict(map="none", depth=0.0), streak=0.0, damp=0.0, blotch=0.0)),
    "stone":   dict(roughness=0.88, shared={"G": 0.05}, wear={"R": 0.22, "G": 0.12, "B": 0.08},
                    look=dict(metalness=0.0, envIntensity=0.30, rv=0.08, bump=dict(map="G", depth=0.12), streak=0.4, damp=0.8, blotch=0.25)),
    "wood":    dict(roughness=0.58, shared={"R": 0.06}, wear={"G": 0.10, "B": 0.04},
                    look=dict(metalness=0.0, envIntensity=0.40, rv=0.12, bump=dict(map="B", depth=0.08), streak=0.0, damp=0.0, blotch=0.4)),
    "awning":  dict(roughness=0.80, shared={"R": 0.08}, wear={"R": 0.10}, doubleSided=True,
                    look=dict(metalness=0.0, envIntensity=0.25, rv=0.05, bump=dict(map="none", depth=0.0), streak=0.0, damp=0.0, blotch=0.2)),
    "cardboard": dict(roughness=0.96, shared={"R": 0.10, "A": 0.35}, wear={"R": 0.10, "B": 0.06},
                    look=dict(metalness=0.0, envIntensity=0.10, rv=0.04, bump=dict(map="R", depth=0.04), streak=0.0, damp=0.0, blotch=0.0)),
    "plant":   dict(roughness=0.78, shared={"R": 0.06, "A": 0.25}, wear={}, doubleSided=True,
                    look=dict(metalness=0.0, envIntensity=0.25, rv=0.05, bump=dict(map="none", depth=0.0), streak=0.0, damp=0.0, blotch=0.0)),
}
json.dump(
    {
        "version": 2,
        "units": "metres",
        "uvMetresPerTile": wp.UV_METRES,
        "maps": {"shared": "packed_RGBA_shared_masks.png", "wear": "wp_wear_mask_512.png", "relief": "wp_relief_512.png"},
        "colorSpace": "COLOR_0 = linear tint (sRGB authored, converted on export); masks are linear data",
        "papercraft": {
            # adapted from the MIT-licensed xikhar/papercraft technique (https://github.com/xikhar/papercraft)
            "wrap": 0.3, "leak": "#A0602C", "trans": 0.3, "transTint": "#FFB070", "specular": 0.0, "envScale": 0.35,
            "shadowIntensity": 0.62, "cardColor": "#F3EAD6", "cardEdge": "#CDB88F", "cardThickness": 0.14,
            "lens": {"band": 0.34, "ramp": 0.4, "maxBlur": 9, "line": 0.55, "lineColor": "#6A4A38", "linePx": 1.3,
                     "vignette": 0.06, "grain": 0.012, "saturation": 0.95, "contrast": 1.08},
        },
        "classes": MATERIALS,
        "palette": {"walls": wp.PALETTE_WALLS, **wp.C},
    },
    open(ROOT + "/wanderpop_materials.json", "w", encoding="utf-8"),
    indent=2,
)

# ------------------------------------------------------------------------------------------
# 2. The HDA
# ------------------------------------------------------------------------------------------
HDA_PATH = ROOT + "/wanderpop_house.hda"
for t in list(hou.hda.loadedFiles()):
    if t.replace("\\", "/").endswith("wanderpop_house.hda"):
        hou.hda.uninstallFile(t)

build = hou.node("/obj").createNode("geo", "hda_build")
sub = build.createNode("subnet", "wanderpop_house")
asset = sub.createDigitalAsset(
    name="wanderpop::house", hda_file_name=HDA_PATH, description="WanderPop House",
    min_num_inputs=0, max_num_inputs=0, version="1.0", change_node_type=True,
)
asset.allowEditingOfContents()
for c in asset.children():
    c.destroy()
gen = asset.createNode("python", "house_gen")
out = asset.createNode("null", "OUT")
out.setInput(0, gen)
out.setDisplayFlag(True)
out.setRenderFlag(True)
gen.parm("python").set(
    "node = hou.pwd()\n"
    "asset = node.parent()\n"
    "asset.hdaModule().cook(asset, node.geometry())\n"
)

MODULE = GEN_SRC + '''

import hou as _hou

_MENUS = {
    "archetype": ["A1", "A2", "A3", "A4", "A5", "A6", "S1", "F1"],
    "roofType": ["gable", "hip", "shed", "flat"],
    "ridgeAxis": ["x", "z", "auto"],
    "doorStyle": ["straight", "panel", "arch", "segment"],
    "balconyMode": ["none", "center", "all"],
    "chimney": ["none", "simple", "capped", "vented"],
}
_NUM = ["width", "depth", "floors", "floorHeight", "roofPitch", "bays", "doorBay", "chimneyPos", "cornerChamfer",
        "sideWindows", "shutters", "shopfront", "pediment", "lod", "seed", "rowhouse", "plinthHeight", "quoins", "plants"]


def read_params(asset):
    prm = {}
    for k in _MENUS:
        prm[k] = _MENUS[k][asset.parm(k).eval()]
    for k in _NUM:
        v = asset.parm(k).eval()
        prm[k] = int(v) if k in ("floors", "bays", "doorBay", "sideWindows", "shutters", "shopfront", "pediment", "lod", "seed", "rowhouse", "quoins", "plants") else float(v)
    prm["wallColor"] = asset.parm("wallColor").eval().strip()
    prm["roofColor"] = asset.parm("roofColor").eval().strip()
    prm["sash"] = ["auto", "sage", "cream", "white"][asset.parm("sash").eval()]
    return prm


def cook(asset, geo):
    meta = build_into(geo, read_params(asset))
    geo.addAttrib(_hou.attribType.Global, "house_meta", "")
    geo.setGlobalAttribValue("house_meta", __import__("json").dumps(meta))


def apply_preset(kwargs):
    node = kwargs["node"]
    name = _MENUS["archetype"][node.parm("archetype").eval()]
    vals = {k: v for k, v in DEFAULTS.items() if k not in ("lod", "seed", "archetype")}
    vals.update(PRESETS[name])
    for k, v in vals.items():
        if k in _MENUS:
            node.parm(k).set(_MENUS[k].index(v))
        elif k in _NUM:
            node.parm(k).set(v)
'''

ptg = hou.ParmTemplateGroup()


def menu(name, label, items, default=0):
    return hou.MenuParmTemplate(name, label, items, menu_labels=items, default_value=default)


f_main = hou.FolderParmTemplate("f_main", "House", folder_type=hou.folderType.Tabs)
f_main.addParmTemplate(menu("archetype", "Archetype", ["A1", "A2", "A3", "A4", "A5", "A6", "S1", "F1"], 1))
f_main.addParmTemplate(hou.ButtonParmTemplate("applyPreset", "Apply Archetype Preset",
                                              script_callback="hou.pwd().hdaModule().apply_preset(kwargs)",
                                              script_callback_language=hou.scriptLanguage.Python))
f_main.addParmTemplate(hou.FloatParmTemplate("width", "Lot Width (m)", 1, default_value=(6.5,), min=3, max=14))
f_main.addParmTemplate(hou.FloatParmTemplate("depth", "Lot Depth (m)", 1, default_value=(10.0,), min=4, max=22))
f_main.addParmTemplate(hou.IntParmTemplate("floors", "Floors", 1, default_value=(3,), min=1, max=4))
f_main.addParmTemplate(hou.FloatParmTemplate("floorHeight", "Floor Height (m)", 1, default_value=(2.8,), min=2.4, max=3.6))
f_main.addParmTemplate(hou.FloatParmTemplate("plinthHeight", "Plinth Height (m)", 1, default_value=(0.7,), min=0.0, max=1.2))
f_main.addParmTemplate(hou.FloatParmTemplate("cornerChamfer", "Corner Chamfer (m)", 1, default_value=(0.0,), min=0, max=4))
f_main.addParmTemplate(hou.ToggleParmTemplate("rowhouse", "Rowhouse (blank party walls)", default_value=False))
f_main.addParmTemplate(hou.IntParmTemplate("seed", "Seed", 1, default_value=(1,), min=0, max=99999))
f_main.addParmTemplate(menu("lod", "Detail", ["0", "1", "2"], 2))
f_roof = hou.FolderParmTemplate("f_roof", "Roof", folder_type=hou.folderType.Tabs)
f_roof.addParmTemplate(menu("roofType", "Roof Type", ["gable", "hip", "shed", "flat"], 0))
f_roof.addParmTemplate(menu("ridgeAxis", "Ridge Axis", ["x", "z", "auto"], 0))
f_roof.addParmTemplate(hou.FloatParmTemplate("roofPitch", "Pitch (deg)", 1, default_value=(28.0,), min=15, max=40))
f_roof.addParmTemplate(menu("chimney", "Chimney", ["none", "simple", "capped", "vented"], 2))
f_roof.addParmTemplate(hou.FloatParmTemplate("chimneyPos", "Chimney Position", 1, default_value=(0.3,), min=0.1, max=0.9))
f_fac = hou.FolderParmTemplate("f_fac", "Facade", folder_type=hou.folderType.Tabs)
f_fac.addParmTemplate(hou.IntParmTemplate("bays", "Bays (0 = auto)", 1, default_value=(2,), min=0, max=6))
f_fac.addParmTemplate(hou.IntParmTemplate("doorBay", "Door Bay", 1, default_value=(0,), min=0, max=5))
f_fac.addParmTemplate(menu("doorStyle", "Door Style", ["straight", "panel", "arch", "segment"], 2))
f_fac.addParmTemplate(menu("balconyMode", "Balconies", ["none", "center", "all"], 2))
f_fac.addParmTemplate(hou.ToggleParmTemplate("shutters", "Shutters", default_value=False))
f_fac.addParmTemplate(hou.ToggleParmTemplate("sideWindows", "Side Windows", default_value=True))
f_fac.addParmTemplate(hou.ToggleParmTemplate("shopfront", "Shopfront + Awning", default_value=False))
f_fac.addParmTemplate(hou.ToggleParmTemplate("pediment", "Baroque Pediment", default_value=False))
f_fac.addParmTemplate(hou.ToggleParmTemplate("quoins", "Corner Quoins", default_value=False))
f_fac.addParmTemplate(hou.ToggleParmTemplate("plants", "Potted Plants by Door", default_value=False))
f_fac.addParmTemplate(menu("sash", "Window Sash", ["auto", "sage", "cream", "white"], 0))
f_col = hou.FolderParmTemplate("f_col", "Colour", folder_type=hou.folderType.Tabs)
f_col.addParmTemplate(hou.StringParmTemplate("wallColor", "Wall Hex (blank = palette by seed)", 1, default_value=("",)))
f_col.addParmTemplate(hou.StringParmTemplate("roofColor", "Roof Hex (blank = terracotta)", 1, default_value=("",)))
for f in (f_main, f_roof, f_fac, f_col):
    ptg.append(f)

defn = asset.type().definition()
defn.setParmTemplateGroup(ptg)
defn.addSection("PythonModule", MODULE)
defn.setExtraFileOption("PythonModule/IsPython", True)
defn.setComment("Procedural WanderPop Alcobaca house. Lightweight: no per-house textures; tint in Cd, shared masks at runtime.")
defn.save(HDA_PATH, template_node=asset)
asset.matchCurrentDefinition()
hou.hda.installFile(HDA_PATH)
build.destroy()
print("HDA saved:", HDA_PATH, "size", os.path.getsize(HDA_PATH))

# ------------------------------------------------------------------------------------------
# 3. /mat — one principled shader per material class (viewport/offline reference look)
# ------------------------------------------------------------------------------------------
mat = hou.node("/mat") or hou.node("/").createNode("matnet", "mat")
CLASS_COLOR = {"plaster": wp.PALETTE_WALLS[0], "trim": wp.C["trim"], "roof": wp.ROOFS[0], "door": wp.DOORS[0],
               "metal": wp.C["metal"], "glass": wp.C["glass"], "stone": wp.C["stone"], "wood": wp.C["wood"], "awning": wp.C["awning_b"], "cardboard": wp.C["cardboard"], "plant": wp.C["leaf"]}
for cls, d in MATERIALS.items():
    nm = "wp_" + cls
    if mat.node(nm):
        mat.node(nm).destroy()
    s = mat.createNode("principledshader::2.0", nm)
    s.parmTuple("basecolor").set(wp.hex_rgb(CLASS_COLOR[cls]))
    s.parm("rough").set(d["roughness"])
    s.parm("metallic").set(d["look"]["metalness"])
    if cls == "glass":
        s.parm("coat").set(0.0)

# ------------------------------------------------------------------------------------------
# 4. Gallery in /obj/wp_gallery — every archetype cooked from the HDA
# ------------------------------------------------------------------------------------------
NAMES = {"A1": "A1_narrow_townhouse", "A2": "A2_standard_townhouse", "A3": "A3_shallow_wide_house", "A4": "A4_deep_house",
         "A5": "A5_corner_house", "A6": "A6_civic_shopfront", "S1": "S1_shed_cottage", "F1": "F1_flat_roof_house"}
ORDER = ["A1", "A2", "A3", "A4", "A5", "A6", "S1", "F1"]
OBJ = hou.node("/obj")
for old in ("wp_gallery", "hda_build"):
    if OBJ.node(old):
        OBJ.node(old).destroy()
gal = OBJ.createNode("geo", "wp_gallery")
HTYPE = "wanderpop::house"


def make_house_node(parent, name, archetype, lod, seed, overrides=None):
    n = parent.createNode(HTYPE, name)
    n.parm("archetype").set(wp_menu_index("archetype", archetype))
    n.hdaModule().apply_preset({"node": n})
    n.parm("lod").set(lod)
    n.parm("seed").set(seed)
    for k, v in (overrides or {}).items():
        mod = n.hdaModule()
        if k in mod._MENUS:
            n.parm(k).set(mod._MENUS[k].index(v))
        else:
            n.parm(k).set(v)
    return n


def wp_menu_index(k, v):
    return ["A1", "A2", "A3", "A4", "A5", "A6", "S1", "F1"].index(v)


# ---- GLB writer (reads hou.Geometry cooked from the HDA) ---------------------------------
def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def collect(geo):
    """Group triangles by material class -> dict(cls -> (pos, nor, uv, col, idx))."""
    P = geo.pointFloatAttribValues("P")
    Nn = geo.pointFloatAttribValues("N")
    UV = geo.pointFloatAttribValues("uv")
    CD = geo.pointFloatAttribValues("Cd")
    groups = {}
    for prim in geo.prims():
        cls = prim.attribValue("matclass")
        g = groups.setdefault(cls, dict(pos=[], nor=[], uv=[], col=[], idx=[]))
        pts = [v.point().number() for v in prim.vertices()]
        base = len(g["pos"]) // 3
        for pn in pts:
            g["pos"] += P[pn * 3:pn * 3 + 3]
            g["nor"] += Nn[pn * 3:pn * 3 + 3]
            g["uv"] += [UV[pn * 3], UV[pn * 3 + 1]]
            g["col"] += [srgb_to_lin(x) for x in CD[pn * 3:pn * 3 + 3]]
        for i in range(1, len(pts) - 1):
            g["idx"] += [base, base + i, base + i + 1]
    return groups


def write_glb(path, houses, extras=None):
    """houses: list of dict(name, geo, translation, meta)."""
    bin_ = bytearray()
    views, accessors, meshes, nodes = [], [], [], []
    used_cls = {}

    def add_view(data, target):
        while len(bin_) % 4:
            bin_.append(0)
        views.append({"buffer": 0, "byteOffset": len(bin_), "byteLength": len(data), "target": target})
        bin_.extend(data)
        return len(views) - 1

    def add_acc(view, ctype, count, typ, mn=None, mx=None):
        a = {"bufferView": view, "componentType": ctype, "count": count, "type": typ}
        if mn is not None:
            a["min"], a["max"] = mn, mx
        accessors.append(a)
        return len(accessors) - 1

    mat_index = {}
    materials = []
    for hdesc in houses:
        groups = collect(hdesc["geo"])
        prims = []
        for cls in sorted(groups):
            g = groups[cls]
            nverts = len(g["pos"]) // 3
            cname = wp.MAT_NAMES[cls]
            if cname not in mat_index:
                d = MATERIALS[cname]
                mat_index[cname] = len(materials)
                materials.append({
                    "name": "wp_" + cname,
                    "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": d["look"]["metalness"], "roughnessFactor": d["roughness"]},
                    "doubleSided": bool(d.get("doubleSided", False)),
                    "extras": {"wanderpop": {"class": cname, "sharedMask": d["shared"], "wearMask": d["wear"], "look": d["look"]}},
                })
            xs, ys, zs = g["pos"][0::3], g["pos"][1::3], g["pos"][2::3]
            vp = add_view(struct.pack("<%df" % len(g["pos"]), *g["pos"]), 34962)
            vn = add_view(struct.pack("<%df" % len(g["nor"]), *g["nor"]), 34962)
            vu = add_view(struct.pack("<%df" % len(g["uv"]), *g["uv"]), 34962)
            vc = add_view(struct.pack("<%df" % len(g["col"]), *g["col"]), 34962)
            use32 = nverts > 65535
            vi = add_view(struct.pack(("<%dI" if use32 else "<%dH") % len(g["idx"]), *g["idx"]), 34963)
            prims.append({
                "attributes": {
                    "POSITION": add_acc(vp, 5126, nverts, "VEC3", [min(xs), min(ys), min(zs)], [max(xs), max(ys), max(zs)]),
                    "NORMAL": add_acc(vn, 5126, nverts, "VEC3"),
                    "TEXCOORD_0": add_acc(vu, 5126, nverts, "VEC2"),
                    "COLOR_0": add_acc(vc, 5126, nverts, "VEC3"),
                },
                "indices": add_acc(vi, 5125 if use32 else 5123, len(g["idx"]), "SCALAR"),
                "material": mat_index[cname],
            })
        meshes.append({"name": hdesc["name"], "primitives": prims})
        nodes.append({"name": hdesc["name"], "mesh": len(meshes) - 1, "translation": list(hdesc.get("translation", (0, 0, 0))),
                      "extras": {"wanderpop": hdesc.get("meta", {})}})
    while len(bin_) % 4:
        bin_.append(0)
    gltf = {
        "asset": {"version": "2.0", "generator": "WanderPop wanderpop::house / Houdini %s" % hou.applicationVersionString(),
                  "extras": {"units": "metres", "up": "Y", "facade": "+Z", "uvMetresPerTile": wp.UV_METRES, **(extras or {})}},
        "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes, "materials": materials,
        "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js += b" " * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(js), b"JSON") + js)
        f.write(struct.pack("<I4s", len(bin_), b"BIN\x00") + bytes(bin_))
    return os.path.getsize(path)


def tri_count(geo):
    return sum(len(p.vertices()) - 2 for p in geo.prims())


report = {"houses": {}, "files": {}}

# per-archetype LOD0 + LOD1 (+LOD2 for A5)
for a in ORDER:
    for lod in (0, 1, 2):
        n = make_house_node(gal, "tmp_%s_%d" % (a, lod), a, lod, 11)
        g = n.geometry()
        meta = json.loads(g.attribValue("house_meta"))
        if True:
            fn = "%s/%s_lod%d.glb" % (EXPORTS, NAMES[a], lod)
            sz = write_glb(fn, [dict(name=NAMES[a], geo=g, meta=meta)], {"lod": lod})
            report["files"][os.path.basename(fn)] = sz
        report["houses"]["%s_lod%d" % (a, lod)] = dict(tris=tri_count(g), prims=len(g.prims()), size=[meta["width"], meta["depth"], meta["height"]])
        n.destroy()

# gallery of archetypes: visible nodes + transforms, cooked through the HDA
x = 0.0
parts = []
merge = gal.createNode("merge", "all")
for i, a in enumerate(ORDER):
    n = make_house_node(gal, "house_" + a, a, 1, 11)
    meta = json.loads(n.geometry().attribValue("house_meta"))
    x += meta["width"] / 2
    xf = gal.createNode("xform", "place_" + a)
    xf.setInput(0, n)
    xf.parmTuple("t").set((x, 0, 0))
    merge.setInput(i, xf)
    parts.append(dict(name=NAMES[a], geo=n.geometry(), translation=(x, 0, 0), meta=meta))
    x += meta["width"] / 2 + 3.0
mat_wrangle = gal.createNode("attribwrangle", "assign_materials")
mat_wrangle.parm("class").set(1)
mat_wrangle.parm("snippet").set(
    'string names[] = {"plaster","trim","roof","door","metal","glass","stone","wood","awning","cardboard","plant"};\n'
    's@shop_materialpath = "/mat/wp_" + names[i@matclass];\n'
)
mat_wrangle.setInput(0, merge)
mat_wrangle.setDisplayFlag(True)
mat_wrangle.setRenderFlag(True)
gal.layoutChildren()
fn = EXPORTS + "/wanderpop_gallery_lod1.glb"
report["files"]["wanderpop_gallery_lod1.glb"] = write_glb(fn, parts, {"lod": 1})

# variants: 16 houses, mixed archetypes / sizes / seeds (shows the generator is procedural)
rng = random.Random(2026)
vparts, x = [], 0.0
for i in range(16):
    a = rng.choice(["A1", "A2", "A3", "A4", "A5", "A6", "A2", "A3"])
    ov = dict(width=round(max(3.8, wp.PRESETS[a]["width"] * rng.uniform(0.8, 1.25)), 1),
              depth=round(wp.PRESETS[a]["depth"] * rng.uniform(0.85, 1.2), 1))
    if rng.random() < 0.35:
        ov["floors"] = max(1, wp.PRESETS[a]["floors"] + rng.choice([-1, 0, 1]))
    if rng.random() < 0.3:
        ov["roofType"] = rng.choice(["gable", "hip"])
    n = make_house_node(gal, "var_%d" % i, a, 1, 100 + i, ov)
    meta = json.loads(n.geometry().attribValue("house_meta"))
    x += meta["width"] / 2
    vparts.append(dict(name="variant_%02d_%s" % (i, a), geo=n.geometry(), translation=(x, 0, 0), meta=meta))
    x += meta["width"] / 2 + 2.0
    report["houses"]["variant_%02d" % i] = dict(arch=a, tris=tri_count(n.geometry()), size=[meta["width"], meta["depth"], meta["height"]])
report["files"]["wanderpop_variants_lod1.glb"] = write_glb(EXPORTS + "/wanderpop_variants_lod1.glb", vparts, {"lod": 1})
for n in list(gal.children()):
    if n.name().startswith("var_"):
        n.destroy()

# ------------------------------------------------------------------------------------------
# 5. RUNTIME LIBRARY — size variants the app picks from (and non-uniformly fits) per real footprint.
#    Neutral white plaster so the app tints each building; node name = variant key; meta in node extras.
# ------------------------------------------------------------------------------------------
LIB_W = [5.0, 7.0, 9.5, 12.5]
LIB_D = [8.0, 12.0, 17.0]
LIB_F = [1, 2, 3]
lib_parts, lib_index, lx = [], [], 0.0
for lod in (0, 1):
    for f in LIB_F:
        for D in LIB_D:
            for W in LIB_W:
                roofs = ["gable"]
                if f >= 2 and max(W, D) / min(W, D) <= 1.5:
                    roofs.append("hip")
                for rt in roofs:
                    key = "W%g_D%g_F%d_%s_L%d" % (W, D, f, rt, lod)
                    ov = dict(width=W, depth=D, floors=f, roofType=rt, ridgeAxis="auto", wallColor="#FFFFFF",
                              roofColor="#D4693E", bays=max(1, int(round(W / 3.0))),
                              balconyMode="none" if f == 1 else ("center" if W < 7 else "all"),
                              shutters=1 if W >= 7 else 0,
                              sideWindows=1 if W >= 9.5 else 0, quoins=1 if W >= 7 else 0,
                              chimney="capped" if W * D > 60 else "simple", doorStyle="arch" if f >= 2 else "panel")
                    n = make_house_node(gal, "lib_" + key.replace(".", "p"), "A2", lod, int(W * 10 + D * 3 + f) % 997, ov)
                    g = n.geometry()
                    meta = json.loads(g.attribValue("house_meta"))
                    lx += meta["width"] / 2
                    lib_parts.append(dict(name=key, geo=g, translation=(lx, 0, 0), meta=meta))
                    lx += meta["width"] / 2 + 1.0
                    lib_index.append(dict(key=key, lod=lod, width=W, depth=D, floors=f, roof=rt,
                                          height=meta["height"], wallHeight=meta["wallHeight"], tris=tri_count(g)))
for lod in (0, 1):  # two files: far detail loads first, near detail streams in
    report["files"]["house_library_lod%d.glb" % lod] = write_glb(
        EXPORTS + "/house_library_lod%d.glb" % lod, [p_ for p_ in lib_parts if p_["meta"]["lod"] == lod], {"library": True, "lod": lod})
json.dump(dict(version=1, widths=LIB_W, depths=LIB_D, floors=LIB_F, variants=lib_index),
          open(ROOT + "/house_library.json", "w", encoding="utf-8"), indent=1)
for n in list(gal.children()):
    if n.name().startswith("lib_"):
        n.destroy()
report["library"] = dict(variants=len(lib_index), tris_lod1=sum(v["tris"] for v in lib_index if v["lod"] == 1))

hou.hipFile.save(ROOT + "/wanderpop_houses.hip")
report["hip"] = ROOT + "/wanderpop_houses.hip"
json.dump(report, open(ROOT + "/build_report.json", "w", encoding="utf-8"), indent=2)
print(json.dumps(report["files"]))
print(json.dumps({k: v["tris"] for k, v in report["houses"].items()}))
