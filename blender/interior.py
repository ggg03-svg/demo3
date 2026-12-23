"""Salon interior visualisation.  blender -b --factory-startup -P blender/interior.py -- wide mirror lounge"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from common import *
import models as M
from stills import marble, tube


def emit(name, hexv, power):
    m = mat(name, "#000000", 0, 1)
    bsdf(m).inputs["Emission Color"].default_value = srgb(hexv)
    bsdf(m).inputs["Emission Strength"].default_value = power
    return m


def arch(w, h, n=40):
    """Arched outline in the YZ plane, starting bottom-left."""
    r = w / 2
    p = [(-r, 0), (-r, h - r)]
    p += [(r * math.cos(a), h - r + r * math.sin(a)) for a in np.linspace(math.pi, 0, n)][1:]
    p += [(r, 0)]
    return p


def place(ob, x, y, rz=0.0, parent=None):
    ob.location.x += x
    ob.location.y += y
    return ob


def chair(x, y, rz, G, leather):
    e = bpy.data.objects.new("Chair", None)
    bpy.context.collection.objects.link(e)
    parts = [
        lathe("Base", rounded([(0, 0), (0.30, 0), (0.30, 0.025), (0.06, 0.05), (0, 0.05)], 0.01), G, 64),
        lathe("Post", [(0.035, 0.04), (0.035, 0.42)], G, 32),
        box("Seat", (0.56, 0.54, 0.15), (0, 0, 0.50), leather, 0.06, 5),
        box("BackR", (0.12, 0.54, 0.52), (-0.27, 0, 0.82), leather, 0.055, 5, (0, -0.14, 0)),
        box("ArmL", (0.46, 0.08, 0.10), (0.0, 0.30, 0.70), leather, 0.035, 4),
        box("ArmR", (0.46, 0.08, 0.10), (0.0, -0.30, 0.70), leather, 0.035, 4),
        box("PL", (0.03, 0.02, 0.22), (0.14, 0.30, 0.58), G), box("PR", (0.03, 0.02, 0.22), (0.14, -0.30, 0.58), G),
        box("Foot", (0.10, 0.36, 0.025), (0.46, 0, 0.22), G, 0.01), box("FootArm", (0.36, 0.04, 0.03), (0.28, 0, 0.26), G, 0.01, 2, (0, 0.2, 0)),
    ]
    for p in parts:
        p.parent = e
    e.location, e.rotation_euler = (x, y, 0), (0, 0, rz)


def build():
    G = gold("Brass", 0.2)
    leather = mat("Leather", "#0d0b0a", 0, 0.36, coat_weight=0.25, coat_roughness=0.3)
    wall = mat("Wall", "#1d1815", 0, 0.62)
    slat = mat("Slat", "#130f0d", 0, 0.42)
    led = emit("LED", "#FFC27A", 26)
    mirror = mat("Mirror", "#e8e2da", 1.0, 0.01)
    stone = marble("Counter", "#0d0b0a", "#a58a60", 2.2, 0.1)
    W, D, H = 3.3, 11.0, 3.5   # half width, depth, height

    box("Floor", (2 * W, D + 4, 0.1), (0, D / 2 - 2, -0.05), marble("FloorM", "#0a0909", "#7d6a50", 0.55, 0.06))
    box("Ceiling", (2 * W, D + 4, 0.1), (0, D / 2 - 2, H + 0.05), mat("Ceil", "#0c0a09", 0, 0.7))
    box("End", (2 * W, 0.1, H), (0, D + 0.05, H / 2), wall)
    box("Rear", (2 * W, 0.1, H), (0, -4, H / 2), wall)
    for s in (-1, 1):
        box("Wall", (0.1, D + 4, H), (s * (W + 0.05), D / 2 - 2, H / 2), wall)
        box("Skirt", (0.03, D + 4, 0.03), (s * (W - 0.015), D / 2 - 2, 0.12), G)
        box("Cove", (0.03, D + 4, 0.03), (s * (W - 0.25), D / 2 - 2, H - 0.02), emit("Cove", "#FFC27A", 9))
        # four arched stations a side
        for i in range(4):
            y = 0.9 + i * 2.6
            x = s * (W - 0.05)
            out = arch(1.16, 2.05)
            tube("Glow", [(x + s * 0.02, y + a * 1.02, 0.82 + b * 1.012) for a, b in out], 0.02, led)
            tube("Frame", [(x - s * 0.05, y + a, 0.82 + b) for a, b in out], 0.022, G, True)
            v = [(x - s * 0.045, y + a * 0.99, 0.82 + b * 0.995) for a, b in out]
            mesh("Mirror", v, [tuple(range(len(v)))], mirror, False)
            box("Counter", (0.42, 1.7, 0.06), (s * (W - 0.21), y, 0.80), stone, 0.01)
            box("Drawer", (0.36, 1.5, 0.20), (s * (W - 0.18), y, 0.66), slat, 0.01)
            box("Line", (0.012, 1.5, 0.012), (s * (W - 0.365), y, 0.66), G)
            for q, hh in ((-0.62, 0.16), (-0.52, 0.11), (0.6, 0.2)):
                lathe("Bottle", rounded([(0, 0), (0.035, 0), (0.035, hh), (0.012, hh + 0.02), (0.012, hh + 0.05), (0, hh + 0.05)], 0.008), G if q > 0 else leather, 24, (s * (W - 0.22), y + q, 0.83))
            chair(s * (W - 1.15), y, math.pi if s < 0 else 0, G, leather)
            # vertical slats between stations
            for k in range(9):
                box("Slat", (0.05, 0.05, H), (s * (W - 0.03), y + 1.3 + (k - 4) * 0.105, H / 2), slat)
    # end niche with the brand sculpture
    out = arch(2.3, 3.0, 60)
    tube("NGlow", [(a * 1.0, D - 0.03, b) for a, b in out], 0.028, led)
    v = [(a * 0.97, D - 0.05, b * 0.99) for a, b in out]
    mesh("Niche", v, [tuple(range(len(v)))], mat("NicheM", "#3a2c20", 0.2, 0.45), False)
    lathe("Plinth", rounded([(0, 0), (0.46, 0), (0.46, 0.85), (0, 0.85)], 0.02), stone, 96, (0, D - 0.75, 0))
    sc = M.build_sculpture()[0]
    sc.scale = (0.46,) * 3
    sc.location = (0, D - 0.75, 1.55)
    area("NicheL", (0, D - 2.4, 3.2), (0, D - 0.7, 1.4), 0.4, 60, SOFT)
    # pendant globes on the centre line
    globe = emit("Globe", "#FFD7A0", 7)
    for i in range(4):
        y = 2.2 + i * 2.2
        z = 2.75
        lathe("Globe", [(0.11 * math.sin(a), -0.11 * math.cos(a)) for a in np.linspace(0, math.pi, 24)], globe, 40, (0, y, z))
        tube("Cord", [(0, y, z + 0.1), (0, y, H)], 0.004, G)
        tube("Halo", [(0.24 * math.cos(q), y + 0.24 * math.sin(q), z) for q in np.linspace(0, 6.283, 72, endpoint=False)], 0.009, G, True)
    set_world(srgb("#1c1612"), 0.12)
    for i in range(3):
        area("Soft", (0, 1 + i * 3.4, H - 0.15), (0, 1 + i * 3.4, 0), 1.6, 45, SOFT)
    area("Entry", (0, -3, 2.8), (0, 3, 0.6), 2.2, 90, SOFT)


SHOTS = {
    "wide": ((0.0, -3.3, 1.45), (0, 6, 1.32), 24, (2400, 1350)),
    "mirror": ((-0.9, 0.2, 1.45), (3.0, 3.6, 1.35), 30, (1200, 1500)),
    "lounge": ((0.9, 6.2, 1.1), (-0.15, 10.3, 1.45), 34, (1200, 1500)),
    "chair": ((0.2, 1.6, 1.25), (-2.7, 3.9, 0.95), 36, (1600, 1067)),
}

if __name__ == "__main__":
    reset()
    build()
    for name in args():
        loc, tgt, lens, (w, h) = SHOTS[name]
        camera(loc, tgt, lens)
        render("salon-" + name, w, h, int(os.environ.get("LUME_SAMPLES", "160")), exposure=0.35)
