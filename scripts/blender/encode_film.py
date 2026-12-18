"""
Turns each rendered shot (PNG frames from build_film.py) into the video the page scrubs (docs/3d-story-film.md, F3).

    npm run story:encode                     every shot in assets/3d/build/film/
    npm run story:encode -- --shot desk      one shot

Writes public/story/film/<shot>.mp4 and <shot>.jpg (the first frame, shown while the video loads).

The page doesn't play the video: it jumps to the moment the scroll position asks for, many times a second. A
normal video stores a full picture only every few seconds and the changes in between, so jumping means
rebuilding from the last full picture, which stutters. Here every 6th frame is a full picture (a quarter of a
second at 24 frames a second) and there are no frames that depend on later ones, so any moment is quick to reach.
Blender makes the video itself (its own copy of FFmpeg), so nothing else needs installing.
"""
import bpy
import os
import sys

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.getcwd()
FRAMES = os.path.join(ROOT, "assets", "3d", "build", "film")
PUBLIC = os.path.join(ROOT, "public", "story", "film")
ONLY = ARGS[ARGS.index("--shot") + 1] if "--shot" in ARGS else None
FPS = 24
GOP = 6

os.makedirs(PUBLIC, exist_ok=True)
shots = [d for d in sorted(os.listdir(FRAMES)) if os.path.isdir(os.path.join(FRAMES, d)) and d != "check"]
if ONLY:
    shots = [ONLY]

for shot in shots:
    folder = os.path.join(FRAMES, shot)
    files = sorted(f for f in os.listdir(folder) if f.endswith(".png"))
    if not files:
        print(f"SKIP {shot}: no frames (npm run story:film -- --shot {shot})")
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    ed = scene.sequence_editor_create()
    strips = ed.strips if hasattr(ed, "strips") else ed.sequences
    strip = strips.new_image(shot, os.path.join(folder, files[0]), 1, 1)
    for f in files[1:]:
        strip.elements.append(f)
    first = bpy.data.images.load(os.path.join(folder, files[0]))
    w, h = first.size
    r = scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    scene.frame_start, scene.frame_end = 1, len(files)
    # The frames are finished pictures: show them as they are, no colour change on the way out
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"

    # The first frame as a JPEG, for the page to show straight away
    r.image_settings.file_format = "JPEG"
    r.image_settings.quality = 82
    poster = os.path.join(PUBLIC, f"{shot}.jpg")
    first.save_render(poster, scene=scene)
    print(f"POSTER {poster}")

    # The video: H.264 in an MP4, good quality, a full picture every GOP frames, no sound
    im = r.image_settings
    if hasattr(im, "media_type"):
        im.media_type = "VIDEO"
    im.file_format = "FFMPEG"
    ff = r.ffmpeg
    ff.format = "MPEG4"
    ff.codec = "H264"
    ff.constant_rate_factor = "HIGH"
    ff.ffmpeg_preset = "BEST"
    ff.gopsize = GOP
    ff.use_max_b_frames = True
    ff.max_b_frames = 0
    ff.audio_codec = "NONE"
    out = os.path.join(PUBLIC, f"{shot}.mp4")
    r.filepath = out
    r.use_file_extension = False
    bpy.ops.render.render(animation=True)
    print(f"VIDEO {out}: {len(files)} frames, {w}x{h}, {os.path.getsize(out) / 1e6:.1f} MB")
