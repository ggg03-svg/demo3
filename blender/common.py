"""Shared helpers for the LUMÉ asset pipeline (Blender 5.x, headless)."""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, "public", "models")
IMAGES = os.path.join(ROOT, "public", "images")
SOURCES = os.path.join(ROOT, "blender", "sources")
for _d in (MODELS, IMAGES, SOURCES):
    os.makedirs(_d, exist_ok=True)


def args():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def srgb(hexv):
    hexv = hexv.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(hexv[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    w = bpy.data.worlds.new("World")
    s.world = w
    set_world((0, 0, 0, 1), 0)
    return s


def set_world(color, strength):
    w = bpy.context.scene.world
    if not w.node_tree:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = color
    bg.inputs["Strength"].default_value = strength


def mat(name, color="#C5A46D", metallic=0.0, rough=0.4, **kw):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = bsdf(m)
    b.inputs["Base Color"].default_value = srgb(color) if isinstance(color, str) else color
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    for k, v in kw.items():
        key = k.replace("_", " ").title().replace("Ior", "IOR")
        if isinstance(v, str):
            v = srgb(v)
        b.inputs[key].default_value = v
    return m


def bsdf(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def gold(name="Champagne Gold", rough=0.2):
    return mat(name, "#D9B679", 1.0, rough)


def mesh(name, verts, faces, material=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if material:
        me.materials.append(material)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return ob


def grid_faces(nu, nv, close_u=False, close_v=False):
    f = []
    for i in range(nu if close_u else nu - 1):
        for j in range(nv if close_v else nv - 1):
            a = i * nv + j
            b = ((i + 1) % nu) * nv + j
            c = ((i + 1) % nu) * nv + (j + 1) % nv
            d = i * nv + (j + 1) % nv
            f.append((a, b, c, d))
    return f


def lathe(name, profile, material, seg=64, loc=(0, 0, 0)):
    """Revolve [(radius, z), ...] about Z. Sharp profile points should be doubled/bevelled by caller."""
    prof = np.array(profile, float)
    th = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    v = [(r * math.cos(t), r * math.sin(t), z) for t in th for r, z in prof]
    ob = mesh(name, v, grid_faces(seg, len(prof), close_u=True), material)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.location = loc
    return ob


def rounded(points, r=0.02, n=4):
    """Fillet every interior corner of a profile polyline."""
    p = [np.array(q, float) for q in points]
    out = [p[0]]
    for i in range(1, len(p) - 1):
        a, b, c = p[i - 1], p[i], p[i + 1]
        la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b)
        d = min(r, la * 0.45, lc * 0.45)
        s, e = b + (a - b) / la * d, b + (c - b) / lc * d
        for t in np.linspace(0, 1, n + 1):
            out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
    out.append(p[-1])
    return out


def box(name, size, loc, material, bevel=0.0, seg=3, rot=(0, 0, 0)):
    x, y, z = (s / 2 for s in size)
    v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = mesh(name, v, f, material, smooth=bevel > 0)
    ob.location = loc
    ob.rotation_euler = rot
    if bevel:
        m = ob.modifiers.new("Bevel", "BEVEL")
        m.width = bevel
        m.segments = seg
        n = ob.modifiers.new("WN", "WEIGHTED_NORMAL")
        n.keep_sharp = True
    return ob


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def area(name, loc, target, size, power, color=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new(name, "AREA")
    l.energy = power
    l.color = color
    l.size = size
    if size_y:
        l.shape = "RECTANGLE"
        l.size_y = size_y
    ob = bpy.data.objects.new(name, l)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    aim(ob, target)
    return ob


WARM = (1.0, 0.78, 0.52)
SOFT = (1.0, 0.92, 0.82)


def camera(loc, target, lens=70, fstop=None, focus=None):
    c = bpy.data.cameras.new("Camera")
    c.lens = lens
    ob = bpy.data.objects.new("Camera", c)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    aim(ob, target)
    if fstop:
        c.dof.use_dof = True
        c.dof.aperture_fstop = fstop
        c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    bpy.context.scene.camera = ob
    return ob


def cycles(samples=96):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "OPTIX"
    p.get_devices()
    for d in p.devices:
        d.use = d.type == "OPTIX"
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPTIX"
    s.cycles.max_bounces = 10
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 6
    try:
        s.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass


def render(name, w, h, samples=96, quality=86, exposure=0.0, out=None):
    s = bpy.context.scene
    cycles(samples)
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = int(os.environ.get("LUME_PCT", "100"))
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.quality = quality
    s.render.filepath = os.path.join(out or os.environ.get("LUME_OUT", IMAGES), name + ".webp")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", name, flush=True)


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me


def bake_ao(objs, distance=0.8, samples=48, floor=0.35):
    """Bake cycles AO into a vertex colour layer that glTF exports as COLOR_0."""
    s = bpy.context.scene
    cycles(samples)
    s.world.light_settings.distance = distance
    s.render.bake.target = "VERTEX_COLORS"
    for ob in objs:
        a = ob.data.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
        ob.data.color_attributes.active_color = a
        for o in bpy.context.selected_objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type="AO")
        n = len(ob.data.vertices)
        c = np.empty(n * 4, np.float32)
        a.data.foreach_get("color", c)
        c = c.reshape(-1, 4)
        v = floor + (1 - floor) * np.clip(c[:, :1], 0, 1) ** 0.8
        c[:, :3] = v
        c[:, 3] = 1
        a.data.foreach_set("color", c.ravel())


def export_glb(name, animations=False):
    path = os.path.join(MODELS, name + ".glb")
    kw = dict(
        filepath=path, export_format="GLB", export_yup=True, export_apply=not animations,
        export_animations=animations, export_texcoords=False, export_cameras=False, export_lights=False,
        export_meshopt_compression_enable=True, export_vertex_color="ACTIVE",
    )
    if animations:
        kw["export_animation_mode"] = "NLA_TRACKS"
    bpy.ops.export_scene.gltf(**kw)
    tris = sum(len(o.data.loop_triangles) for o in bpy.data.objects if o.type == "MESH" and not o.data.calc_loop_triangles())
    print("EXPORTED", name, round(os.path.getsize(path) / 1024), "KB", tris, "tris", flush=True)
