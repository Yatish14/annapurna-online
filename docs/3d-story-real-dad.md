# Putting the real dad into the 3D story

The `/story` film uses a sample man (by ar.jethin on Sketchfab). This page says how to replace him with a
realistic model of dad. The pages don't change: only `public/story/dad.glb` does.

## What the new model needs

- A **realistic, full-body 3D model** with clothes, as one `.glb` (or `.fbx`) file.
- A **Mixamo-style skeleton**: bones named `Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `HeadTop_End`,
  `LeftArm`, `LeftForeArm`, `LeftHand`, the finger bones (`LeftHandIndex1` … `LeftHandPinky3`, `LeftHandThumb1`),
  `LeftUpLeg`, `LeftLeg`, `LeftFoot`, and the same on the right. A `mixamorig:` prefix (`mixamorig:LeftArm`) or a
  number at the end (`LeftArm_052`) is fine. Eye bones are optional.
- Standing upright, facing the front, arms down or out to the sides (A or T pose). Any size: the script scales him
  to 1.72 m. If dad is taller or shorter, change `HEIGHT` at the top of `scripts/blender/prepare_dad.py`.

## From photos to a model

1. **Photos.** Good light, plain background, no hat or sunglasses: a straight-on face photo, both sides of the
   face, and a full-length standing photo. Ask dad first: the film is public.
2. **Make the model.** These tools make a realistic person from photos (check each one's current price and terms
   before using it, as they change):
   - *Avaturn*: a few selfies give a realistic, rigged full-body avatar you can download as `.glb`.
   - *Character Creator with the Headshot plugin* (Reallusion, paid): the most lifelike faces; export as `.fbx`
     with a Mixamo-compatible skeleton.
   - Or ask a 3D artist (for example on Fiverr) for "a realistic rigged character from photos, Mixamo skeleton,
     glb, under 50,000 triangles", and send them the photos and this page.
3. **If the model has no skeleton**, upload it to Mixamo (mixamo.com, free with an Adobe account), place the
   markers (chin, wrists, elbows, knees, groin), and download it as FBX in T-pose, "without skin" off.
4. **If it's an `.fbx`**, turn it into a `.glb` in Blender: File → Import → FBX, then File → Export → glTF 2.0
   (`.glb`).

## Putting him in

Save the file as `assets/3d/source/dad/dad.glb` (this folder is not committed), then run:

```
npm run story:dad -- --model assets/3d/source/dad/dad.glb
```

This rebuilds `public/story/dad.glb` with everything the sample had: his two poses (typing at the desk, and
driving the car with the gear changes), the headphones on his head, and smaller textures. It also writes
pictures to `assets/3d/build/dad/`: look at them before publishing.

- `seated_front.png`, `seated_side.png`: at the desk. Hands should rest over the keyboard height, feet on the floor.
- `head_front.png`, `head_side.png`: the headphones should sit over his ears.
- `drive_window.png`, `drive_passenger.png`, `drive_shift.png`: in the car. Hands on the wheel, left hand on the
  gear knob in the "shift" picture.

If something is off (a different body shape can need it):

- Headphones too high or too low: change `head_top.z + 0.012` in the headphones section.
- Hands not on the keyboard: `KEYS` (wrist height) near the top of the sitting section.
- In the car, hips too far forward or back: the `+ 0.2` in `hips_at` (distance in front of the backrest).

Then check the film (`npm run dev`, open `/story`), and commit `public/story/dad.glb`.

## Swapping the car

The car is built the same way, by `npm run story:car` (`scripts/blender/prepare_car.py`) from
`assets/3d/source/sketchfab/kia_carens/kia_carens.glb`. A different (for example bought) Carens model would need
the part names at the top of that script changed (the steering wheel, wheels and automatic gear selector), then
`npm run story:car` and `npm run story:dad` (dad's driving pose is fitted to the car's seat, wheel and pedals).
