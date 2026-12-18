"""
Builds the shop for the 3D story in Blender (docs/3d-story-plan.md, step R2).

    npm run story:build          (scripts/blender/run.mjs finds Blender and runs this file)

Reads the downloads in assets/3d/source/ (npm run story:assets) and writes assets/3d/build/shop.blend, plus
preview pictures from the film's camera stops in assets/3d/build/previews/ (pass --no-preview to skip them).

Layout: the same as the page's (components/story/storyPath.ts and the step-3 layout), so the scroll camera lines
up. Positions here are written in the page's three.js coordinates: x to the right, y up, z towards the street
(the shop front is at z = 2, the back wall at z = -4). B() turns them into Blender's (z up).

Names the page relies on (step R4): Signboard_Face and ServicesBoard_Face get the canvas drawings (Blender can't
join Telugu letters); Shutter_Left / Shutter_Right roll up; Fan and Clock are animated.
"""
import bpy
import bmesh
import math
import numpy as np
import os
import sys
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
SRC = os.path.join(ROOT, "assets", "3d", "source")
OUT = os.path.join(ROOT, "assets", "3d", "build")
PREVIEW = "--no-preview" not in ARGS


def B(x, y, z):
    """The page's coordinates (y up, street at +z) → Blender's (z up, street at -y)."""
    return Vector((x, -z, y))


FLOOR = 0.045  # top of the shop floor
DESK_TOP = FLOOR + 0.76
COUNTER_TOP = FLOOR + 1.045

# ---------------------------------------------------------------- scene and collections

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


BUILDING = collection("Building")
FURNITURE = collection("Furniture")
EQUIPMENT = collection("Equipment")
STREET = collection("Street")
LIGHTS = collection("Lights")
CAMERAS = collection("Cameras")

# ---------------------------------------------------------------- materials


def lin(hex_colour):
    """A CSS colour (sRGB, like the website's) → Blender's linear RGBA."""
    h = hex_colour.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def bsdf_input(bsdf, *names):
    """A Principled BSDF socket by name (names have changed between Blender versions, so try each)."""
    for n in names:
        if n in bsdf.inputs:
            return bsdf.inputs[n]
    raise KeyError(names)


def new_material(name):
    m = bpy.data.materials.new(name)
    if hasattr(m, "use_nodes"):
        try:
            m.use_nodes = True
        except (AttributeError, TypeError):
            pass  # always on in newer Blender
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    return m, nt, bsdf


def image_node(nt, path, colour=True):
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(path, check_existing=True)
    if not colour:
        n.image.colorspace_settings.name = "Non-Color"  # numbers (roughness, bumps), not colours
    return n


def tex(tid, short):
    return os.path.join(SRC, "polyhaven", "textures", tid, f"{tid}_{short}.jpg")


def scanned(name, tid, colour=None, roughness=None, normal=1.0):
    """A material from a Poly Haven scan: its colour, roughness and bump (normal) pictures. `colour` replaces the
    scanned colour with a paint colour but keeps the surface's bumps and shine (e.g. the navy shop front)."""
    m, nt, bsdf = new_material(name)
    links = nt.links
    if colour is None:
        links.new(image_node(nt, tex(tid, "diff")).outputs["Color"], bsdf_input(bsdf, "Base Color"))
    else:
        bsdf_input(bsdf, "Base Color").default_value = lin(colour)
    if roughness is None and os.path.exists(tex(tid, "rough")):
        links.new(image_node(nt, tex(tid, "rough"), False).outputs["Color"], bsdf_input(bsdf, "Roughness"))
    else:
        bsdf_input(bsdf, "Roughness").default_value = roughness if roughness is not None else 0.6
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = normal
    links.new(image_node(nt, tex(tid, "nor_gl"), False).outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], bsdf_input(bsdf, "Normal"))
    return m


def plain(name, colour, roughness=0.5, metallic=0.0, emission=None, strength=0.0, transmission=0.0):
    m, nt, bsdf = new_material(name)
    bsdf_input(bsdf, "Base Color").default_value = lin(colour)
    bsdf_input(bsdf, "Roughness").default_value = roughness
    bsdf_input(bsdf, "Metallic").default_value = metallic
    if emission:
        bsdf_input(bsdf, "Emission Color", "Emission").default_value = lin(emission)
        bsdf_input(bsdf, "Emission Strength").default_value = strength
    if transmission:
        bsdf_input(bsdf, "Transmission Weight", "Transmission").default_value = transmission
        bsdf_input(bsdf, "IOR").default_value = 1.5
    return m


# Real-world size (metres) one copy of each scanned texture covers, from Poly Haven
TILE = {
    "beige_wall_001": 3.0, "white_plaster_02": 1.0, "painted_plaster_wall": 2.0, "floor_tiles_06": 3.0,
    "granite_tile": 2.3, "interlocking_concrete_pavers": 1.8, "asphalt_02": 3.0, "wood_table_001": 1.5,
}

M = {
    "wall": scanned("Wall_Cream", "beige_wall_001", colour="#efe5cf", roughness=0.85, normal=0.7),
    "ceiling": scanned("Ceiling_Plaster", "white_plaster_02"),
    "upper": scanned("Upper_Plaster", "painted_plaster_wall"),
    "facade": scanned("Facade_Navy", "painted_plaster_wall", colour="#183470", roughness=0.55, normal=0.6),
    # Glossy beige vitrified tiles: the scan's joints and bumps, one even colour (the scan is a black-and-white
    # checkerboard)
    "floor": scanned("Floor_Tiles", "floor_tiles_06", colour="#e6ddcc", roughness=0.16, normal=0.8),
    "granite": scanned("Granite_Step", "granite_tile"),
    "pavers": scanned("Pavement_Pavers", "interlocking_concrete_pavers"),
    "asphalt": scanned("Road_Asphalt", "asphalt_02"),
    "wood": scanned("Wood_Desk", "wood_table_001"),
    "ground": plain("Ground_Dust", "#7d7468", roughness=1.0),
    "kerb": plain("Kerb", "#bdb7ab", roughness=0.9),
    "steel": plain("Steel", "#a3a9b1", roughness=0.3, metallic=1.0),
    "powder": plain("Powder_Coat", "#5d6673", roughness=0.55, metallic=0.6),
    "dark_metal": plain("Dark_Metal", "#252d3b", roughness=0.45, metallic=0.6),
    "gold": plain("Gold_Frame", "#a8822f", roughness=0.35, metallic=1.0),
    "glass": plain("Glass", "#ffffff", roughness=0.02, transmission=1.0),
    "window": plain("Window_Glass", "#1b2a3d", roughness=0.05, metallic=0.3),
    "window_frame": plain("Window_Frame", "#2a2f38", roughness=0.5, metallic=0.4),
    # Placeholders the page paints over (they glow a little here so the bake sees their light)
    "sign": plain("Signboard_Face", "#183470", roughness=0.35, emission="#f1d99a", strength=0.6),
    "services": plain("ServicesBoard_Face", "#fbf8f1", roughness=0.8),
    "paper": plain("Paper", "#f5f3ee", roughness=0.9),
}
TILE_OF = {
    M["wall"]: TILE["beige_wall_001"], M["ceiling"]: TILE["white_plaster_02"], M["upper"]: 2.0,
    M["facade"]: 2.0, M["floor"]: TILE["floor_tiles_06"], M["granite"]: TILE["granite_tile"],
    M["pavers"]: TILE["interlocking_concrete_pavers"], M["asphalt"]: TILE["asphalt_02"],
    M["wood"]: TILE["wood_table_001"],
}

# ---------------------------------------------------------------- building blocks


def box(name, centre, size, mat, coll):
    """A box from the page's coordinates: centre (x, y, z) and size (width, height, depth). Its texture
    coordinates come from world positions (each face projected along its main direction), so a scanned
    surface keeps its real-world size on every box and lines up across neighbouring boxes."""
    cx, cy, cz = centre
    w, h, d = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((cx + v.co.x * w, -cz + v.co.y * d, cy + v.co.z * h))
    bm.normal_update()
    uv = bm.loops.layers.uv.new("UVMap")
    tile = TILE_OF.get(mat, 1.0)
    for f in bm.faces:
        n = f.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            co = loop.vert.co
            if axis == 2:
                u, v = co.x, co.y
            elif axis == 0:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            loop[uv].uv = (u / tile, v / tile)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def import_asset(path, coll):
    """Imports a .glb/.gltf into `coll`; drops any cameras or lights the file brought along."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.type in ("CAMERA", "LIGHT")]:
        new.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    return new


def world_bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def asset_path(kind, name):
    if kind == "ph":
        return os.path.join(SRC, "polyhaven", "models", name, f"{name}.gltf")
    return os.path.join(SRC, "sketchfab", name, f"{name}.glb")


def place(name, kind, file, coll, at, size, measure="height", turn=0.0, tilt=0.0, stretch=None, drop=()):
    """Imports a downloaded model and puts it in the room: scaled so its `measure` ("height", "width" or
    "longest") is `size` metres, turned `turn` degrees about the vertical (tilt: about the left-right axis,
    first), and moved so the middle of its base sits at `at` (page coordinates). Every model ends up under one
    empty named `name`, which the page can find. `stretch` (width, height, depth) sizes it exactly instead.
    `drop`: parts to leave out, by name (some files hold two versions side by side, e.g. clean and rusty)."""
    objs = import_asset(asset_path(kind, file), coll)
    for o in [o for o in objs if any(d in o.name for d in drop)]:
        objs.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    root = bpy.data.objects.new(name, None)
    coll.objects.link(root)
    for o in objs:
        if o.parent is None:
            o.parent = root
    root.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
    lo, hi = world_bounds(objs)
    dims = hi - lo
    if stretch:
        root.scale = (stretch[0] / dims.x, stretch[2] / dims.y, stretch[1] / dims.z)
    else:
        current = {"height": dims.z, "width": dims.x, "longest": max(dims)}[measure]
        s = size / current
        root.scale = (s, s, s)
    lo, hi = world_bounds(objs)
    base = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    root.location += B(*at) - base
    return root


def repaint(root, colour):
    """Paints every material of a placed model one colour, keeping its scanned bumps and shine (e.g. a cream
    shutter painted galvanised grey). Each material is changed once, so two models sharing it stay alike."""
    for o in [root, *root.children_recursive]:
        for slot in getattr(o, "material_slots", []):
            m = slot.material
            if not m or m.get("repainted"):
                continue
            bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf is None:
                continue
            base = bsdf_input(bsdf, "Base Color")
            for link in list(base.links):
                m.node_tree.links.remove(link)
            base.default_value = lin(colour)
            m["repainted"] = True


# ---------------------------------------------------------------- the building

# Ground, road, pavement and kerb
box("Ground", (0, -0.03, 0), (140, 0.02, 140), M["ground"], STREET)
box("Road", (25, -0.01, 10), (100, 0.02, 7), M["asphalt"], STREET)
box("Pavement", (0, 0.0, 3.6), (34, 0.08, 3.2), M["pavers"], STREET)
box("Kerb", (0, 0.04, 5.25), (34, 0.16, 0.15), M["kerb"], STREET)

# Ground floor: tiled floor, granite doorstep, back and side walls, ceiling slab
box("Floor", (0, FLOOR / 2, -1.075), (8.3, FLOOR, 6.15), M["floor"], BUILDING)
box("Doorstep", (0, FLOOR + 0.005, 1.85), (6.6, 0.01, 0.3), M["granite"], BUILDING)
box("Wall_Back", (0, 1.6, -4.075), (8.3, 3.2, 0.15), M["wall"], BUILDING)
box("Wall_Left", (-4.075, 1.6, -1.075), (0.15, 3.2, 6.15), M["wall"], BUILDING)
box("Wall_Right", (4.075, 1.6, -1.075), (0.15, 3.2, 6.15), M["wall"], BUILDING)
box("Ceiling", (0, 3.3, -1.075), (8.5, 0.2, 6.35), M["ceiling"], BUILDING)

# The navy shop front: a pillar each side, the band above the opening, the shutter housing
for side in (-1, 1):
    box(f"Pillar_{'Left' if side < 0 else 'Right'}", (side * 3.725, 1.6, 2.0), (0.85, 3.2, 0.3), M["facade"], BUILDING)
box("Facade_Band", (0, 3.0, 2.0), (8.3, 0.4, 0.3), M["facade"], BUILDING)
box("Shutter_Housing", (0, 2.97, 2.3), (6.9, 0.34, 0.32), M["dark_metal"], BUILDING)

# The signboard: a dark metal frame and the face the page paints the drawing onto
box("Signboard_Frame", (0, 4.05, 2.29), (7.92, 1.58, 0.1), M["dark_metal"], BUILDING)
box("Signboard_Face", (0, 4.05, 2.345), (7.8, 1.4625, 0.01), M["sign"], BUILDING)

# First floor: walls, ledge, parapet, two windows
box("Upper_Floor", (0, 5.0, -1.075), (8.3, 3.2, 6.15), M["upper"], BUILDING)
box("Upper_Ledge", (0, 6.66, -1.075), (8.6, 0.12, 6.45), M["kerb"], BUILDING)
box("Parapet", (0, 7.0, 2.05), (8.6, 0.6, 0.15), M["upper"], BUILDING)
for i, x in enumerate((-2.1, 2.1)):
    box(f"Window_{i}_Frame", (x, 5.65, 2.08), (2.2, 1.4, 0.1), M["window_frame"], BUILDING)
    box(f"Window_{i}_Glass", (x, 5.65, 2.131), (2.0, 1.2, 0.01), M["window"], BUILDING)
    box(f"Window_{i}_Bar", (x, 5.65, 2.14), (0.06, 1.2, 0.02), M["window_frame"], BUILDING)
    box(f"Window_{i}_Sill", (x, 4.93, 2.16), (2.4, 0.08, 0.25), M["kerb"], BUILDING)

# Two rolling shutters side by side, sized to fill the 6.6 m × 2.8 m opening (closed here; the page rolls them
# up). The file holds a clean and a graffiti shutter: only the clean one, painted galvanised grey.
for name, x in (("Shutter_Left", -1.65), ("Shutter_Right", 1.65)):
    s = place(name, "ph", "rollershutter_door", BUILDING, (x, FLOOR, 2.0), 0, stretch=(3.3, 2.8, 0.25), drop=("graffiti",))
    repaint(s, "#8e979f")

# ---------------------------------------------------------------- the street around the shop

_plaster = {}


def plaster(colour):
    """Painted plaster in a colour (one material per colour, shared)."""
    if colour not in _plaster:
        _plaster[colour] = scanned(f"Plaster_{colour.lstrip('#')}", "painted_plaster_wall", colour=colour, roughness=0.9)
        TILE_OF[_plaster[colour]] = 2.0
    return _plaster[colour]


def neighbour(name, x0, x1, floors, colour, shutter_colour, board_colour):
    """A neighbouring shop-house, like the buildings either side of any Indian high-street shop: a closed shutter
    and a coloured signboard on the ground floor, windows on the floors above, a parapet on the roof. Fronts line
    up with ours at z = 2; 8 m deep."""
    w = x1 - x0
    cx = (x0 + x1) / 2
    height = 3.4 + (floors - 1) * 3.2
    box(f"{name}_Body", (cx, height / 2, -2.0), (w, height, 8), plaster(colour), STREET)
    box(f"{name}_Parapet", (cx, height + 0.3, 1.95), (w, 0.6, 0.15), plaster(colour), STREET)
    s = place(f"{name}_Shutter", "ph", "rollershutter_door", STREET, (cx, 0.0, 2.03), 0,
              stretch=(w - 0.8, 2.7, 0.2), drop=("graffiti",))
    repaint(s, shutter_colour)
    box(f"{name}_Board", (cx, 3.2, 2.12), (w - 0.6, 0.85, 0.08), plain(f"{name}_Board", board_colour, 0.4), STREET)
    win_w = min(1.8, w / 2 - 0.6)
    for f in range(1, floors):
        y = 3.4 + (f - 1) * 3.2 + 1.7
        for wx in (cx - w / 4, cx + w / 4):
            box(f"{name}_Win_{f}_{wx:.1f}_Frame", (wx, y, 2.05), (win_w + 0.16, 1.36, 0.1), M["window_frame"], STREET)
            box(f"{name}_Win_{f}_{wx:.1f}_Glass", (wx, y, 2.101), (win_w, 1.2, 0.01), M["window"], STREET)


neighbour("Left_1", -12.5, -4.2, 2, "#c9d2b4", "#6f8a9a", "#7a1f2b")
neighbour("Left_2", -19.0, -12.55, 1, "#dcc6c0", "#8e979f", "#c9a24a")
neighbour("Right_1", 4.2, 11.5, 3, "#ead9a8", "#8e979f", "#1f5f8b")
neighbour("Right_2", 11.55, 18.5, 2, "#cfd8dc", "#5b6b78", "#0f6b4f")


def cylinder(name, base, radius, height, mat, coll, radius_top=None, sides=16):
    """An upright cylinder (or tapered pole) standing on `base` (page coordinates)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius, radius2=radius_top or radius, depth=height)
    bmesh.ops.translate(bm, verts=bm.verts, vec=B(*base) + Vector((0, 0, height / 2)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


# A street light as on Indian roads: a tall grey pole with an arm over the road and a flat LED head
concrete = plain("Concrete_Pole", "#a9a59c", roughness=0.95)
cylinder("StreetLight_Pole", (-5.4, 0.04, 4.85), 0.09, 7.5, M["steel"], STREET, radius_top=0.06)
box("StreetLight_Arm", (-5.4, 7.45, 5.6), (0.08, 0.08, 1.5), M["steel"], STREET)
box("StreetLight_Head", (-5.4, 7.4, 6.4), (0.3, 0.1, 0.6), M["dark_metal"], STREET)

# Concrete electricity poles with a crossarm, and the wires running along the street between them
for i, px in enumerate((7.2, -21.0)):
    cylinder(f"ElectricPole_{i}", (px, 0.04, 4.95), 0.14, 9.0, concrete, STREET, radius_top=0.09, sides=4)
    box(f"ElectricPole_{i}_Crossarm", (px, 8.5, 4.95), (0.1, 0.1, 1.6), M["steel"], STREET)
for j, dz in enumerate((-0.7, 0.0, 0.7)):
    wire = cylinder(f"Wire_{j}", (0, 0, 0), 0.012, 90, plain("Wire", "#1a1a1a", 0.6), STREET, sides=6)
    wire.rotation_euler = (0, math.radians(90), 0)  # lie it along the street (x)
    wire.location = B(20, 8.58, 4.95 + dz) - Vector((45, 0, 0))

# ---------------------------------------------------------------- furniture built here

# Dad's desk against the back wall: wooden top, side panels, back panel, a drawer unit with steel handles
box("Desk_Top", (0, DESK_TOP - 0.02, -3.58), (2.6, 0.04, 0.8), M["wood"], FURNITURE)
for side in (-1, 1):
    box(f"Desk_Side_{side}", (side * 1.28, FLOOR + 0.36, -3.58), (0.04, 0.72, 0.76), M["wood"], FURNITURE)
box("Desk_Back", (0, FLOOR + 0.42, -3.94), (2.52, 0.6, 0.02), M["wood"], FURNITURE)
box("Desk_Drawers", (0.95, FLOOR + 0.34, -3.56), (0.6, 0.66, 0.7), M["wood"], FURNITURE)
for y in (0.58, 0.37, 0.15):
    box(f"Desk_Handle_{y}", (0.95, FLOOR + y, -3.205), (0.16, 0.015, 0.02), M["steel"], FURNITURE)

# The side table for the printer and laminator: wooden top, steel legs, a lower shelf
box("SideTable_Top", (-2.0, DESK_TOP - 0.02, -3.68), (1.2, 0.04, 0.6), M["wood"], FURNITURE)
for sx in (-1, 1):
    for sz in (-1, 1):
        box(f"SideTable_Leg_{sx}{sz}", (-2.0 + sx * 0.56, FLOOR + 0.36, -3.68 + sz * 0.26), (0.04, 0.72, 0.04), M["powder"], FURNITURE)
box("SideTable_Shelf", (-2.0, FLOOR + 0.15, -3.68), (1.12, 0.02, 0.52), M["powder"], FURNITURE)
for i in range(3):
    box(f"SideTable_Ream_{i}", (-2.3, FLOOR + 0.185 + i * 0.052, -3.68), (0.3, 0.05, 0.21), M["paper"], FURNITURE)

# The glass customer counter at the front right: wooden plinth and top, steel corner posts, glass front, ends, shelf
CX, CZ = 2.4, -0.2
box("Counter_Plinth", (CX, FLOOR + 0.05, CZ), (2.4, 0.1, 0.6), M["wood"], FURNITURE)
box("Counter_Top", (CX, COUNTER_TOP - 0.02, CZ), (2.44, 0.04, 0.64), M["wood"], FURNITURE)
for sx in (-1, 1):
    for sz in (-1, 1):
        box(f"Counter_Post_{sx}{sz}", (CX + sx * 1.185, FLOOR + 0.53, CZ + sz * 0.285), (0.03, 0.86, 0.03), M["steel"], FURNITURE)
box("Counter_Glass_Front", (CX, FLOOR + 0.53, CZ + 0.29), (2.34, 0.86, 0.008), M["glass"], FURNITURE)
box("Counter_Glass_Left", (CX - 1.19, FLOOR + 0.53, CZ), (0.008, 0.86, 0.54), M["glass"], FURNITURE)
box("Counter_Glass_Right", (CX + 1.19, FLOOR + 0.53, CZ), (0.008, 0.86, 0.54), M["glass"], FURNITURE)
box("Counter_Glass_Shelf", (CX, FLOOR + 0.52, CZ), (2.34, 0.01, 0.54), M["glass"], FURNITURE)

# The framed services list on the back wall above the desk (the page paints the list onto the face)
box("ServicesBoard_Frame", (0, 2.15, -3.98), (1.62, 1.1, 0.04), M["gold"], FURNITURE)
box("ServicesBoard_Face", (0, 2.15, -3.957), (1.5, 1.0, 0.005), M["services"], FURNITURE)

# ---------------------------------------------------------------- downloaded models

# On and around the desk
place("Monitor_Left", "sf", "monitor", EQUIPMENT, (-0.42, DESK_TOP, -3.72), 0.55, "width", turn=7)
place("Monitor_Right", "sf", "monitor", EQUIPMENT, (0.3, DESK_TOP, -3.72), 0.55, "width", turn=-7)
place("Keyboard", "sf", "keyboard_mouse", EQUIPMENT, (-0.05, DESK_TOP, -3.32), 0.45, "longest")
place("Fingerprint_Scanner", "sf", "fingerprint_scanner", EQUIPMENT, (0.75, DESK_TOP, -3.32), 0.165, "longest")
place("Tablet", "sf", "tablet", EQUIPMENT, (1.0, DESK_TOP, -3.6), 0.25, "longest", tilt=-90, turn=15)
place("Desk_Lamp", "ph", "desk_lamp_arm_01", FURNITURE, (-1.05, DESK_TOP, -3.8), 0.6)
place("Stationery", "ph", "stationery_supplies", FURNITURE, (-0.8, DESK_TOP, -3.45), 0.3, "longest")
place("Stapler", "ph", "vintage_stapler", FURNITURE, (0.5, DESK_TOP, -3.5), 0.2, "longest", turn=20)
place("Office_Chair", "sf", "office_chair", FURNITURE, (0, FLOOR, -2.6), 1.0, turn=180)

# The xerox corner and the side table
place("Photocopier", "sf", "photocopier", EQUIPMENT, (-3.35, FLOOR, -3.45), 1.2)
place("Printer", "sf", "printer", EQUIPMENT, (-2.3, DESK_TOP, -3.68), 0.34)
place("Laminator", "sf", "laminator", EQUIPMENT, (-1.65, DESK_TOP, -3.68), 0.5, "longest")

# On the counter: the card machine and the laptop; a clipboard
place("Card_Machine", "sf", "card_machine", EQUIPMENT, (2.0, COUNTER_TOP, -0.2), 0.2, "longest", turn=180)
place("Laptop", "sf", "laptop", EQUIPMENT, (2.85, COUNTER_TOP, -0.25), 0.33, "longest", turn=180)
place("Clipboard", "ph", "clipboard", FURNITURE, (1.5, COUNTER_TOP, -0.25), 0.33, "longest", turn=10)

# The rack on the right wall, boxes beside it, the customers' plastic chair, a plant by the door
place("Rack", "ph", "steel_frame_shelves_01", FURNITURE, (3.78, FLOOR, -3.1), 2.0, turn=90)
place("Carton_1", "ph", "cardboard_box_01", FURNITURE, (3.55, FLOOR, -1.85), 0.4, turn=8)
place("Carton_2", "ph", "cardboard_box_01", FURNITURE, (3.55, FLOOR + 0.34, -1.85), 0.36, turn=-12)
place("Customer_Chair", "ph", "plastic_monobloc_chair_01", FURNITURE, (0.9, FLOOR, 0.9), 0.88, turn=200)
place("Plant", "ph", "potted_plant_02", FURNITURE, (-3.45, FLOOR, 1.45), 0.85)

# On the walls and ceiling: clock, ceiling fan, two tube lights, CCTV camera
place("Clock", "ph", "wall_clock", FURNITURE, (2.3, 2.19, -3.98), 0.32, "longest")
place("Fan", "ph", "ceiling_fan", FURNITURE, (0, 3.2 - 0.52, -1.4), 1.3, "longest")
for i, x in enumerate((-1.6, 1.6)):
    # the file holds seven different fittings side by side: keep the plain one (a)
    place(f"Tube_Light_{i}", "ph", "mounted_fluorescent_lights", FURNITURE, (x, 3.2 - 0.04, -1.8), 0.9, "longest",
          drop=tuple(f"lights_{v}" for v in "bcdefg"))
place("CCTV", "ph", "security_camera_01", FURNITURE, (-3.8, 2.8, 1.6), 0.35, "longest", turn=135)

# Outside: the AC's outdoor unit on the first-floor front, between the windows (the file also holds a rusted one)
place("AC_Outdoor", "ph", "exterior_aircon_unit", STREET, (0, 5.0, 2.2), 0.85, "width", drop=("rusted",))

# ---------------------------------------------------------------- light

# The sky: the sunrise photo lights everything. Its sun is turned to come from the front left, low, the way
# the page's sun does: find the brightest pixel (the sun), work out where it points, and turn the sky to match.
world = bpy.data.worlds.new("Sunrise")
scene.world = world
if hasattr(world, "use_nodes"):
    try:
        world.use_nodes = True
    except (AttributeError, TypeError):
        pass
wn = world.node_tree.nodes
wl = world.node_tree.links
wn.clear()
env = wn.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(os.path.join(SRC, "polyhaven", "hdri", "signal_hill_sunrise.hdr"))
coords = wn.new("ShaderNodeTexCoord")
mapping = wn.new("ShaderNodeMapping")
bg = wn.new("ShaderNodeBackground")
out = wn.new("ShaderNodeOutputWorld")
wl.new(coords.outputs["Generated"], mapping.inputs["Vector"])
wl.new(mapping.outputs["Vector"], env.inputs["Vector"])
wl.new(env.outputs["Color"], bg.inputs["Color"])
# The photo was taken in Cape Town: its mountains must not show. Light still comes from the photo, but what the
# camera sees behind everything is a plain dawn sky: peach at the horizon fading to pale blue overhead.
sky_bg = wn.new("ShaderNodeBackground")
height = wn.new("ShaderNodeSeparateXYZ")
ramp = wn.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.0
ramp.color_ramp.elements[0].color = lin("#f2c9a1")
ramp.color_ramp.elements[1].position = 0.45
ramp.color_ramp.elements[1].color = lin("#a9c3df")
wl.new(coords.outputs["Generated"], height.inputs["Vector"])
wl.new(height.outputs["Z"], ramp.inputs["Fac"])
wl.new(ramp.outputs["Color"], sky_bg.inputs["Color"])
light_path = wn.new("ShaderNodeLightPath")
mix = wn.new("ShaderNodeMixShader")
wl.new(light_path.outputs["Is Camera Ray"], mix.inputs["Fac"])
wl.new(bg.outputs["Background"], mix.inputs[1])
wl.new(sky_bg.outputs["Background"], mix.inputs[2])
wl.new(mix.outputs["Shader"], out.inputs["Surface"])

img = env.image
w, h = img.size
px = np.empty(w * h * 4, np.float32)
img.pixels.foreach_get(px)  # RGBA floats, row by row from the bottom
lum = (px[0::4] * 0.2126 + px[1::4] * 0.7152 + px[2::4] * 0.0722).reshape(h, w)
row, col = np.unravel_index(np.argmax(lum), lum.shape)  # the brightest pixel is the photo's sun
sun_azimuth = (0.5 - (col + 0.5) / w) * 2 * math.pi  # Blender's equirectangular mapping, turned back into a direction
sun_elevation = ((row + 0.5) / h - 0.5) * math.pi
# The photo's sun is only just above the horizon and would rake the shop front with orange light. Turn the photo so
# that sun sits behind the buildings, where they block it: the photo then only gives soft sky light.
wanted = B(-12, 9, 14)  # where the page's sun is: front left, about 26° up
wanted_azimuth = math.atan2(wanted.y, wanted.x)
mapping.inputs["Rotation"].default_value[2] = sun_azimuth - wanted_azimuth + math.pi
print(f"SKY photo's sun at {math.degrees(sun_elevation):.1f}° up, turned to the back")

# How much light the sky (without its sun) puts on the ground: add up the upper half, each pixel weighted by the
# patch of sky it covers and how steeply it shines down. The sun lamp is made 5 times that, like a clear morning.
elev = ((np.arange(h) + 0.5) / h - 0.5) * math.pi
sky = np.where(lum > np.median(lum) * 50, np.median(lum), lum)  # the photo's sun pixels left out
weights = np.where(elev > 0, np.sin(elev) * np.cos(elev), 0.0) * (math.pi / h) * (2 * math.pi / w)
sky_on_ground = float((sky * weights[:, None]).sum())
sun = bpy.data.lights.new("Sun", "SUN")
sun.energy = 5 * sky_on_ground
sun.angle = math.radians(1.2)  # soft-edged shadows, like the real sun
sun.color = (1.0, 0.89, 0.76)  # warm morning light
sun_ob = bpy.data.objects.new("Sun", sun)
sun_ob.rotation_euler = (-wanted).to_track_quat("-Z", "Y").to_euler()  # shines from `wanted` towards the shop
LIGHTS.objects.link(sun_ob)
print(f"SUN strength {sun.energy:.2f} (sky gives {sky_on_ground:.2f} on the ground)")


def area_light(name, at, size, watts, colour, coll):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = watts
    data.color = colour
    ob = bpy.data.objects.new(name, data)
    ob.location = B(*at)  # area lights shine down (−z) by default: right for ceiling lights
    coll.objects.link(ob)
    return ob


# The tube lights' light, just under each fitting (cool white)
for i, x in enumerate((-1.6, 1.6)):
    area_light(f"Tube_Light_{i}_Glow", (x, 3.1, -1.8), (0.9, 0.15), 70, (0.93, 0.96, 1.0), LIGHTS)

# The desk lamp's warm pool of light on the keyboard
lamp = bpy.data.lights.new("Desk_Lamp_Light", "SPOT")
lamp.energy = 12
lamp.color = (1.0, 0.82, 0.6)
lamp.spot_size = math.radians(75)
lamp.spot_blend = 0.6
lamp_ob = bpy.data.objects.new("Desk_Lamp_Light", lamp)
lamp_ob.location = B(-0.95, 1.33, -3.5)
lamp_ob.rotation_euler = (B(-0.3, DESK_TOP, -3.3) - lamp_ob.location).to_track_quat("-Z", "Y").to_euler()
LIGHTS.objects.link(lamp_ob)

# ---------------------------------------------------------------- preview cameras (the film's stops)

STOPS = {  # name: (camera, look at), copied from components/story/storyPath.ts
    "0_street": ((0, 2.6, 13.5), (0, 3.2, 2)),
    "1_desk": ((1.3, 1.95, -0.6), (0, 1.05, -3.4)),
    "2_xerox": ((-1.1, 1.75, -1.4), (-2.8, 0.9, -3.6)),
    "3_scanner": ((1.5, 1.4, -2.5), (0.85, 0.85, -3.3)),
    "4_counter": ((1.2, 1.6, -1.6), (2.05, 1.05, -0.2)),
    "8_finale": ((7, 6, 22), (0, 1.5, 3)),
}
cams = {}
for name, (pos, look) in STOPS.items():
    cam = bpy.data.cameras.new(name)
    cam.sensor_fit = "VERTICAL"
    cam.angle_y = math.radians(45)  # the page's camera: 45° from top to bottom of the screen
    cam.clip_start = 0.05
    ob = bpy.data.objects.new(f"Cam_{name}", cam)
    ob.location = B(*pos)
    ob.rotation_euler = (B(*look) - ob.location).to_track_quat("-Z", "Y").to_euler()
    CAMERAS.objects.link(ob)
    cams[name] = ob

# ---------------------------------------------------------------- save, then preview

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "shop.blend"))
print("SAVED", os.path.join(OUT, "shop.blend"))

if PREVIEW:
    # Quick pictures with EEVEE (Blender's fast renderer) so the layout can be checked; the real light comes from
    # Cycles in step R3. If EEVEE can't start (no graphics context), fall back to a few Cycles samples.
    r = scene.render
    r.resolution_x, r.resolution_y = 960, 540
    r.image_settings.file_format = "PNG"
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    eevee = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
    previews = os.path.join(OUT, "previews")
    os.makedirs(previews, exist_ok=True)
    shutters = [o for o in bpy.data.objects if o.name.startswith("Shutter_L") or o.name.startswith("Shutter_R")]
    for name, cam in cams.items():
        scene.camera = cam
        inside = not name.startswith(("0_", "8_"))
        for s in shutters:  # inside, the shutters are rolled up (hidden for these pictures)
            for o in [s, *s.children_recursive]:
                o.hide_render = inside
        r.filepath = os.path.join(previews, f"{name}.png")
        try:
            r.engine = eevee
            if hasattr(scene.eevee, "taa_render_samples"):
                scene.eevee.taa_render_samples = 32
            if hasattr(scene.eevee, "use_raytracing"):
                scene.eevee.use_raytracing = True
            bpy.ops.render.render(write_still=True)
        except RuntimeError as err:
            print("EEVEE failed, using Cycles:", err)
            r.engine = "CYCLES"
            scene.cycles.samples = 24
            scene.cycles.use_denoising = True
            bpy.ops.render.render(write_still=True)
        print("PREVIEW", r.filepath)
