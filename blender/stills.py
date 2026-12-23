"""Editorial still lifes for the site (Cycles).  blender -b --factory-startup -P blender/stills.py -- <name>"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from common import *
import models as M

P = (1200, 1500)   # portrait
L = (1600, 1067)   # landscape


def marble(name="Marble", dark="#0b0a0a", vein="#5d4f3d", scale=1.2, rough=0.08):
    m = mat(name, dark, 0, rough)
    nt = m.node_tree
    b = bsdf(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    warp = nt.nodes.new("ShaderNodeTexNoise")
    warp.inputs["Scale"].default_value = scale * 0.8
    warp.inputs["Detail"].default_value = 6
    add = nt.nodes.new("ShaderNodeVectorMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = (1.3, 1.3, 1.3)
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 5
    r = nt.nodes.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.4925, srgb(dark)
    e[1].position, e[1].color = 0.5075, srgb(dark)
    mid = e.new(0.5)
    mid.color = srgb(vein)
    nt.links.new(tc.outputs["Object"], warp.inputs["Vector"])
    nt.links.new(warp.outputs["Color"], add.inputs[0])
    nt.links.new(tc.outputs["Object"], add.inputs[2])
    nt.links.new(add.outputs[0], n.inputs["Vector"])
    nt.links.new(n.outputs[0], r.inputs["Fac"])
    nt.links.new(r.outputs["Color"], b.inputs["Base Color"])
    return m


def set_stage(material=None, back="#17120f"):
    """Ground plus a soft dark backdrop."""
    box("Ground", (14, 14, 0.2), (0, 0, -0.1), material or marble())
    box("Back", (20, 0.2, 10), (0, 6, 4), mat("Backdrop", back, 0, 0.8))


def lights(key=300, rim=260, fill=30):
    set_world(srgb("#1c1612"), 0.25)
    area("Key", (-3.2, -1.8, 3.4), (0, 0, 0.4), 1.8, key, SOFT)
    area("Rim", (3.4, 2.4, 2.0), (0, 0, 0.4), 0.5, rim, WARM, 3)
    area("Fill", (1.5, -4.5, 2.2), (0, 0, 0.4), 3, fill, SOFT)


# ------------------------------------------------------------------ hair
def hair_material(color, rough=0.22):
    m = bpy.data.materials.new("Hair")
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    h = nt.nodes.new("ShaderNodeBsdfHairPrincipled")
    h.inputs["Color"].default_value = srgb(color)
    h.inputs["Roughness"].default_value = rough
    h.inputs["Radial Roughness"].default_value = 0.35
    if "Random Roughness" in h.inputs:
        h.inputs["Random Roughness"].default_value = 0.2
    nt.links.new(h.outputs[0], out.inputs["Surface"])
    return m


def strands(name, pts, material, radius=0.0022):
    """pts: (strands, points, 3)"""
    n, k, _ = pts.shape
    c = bpy.data.hair_curves.new(name)
    c.add_curves([k] * n)
    c.attributes["position"].data.foreach_set("vector", pts.astype(np.float32).ravel())
    r = c.attributes.get("radius") or c.attributes.new("radius", "FLOAT", "POINT")
    taper = np.tile(1 - 0.7 * np.linspace(0, 1, k) ** 4, n) * radius
    r.data.foreach_set("value", taper.astype(np.float32))
    c.materials.append(material)
    ob = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(ob)
    return ob


def hair_sheet(color, wave=0.3, freq=1.3, seed=1, clumps=150, per=320, k=48, width=3.6, length=7.0, layers=3, lean=0.5, rough=0.22):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, 1, k)
    m = hair_material(color, rough)
    allp = []
    for la in range(layers):
        for c in range(clumps):
            u = rng.uniform(-1, 1)
            ph = u * 1.7 + la * 0.9 + rng.normal(0, 0.10)
            amp = wave * (0.35 + 0.65 * t) * rng.uniform(0.8, 1.2)
            f = freq * rng.uniform(0.94, 1.06)
            cx = u * width / 2 + amp * np.sin(2 * math.pi * f * t + ph) + lean * (t ** 1.6)
            cy = 0.2 * la + amp * 0.30 * np.cos(2 * math.pi * f * t + ph) + rng.normal(0, 0.06) + 0.35 * u * u
            cz = length / 2 - t * length * rng.uniform(0.96, 1.04)
            rr = 0.10 * np.sqrt(rng.uniform(0, 1, per))[:, None] * (1 - 0.35 * t[None])
            an = rng.uniform(0, 6.283, per)[:, None] + 1.2 * t[None]
            j = rng.normal(0, 0.012, (per, 1)) * np.sin(9 * t[None] + rng.uniform(0, 6, (per, 1)))
            allp.append(np.stack([cx + rr * np.cos(an) + j, cy + rr * 0.6 * np.sin(an) + j, np.broadcast_to(cz, (per, k))], -1))
    strands("Hair", np.concatenate(allp), m)


def hair_lights(key=520, rim=420):
    set_world(srgb("#15100d"), 0.3)
    area("Key", (-3.4, -4.5, 3.2), (0, 0, 0), 1.5, key, SOFT)
    area("Rim", (4.2, -1.0, 2.6), (0, 0, 0), 0.6, rim, WARM, 4)
    area("Back", (0, 4.5, 2.5), (0, 0, 0), 2.5, 300, WARM)
    area("Low", (1, -5, -3), (0, 0, 0), 2, 60, SOFT)


def hair(color, size=P, cam=((0.15, -5.2, 0.0), (0.1, 0, -0.1), 62), **kw):
    hair_sheet(color, **kw)
    hair_lights()
    camera(cam[0], cam[1], cam[2], 2.2, (cam[1][0], -0.25, cam[1][2]))
    return size


def braid(color="#6b3f22"):
    rng = np.random.default_rng(3)
    k, per = 170, 9000
    t = np.linspace(-0.6, 5.3, k)
    m = hair_material(color)
    out = []
    for b in range(3):
        w = 2 * math.pi * t * 0.62 + b * 2 * math.pi / 3
        cx, cy = 0.40 * np.sin(w), 0.20 * np.sin(2 * w)
        cz = 2.7 - t * 1.05
        rr = 0.33 * np.sqrt(rng.uniform(0, 1, per))[:, None]
        an = rng.uniform(0, 6.283, per)[:, None] + 0.9 * t[None]
        fuzz = rng.normal(0, 0.008, (per, 1)) * np.sin(7 * t[None] + rng.uniform(0, 6, (per, 1)))
        out.append(np.stack([cx + rr * np.cos(an) * 1.0 + fuzz, cy + rr * 0.72 * np.sin(an) + fuzz,
                             cz + rr * np.sin(an) * 0.35], -1))
    strands("Braid", np.concatenate(out), m, 0.0021)
    fly = 260
    z = np.linspace(2.6, -2.8, 40)
    a = rng.uniform(0, 6.283, (fly, 1))
    off = 0.5 + np.abs(rng.normal(0, 0.10, (fly, 1)))
    wob = 0.08 * np.sin(1.5 * z[None] + rng.uniform(0, 6, (fly, 1)))
    strands("Flyaway", np.stack([off * np.cos(a) + wob, off * 0.7 * np.sin(a) + wob, np.broadcast_to(z, (fly, 40))], -1), m, 0.0014)
    ring = [(0.5 * math.cos(q), 0.42 * math.sin(q), 0) for q in np.linspace(0, 6.283, 80, endpoint=False)]
    for z0 in (0.95,):
        tube("Cuff", [(x, y, z0) for x, y, _ in ring], 0.035, gold("Cuff", 0.16), True)
    hair_lights()
    box("Back", (20, 0.2, 14), (0, 4, 0), mat("Backdrop", "#1b1512", 0, 0.9))
    camera((0.3, -6.0, 0.1), (0.0, 0, 0.0), 58, 2.8, (0, -0.4, 0))
    return P


def tube(name, pts, r, material, closed=False):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = 5
    s = c.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    s.use_smooth = True
    c.materials.append(material)
    ob = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ nails
def nail(name, material, loc, rot=(0, 0, 0), scale=1.0, square=False):
    nu, nv = 40, 21
    v = []
    for i in range(nu):
        u = i / (nu - 1)
        if square:
            w = 0.24 * (1 - max(0, (u - 0.93) / 0.07) ** 3 * 0.35) * (0.86 + 0.14 * min(1, u * 5))
        else:
            w = 0.25 * (math.sqrt(max(0, 1 - max(0, (u - 0.45) / 0.55) ** 2.1)) * 0.97 + 0.03) * (0.84 + 0.16 * min(1, u * 5))
        for j in range(nv):
            a = (2 * j / (nv - 1) - 1) * 1.12
            back = 0.09 * math.cos(a * 1.3) * max(0, 1 - u * 6)  # rounded cuticle end
            v.append((w * math.sin(a) / math.sin(1.12), u * 1.05 - back, 0.24 * math.cos(a) * (w / 0.25) ** 0.6 + 0.10 * math.sin(u * 2.4)))
    ob = mesh(name, v, grid_faces(nu, nv), material)
    s = ob.modifiers.new("S", "SOLIDIFY")
    s.thickness = 0.022
    s.offset = 1
    b = ob.modifiers.new("Sub", "SUBSURF")
    b.render_levels = 1
    ob.location, ob.rotation_euler, ob.scale = loc, rot, (scale * 0.80, scale * 1.12, scale * 0.85)
    return ob


def lacquer(name, hexv, metallic=0.0, rough=0.24):
    return mat(name, hexv, metallic, rough, coat_weight=1.0, coat_roughness=0.02)


def nails(colors, square=False, stage=None, seed=2):
    set_stage(stage)
    rng = np.random.default_rng(seed)
    n = len(colors)
    for i, c in enumerate(colors):
        x = (i - (n - 1) / 2) * 0.47
        m = gold(f"N{i}", 0.13) if c == "gold" else lacquer(f"N{i}", c)
        nail(f"Nail{i}", m, (x, -0.45 - 0.16 * abs(i - (n - 1) / 2) ** 1.4, 0.03), (0, 0, -0.10 * (i - (n - 1) / 2) + rng.normal(0, 0.02)), 1.0, square)
    lathe("Bead", [(0.12 * math.sin(a), 0.12 - 0.12 * math.cos(a)) for a in np.linspace(0, math.pi, 24)], gold("BeadG", 0.1), 40, (1.35, 0.95, 0))
    lights(330, 420, 70)
    camera((0.6, -3.5, 3.1), (0.03, 0.02, 0.1), 40, 5, (0, -0.2, 0.2))
    return P


# ------------------------------------------------------------------ props
def sphere(name, r, loc, material, squash=1.0):
    return lathe(name, [(r * math.sin(a), -r * squash * math.cos(a)) for a in np.linspace(0, math.pi, 40)], material, 64, loc)


def lashes():
    """A pair of strip lashes resting on marble, clustered into fine points."""
    set_stage(marble())
    black = mat("Lash", "#0a0706", 0, 0.3)
    rng = np.random.default_rng(5)
    k = 22
    t = np.linspace(0, 1, k)
    for (ox, oy, rz, flip) in ((-0.55, -0.35, 0.12, 1), (0.55, 0.75, -0.16, -1)):
        co, si = math.cos(rz), math.sin(rz)
        W = lambda x, y: (ox + x * co - y * si, oy + x * si + y * co)
        arc = lambda x: 0.16 * (1 - (x / 1.05) ** 2)
        tube("Band", [(*W(x, arc(x)), 0.035) for x in np.linspace(-1.05, 1.05, 60)], 0.012, gold("Band", 0.2))
        out = []
        for c in range(34):  # each cluster converges to one tip
            x0 = -1.02 + 2.04 * c / 33
            ln = (0.52 + 0.30 * flip * x0 / 1.05 + 0.16 * (c % 2)) * rng.uniform(0.92, 1.05)
            tx = x0 * 1.28 + 0.16 * flip
            for _ in range(11):
                x = x0 + rng.uniform(-0.055, 0.055)
                tipx = tx + rng.normal(0, 0.014)
                px = x + (tipx - x) * t ** 0.9
                py = arc(x) - ln * 0.95 * np.sin(t * 1.45)
                pz = 0.04 + ln * (0.10 * t + 0.62 * t ** 2.4)
                gx, gy = W(px, py)
                out.append(np.stack([gx, gy, pz], -1))
        strands("Lashes", np.array(out), black, 0.0075)
    box("Tray", (3.1, 2.7, 0.03), (0, 0.15, 0.0), mat("Tray", "#C9A77A", 0.6, 0.38), 0.01)
    lights(170, 200, 25)
    camera((0.9, -3.5, 2.5), (0.05, 0.05, 0.12), 50, 5, (0, -0.4, 0.3))
    return P


def brows():
    set_stage(marble(scale=0.8))
    g = gold("G", 0.16)
    # tweezers, pencil and pigment stones
    for s in (-1, 1):
        ob = box("Arm", (0.10, 2.0, 0.03), (0.62 + s * 0.035, 0, 0.10 + s * 0.045), g, 0.012, 3, (0.022 * s, 0, 0.35 + s * 0.012))
    p = lathe("Pencil", rounded([(0, 0), (0.055, 0), (0.055, 1.7), (0.016, 1.98), (0, 2.0)], 0.01), mat("Pen", "#14100e", 0, 0.2, coat_weight=1.0), 40)
    p.rotation_euler = (math.pi / 2, 0, 0.62)
    p.location = (-0.15, -0.75, 0.055)
    c = lathe("PenBand", rounded([(0.0, 0.25), (0.057, 0.25), (0.057, 0.36), (0, 0.36)], 0.004), g, 40)
    c.rotation_euler, c.location = p.rotation_euler, p.location
    for i, (h, x, y) in enumerate((("#3a2417", -0.95, 0.35), ("#5e3c24", -1.05, -0.25), ("#8a6240", -0.85, -0.82))):
        lathe(f"Pan{i}", rounded([(0, 0), (0.24, 0), (0.24, 0.07), (0.215, 0.07), (0.215, 0.05), (0, 0.055)], 0.008), g, 56, (x, y, 0))
        lathe(f"Pig{i}", rounded([(0, 0.03), (0.21, 0.03), (0.21, 0.062), (0, 0.075)], 0.01), mat(f"Pigm{i}", h, 0.2, 0.65), 56, (x, y, 0))
    lights()
    camera((0.35, -3.0, 3.6), (-0.2, 0, 0), 46, 5)
    return P


def makeup():
    set_stage(marble())
    C = M.cosmetics_materials(False)
    M.group("Lip", M.make_lipstick(C, 64), (0.42, 0.05, 0), 0.5)
    lid = lathe("Cap", rounded([(0, 0), (0.12, 0), (0.12, 0.62), (0, 0.62)], 0.012), C["gold"], 64)
    lid.rotation_euler, lid.location = (math.pi / 2, 0, -0.9), (0.55, -0.55, 0.12)
    for i, (h, x, y, r) in enumerate((("#B9735C", -0.52, 0.12, 0.42), ("#D9B07C", -0.15, -0.72, 0.30), ("#5b1f22", 1.15, 0.45, 0.30))):
        lathe(f"Pan{i}", rounded([(0, 0), (r, 0), (r, 0.10), (r - 0.03, 0.10), (r - 0.03, 0.07), (0, 0.07)], 0.01), C["gold"] if i % 2 == 0 else C["black"], 72, (x, y, 0))
        lathe(f"Pig{i}", rounded([(0, 0.05), (r - 0.032, 0.05), (r - 0.032, 0.085), (0, 0.105)], 0.012), mat(f"Pg{i}", h, 0.25, 0.5), 72, (x, y, 0))
    lights()
    camera((0.6, -4.0, 2.1), (0.22, -0.08, 0.36), 50, 3.5, (0.4, 0, 0.6))
    return P


def cream():
    """Cream swirl macro."""
    c = mat("Cream", "#efe3d3", 0, 0.30, subsurface_weight=0.5, subsurface_scale=0.08, coat_weight=0.3, coat_roughness=0.12)
    n, k = 260, 260
    v = []
    for i in range(n):
        r = 2.6 * i / (n - 1)
        for j in range(k):
            a = 2 * math.pi * j / k
            s = math.sin(a - r * 5.2)
            ridge = 0.17 * (abs(s) ** 0.75 * (1 if s > 0 else -0.8)) * (1 - math.exp(-r * 3.2)) * math.exp(-0.18 * r)
            peak = 0.62 * math.exp(-(r / 0.20) ** 1.3)
            v.append((r * math.cos(a) + 0.12 * peak * math.cos(1.2), r * math.sin(a), ridge + peak))
    mesh("Swirl", v, grid_faces(n, k, close_v=True), c)
    set_world(srgb("#1c1612"), 0.4)
    area("Key", (-4, 1.5, 1.5), (0, 0, 0), 0.9, 130, SOFT)
    area("Rim", (3, 3.5, 2.0), (0, 0, 0), 0.8, 90, WARM, 2.5)
    camera((0.5, -3.2, 2.4), (0.05, 0.1, 0.05), 66, 4)
    return P


def serum():
    set_stage(marble())
    C = M.cosmetics_materials(False)
    M.group("Serum", M.make_serum(C, 80), (-0.25, 0.25, 0))
    rng = np.random.default_rng(8)
    done = [(-0.25, 0.25, 0.3)]
    for i in range(40):
        x, y, r = rng.uniform(-1.4, 1.5), rng.uniform(-1.2, 1.2), rng.uniform(0.03, 0.13) * (1 if i > 3 else 1.5)
        if any((x - a) ** 2 + (y - b) ** 2 < (r + q) ** 2 * 1.15 for a, b, q in done):
            continue
        done.append((x, y, r))
        sphere(f"Drop{i}", r, (x, y, r * 0.42), C["liquid"], 0.45)
    lights()
    camera((0.7, -3.9, 1.9), (0.05, 0.0, 0.52), 62, 3.2, (-0.25, 0, 0.6))
    return P


def stones():
    set_stage(mat("Slate", "#161312", 0, 0.35))
    st = mat("Stone", "#1b1918", 0, 0.42, coat_weight=0.5, coat_roughness=0.25)
    for i, (r, z, x) in enumerate(((0.62, 0.19, 0), (0.50, 0.53, 0.03), (0.38, 0.82, -0.02), (0.25, 1.05, 0.02))):
        sphere(f"S{i}", r, (x - 0.25, 0.2, z), st, 0.30 + 0.03 * i)
    sphere("Side", 0.34, (0.85, -0.5, 0.12), st, 0.36)
    sphere("GoldStone", 0.2, (-1.05, -0.62, 0.09), gold("GS", 0.2), 0.45)
    C = M.cosmetics_materials(False)
    lathe("Bowl", rounded([(0, 0), (0.2, 0), (0.42, 0.24), (0.40, 0.25), (0.2, 0.05), (0, 0.04)], 0.02), C["gold"], 72, (0.95, 0.45, 0))
    lathe("Oil", [(0, 0.17), (0.32, 0.17), (0.345, 0.168)], mat("OilM", "#a8691f", 0, 0.03, coat_weight=1.0), 72, (0.95, 0.45, 0))
    fl = mat("Flame", "#000000", 0, 1)
    bsdf(fl).inputs["Emission Color"].default_value = srgb("#FFB45A")
    bsdf(fl).inputs["Emission Strength"].default_value = 25
    for x, y in ((-1.25, 1.1), (1.7, 1.5), (-0.5, 2.0)):
        lathe("Candle", rounded([(0, 0), (0.2, 0), (0.2, 0.42), (0, 0.40)], 0.02), mat("Wax", "#e4d3bb", 0, 0.5, subsurface_weight=0.6, subsurface_scale=0.1), 48, (x, y, 0))
        sphere("Flame", 0.035, (x, y, 0.52), fl, 2.2)
    lights(170, 260, 18)
    camera((0.5, -4.3, 1.7), (0.05, 0, 0.5), 48, 3, (-0.2, -0.2, 0.6))
    return P


def pedicure():
    set_stage(mat("Slate", "#1a1614", 0, 0.3))
    cols = ["#7A1F22", "#7A1F22", "#7A1F22", "#7A1F22", "#7A1F22"]
    for i, c in enumerate(cols):
        s = (1.15, 0.86, 0.80, 0.74, 0.62)[i]
        nail(f"N{i}", lacquer(f"L{i}", c), (-0.95 + sum((0.60, 0.48, 0.46, 0.42)[:i]), -0.5 - 0.05 * i, 0.03), (0, 0, 0.02 - 0.05 * i), s, True)
    st = mat("Stone", "#2a2624", 0, 0.45, coat_weight=0.4, coat_roughness=0.2)
    sphere("A", 0.45, (1.15, 0.95, 0.16), st, 0.36)
    sphere("B", 0.30, (0.45, 1.25, 0.11), st, 0.38)
    sphere("C", 0.22, (1.35, 0.25, 0.09), gold("GG", 0.18), 0.42)
    lights(230, 320, 22)
    camera((0.55, -3.4, 3.0), (0.06, 0.18, 0.1), 45, 5, (0, -0.1, 0.2))
    return P


def scissors():
    set_stage(marble(scale=0.9))
    g, s = gold("G", 0.15), mat("Steel", "#e0d6c8", 1.0, 0.34)
    for sg in (-1, 1):
        a = 0.17 * sg
        R = lambda x, y: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))
        v = [(*R(0.055 * sg * -1, 0), 0), (*R(0.075 * sg, 0), 0), (*R(0.045 * sg, 0.9), 0), (*R(-0.015 * sg, 1.55), 0)]
        b = mesh("Blade", v, [(0, 1, 2, 3)], s, False)
        m = b.modifiers.new("S", "SOLIDIFY"); m.thickness = 0.03
        e = b.modifiers.new("B", "BEVEL"); e.width = 0.008; e.segments = 2
        b.location.z = 0.08 + 0.018 * sg
        tube("Shank", [(*R(0.0, 0.03), 0.09), (*R(-0.12 * sg, -0.35), 0.09), (*R(-0.30 * sg, -0.75), 0.09)], 0.04, g)
        cx, cy = R(-0.44 * sg, -0.96)
        tube("Ring", [(cx + 0.21 * math.cos(q), cy + 0.27 * math.sin(q), 0.09) for q in np.linspace(0, 6.283, 60, endpoint=False)], 0.035, g, True)
    lathe("Screw", rounded([(0, 0.06), (0.06, 0.06), (0.06, 0.14), (0, 0.145)], 0.01), g, 40)
    comb = mat("Comb", "#3a2a1c", 0, 0.25, coat_weight=1.0)
    e = bpy.data.objects.new("CombE", None)
    bpy.context.collection.objects.link(e)
    parts = [box("Spine", (0.16, 2.2, 0.05), (0, 0, 0.05), comb, 0.02)]
    parts += [box("T", (0.36, 0.018, 0.03), (0.24, -1.05 + i * 0.0405, 0.05), comb, 0.006, 2) for i in range(53)]
    for q in parts:
        q.parent = e
    e.location, e.rotation_euler = (0.78, 0.15, 0), (0, 0, -0.42)
    lights()
    camera((0.3, -2.6, 4.2), (0.2, 0.18, 0), 46, 6)
    return P


def products():
    set_stage(marble(rough=0.05))
    C = M.cosmetics_materials(False)
    lay = dict(Perfume=((0, 0, 0), -0.2), Serum=((-0.82, 0.05, 0), 0), Cream=((0.92, -0.18, 0), 0),
               Lipstick=((0.42, -0.62, 0), 0.5), Compact=((-0.52, -0.72, 0), 0))
    for n, (loc, rz) in lay.items():
        M.group(n, M.MAKERS[n](C, 80), loc, rz)
    lights(360, 380, 30)
    area("BackGlow", (0, 3.5, 1.4), (0, 0, 0.6), 1.6, 120, WARM).visible_glossy = False
    camera((0.5, -5.8, 1.7), (0.05, -0.1, 0.62), 62, 4)
    return L


def perfume():
    set_stage(marble(rough=0.05))
    C = M.cosmetics_materials(False)
    M.group("Perfume", M.make_perfume(C, 90), (0, 0, 0), -0.35)
    lights(330, 420, 25)
    area("BackGlow", (0.6, 3, 1.0), (0, 0, 0.6), 1.0, 130, WARM).visible_glossy = False
    camera((0.3, -4.4, 1.25), (0.0, 0, 0.78), 66, 3)
    return P


def flower():
    obs = M.build_flower()
    set_world(srgb("#1c1612"), 0.35)
    area("Key", (-3.4, -1.5, 3.2), (0, 0, 0), 1.4, 330, SOFT)
    area("Rim", (3.2, 2.4, 1.6), (0, 0, 0), 0.5, 420, WARM, 3)
    area("Top", (0.5, 0.5, 4), (0, 0, 0), 1.5, 80, SOFT)
    camera((0.5, -3.1, 3.0), (0.12, -0.05, 0.15), 58, 2.8, (0, -0.35, 0.5))
    return P


def sculpture():
    M.build_sculpture()
    set_world(srgb("#1a1512"), 0.4)
    area("Key", (-3.5, -3, 3.5), (0, 0, 0), 2.2, 460, SOFT)
    area("Rim", (3.2, 2.6, 1.5), (0, 0, 0), 0.6, 520, WARM, 4)
    area("Strip", (3.8, -2.8, 0.5), (0, 0, 0), 0.4, 240, WARM, 4)
    box("Back", (20, 0.2, 14), (0, 5, 0), mat("Backdrop", "#1b1512", 0, 0.9))
    camera((0.9, -4.6, 0.6), (0.1, 0, 0.1), 62, 3, (0, -0.4, 0))
    return P


def silk():
    """Champagne satin drape."""
    n = 300
    g = np.linspace(-3, 3, n)
    X, Y = np.meshgrid(g, g, indexing="ij")
    w = X * 0.8 + 0.55 * np.sin(Y * 0.9) + 0.25 * np.sin(Y * 2.1 + X)
    Z = 0.34 * np.sin(w * 2.6) + 0.15 * np.sin(w * 5.7 + Y * 0.8) + 0.05 * np.sin(w * 13 + Y * 2)
    mesh("Silk", np.stack([X, Y, Z], -1).reshape(-1, 3), grid_faces(n, n), mat("Satin", "#C5A46D", 0.55, 0.36, sheen_weight=0.4))
    set_world(srgb("#1c1612"), 0.3)
    area("Key", (-4, 1.0, 1.7), (0, 0, 0), 1.2, 240, SOFT)
    area("Rim", (3.5, -2.5, 1.4), (0, 0, 0), 0.6, 110, WARM, 3)
    camera((0.4, -2.6, 3.6), (0, 0.1, 0), 58, 5)
    return P


SHOTS = {
    "hair-noir": lambda: hair("#120b08", wave=0.10, freq=0.8, seed=2, lean=0.7),
    "hair-chestnut": lambda: hair("#5a3019", wave=0.34, freq=1.5, seed=5),
    "hair-honey": lambda: hair("#a2663a", wave=0.30, freq=1.3, seed=9, lean=0.8),
    "hair-copper": lambda: hair("#6b2a13", wave=0.42, freq=1.9, seed=12, lean=0.2),
    "hair-pearl": lambda: hair("#d2bb98", wave=0.18, freq=1.0, seed=17, lean=1.0),
    "hair-wide": lambda: hair("#4a2814", size=(2000, 1000), cam=((0.2, -4.4, 0.2), (0.1, 0, 0.1), 40), wave=0.36, freq=1.4, seed=21, width=6.5, clumps=260),
    "braid": braid,
    "nails-nude": lambda: nails(["#c99a83"] * 5),
    "nails-noir": lambda: nails(["#0c0a0a", "#0c0a0a", "gold", "#0c0a0a", "#0c0a0a"]),
    "nails-rouge": lambda: nails(["#6d1418"] * 5, True),
    "nails-ivory": lambda: nails(["#e6dacb", "#e6dacb", "#e6dacb", "gold", "#e6dacb"], False, None, 6),
    "lashes": lashes, "brows": brows, "makeup": makeup, "cream": cream, "serum": serum, "stones": stones,
    "pedicure": pedicure, "scissors": scissors, "products": products, "perfume": perfume, "flower": flower,
    "sculpture": sculpture, "silk": silk,
}

if __name__ == "__main__":
    for name in args():
        reset()
        w, h = SHOTS[name]()
        render(name, w, h, int(os.environ.get("LUME_SAMPLES", "128")))
