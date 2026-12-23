"""Renders the studio HDRI used by every real-time scene -> public/models/studio.hdr"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import *


def emit(name, hexv, power):
    m = mat(name, "#000000", 0, 1)
    b = bsdf(m)
    b.inputs["Emission Color"].default_value = srgb(hexv)
    b.inputs["Emission Strength"].default_value = power
    return m


def panel(name, loc, size, hexv, power):
    import mathutils
    ob = box(name, (size[0], size[1], 0.02), loc, emit(name, hexv, power))
    ob.rotation_euler = (-mathutils.Vector(loc)).to_track_quat("Z", "Y").to_euler()
    return ob


s = reset()
set_world(srgb("#8f7252"), 0.62)
box("Floor", (30, 30, 0.1), (0, 0, -4), mat("Floor", "#0b0908", 0, 0.5))
# broad soft key, tall strips, a warm rim and a faint ivory ceiling
panel("Key", (-5, -4, 3.2), (5.2, 3.8), "#FFF1DE", 7)
panel("StripL", (-5.5, 2.5, 0.5), (1.1, 6), "#FFD9A6", 13)
panel("StripR", (5.2, -2.6, 0.8), (1.0, 6.5), "#FFE3BE", 16)
panel("RimBack", (3.5, 5, 1.2), (5.5, 2.4), "#F2B56B", 5)
panel("Ceiling", (0.5, 0.5, 6), (6, 4), "#FFF3E4", 4)
panel("Kick", (0.5, -5.5, -2.8), (6, 1.6), "#C98F4C", 3)
panel("Window", (-1.2, 6, 2.2), (1.1, 2.6), "#FFE9CF", 8)

c = bpy.data.cameras.new("Pano")
c.type = "PANO"
c.panorama_type = "EQUIRECTANGULAR"
ob = bpy.data.objects.new("Pano", c)
bpy.context.collection.objects.link(ob)
ob.rotation_euler = (1.5707963, 0, 0)
s.camera = ob
cycles(256)
s.cycles.sample_clamp_indirect = 0
s.render.resolution_x, s.render.resolution_y = 512, 256
s.render.image_settings.file_format = "HDR"
s.render.filepath = os.path.join(MODELS, "studio.hdr")
bpy.ops.render.render(write_still=True)
print("RENDERED studio.hdr", round(os.path.getsize(s.render.filepath) / 1024), "KB")
