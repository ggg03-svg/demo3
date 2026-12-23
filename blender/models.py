"""Original 3D models: sculpture, flower, cosmetics.

blender -b --factory-startup -P blender/models.py -- sculpture|flower|cosmetics [--lite] [--preview]
Without --preview exports public/models/<name>[-lite].glb and saves the .blend source.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from common import *


# ---------------------------------------------------------------- sculpture
def ribbon(name, path, width, thick, twist, material, nu=420, nv=28, phase=0.0):
    """Closed band swept along `path(t)`; its flat elliptical section turns `twist` half-turns."""
    t = np.linspace(0, 1, nu, endpoint=False)
    P = np.array([path(x) for x in t])
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    # rotation-minimising frame, with the closing error spread along the loop
    N = np.zeros_like(P)
    n = np.cross(T[0], [0.2, 0.3, 1.0])
    N[0] = n / np.linalg.norm(n)
    for i in range(1, nu + 1):
        k = i % nu
        v = N[i - 1] - T[k] * np.dot(N[i - 1], T[k])
        v /= np.linalg.norm(v)
        if i < nu:
            N[i] = v
        else:
            err = math.atan2(np.dot(np.cross(N[0], v), T[0]), np.dot(N[0], v))
    B = np.cross(T, N)
    s = np.linspace(0, 2 * math.pi, nv, endpoint=False)
    verts = []
    for i in range(nu):
        a = phase + twist * math.pi * t[i] - err * t[i]
        d1 = N[i] * math.cos(a) + B[i] * math.sin(a)
        d2 = -N[i] * math.sin(a) + B[i] * math.cos(a)
        w = width(t[i])
        for q in s:
            c, z = math.cos(q), math.sin(q)
            verts.append(P[i] + d1 * w * np.sign(c) * abs(c) ** 0.9 + d2 * (thick * z + 0.16 * w * (c * c)))
    # an odd number of half-turns closes the section on itself rotated by pi
    faces = []
    for i in range(nu):
        for j in range(nv):
            i2, sh = (i + 1) % nu, 0
            if i2 == 0 and twist % 2:
                sh = nv // 2
            faces.append((i * nv + j, i2 * nv + (j + sh) % nv, i2 * nv + (j + 1 + sh) % nv, i * nv + (j + 1) % nv))
    return mesh(name, verts, faces, material)


def build_sculpture(lite=False):
    k = 0.5 if lite else 1
    g = gold("Champagne Gold", 0.16)

    def main(t):
        a = 2 * math.pi * t
        r = 1.0 + 0.36 * math.cos(3 * a)
        return (r * math.cos(2 * a) * 1.02, 0.52 * math.sin(3 * a), r * math.sin(2 * a) * 1.18)

    ob = ribbon("Sculpture", main, lambda t: 0.30 + 0.13 * math.sin(4 * math.pi * t + 0.6), 0.028, 4, g,
                nu=int(520 * k), nv=int(24 * k) // 2 * 2)
    return [ob]


# ---------------------------------------------------------------- flower
def petal(name, L, W, cup, curl, ruffle, seed, material, nu=22, nv=15, thick=0.012):
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 6.28, 4)
    v = []
    for i in range(nu):
        u = i / (nu - 1)
        half = W * (0.10 + 0.90 * math.sin(math.pi / 2 * min(u / 0.62, 1)) ** 1.15)
        half *= math.sqrt(max(0.0, 1 - max(0.0, (u - 0.62) / 0.38) ** 2.6)) * 0.985 + 0.015
        bend = cup * math.sin(u * math.pi * 0.62) - curl * max(0, u - 0.62) ** 2 * 5
        for j in range(nv):
            s = 2 * j / (nv - 1) - 1
            x = s * half
            edge = abs(s) ** 2.2
            y = L * u * (1 - 0.06 * s * s * u) + 0.03 * math.sin(5 * s + ph[0]) * u ** 3
            z = bend + cup * 0.75 * s * s * half / W * (1 - 0.4 * u)
            z += ruffle * edge * u * math.sin(7 * u + ph[1] + s * 2) + ruffle * u ** 4 * math.sin(6 * s + ph[2])
            v.append((x, y, z))
    ob = mesh(name, v, grid_faces(nu, nv), material)
    m = ob.modifiers.new("Solid", "SOLIDIFY")
    m.thickness = thick
    m.offset = 0
    return ob


def build_flower(lite=False, animate=True):
    g = gold("Petal Gold", 0.2)
    satin = mat("Petal Satin", "#16110F", 0.35, 0.34, coat_weight=0.6, coat_roughness=0.18)
    glass = mat("Petal Glass", "#A8763A", 0.1, 0.1, alpha=0.36, specular_ior_level=1.0)
    glass.surface_render_method = "BLENDED"
    nu, nv = (12, 9) if lite else (22, 15)
    objs = []
    root = bpy.data.objects.new("Flower", None)
    bpy.context.collection.objects.link(root)
    # count, length, width, cup, curl, ruffle, open angle, closed angle, material
    layers = [
        (4, 0.52, 0.27, 0.20, 0.02, 0.006, 76, 86, g),
        (5, 0.70, 0.36, 0.23, 0.05, 0.010, 64, 83, g),
        (6, 0.90, 0.45, 0.25, 0.10, 0.015, 51, 79, satin),
        (6, 1.10, 0.52, 0.25, 0.16, 0.020, 38, 74, g),
        (7, 1.28, 0.57, 0.23, 0.22, 0.026, 25, 69, satin),
        (7, 1.44, 0.60, 0.20, 0.28, 0.030, 12, 63, glass),
        (8, 1.56, 0.61, 0.17, 0.32, 0.034, 0, 58, satin),
    ]
    n = 0
    for li, (cnt, L, W, cup, curl, ruf, opened, closed, m) in enumerate(layers):
        for i in range(cnt):
            n += 1
            j = np.random.default_rng(n)
            ob = petal(f"Petal_{li}_{i}", L * j.uniform(0.94, 1.06), W, cup, curl, ruf, n, m, nu, nv)
            apply_mods(ob)
            az = 2 * math.pi * (i / cnt) + li * 2.39996 + j.uniform(-0.08, 0.08)
            r0 = 0.05 + 0.018 * li
            ob.location = (-math.sin(az) * r0, math.cos(az) * r0, -0.035 * li)
            ob.rotation_mode = "XYZ"
            ob.parent = root
            a_open = math.radians(opened + j.uniform(-4, 4))
            ob["open"], ob["closed"], ob["az"] = a_open, math.radians(closed), az
            ob.rotation_euler = (a_open, 0, az)
            objs.append(ob)
    # stamens: one mesh of thin gold filaments with bead tips
    v, f = [], []
    rng = np.random.default_rng(4)
    for i in range(14 if lite else 26):
        az, tilt, h = i * 2.39996, 0.06 + 0.32 * math.sqrt(i / 26), rng.uniform(0.34, 0.46)
        d = np.array([math.cos(az) * math.sin(tilt), math.sin(az) * math.sin(tilt), math.cos(tilt)])
        a = np.cross(d, [0, 0.3, 1.0]); a /= np.linalg.norm(a)
        b = np.cross(d, a)
        base = len(v)
        prof = [(0.005, 0), (0.005, h), (0.02, h + 0.012), (0.024, h + 0.03), (0.016, h + 0.05), (0.001, h + 0.056)]
        for r, z in prof:
            for q in range(6):
                v.append(d * z + (a * math.cos(q * math.pi / 3) + b * math.sin(q * math.pi / 3)) * r)
        for p in range(len(prof) - 1):
            for q in range(6):
                f.append((base + p * 6 + q, base + p * 6 + (q + 1) % 6, base + p * 6 + 6 + (q + 1) % 6, base + p * 6 + 6 + q))
    st = mesh("Stamens", v, f, g)
    st.parent = root
    objs.append(st)
    return objs


def animate_flower():
    """Bloom clip: bud at frame 1, fully open at frame 72, petals staggered from the outside in."""
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, 72
    bpy.context.scene.render.fps = 24
    for ob in [o for o in bpy.data.objects if o.name.startswith("Petal_")]:
        li = int(ob.name.split("_")[1])
        delay = (6 - li) * 3
        for fr, a in ((1, ob["closed"]), (1 + delay, ob["closed"]), (54 + delay, ob["open"]), (72, ob["open"])):
            ob.rotation_euler = (a, 0, ob["az"])
            ob.keyframe_insert("rotation_euler", frame=fr)
        act = ob.animation_data.action
        tr = ob.animation_data.nla_tracks.new()
        tr.name = "Bloom"
        tr.strips.new("Bloom", 1, act)
        ob.animation_data.action = None


# ---------------------------------------------------------------- cosmetics
def loft_box(name, sections, material, n=10):
    """Loft rounded rectangles [(hx, hy, r, z), ...] into a closed solid."""
    v, m = [], 4 * n
    for hx, hy, r, z in sections:
        for c in range(4):
            cx, cy = (hx - r) * (1, -1, -1, 1)[c], (hy - r) * (1, 1, -1, -1)[c]
            for i in range(n):
                a = math.pi / 2 * (c + i / (n - 1))
                v.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    f = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j)
         for i in range(len(sections) - 1) for j in range(m)]
    f.append(tuple(reversed(range(m))))
    f.append(tuple((len(sections) - 1) * m + j for j in range(m)))
    return mesh(name, v, f, material)


def slab(hx, hy, r, z0, z1, b=0.02, n=3):
    s = []
    for i in range(n + 1):
        a = math.pi / 2 * i / n
        s.append((hx - b + b * math.sin(a), hy - b + b * math.sin(a), r, z0 + b - b * math.cos(a)))
    for i in range(n + 1):
        a = math.pi / 2 * i / n
        s.append((hx - b + b * math.cos(a), hy - b + b * math.cos(a), r, z1 - b + b * math.sin(a)))
    return s


def cosmetics_materials(realtime):
    if realtime:  # cheap alpha glass: transmission needs an extra full render pass in WebGL
        glass = mat("Glass", "#F3E6D0", 0.0, 0.04, alpha=0.24, specular_ior_level=1.0)
        glass.surface_render_method = "BLENDED"
        liquid = mat("Liquid", "#B9823C", 0.0, 0.08, alpha=0.82)
        liquid.surface_render_method = "BLENDED"
    else:
        glass = mat("Glass", "#FFFFFF", 0.0, 0.01, transmission_weight=1.0, ior=1.48)
        liquid = mat("Liquid", "#D79A4B", 0.0, 0.0, transmission_weight=1.0, ior=1.36)
    return dict(
        glass=glass, liquid=liquid, gold=gold("Gold", 0.17),
        black=mat("Black Lacquer", "#0E0C0B", 0.0, 0.16, coat_weight=1.0, coat_roughness=0.05),
        ivory=mat("Ivory", "#E9E3DA", 0.0, 0.32),
        rubber=mat("Rubber", "#12100F", 0.0, 0.55),
        cream=mat("Cream", "#F1E8DB", 0.0, 0.38, subsurface_weight=0.0 if realtime else 0.25, subsurface_scale=0.05),
        rouge=mat("Rouge", "#7A1F22", 0.0, 0.32),
    )


def group(name, parts, loc=(0, 0, 0), rz=0.0):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    for p in parts:
        p.parent = e
    e.location = loc
    e.rotation_euler = (0, 0, rz)
    return e


def make_perfume(M, seg):
    return [
        loft_box("Perfume_Glass", slab(0.46, 0.21, 0.09, 0, 1.12, 0.035), M["glass"]),
        loft_box("Perfume_Liquid", slab(0.395, 0.145, 0.05, 0.075, 0.80, 0.02), M["liquid"]),
        lathe("Perfume_Collar", rounded([(0, 1.115), (0.135, 1.115), (0.135, 1.21), (0, 1.21)], 0.012), M["gold"], seg),
        loft_box("Perfume_Cap", slab(0.20, 0.20, 0.06, 1.215, 1.60, 0.025), M["black"]),
        loft_box("Perfume_CapRing", slab(0.206, 0.206, 0.062, 1.27, 1.295, 0.006, 2), M["gold"]),
        loft_box("Perfume_Plate", [(0.15, 0.006, 0.005, 0.36), (0.15, 0.006, 0.005, 0.62)], M["gold"], 4),
    ]


def make_cream(M, seg):
    return [
        lathe("Cream_Jar", rounded([(0, 0), (0.44, 0), (0.46, 0.36), (0.40, 0.40), (0, 0.40)], 0.045), M["black"], seg),
        lathe("Cream_Ring", rounded([(0, 0.40), (0.415, 0.40), (0.415, 0.44), (0, 0.44)], 0.008), M["gold"], seg),
        lathe("Cream_Lid", rounded([(0, 0.442), (0.46, 0.442), (0.46, 0.66), (0, 0.672)], 0.035), M["gold"], seg),
        lathe("Cream_LidInlay", [(0, 0.676), (0.31, 0.6745), (0.315, 0.668)], M["black"], seg),
    ]


def make_serum(M, seg):
    return [
        lathe("Serum_Glass", rounded([(0, 0), (0.25, 0), (0.25, 0.78), (0.11, 0.90), (0.11, 0.97), (0, 0.97)], 0.05, 5), M["glass"], seg),
        lathe("Serum_Liquid", rounded([(0, 0.05), (0.205, 0.05), (0.205, 0.58), (0, 0.58)], 0.03), M["liquid"], seg),
        lathe("Serum_Pipette", rounded([(0, 0.14), (0.022, 0.17), (0.03, 0.95), (0, 0.95)], 0.01), M["glass"], max(12, seg // 3)),
        lathe("Serum_Collar", rounded([(0, 0.93), (0.15, 0.93), (0.15, 1.17), (0, 1.17)], 0.014), M["gold"], seg),
        lathe("Serum_Bulb", rounded([(0, 1.17), (0.085, 1.17), (0.095, 1.34), (0.06, 1.50), (0, 1.52)], 0.05, 5), M["rubber"], seg),
    ]


def make_lipstick(M, seg):
    rouge = lathe("Lipstick_Bullet", rounded([(0, 0.55), (0.085, 0.55), (0.085, 0.93), (0, 0.97)], 0.03, 4), M["rouge"], seg)
    for v in rouge.data.vertices:  # slanted tip
        if v.co.z > 0.8:
            v.co.z += (v.co.x - 0.085) * 1.25 * min(1, (v.co.z - 0.8) / 0.08)
    return [
        loft_box("Lipstick_Base", slab(0.13, 0.13, 0.03, 0, 0.40, 0.012), M["black"]),
        loft_box("Lipstick_Band", slab(0.133, 0.133, 0.032, 0.30, 0.335, 0.005, 2), M["gold"]),
        lathe("Lipstick_Tube", rounded([(0, 0.40), (0.105, 0.40), (0.105, 0.62), (0.09, 0.62), (0.09, 0.5)], 0.008), M["gold"], seg),
        rouge,
    ]


def make_compact(M, seg):
    return [
        lathe("Compact_Base", rounded([(0, 0), (0.42, 0), (0.42, 0.075), (0, 0.075)], 0.022), M["black"], seg),
        lathe("Compact_Seam", rounded([(0, 0.075), (0.405, 0.075), (0.405, 0.09), (0, 0.09)], 0.004), M["gold"], seg),
        lathe("Compact_Lid", rounded([(0, 0.09), (0.42, 0.09), (0.42, 0.155), (0, 0.17)], 0.028), M["black"], seg),
        lathe("Compact_Halo", rounded([(0.25, 0.163), (0.25, 0.176), (0.268, 0.176), (0.268, 0.158)], 0.004), M["gold"], seg),
    ]


MAKERS = dict(Perfume=make_perfume, Cream=make_cream, Serum=make_serum, Lipstick=make_lipstick, Compact=make_compact)


def build_cosmetics(lite=False, realtime=True):
    M = cosmetics_materials(realtime)
    seg = 32 if lite else 56
    lay = dict(Perfume=((0, 0, 0), -0.2), Serum=((-0.82, 0.05, 0), 0), Cream=((0.92, -0.18, 0), 0),
               Lipstick=((0.42, -0.62, 0), 0.5), Compact=((-0.52, -0.72, 0), 0))
    return [group(n, MAKERS[n](M, seg), *lay[n]) for n in MAKERS]


# ---------------------------------------------------------------- studio and entry point
def studio():
    hdr = os.path.join(MODELS, "studio.hdr")
    nt = bpy.context.scene.world.node_tree
    e = nt.nodes.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(hdr)
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    bg.inputs["Strength"].default_value = 0.8
    nt.links.new(e.outputs[0], bg.inputs["Color"])
    bpy.context.scene.render.film_transparent = True


if __name__ == "__main__":
    a = args()
    what, lite, preview = a[0], "--lite" in a, "--preview" in a
    s = reset()
    if what == "sculpture":
        obs = build_sculpture(lite)
        cam = ((0, -6.2, 0.4), (0, 0, 0), 60)
    elif what == "flower":
        obs = build_flower(lite)
        cam = ((0, -4.6, 3.4), (0, 0, 0.2), 60)
    else:
        obs = build_cosmetics(lite)
        cam = ((0.3, -5.2, 1.9), (0.05, -0.1, 0.6), 60)
    if preview:
        studio()
        camera(*cam)
        render("preview_" + what, 900, 800, 48)
    else:
        if what != "cosmetics":
            bake_ao([o for o in obs if o.type == "MESH"], 0.7 if what == "sculpture" else 0.5)
        if what == "flower":
            animate_flower()
        if not lite:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SOURCES, what + ".blend"), compress=True)
        export_glb(what + ("-lite" if lite else ""), animations=what == "flower")
