"""
Prepares the sample dad for the page (docs/3d-story-plan.md, step 5).

    npm run story:dad                      (after npm run story:assets)

Reads assets/3d/source/sketchfab/dad_sample (a realistic rigged man in a kurta, by ar.jethin on Sketchfab) and
.../headphones (Sony MDR-7506), and writes public/story/dad.glb, with pictures in assets/3d/build/dad/ to check.

What it does:
  - scales him to a real 1.72 m, feet on the floor, and puts everything under one object named "Dad";
  - puts the headphones on his head, fixed to the head bone so they move with it;
  - makes the animation "Sit_Typing": sitting on the chair, leaning a little towards the screens, hands on the
    keyboard, fingers tapping, head moving between the two monitors; a 2-second loop. The clip that came with
    the model (standing, breathing) is kept as "Stand_Idle" for later (walking out to the car).
  - shrinks the textures and exports one Draco-compressed .glb.

The pose is built by turning bones about the room's axes (his left is +x, he faces -y, up is +z), which is easier
to reason about than each bone's own axes. The same steps work on any model with this (Mixamo) skeleton, so the
real dad (step 10) can go through this script too.
"""
import bpy
import json
import math
import os
import random
import re
import sys

import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
# --model <file.glb>: a different man (the real dad, docs/3d-story-real-dad.md); otherwise the sample
MODEL = ARGS[ARGS.index("--model") + 1] if "--model" in ARGS else None
NO_PHONES = "--no-headphones" in ARGS  # leave the headphones off
NO_PICS = "--no-pictures" in ARGS  # skip the check pictures (they use the graphics chip)
SRC = os.path.join(ROOT, "assets", "3d", "source", "sketchfab")
OUT = os.path.join(ROOT, "assets", "3d", "build", "dad")
PUBLIC = os.path.join(ROOT, "public", "story")
HEIGHT = 1.72  # metres, standing
FPS = 24
LOOP = 48  # frames: the typing loop lasts 2 seconds

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


def imported(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def bounds(objs):
    """World bounds of the meshes as they look now (bent by their skeleton)."""
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in objs:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        ev.to_mesh_clear()
        if not len(co):
            continue
        co = co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.to_translation())
        lo = Vector(np.minimum(lo, co.min(0)))
        hi = Vector(np.maximum(hi, co.max(0)))
    return lo, hi


# ---------------------------------------------------------------- the man

objs = imported(os.path.abspath(MODEL) if MODEL else os.path.join(SRC, "dad_sample", "dad_sample.glb"))
print(f"MODEL {MODEL or 'the sample (dad_sample.glb)'}")
for o in [o for o in objs if o.name.startswith("Icosphere")]:  # a stray sphere left in the file
    objs.remove(o)
    bpy.data.objects.remove(o, do_unlink=True)
arm = next(o for o in objs if o.type == "ARMATURE")
meshes = [o for o in objs if o.type == "MESH"]
top = next(o for o in objs if o.parent is None)
dad = bpy.data.objects.new("Dad", None)
scene.collection.objects.link(dad)
top.parent = dad

# The clip it came with: standing and breathing. Its first frame is the starting pose (arms down).
idle = arm.animation_data.action
idle.name = "Stand_Idle"
scene.frame_set(0)
bpy.context.view_layer.update()
lo, hi = bounds(meshes)
s = HEIGHT / (hi.z - lo.z)
dad.scale = (s, s, s)
bpy.context.view_layer.update()
lo, hi = bounds(meshes)
dad.location = (-(lo.x + hi.x) / 2, 0, -lo.z)  # centred left-right, feet on the floor
bpy.context.view_layer.update()
print(f"DAD scaled by {s:.4f} to {HEIGHT} m")

bones = {}
for pb in arm.pose.bones:
    # Plain Mixamo names: "LeftUpLeg_063" (as Sketchfab exports them) or "mixamorig:LeftUpLeg" -> "LeftUpLeg"
    bones[re.sub(r"_\d+$", "", pb.name.split(":")[-1])] = pb
standing = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}
arm.animation_data.action = None  # from here on the pose is set by hand
for pb in arm.pose.bones:
    pb.rotation_mode = "QUATERNION"
    pb.matrix_basis = standing[pb.name]
bpy.context.view_layer.update()

to_arm = arm.matrix_world.to_3x3().inverted()


def world_point(name, end="head"):
    pb = bones[name]
    return arm.matrix_world @ (pb.head if end == "head" else pb.tail)


def turn(name, axis, degrees):
    """Turns a bone (and everything hanging from it) about a room axis through its own joint."""
    pb = bones[name]
    a = (to_arm @ Vector(axis)).normalized()
    joint = pb.matrix.to_translation()
    pb.matrix = Matrix.Translation(joint) @ Matrix.Rotation(math.radians(degrees), 4, a) @ Matrix.Translation(-joint) @ pb.matrix
    bpy.context.view_layer.update()


def twist(name, degrees):
    """Turns a bone about its own length (e.g. a forearm rolling so the palm faces down)."""
    axis = (world_point(name, "tail") - world_point(name, "head")).normalized()
    turn(name, axis, degrees)


def shift(name, offset):
    pb = bones[name]
    pb.matrix = Matrix.Translation(to_arm @ Vector(offset)) @ pb.matrix
    bpy.context.view_layer.update()


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)  # his left, his back, up


def eyes_at():
    """Between his eyes. Models rigged on Mixamo's site often have no eye bones: then 8 cm above the head joint
    and 9 cm in front of it, about where eyes are on a grown man."""
    if "LeftEye" in bones and "RightEye" in bones:
        return (world_point("LeftEye") + world_point("RightEye")) / 2
    return world_point("Head") + Vector((0, -0.09, 0.08))  # room axes: he faces -y

# ---------------------------------------------------------------- sitting at the desk


# Measured in the shop (shop.blend), as heights above the shop floor (which is 0.045 m above the street): the
# office chair's cushion is 0.465 m up, the desk top is 0.76 m (front edge ~0.29 m ahead of hips), keys 0.773 m
SEAT = 0.465
SIT_DEPTH = 0.09  # from the hip joints down to the underside of the thighs
KEYS = 0.79  # where the wrists hover, just above the keys


def sit(thigh, fore, inward=18, arm_x=-58, arm_out=8, hand_pitch=8, forearm_twist=40, hand_twist=35, spine_x=10, spine1_x=6, head_x=4):
    """The whole seated pose. `thigh`: how far the thighs swing forward (-90 is level; a high chair needs them
    sloping down to the knees); `fore`: how far the forearms bend up (sets the hands' height)."""
    for pb in arm.pose.bones:
        pb.matrix_basis = standing[pb.name]
    bpy.context.view_layer.update()
    # Legs: thighs forward, shins back down to upright, knees a little apart
    for side, out in (("Left", 1), ("Right", -1)):
        turn(f"{side}UpLeg", X, thigh)
        turn(f"{side}UpLeg", Z, out * 6)
        turn(f"{side}Leg", X, -thigh - 4)
    # On the cushion: the hips go to the seat's height
    shift("Hips", (0, 0, SEAT + SIT_DEPTH - world_point("Hips").z))
    # Back: natural upright typing posture (or gentle lean forward)
    turn("Spine", X, spine_x)
    turn("Spine1", X, spine1_x)
    turn("Head", X, head_x)
    # Arms: upper arms reaching forward, forearms nearly level across the desk top, fingers relaxed on keys
    # (`left` is +1 for his left side, -1 for his right: the mirror-image turns use it)
    for side, left in (("Left", 1), ("Right", -1)):
        turn(f"{side}Arm", X, arm_x)
        turn(f"{side}Arm", Y, -left * arm_out)  # elbows relaxed slightly out from the body
        turn(f"{side}ForeArm", X, fore)
        turn(f"{side}ForeArm", Z, -left * inward)  # forearms angled gently in towards the keyboard
        # Palms down: gentler shared roll along forearm and wrist so the sleeve never pinches/twists awkwardly
        twist(f"{side}ForeArm", left * forearm_twist)
        twist(f"{side}Hand", left * hand_twist)
        turn(f"{side}Hand", X, hand_pitch)
        # Fingers gently curled and resting lightly on the keys (no stiff claw arch)
        for finger in ("Index", "Middle", "Ring", "Pinky"):
            for joint, bend in ((1, 8 if MODEL else 14), (2, 14 if MODEL else 22), (3, 8 if MODEL else 14)):
                turn(f"{side}Hand{finger}{joint}", X, bend)


def hands_at():
    return (world_point("LeftHand") + world_point("RightHand")) / 2


# The thigh slope that just lets the feet reach the floor from the cushion...
thigh = min(range(-90, -54, 2), key=lambda a: (sit(a, -40), abs(bounds(meshes)[0].z))[1])
KEY_TOPS = 0.785  # the tops of the keys: the desk (0.76) plus the keyboard


def fingers_low():
    """The lowest point of his hands beyond the wrists (the curled fingertips), as the mesh bends now."""
    dg = bpy.context.evaluated_depsgraph_get()
    low = 9.0
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        ev.to_mesh_clear()
        co = co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.to_translation())
        for side in ("Left", "Right"):
            wrist, elbow = np.array(world_point(f"{side}Hand")), np.array(world_point(f"{side}ForeArm"))
            out = (wrist - elbow) / np.linalg.norm(wrist - elbow)
            rel = co - wrist
            hand = co[(rel @ out > 0) & (np.linalg.norm(rel, axis=1) < 0.22)]
            if len(hand):
                low = min(low, float(hand[:, 2].min()))
    return low


# ...and the forearm bend that puts the wrists at the keys. For a man of his own (--model) the fingers decide
# instead: their lowest point just on the keys, never down into the desk (Tripo's hands hang lower than the
# sample's below the wrist)
if MODEL:
    # Real ergonomic typing posture: upright torso (shoulders higher), gentle elbow lift so the underside of the
    # forearms clears the 0.76 m desk top cleanly with zero wood penetration, nearly level wrists (no claw arch),
    # gentler sleeve twist, and relaxed fingers resting lightly on the keyboard (0.773 m).
    DESK_TOP_Z = 0.76
    DESK_EDGE_FWD = 0.293  # in dad's room axes: desk front edge is 0.293 m in front (-y) of his hips (1.145 - 0.852)
    KEY_TOPS = 0.773

    def arm_mesh_min_z_over_desk():
        """Lowest point of forearms/hands anywhere past the desk front edge (-y >= DESK_EDGE_FWD)."""
        dg = bpy.context.evaluated_depsgraph_get()
        low = 9.0
        for o in meshes:
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            co = np.empty(len(me.vertices) * 3, np.float32)
            me.vertices.foreach_get("co", co)
            ev.to_mesh_clear()
            co = co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.to_translation())
            hip_y = float(world_point("Hips").y)
            # In room axes dad faces -y: desk front edge is at y <= hip_y - DESK_EDGE_FWD
            for side in ("Left", "Right"):
                el = np.array(world_point(f"{side}ForeArm"))
                wr = np.array(world_point(f"{side}Hand"))
                # Points along forearm & hand past the desk edge, near arm X
                mask = (co[:, 1] <= hip_y - DESK_EDGE_FWD + 0.01) & (np.abs(co[:, 0] - (el[0] + wr[0]) / 2) < 0.16) & (co[:, 2] > 0.62) & (co[:, 2] < 0.96)
                if mask.any():
                    low = min(low, float(co[mask, 2].min()))
        return low

    # Raise hips slightly (+0.04 m -> effective 50.5 cm office chair height) only if needed? Check upright posture first!
    # In fact upright Spine (2, 1) + natural arm forward angle (-46°) lifts elbows well above 0.76 m!
    sit_kwargs = dict(arm_x=-46, arm_out=12, hand_pitch=-4, forearm_twist=24, hand_twist=18, spine_x=2, spine1_x=1, head_x=10)
    thigh = min(range(-90, -54, 2), key=lambda a: (sit(a, -40, 22, **sit_kwargs), abs(bounds(meshes)[0].z))[1])
    # Angle forearms gently inward until hands sit ~22 cm apart (comfortable typing width on a standard keyboard)
    inward = min(range(18, 48, 2), key=lambda a: (sit(thigh, -20, a, **sit_kwargs), abs((world_point("LeftHandMiddle2") - world_point("RightHandMiddle2")).length - 0.22))[1])
    # Pick arm_x + fore (including near-level / slight downward slope!) so forearms clear 0.760 m desk top AND fingertips touch 0.773 m keys
    best = None
    for ax in (-46, -50, -54, -58, -62):
        for fr in range(-32, 10, 2):
            sit(thigh, fr, inward, **{**sit_kwargs, "arm_x": ax})
            el_z = (world_point("LeftForeArm").z + world_point("RightForeArm").z) / 2
            wr_z = (world_point("LeftHand").z + world_point("RightHand").z) / 2
            fl = fingers_low()
            mz = arm_mesh_min_z_over_desk()
            pen = max(0.0, DESK_TOP_Z - mz)  # penalize ANY forearm/hand vertex BELOW 0.760 m!
            # Prefer level wrist (wr_z close to el_z), fingertips on 0.773 m, hands resting lightly on desk with ZERO penetration
            score = pen * 60.0 + abs(fl - KEY_TOPS) * 6.0 + abs(wr_z - el_z) * 2.5 + max(0.0, wr_z - 0.835) * 6.0 + max(0.0, -ax - 56) * 0.04
            if best is None or score < best[0]:
                best = (score, ax, fr, el_z, wr_z, fl, mz)
    _, best_ax, fore, el_z, wr_z, fl, mz = best
    sit_kwargs["arm_x"] = best_ax
    sit(thigh, fore, inward, **sit_kwargs)
    print(f"MODEL ERGONOMIC SOLVE: arm_x={best_ax}° fore={fore}° inward={inward}° | elbow_z={el_z:.3f}m wrist_z={wr_z:.3f}m fingers_low={fl:.3f}m forearm_over_desk_min_z={mz:.3f}m (desk={DESK_TOP_Z}m)")
else:
    inward = 18
    fore = min(range(-20, -80, -2), key=lambda a: (sit(thigh, a), abs(hands_at().z - KEYS))[1])
    sit(thigh, fore, inward)
print(f"SEATED fingers' lowest point {fingers_low():.3f} m (key tops {KEY_TOPS} m); forearms in {inward}°, hands {(world_point('LeftHandMiddle2') - world_point('RightHandMiddle2')).length:.3f} m apart")
seated = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}
lo, hi = bounds(meshes)
hands = hands_at()
print(f"SEATED thighs {thigh}°, forearms {fore}°; feet {lo.z:+.3f} m from the floor; top of head {hi.z:.3f} m")
print(f"SEATED hands {-hands.y:.3f} m in front of the hips' line, {hands.z:.3f} m up; hips {world_point('Hips').z:.3f} m up")


# ---------------------------------------------------------------- the typing loop

action = bpy.data.actions.new("Sit_Typing")
arm.animation_data.action = action
rng = random.Random(7)  # the same "random" taps every run
glances = {0: 0, 16: 8, 28: 8, 40: -3, 48: 0}  # head turning between the monitors (degrees, + = his left)
presses = {}
for f in range(0, LOOP, 3):  # a finger goes down every 3 frames (8 a second)
    presses[f] = (rng.choice(("Left", "Right")), rng.choice(("Index", "Middle", "Ring")))
presses[LOOP] = presses[0]


def key(frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)


for frame in range(0, LOOP + 1, 3):
    for pb in arm.pose.bones:
        pb.matrix_basis = seated[pb.name]
    bpy.context.view_layer.update()
    side, finger = presses[frame]
    turn(f"{side}Hand{finger}1", X, 14)  # one finger presses a key
    turn(f"{side}Hand", X, 2)
    # the head drifts between the screens (the nearest planned glance, eased)
    before = max(k for k in glances if k <= frame)
    after = min(k for k in glances if k >= frame)
    t = 0 if after == before else (frame - before) / (after - before)
    t = t * t * (3 - 2 * t)
    turn("Neck", Z, glances[before] + (glances[after] - glances[before]) * t)
    # breathing: the chest rises and falls once per loop
    turn("Spine2", X, -1.2 * math.sin(frame / LOOP * math.pi * 2))
    key(frame)
scene.frame_start, scene.frame_end = 0, LOOP

# ---------------------------------------------------------------- headphones

phones = imported(os.path.join(SRC, "headphones", "headphones.glb"))
phones_top = next(o for o in phones if o.parent is None)
holder = bpy.data.objects.new("Headphones", None)
scene.collection.objects.link(holder)
phones_top.parent = holder
scene.frame_set(0)
bpy.context.view_layer.update()
plo, phi = bounds(phones)
# Ear to ear across the cups is the headphones' widest side; make it 21 cm (round a 15-16 cm head)
size = phi - plo
wide = max(size.x, size.y)
k = 0.21 / wide
holder.scale = (k, k, k)
if size.y > size.x:  # cups along y: turn so they sit either side of the head
    holder.rotation_euler = (0, 0, math.pi / 2)
bpy.context.view_layer.update()
plo, phi = bounds(phones)
eyes = eyes_at()
head_top = world_point("HeadTop_End")
centre_x, centre_y = eyes.x, eyes.y + 0.085  # the middle of the head: a little behind the eyes
top_z = head_top.z + 0.012
if MODEL:
    # A head of its own size (and hair): measured from the mesh above the head joint, and the headphones sized so
    # the cups sit just outside it, the band resting on the hair
    dg = bpy.context.evaluated_depsgraph_get()
    hj = world_point("Head")
    pts = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        ev.to_mesh_clear()
        co = co.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.to_translation())
        pts.append(co[(co[:, 2] > hj.z) & (np.hypot(co[:, 0] - hj.x, co[:, 1] - hj.y) < 0.2)])
    pts = np.concatenate(pts)
    hlo, hhi = pts.min(0), pts.max(0)
    k = (hhi[0] - hlo[0] + 0.03) / (phi.x - plo.x)
    holder.scale = holder.scale * k
    bpy.context.view_layer.update()
    plo, phi = bounds(phones)
    centre_x, centre_y = (hlo[0] + hhi[0]) / 2, (hlo[1] + hhi[1]) / 2 + 0.01
    top_z = hhi[2] + 0.008
    print(f"HEAD measured {hhi[0] - hlo[0]:.3f} m ear to ear (with hair); headphones scaled {k:.2f}x")
holder.location += Vector((centre_x - (plo.x + phi.x) / 2, centre_y - (plo.y + phi.y) / 2, top_z - phi.z))
bpy.context.view_layer.update()
# Fixed to the head bone, keeping where it is now
head = bones["Head"]
world = holder.matrix_world.copy()
holder.parent = arm
holder.parent_type = "BONE"
holder.parent_bone = head.name
bpy.context.view_layer.update()
holder.matrix_world = world
print("HEADPHONES fitted")
if NO_PHONES:
    for o in [*phones, holder]:
        bpy.data.objects.remove(o, do_unlink=True)
    print("HEADPHONES left off (--no-headphones)")

# ---------------------------------------------------------------- driving the car

# The car's measurements come from prepare_car.py (public/story/car.json, in the page's axes). Here the car stands
# with its origin at dad's origin, turned so that he faces its front: a car point in the page's axes (x forward,
# y up, z to the car's right) lands at (-z, -x, y) in this file (his left +x, his back +y, up +z). The page then
# puts dad inside the car at its origin, turned a quarter turn (see components/story/Car.tsx).
with open(os.path.join(PUBLIC, "car.json")) as f:
    CAR = json.load(f)


def W(p):
    return Vector((-p[2], -p[0], p[1]))


DRIVE_SECONDS = 6
DRIVE = DRIVE_SECONDS * FPS  # frames in the driving loop
wheel_centre = W(CAR["steering"]["centre"])
wheel_axis = W(CAR["steering"]["axis"]).normalized()  # from the wheel towards him
grip_radius = CAR["steering"]["grip"]
in_plane_up = (Vector(Z) - wheel_axis * wheel_axis.dot(Vector(Z))).normalized()
in_plane_left = (Vector(X) - wheel_axis * wheel_axis.dot(Vector(X))).normalized()
seat = CAR["seat"]
# The hip joints: about 20 cm in front of the backrest's surface, 7 cm above the cushion
hips_at = W([seat["backrest"][0] + 0.2, seat["cushion"][1] + 0.07, seat["cushion"][2]])
gear_pivot = W(CAR["gear"]["pivot"])
GEAR_LENGTH = 0.2215  # pivot to the top of the knob (prepare_car.py)

# The gear stick's tilt through the loop, as (when, forwards degrees, sideways degrees): in 3rd, up to 4th through
# neutral, then later back down to 3rd. Forwards tilts the knob towards the front of the car. The page reads these
# same keys (drive.json) to move the stick, so stick and hand stay together.
GEAR_KEYS = [(0.0, 9, 0), (0.2, 9, 0), (0.24, 0, 0), (0.28, -9, 0), (0.7, -9, 0), (0.74, 0, 0), (0.78, 9, 0), (1.0, 9, 0)]
STEER_DEGREES = 6  # the wheel sways this far each way, once per loop
HAND_ON_KNOB = [(0.1, 0.17, 0.31, 0.38), (0.6, 0.67, 0.81, 0.88)]  # leaves the wheel, on the knob, off, back


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def gear_tilt(u):
    for (u0, f0, s0), (u1, f1, s1) in zip(GEAR_KEYS, GEAR_KEYS[1:]):
        if u0 <= u <= u1:
            t = smooth((u - u0) / (u1 - u0)) if u1 > u0 else 0
            return f0 + (f1 - f0) * t, s0 + (s1 - s0) * t
    return GEAR_KEYS[-1][1:]


def on_knob(u):
    """0 with the left hand on the wheel, 1 on the gear knob."""
    for a, b, c, d in HAND_ON_KNOB:
        if a <= u <= d:
            return smooth((u - a) / (b - a)) if u < b else 1.0 if u <= c else 1 - smooth((u - c) / (d - c))
    return 0.0


def knob_top(u):
    """Where the top of the knob is, in this file's axes, with the stick tilted as at moment u."""
    fwd, side = gear_tilt(u)
    # In the car's axes (Blender: front +x, left +y), forwards is a turn about its left axis; sideways (to the
    # car's left, positive) about its front axis. Then into this file's axes, as W does.
    tip = Matrix.Rotation(math.radians(fwd), 3, "Y") @ Matrix.Rotation(math.radians(-side), 3, "X") @ Vector((0, 0, GEAR_LENGTH))
    return gear_pivot + Vector((tip.y, -tip.x, tip.z))


def wheel_grip(side, u):
    """Where a hand holds the rim (a little above 9 and 3 o'clock), turned with the wheel at moment u."""
    sway = math.radians(STEER_DEGREES) * math.sin(2 * math.pi * u)
    angle = math.radians(20)
    out = in_plane_left * math.cos(angle) * (1 if side == "Left" else -1) + in_plane_up * math.sin(angle)
    out = Matrix.Rotation(sway, 3, wheel_axis) @ out
    grip = wheel_centre + out * grip_radius
    return grip + wheel_axis * 0.06 + out * 0.02  # the wrist: behind the rim and a touch outside it


def drive_base():
    """Seated in the driver's seat: leaning back on the backrest, hands held up and forward, feet forward."""
    for pb in arm.pose.bones:
        pb.matrix_basis = standing[pb.name]
    bpy.context.view_layer.update()
    for side, out in (("Left", 1), ("Right", -1)):
        turn(f"{side}UpLeg", X, -72)
        turn(f"{side}UpLeg", Z, out * 8)
        turn(f"{side}Leg", X, 40)
        turn(f"{side}Foot", X, -10)
    shift("Hips", hips_at - world_point("Hips"))
    turn("Spine", X, -12)  # back against the reclined backrest
    turn("Spine2", X, 3)
    turn("Neck", X, 6)  # eyes on the road
    turn("Head", X, 4)
    for side, left in (("Left", 1), ("Right", -1)):
        turn(f"{side}Arm", X, -55)
        turn(f"{side}Arm", Y, -left * 14)  # elbows a little out
        turn(f"{side}ForeArm", X, -40)
        twist(f"{side}ForeArm", left * 70)  # palms turned in to face the rim
        # Fingers closed round the rim
        for finger in ("Index", "Middle", "Ring", "Pinky"):
            for joint, bend in ((1, 40), (2, 55), (3, 35)):
                turn(f"{side}Hand{finger}{joint}", X, bend)
        turn(f"{side}HandThumb1", Z, -left * 20)


drive_base()
base = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}
leg_length = (world_point("RightUpLeg") - world_point("RightLeg")).length + (world_point("RightLeg") - world_point("RightFoot")).length


def ankle_for(pedal, back=0.13, up=0.06):
    """The ankle behind and above a pedal's pad, pulled in if the leg can't reach (keeping a bend in the knee)."""
    want = W(pedal) + Vector((0, back, up))
    hip = world_point("RightUpLeg") if W(pedal).x < hips_at.x else world_point("LeftUpLeg")
    reach = want - hip
    if reach.length > 0.93 * leg_length:
        want = hip + reach.normalized() * 0.93 * leg_length
    return want


right_foot = ankle_for(CAR["pedals"]["accelerator"])
left_rest = ankle_for([CAR["seat"]["floor"][0], CAR["seat"]["floor"][1], CAR["pedals"]["clutch"][2] - 0.08], back=0.1, up=0.1)
left_clutch = ankle_for(CAR["pedals"]["clutch"])

# IK: Blender bends each arm and leg so that its wrist or ankle reaches a target, which moves through the loop
targets = {}
for limb in ("LeftForeArm", "RightForeArm", "LeftLeg", "RightLeg"):
    t = bpy.data.objects.new(f"IK_{limb}", None)
    scene.collection.objects.link(t)
    targets[limb] = t
    c = bones[limb].constraints.new("IK")
    c.target = t
    c.chain_count = 2

drive = bpy.data.actions.new("Sit_Driving")
arm.animation_data.action = drive
for frame in range(0, DRIVE + 1, 2):
    u = frame / DRIVE
    for pb in arm.pose.bones:
        pb.matrix_basis = base[pb.name]
    bpy.context.view_layer.update()
    # Breathing, and a look in the right-hand mirror halfway through
    turn("Spine2", X, -1.0 * math.sin(u * math.pi * 4))
    turn("Neck", Z, -22 * (smooth((u - 0.44) / 0.04) - smooth((u - 0.54) / 0.04)))
    k = on_knob(u)
    if k > 0:  # the left hand opens a little to cup the knob
        for finger in ("Index", "Middle", "Ring", "Pinky"):
            turn(f"LeftHand{finger}2", X, -25 * k)
    for pb in arm.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.keyframe_insert("location", frame=frame)
    # Hands: the right always on the wheel; the left to the knob and back, rising over the console on the way
    left_hand = wheel_grip("Left", u).lerp(knob_top(u) + Vector((0.03, 0.06, 0.035)), k)
    left_hand.z += 0.06 * math.sin(math.pi * k) * (0 < k < 1)
    targets["LeftForeArm"].location = left_hand
    targets["RightForeArm"].location = wheel_grip("Right", u)
    # Feet: the right on the accelerator; the left presses the clutch while the gear changes
    targets["RightLeg"].location = right_foot
    targets["LeftLeg"].location = left_rest.lerp(left_clutch, smooth(k * 1.6 - 0.3))
    for t in targets.values():
        t.keyframe_insert("location", frame=frame)

# Bake what the IK makes of it into plain bone keys (the page has no IK), then drop the helpers
scene.frame_start, scene.frame_end = 0, DRIVE
bpy.context.view_layer.objects.active = arm
for o in bpy.context.view_layer.objects:
    o.select_set(o == arm)
bpy.ops.object.mode_set(mode="POSE")
bpy.ops.nla.bake(frame_start=0, frame_end=DRIVE, step=2, only_selected=False, visual_keying=True,
                 clear_constraints=True, use_current_action=True, bake_types={"POSE"})
bpy.ops.object.mode_set(mode="OBJECT")
for t in targets.values():
    bpy.data.objects.remove(t)
drive = arm.animation_data.action
drive.name = "Sit_Driving"
drive.use_fake_user = True
print(f"DRIVING {DRIVE} frames; hips at {tuple(round(v, 3) for v in hips_at)}; leg {leg_length:.3f} m")

# The timings the page needs to move the steering wheel and the gear stick with him
with open(os.path.join(PUBLIC, "drive.json"), "w") as f:
    json.dump({
        "about": "Written by scripts/blender/prepare_dad.py: the Sit_Driving loop's timing, for the car's moving parts.",
        "seconds": DRIVE_SECONDS,
        "steerDegrees": STEER_DEGREES,
        "gear": [{"at": u, "forward": fwd, "side": side} for u, fwd, side in GEAR_KEYS],
    }, f, indent=2)

arm.animation_data.action = action  # back to typing for the pictures below

# ---------------------------------------------------------------- pictures to check

os.makedirs(OUT, exist_ok=True)
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3
sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
scene.collection.objects.link(sun)
scene.world = bpy.data.worlds.new("Grey")
scene.world.color = (0.25, 0.25, 0.25)
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
scene.render.resolution_x, scene.render.resolution_y = 600, 600
lo, hi = bounds(meshes)
middle = (lo + hi) / 2
for name, frame, look, offset, lens in (
    ("seated_front", 0, middle, Vector((0, -3.2, 0.2)), 50),
    ("seated_side", 0, middle, Vector((3.2, 0, 0.2)), 50),
    ("seated_back_right", 12, middle + Vector((0, -0.2, 0.2)), Vector((1.2, 1.8, 0.9)), 45),
    ("head_front", 0, eyes, Vector((0, -0.9, 0.05)), 70),
    ("head_side", 0, eyes + Vector((0, 0.08, 0)), Vector((0.9, 0, 0.05)), 70),
):
    scene.frame_set(frame)
    cam.location = look + offset
    cam.rotation_euler = (-offset).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT, f"{name}.png")
    if not NO_PICS:  # (--no-pictures: safe beside another render)
        bpy.ops.render.render(write_still=True)

# Driving: the car (public/story/car.glb) put round him, turned so he faces its front
car_objs = imported(os.path.join(PUBLIC, "car.glb"))
car_top = next(o for o in car_objs if o.parent is None)
car_top.rotation_mode = "XYZ"  # imported objects turn by quaternions; switch so the angle below counts
car_top.rotation_euler = (0, 0, -math.pi / 2)
cabin = bpy.data.objects.new("CabinLight", bpy.data.lights.new("CabinLight", "POINT"))
cabin.data.energy = 30
cabin.location = hips_at + Vector((0.3, -0.3, 0.7))
scene.collection.objects.link(cabin)
arm.animation_data.action = drive
eye = eyes_at()
for name, frame, at, look, lens in (
    ("drive_passenger", 0, Vector((0.55, -0.2, 1.25)), eye + Vector((0, -0.25, -0.2)), 24),
    ("drive_shift", round(0.24 * DRIVE), Vector((0.55, -0.2, 1.25)), gear_pivot + Vector((-0.15, 0, 0.2)), 24),
    ("drive_window", 0, Vector((-1.6, -0.35, 1.35)), eye + Vector((0, -0.1, -0.15)), 28),
    ("drive_back_seat", 0, Vector((0.05, 0.85, 1.3)), wheel_centre, 22),
    ("drive_outside", 0, Vector((-5.5, -2.5, 1.6)), Vector((0, -0.3, 0.9)), 35),
):
    scene.frame_set(frame)
    cam.location = at
    cam.rotation_euler = (look - at).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.filepath = os.path.join(OUT, f"{name}.png")
    if not NO_PICS:  # (--no-pictures: safe beside another render)
        bpy.ops.render.render(write_still=True)
for o in [*car_objs, cabin]:
    bpy.data.objects.remove(o, do_unlink=True)
for clip in (action, idle, drive):  # keep all three clips through the clean-up below
    clip.use_fake_user = True
bpy.data.orphans_purge(do_recursive=True)  # the car's meshes and textures: not part of dad.glb
arm.animation_data.action = action
bpy.data.objects.remove(cam)
bpy.data.objects.remove(sun)

# ---------------------------------------------------------------- smaller textures, then export

for img in [i for i in bpy.data.images if i.size[0]]:
    w, h = img.size
    if MODEL:  # one shared texture for the whole man (Tripo), his face only a small part of it: keep it sharp
        limit = 4096 if "color" in img.name.lower() else 2048
    else:
        limit = 2048 if "head" in img.name.lower() else 1024  # the face is what people look at
    if max(w, h) > limit:
        k = limit / max(w, h)
        w, h = max(1, round(w * k)), max(1, round(h * k))
        img.scale(w, h)
    # Blender can't write black-and-white pictures as WebP: copy each into a fresh full-colour one (as bake_shop.py)
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    fresh = bpy.data.images.new(f"{img.name}~", w, h, alpha=bool(px[3::4].min() < 0.999))
    fresh.colorspace_settings.name = img.colorspace_settings.name
    fresh.alpha_mode = img.alpha_mode
    fresh.pixels.foreach_set(px)
    fresh.pack()
    name = img.name
    img.user_remap(fresh)
    bpy.data.images.remove(img)
    fresh.name = name

arm.animation_data.action = action
bpy.ops.object.select_all(action="DESELECT")
for o in [dad, *dad.children_recursive]:
    o.select_set(True)
os.makedirs(PUBLIC, exist_ok=True)
glb = os.path.join(PUBLIC, "dad.glb")
bpy.ops.export_scene.gltf(
    filepath=glb,
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_animation_mode="ACTIONS",  # both clips: Sit_Typing and Stand_Idle
    export_image_format="WEBP",
    export_image_quality=82,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print(f"EXPORTED {glb}: {os.path.getsize(glb) / 1e6:.1f} MB")
