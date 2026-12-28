"""
Rigs dad's Tripo model for the film: assets/3d/source/dad/retopology/*.fbx (made in Tripo from his front photo,
retopologised to 25,000 quads), with its textures in the .fbm folder next to it.

    node scripts/blender/run.mjs rig_dad.py
    npm run story:dad -- --model assets/3d/source/dad/dad_rigged.glb

Tripo's own rig made him bend like jelly (its skin weights were guesses), so this builds a fresh one:
  - finds his joints from the mesh itself: he stands facing the camera with his arms out at 45 degrees;
  - a skeleton with Mixamo's bone names, fingers included, which is what prepare_dad.py turns;
  - weights from Blender's bone heat, worked out on a closed copy of the mesh (a voxel remesh, which heat needs) and
    copied back, then smoothed, so shoulders, elbows, wrists and knees fold instead of stretching;
  - the pose prepare_dad.py starts from: standing with his arms down ("Stand_Idle", frame 0);
  - writes assets/3d/source/dad/dad_rigged.glb (kept out of git with the rest of assets/3d/source/) and pictures in
    assets/3d/build/dad_rig/ to check: standing, arms down, and a test pose bending every joint.
"""
import bpy
import glob
import math
import os
import sys

import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
SRC = os.path.join(ROOT, "assets", "3d", "source", "dad", "retopology")
OUT_GLB = os.path.join(ROOT, "assets", "3d", "source", "dad", "dad_rigged.glb")
PICS = os.path.join(ROOT, "assets", "3d", "build", "dad_rig")
HEIGHT = 1.72  # metres, as prepare_dad.py scales him anyway
FPS = 24

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS

# ---------------------------------------------------------------- the mesh

fbx = glob.glob(os.path.join(SRC, "*.fbx"))[0]
before = set(bpy.data.objects)
if hasattr(bpy.ops.wm, "fbx_import"):
    bpy.ops.wm.fbx_import(filepath=fbx)
else:
    bpy.ops.import_scene.fbx(filepath=fbx)
new = [o for o in bpy.data.objects if o not in before]
for o in [o for o in new if o.type != "MESH"]:
    bpy.data.objects.remove(o, do_unlink=True)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in meshes:
    o.parent = None
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = "Dad_Body"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print(f"MESH {len(body.data.vertices)} vertices, {len(body.data.polygons)} faces, materials {[m.name for m in body.data.materials]}")


def verts():
    co = np.empty(len(body.data.vertices) * 3, np.float64)
    body.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def apply_matrix(m):
    body.data.transform(m)
    body.data.update()


# Up is whichever axis is longest (he's taller than he is wide)
V = verts()
size = V.max(0) - V.min(0)
up = int(np.argmax(size))
if up == 1:
    apply_matrix(Matrix.Rotation(math.radians(90), 4, "X"))
elif up == 0:
    apply_matrix(Matrix.Rotation(math.radians(90), 4, "Y"))
V = verts()
if np.mean(V[:, 2]) - V[:, 2].min() > (V[:, 2].max() - V[:, 2].min()) * 0.62:  # upside down: more mass low than high
    apply_matrix(Matrix.Rotation(math.pi, 4, "X"))
V = verts()
k = HEIGHT / (V[:, 2].max() - V[:, 2].min())
apply_matrix(Matrix.Scale(k, 4))
V = verts()
apply_matrix(Matrix.Translation(Vector((-(V[:, 0].min() + V[:, 0].max()) / 2, -(V[:, 1].min() + V[:, 1].max()) / 2, -V[:, 2].min()))))
V = verts()
H = HEIGHT


def zslice(z0, z1, cond=None):
    m = (V[:, 2] >= z0 * H) & (V[:, 2] <= z1 * H)
    if cond is not None:
        m &= cond
    return V[m]


# Which way he faces: shoes reach forward of the shins. prepare_dad.py wants him facing -y, his left at +x.
# (If he is wide side-on, turn him a quarter first.)
legs = zslice(0.15, 0.25)
if np.ptp(legs[:, 1]) > np.ptp(legs[:, 0]) * 1.3:
    apply_matrix(Matrix.Rotation(math.radians(90), 4, "Z"))
    V = verts()
feet, shins = zslice(0.0, 0.035), zslice(0.12, 0.22)
if feet[:, 1].mean() > shins[:, 1].mean():
    apply_matrix(Matrix.Rotation(math.pi, 4, "Z"))
    V = verts()
print(f"ORIENTED: size {tuple(round(float(s), 3) for s in V.max(0) - V.min(0))}")

# ---------------------------------------------------------------- his joints, found from the mesh


def centre(pts, back=0.5):
    """Middle of a cross-section: centred left-right; `back` is how far towards his back (0 front, 1 back)."""
    return Vector((float((pts[:, 0].min() + pts[:, 0].max()) / 2), float(pts[:, 1].min() + back * np.ptp(pts[:, 1])),
                   float(pts[:, 2].mean())))


J = {}  # joint positions (bone heads), by Mixamo name without "mixamorig:"

# Torso width at the chest, without the arms (which are well out at 45 degrees)
chest = zslice(0.68, 0.72, np.abs(V[:, 0]) < 0.28 * H / 1.72)
half_width = float(np.abs(chest[:, 0]).max())


def torso(z, back=0.55):
    pts = zslice(z - 0.012, z + 0.012, np.abs(V[:, 0]) < half_width * 0.85)
    c = centre(pts, back)
    c.z = z * H
    return c


J["Hips"] = torso(0.555)
J["Spine"] = torso(0.615)
J["Spine1"] = torso(0.68)
J["Spine2"] = torso(0.75)
J["Neck"] = torso(0.83, 0.5)
J["Head"] = torso(0.885, 0.5)
J["HeadTop_End"] = Vector((J["Head"].x, J["Head"].y, H))

for side, sgn in (("Left", 1), ("Right", -1)):
    leg = V[:, 0] * sgn > 0.01
    thigh = centre(zslice(0.40, 0.44, leg))
    knee = centre(zslice(0.275, 0.295, leg))
    ankle = centre(zslice(0.04, 0.06, leg))
    J[f"{side}UpLeg"] = Vector((thigh.x, J["Hips"].y, 0.51 * H))
    J[f"{side}Leg"] = Vector((knee.x, knee.y - 0.008, 0.285 * H))  # a hair forward: knees bend the right way
    J[f"{side}Foot"] = Vector((ankle.x, ankle.y + 0.01, 0.045 * H))
    sole = zslice(0.0, 0.03, leg)
    tip = sole[np.argmin(sole[:, 1])]
    heel_y = float(sole[:, 1].max())
    J[f"{side}ToeBase"] = Vector((float(sole[:, 0].mean()), heel_y + 0.72 * (float(tip[1]) - heel_y), 0.018 * H))
    J[f"{side}Toe_End"] = Vector((float(sole[:, 0].mean()), float(tip[1]), 0.018 * H))

    # The arm: everything well outside the chest between hip and shoulder height, on this side
    arm_pts = V[(V[:, 0] * sgn > half_width + 0.03) & (V[:, 2] > 0.35 * H) & (V[:, 2] < 0.86 * H)]
    mean = arm_pts.mean(0)
    _, _, vt = np.linalg.svd(arm_pts - mean, full_matrices=False)
    axis = vt[0] if vt[0][2] < 0 else -vt[0]  # pointing down the arm, to the fingers
    # The shoulder joint: where that line reaches shoulder height, kept inside the shoulder
    z_sh = 0.815 * H
    t = (z_sh - mean[2]) / axis[2]
    sh = mean + axis * t
    sh_x = float(np.clip(abs(sh[0]), half_width * 0.62, half_width * 0.92)) * sgn
    shoulder = Vector((sh_x, float(J["Spine2"].y - 0.01), z_sh))
    rel = arm_pts - np.array(shoulder)
    along = rel @ axis
    L = float(along.max())  # shoulder to fingertip

    def ring(t0, t1):
        sel = rel[(along >= t0 * L) & (along <= t1 * L)]
        return sel

    def ring_centre(t0, t1):
        sel = ring(t0, t1)
        return Vector(sel.mean(0)) + shoulder

    # The wrist: the narrowest cross-section between the sleeve's cuff and the hand
    # (searched only where a wrist can be: the upper arm plus forearm are about 3/4 of shoulder-to-fingertip)
    best, wrist_t = 1e9, 0.78
    for tt in np.arange(0.73, 0.83, 0.01):
        sel = ring(tt - 0.006, tt + 0.006)
        if len(sel) < 8:
            continue
        c = sel.mean(0)
        r = float(np.linalg.norm((sel - c) - np.outer((sel - c) @ axis, axis), axis=1).mean())
        if r < best:
            best, wrist_t = r, float(tt)
    wrist = ring_centre(wrist_t - 0.01, wrist_t + 0.01)
    elbow = ring_centre(wrist_t * 0.56 - 0.015, wrist_t * 0.56 + 0.015) + Vector((0, 0.012, 0))  # a hair back
    J[f"{side}Shoulder"] = Vector((sgn * 0.035 * H / 1.72, J["Spine2"].y - 0.005, 0.80 * H))
    J[f"{side}Arm"] = shoulder
    J[f"{side}ForeArm"] = elbow
    J[f"{side}Hand"] = wrist

    # The hand: flat, so its thinnest direction is the palm's normal, its longest runs to the fingertips
    hand = arm_pts[along > wrist_t * L]
    _, _, hv = np.linalg.svd(hand - hand.mean(0), full_matrices=False)
    h_along = Vector(hv[0] if np.dot(hv[0], axis) > 0 else -hv[0])
    across = Vector(hv[1])
    if across.y > 0:  # towards the thumb, which points forwards (-y) with the palms facing in
        across = -across
    rel_h = hand - np.array(wrist)
    h_len = float((rel_h @ np.array(h_along)).max())
    h_half = float(np.abs(rel_h @ np.array(across)).max()) * 0.8
    knuckle = wrist + h_along * (0.45 * h_len)
    for finger, off, scale in (("Index", 0.62, 0.95), ("Middle", 0.2, 1.0), ("Ring", -0.22, 0.95), ("Pinky", -0.62, 0.8)):
        base = knuckle + across * (off * h_half)
        length = 0.55 * h_len * scale
        for j, f in ((1, 0.0), (2, 0.4), (3, 0.68), (4, 0.88)):
            J[f"{side}Hand{finger}{j}"] = base + h_along * (f * length)
        J[f"{side}Hand{finger}_tip"] = base + h_along * length
    thumb_dir = (h_along * 0.55 + across * 0.8).normalized()
    t0 = wrist + h_along * (0.12 * h_len) + across * (0.45 * h_half)
    for j, d in ((1, 0.0), (2, 0.045), (3, 0.08), (4, 0.11)):
        J[f"{side}HandThumb{j}"] = t0 + thumb_dir * d * H / 1.72
    J[f"{side}HandThumb_tip"] = t0 + thumb_dir * 0.13 * H / 1.72
    print(f"ARM {side}: shoulder {tuple(round(v, 3) for v in shoulder)} elbow {tuple(round(v, 3) for v in elbow)} "
          f"wrist {tuple(round(v, 3) for v in wrist)} (at {wrist_t:.2f} of {L:.3f} m) hand {h_len:.3f} m")

# ---------------------------------------------------------------- the skeleton (Mixamo names)

PARENT = {"Spine": "Hips", "Spine1": "Spine", "Spine2": "Spine1", "Neck": "Spine2", "Head": "Neck", "HeadTop_End": "Head"}
for side in ("Left", "Right"):
    PARENT.update({f"{side}UpLeg": "Hips", f"{side}Leg": f"{side}UpLeg", f"{side}Foot": f"{side}Leg",
                   f"{side}ToeBase": f"{side}Foot", f"{side}Toe_End": f"{side}ToeBase",
                   f"{side}Shoulder": "Spine2", f"{side}Arm": f"{side}Shoulder", f"{side}ForeArm": f"{side}Arm",
                   f"{side}Hand": f"{side}ForeArm"})
    for finger in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        for j in (1, 2, 3, 4):
            PARENT[f"{side}Hand{finger}{j}"] = f"{side}Hand" if j == 1 else f"{side}Hand{finger}{j - 1}"
CHILD = {"Hips": "Spine", "Spine": "Spine1", "Spine1": "Spine2", "Spine2": "Neck", "Neck": "Head", "Head": "HeadTop_End"}
for side in ("Left", "Right"):
    CHILD.update({f"{side}UpLeg": f"{side}Leg", f"{side}Leg": f"{side}Foot", f"{side}Foot": f"{side}ToeBase",
                  f"{side}ToeBase": f"{side}Toe_End", f"{side}Shoulder": f"{side}Arm", f"{side}Arm": f"{side}ForeArm",
                  f"{side}ForeArm": f"{side}Hand", f"{side}Hand": f"{side}HandMiddle1"})
    for finger in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        for j in (1, 2, 3):
            CHILD[f"{side}Hand{finger}{j}"] = f"{side}Hand{finger}{j + 1}"

arm_data = bpy.data.armatures.new("Dad_Rig")
arm = bpy.data.objects.new("Dad_Rig", arm_data)
scene.collection.objects.link(arm)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
eb = {}
for name in PARENT.keys() | {"Hips"}:
    b = arm_data.edit_bones.new(f"mixamorig:{name}")
    b.head = J[name]
    eb[name] = b
for name, b in eb.items():
    if name in CHILD:
        b.tail = J[CHILD[name]]
    elif name.endswith("4") and "Hand" in name:
        b.tail = J[name[:-1] + "_tip"]
    elif name == "HeadTop_End":
        b.tail = b.head + Vector((0, 0, 0.05))
    elif name.endswith("Toe_End"):
        b.tail = b.head + Vector((0, -0.03, 0))
    if (b.tail - b.head).length < 1e-3:
        b.tail = b.head + Vector((0, 0, 0.02))
for name, b in eb.items():
    if name in PARENT:
        b.parent = eb[PARENT[name]]
        b.use_connect = False
# Rolls: let Blender point every bone's Z the same way (only matters to tools; prepare_dad.py turns about room axes)
for b in arm_data.edit_bones:
    b.select = True
bpy.ops.armature.calculate_roll(type="GLOBAL_NEG_Y")
bpy.ops.object.mode_set(mode="OBJECT")
print(f"RIG {len(arm_data.bones)} bones")

# ---------------------------------------------------------------- weights

# Bone heat on a closed copy: Tripo's surface has holes and overlaps that make heat give up
proxy = body.copy()
proxy.data = body.data.copy()
proxy.name = "Dad_Proxy"
scene.collection.objects.link(proxy)
rm = proxy.modifiers.new("Remesh", "REMESH")
rm.mode = "VOXEL"
rm.voxel_size = 0.008
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = proxy
proxy.select_set(True)
bpy.ops.object.modifier_apply(modifier=rm.name)
print(f"PROXY {len(proxy.data.vertices)} vertices")
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type="ARMATURE_AUTO")

# Copy the proxy's weights onto the real surface: each vertex takes them from the nearest point of the proxy
bone_names = [b.name for b in arm_data.bones]
P = np.empty(len(proxy.data.vertices) * 3)
proxy.data.vertices.foreach_get("co", P)
P = P.reshape(-1, 3)
PW = np.zeros((len(P), len(bone_names)), np.float32)
gidx = {g.index: bone_names.index(g.name) for g in proxy.vertex_groups if g.name in bone_names}
for v in proxy.data.vertices:
    for g in v.groups:
        if g.group in gidx:
            PW[v.index, gidx[g.group]] = g.weight
heat_ok = (PW.sum(1) > 1e-3).mean()
print(f"HEAT weighted {heat_ok * 100:.1f}% of the proxy")

from mathutils.kdtree import KDTree  # noqa: E402

tree = KDTree(len(P))
for i, p in enumerate(P):
    tree.insert(p, i)
tree.balance()
V = verts()
W = np.zeros((len(V), len(bone_names)), np.float32)
for i, p in enumerate(V):
    found = tree.find_n(p, 4)
    wsum = 0.0
    for _, j, d in found:
        w = 1.0 / (d + 1e-4)
        W[i] += PW[j] * w
        wsum += w
    W[i] /= wsum

# Anything heat missed: weights by distance to the bones (the nearest two or three)
heads = np.array([arm.matrix_world @ b.head_local for b in arm_data.bones])
tails = np.array([arm.matrix_world @ b.tail_local for b in arm_data.bones])
missing = np.where(W.sum(1) < 0.05)[0]
skip = [i for i, n in enumerate(bone_names) if n.endswith("_End") or n.endswith("4")]
for i in missing:
    p = V[i]
    ab = tails - heads
    t = np.clip(((p - heads) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    d = np.linalg.norm(heads + ab * t[:, None] - p, axis=1)
    d[skip] = 1e9
    w = 1.0 / np.maximum(d, 1e-3) ** 4
    top = np.argsort(-w)[:3]
    W[i, top] = w[top]
print(f"FILLED {len(missing)} vertices by distance")

# Smooth across the surface, so joints fold softly
edges = np.empty(len(body.data.edges) * 2, np.int64)
body.data.edges.foreach_get("vertices", edges)
edges = edges.reshape(-1, 2)
deg = np.bincount(edges.ravel(), minlength=len(V)).astype(np.float32)
deg[deg == 0] = 1
for _ in range(6):
    acc = np.zeros_like(W)
    np.add.at(acc, edges[:, 0], W[edges[:, 1]])
    np.add.at(acc, edges[:, 1], W[edges[:, 0]])
    W = 0.5 * W + 0.5 * acc / deg[:, None]
# Four bones at most per vertex (what game engines and the page's glTF expect), summing to one
order = np.argsort(-W, axis=1)
W[np.arange(len(W))[:, None], order[:, 4:]] = 0
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)

for g in list(body.vertex_groups):
    body.vertex_groups.remove(g)
groups = [body.vertex_groups.new(name=n) for n in bone_names]
for bi, g in enumerate(groups):
    idx = np.nonzero(W[:, bi] > 1e-4)[0]
    for i in idx:
        g.add([int(i)], float(W[i, bi]), "REPLACE")
bpy.data.objects.remove(proxy, do_unlink=True)
body.parent = arm
mod = body.modifiers.new("Armature", "ARMATURE")
mod.object = arm
print("WEIGHTS done")

# ---------------------------------------------------------------- material (rebuilt from the .fbm textures)

fbm = glob.glob(os.path.join(SRC, "*.fbm"))[0]


def tex(word):
    hit = [f for f in os.listdir(fbm) if word.lower() in f.lower()]
    return os.path.join(fbm, hit[0]) if hit else None


mat = bpy.data.materials.new("Dad")
mat.use_nodes = True
nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")


def image_node(path, colour, x, y):
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(path)
    n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    n.location = (x, y)
    return n


base = image_node(tex("BaseColor"), True, -600, 300)
nt.links.new(base.outputs["Color"], bsdf.inputs["Base Color"])
if tex("rough"):
    r = image_node(tex("rough"), False, -600, 0)
    nt.links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
if tex("metal"):
    m = image_node(tex("metal"), False, -600, -250)
    nt.links.new(m.outputs["Color"], bsdf.inputs["Metallic"])
if tex("Normal"):
    n = image_node(tex("Normal"), False, -900, -500)
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.location = (-400, -500)
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
body.data.materials.clear()
body.data.materials.append(mat)
for img in bpy.data.images:
    if img.filepath:
        img.pack()

# ---------------------------------------------------------------- the starting pose: arms down

bones = {pb.name.split(":")[-1]: pb for pb in arm.pose.bones}
for pb in arm.pose.bones:
    pb.rotation_mode = "QUATERNION"


def lower_arm(side, sgn, out_deg=7):
    pb = bones[f"{side}Arm"]
    d = (pb.tail - pb.head).normalized()  # armature space = world here
    want = Vector((sgn * math.sin(math.radians(out_deg)), 0.0, -math.cos(math.radians(out_deg))))
    q = d.rotation_difference(want)
    joint = pb.matrix.to_translation()
    pb.matrix = Matrix.Translation(joint) @ q.to_matrix().to_4x4() @ Matrix.Translation(-joint) @ pb.matrix
    bpy.context.view_layer.update()


def pose_rest():
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()


pose_rest()
lower_arm("Left", 1)
lower_arm("Right", -1)
idle = bpy.data.actions.new("Stand_Idle")
arm.animation_data_create()
arm.animation_data.action = idle
for frame in (0, 48):
    for pb in arm.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)
idle.use_fake_user = True
standing = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}

# ---------------------------------------------------------------- pictures to check

os.makedirs(PICS, exist_ok=True)
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
scene.render.resolution_x, scene.render.resolution_y = 700, 900
scene.world = bpy.data.worlds.new("Grey")
scene.world.color = (0.3, 0.3, 0.32)
for rot, energy in (((50, 0, -30), 3.5), ((60, 0, 150), 1.5)):
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = energy
    sun.rotation_euler = [math.radians(a) for a in rot]
    scene.collection.objects.link(sun)
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
scene.camera = cam


def shot(name, at, look, lens=50, res=(700, 900)):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam.location = at
    cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.filepath = os.path.join(PICS, f"{name}.png")
    bpy.ops.render.render(write_still=True)


def turn(name, axis, deg):
    pb = bones[name]
    joint = pb.matrix.to_translation()
    pb.matrix = Matrix.Translation(joint) @ Matrix.Rotation(math.radians(deg), 4, Vector(axis)) @ Matrix.Translation(-joint) @ pb.matrix
    bpy.context.view_layer.update()


arm.animation_data.action = None
pose_rest()
shot("a_pose_front", (0, -4.2, 0.95), (0, 0, 0.88))
for pb in arm.pose.bones:
    pb.matrix_basis = standing[pb.name]
bpy.context.view_layer.update()
shot("standing_front", (0, -4.2, 0.95), (0, 0, 0.88))
shot("standing_side", (4.2, 0, 0.95), (0, 0, 0.88))
shot("face", (0.15, -0.75, J["Head"].z + 0.09), (0, J["Head"].y, J["Head"].z + 0.07), 70, (700, 700))

# A test that bends every joint: arms forward, elbows bent, fists, knees up, head turned
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
for side, left in (("Left", 1), ("Right", -1)):
    turn(f"{side}Arm", X, -60)
    turn(f"{side}ForeArm", X, -80)
    for finger in ("Index", "Middle", "Ring", "Pinky"):
        for j, bend in ((1, 45), (2, 60), (3, 40)):
            turn(f"{side}Hand{finger}{j}", X, bend)
turn("LeftUpLeg", X, -70)
turn("LeftLeg", X, 80)
turn("Neck", Z, 25)
turn("Spine1", X, 10)
shot("bend_front", (1.6, -3.4, 1.0), (0, 0, 0.9))
shot("bend_side", (3.8, -0.5, 1.0), (0, 0, 0.9))
fist = arm.matrix_world @ bones["RightHand"].tail
shot("bend_hands", fist + Vector((0.25, -0.7, 0.1)), fist, 50, (900, 700))

# ---------------------------------------------------------------- export

for pb in arm.pose.bones:
    pb.matrix_basis = Matrix()
arm.animation_data.action = idle
scene.frame_set(0)
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB", use_selection=True, export_skins=True,
                          export_animations=True, export_animation_mode="ACTIONS", export_yup=True)
print(f"EXPORTED {OUT_GLB}: {os.path.getsize(OUT_GLB) / 1e6:.1f} MB")
