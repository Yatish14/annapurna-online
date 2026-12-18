# Our Story in 3D — build plan

Planned 18 Dec 2026. A scroll-driven 3D short film of the shop and the car, on its own page (`/story`) in this same
project and the same Vercel deployment. One task per turn, as in `docs/assistant-plan.md`.

## The story, scene by scene

As the visitor scrolls, the camera moves like a film camera; they can stop and click things.

1. **Opening, early morning street.** The "Annapurna Graphics & Internet" signboard lights up in gold; the shutter rolls up.
2. **Inside the shop.** The camera glides in. Dad at the desk with headphones on, typing; monitors glowing.
3. **Equipment tour.** The camera stops at each machine and its service card slides in:
   - Xerox machine: a light sweeps under the glass, paper comes out → *Xerox / Printing*
   - Printer and laminator: a sheet goes in, comes out laminated
   - Fingerprint scanner / Meeseva desk: a blue scan line → *Aadhaar, AEPS withdrawal*
   - Card swiping machine: swipe, beep, receipt → *Credit card cash withdrawal*
   - Laptop, tablet, monitors: screens show real screenshots of the admin dashboard → *Net banking, online services*
4. **The switch to travel.** He takes the headphones off, picks up the car keys, walks out, opens the driver's
   door of the Carens and sits in.
5. **Inside the Carens.** The camera is in the cabin: dad in the driver's seat, hands on the steering wheel. Push
   start, the instrument cluster and the touchscreen light up, he shifts into gear and pulls away. The wheel turns
   with every bend of the road, the road and trees stream past the windscreen and windows. Shots: from the passenger
   seat, from the back seat over his shoulder, a close-up of the gear lever and of the cluster.
6. **The drive.** Out through the windscreen to the outside: the white Kia Carens on a winding road at sunset,
   tracking shots, wheels spinning, headlights on. Flight, train, APSRTC and car booking cards appear along the road.
7. **Finale.** The car parks in front of the shop; the call button appears: "Call 99498 10683".

## Decided

- **Same project, new route.** `app/story/` becomes `/story`. One deployment; the 3D code and models download only
  on that page, so the home page and the admin side stay as fast as they are. There's no service worker, so nothing
  pre-downloads the 3D files.
- **Stack (₹0):** Three.js through React Three Fiber, drei for helpers (scroll control, text, loaders),
  post-processing for glow, depth of field and grain (added in step 8).
- **The car is white:** pearl-white gloss paint, black roof rails, dark glass, chrome details. It is the
  downloaded Sketchfab "Kia Carens" by geyges (see *Realistic rebuild* below), repainted white in Blender.
- **His Carens: white, 6-speed manual** (so: H-pattern gear lever left of him (right-hand drive), clutch, brake
  and accelerator pedals; he presses the clutch for each shift). Reference, from Kia's own spec pages and Indian
  reviews (18 Dec):
  - Size: about 4,540 mm long, 1,800 mm wide, 1,708 mm high (with roof rails), 2,780 mm wheelbase; 16-inch wheels.
  - Two versions are sold: the **Carens** (2022 on): rounded headlamps stacked horizontally with eyebrow-shaped
    LED daytime lights, separate tail lamps, a plain dashboard with a gloss-black centre strip holding the
    touchscreen; and the **Carens Clavis** (from May 2025): triangular headlamps with inverted-L daytime lights, a
    light bar joining the tail lamps, 17-inch wheels, matte dashboard. **His is the Carens** (bought around
    2023–24, before the Clavis existed), so the film uses the Carens look.
  - Manual variants: an 8-inch touchscreen in the middle of the dashboard (10.25-inch on higher ones) and a
    semi-digital cluster (analogue-style dials with a small 4.2-inch screen between them), tilt steering wheel.
- **No shop photos yet:** the shop is a typical Indian online-services / Meeseva shop: gold signboard
  ("Annapurna Graphics & Internet" in English, "అన్నపూర్ణ గ్రాఫిక్స్ & ఇంటర్నెట్" in Telugu), rolling shutter, glass counter, desk with two monitors, xerox in the
  corner, laminator and printer on a side table, framed services list on the wall. Adjusted later if photos come.
- **Dad is a realistic 3D model (decided 18 Dec): a realistic sample character now, the real dad later.** The
  sample comes from Mixamo (Adobe's free character and animation site, free Adobe account; downloaded by us, since
  it needs a sign-in), with its animations: sitting idle, typing, sit-to-stand, walking, driving. Converted to one
  compressed `.glb` in `public/story/`. Everything uses Mixamo's standard skeleton, so the real dad later (his photo
  → a realistic 3D model → auto-rigged on Mixamo with the same animations) replaces that one file and the rest keeps
  working. The headphones are their own model attached to the head bone (`mixamorigHead`), so they stay on whoever
  is in the chair. His photo stays outside the project folder and is never committed.
- **Size:** compressed models, about 10–15 MB in all; a loading screen with progress; a lighter version on phones;
  still pictures for phones that ask for reduced motion.

## Realistic rebuild (decided 18 Dec, option A)

The first version (steps 2–3, built from boxes in code) looked too basic. The world is now built in **Blender**
(5.3, already installed; driven by Python scripts) from detailed downloaded models and scanned textures; Blender
works out the bounced light and soft shadows once ("baking") and stores them in the textures; the result is one
compressed `.glb` the page loads. The browser keeps the scroll camera, the animations and the clicking, and adds
the camera effects. (Not chosen: a pre-rendered film; it can still be rendered later from the same Blender scene,
e.g. a short video for WhatsApp.)

**Where the models come from:**
- **Poly Haven** (CC0: free for any use, no credit needed, no account; downloaded by script): the rolling shutter
  (`rollershutter_door`), ceiling fan, mounted tube lights, wall clock, desk lamp, steel shelves, cardboard boxes,
  files and stationery, a plastic chair for customers, picture frames, a security camera, an outdoor AC unit, street
  lamp, electricity poles and cables, potted plants, trees; scanned textures (plaster, floor tiles, concrete,
  asphalt, wood, metal) and a dawn sky (HDRI) for the light.
- **Sketchfab** (needs a free account: downloaded by script with the account's API token, kept in `.env.local`,
  never committed): the **Kia Carens by geyges** (the 2022 Indian Carens, with a full interior and 7 animations such
  as the doors opening; "Free Standard" licence), and the machines Poly Haven doesn't have: office chair, monitor,
  printer, laminator, photocopier, card machine (POS terminal), fingerprint scanner. Candidates found 18 Dec, all
  CC Attribution (credit the creator); the final pick is made from their preview pictures.
- **Credits:** every model whose licence asks for credit is listed in a small credits section on `/story`.
- **Downloaded files** go to `assets/3d/source/` (kept out of git: large, and only the finished `.glb` is needed);
  the finished `.glb` goes to `public/story/`.

## Steps

- [x] **1** Install Three.js, React Three Fiber and drei; an empty `/story` page whose camera follows the scroll
      along a path through placeholder blocks (where the shop, desk, machines and road will go), with a caption per
      scene. *Learn: the render loop, scroll offset → camera position, Catmull-Rom curves.*
- [x] **2** The shop building: walls, floor, signboard (English + Telugu), the rolling shutter opening on scroll.
      *Learn: canvas textures (drawing a texture in code), emissive light, animating with scroll.range().*
- [x] **3** The inside: desk, chair, monitors, lamp, shelves, wall frame; lighting and shadows. Layout: desk on the
      back wall (dad faces it), xerox back-left, side table beside the desk, steel rack on the right wall, glass
      customer counter front right; plus a real-time wall clock, a turning ceiling fan, two tube lights.
      *Learn: shadow maps, physically based materials (roughness, metalness), environment reflections.*
      → Looked too basic (18 Dec); steps 2–3 are redone realistically in R1–R5. Kept: the scroll camera, the stops,
      the signboard drawing (correct Telugu), the scroll-driven shutter, the real-time clock, the turning fan.
- [x] **R1** Downloading: a script that fetches the Poly Haven models, textures and dawn sky (no account), and the
      Sketchfab models (with the API token in `.env.local`), into `assets/3d/source/`, and writes the credits list.
      `npm run story:assets` (`scripts/story-assets.mjs`): 21 models, 9 textures and the `signal_hill_sunrise` sky
      from Poly Haven; 11 models from Sketchfab (Carens, photocopier, blue office chair, monitor, HP LaserJet,
      laminator, Android card machine, Suprema fingerprint scanner, keyboard and mouse, laptop, iPad); 261 MB,
      42 credits. The desk is built in Blender (no downloaded desk looked like a shop desk).
- [x] **R2** The shop in Blender: a Blender Python script builds the building with scanned textures (plaster,
      tiles, concrete), places the downloaded furniture and machines in the step-3 layout, and adds the street
      details (electricity pole and cables, AC unit, plants). *Learn: Blender's Python API, PBR texture sets.*
      Done 18 Dec: `npm run story:build` runs `scripts/blender/build_shop.py`, which saves `assets/3d/build/shop.blend`
      and quick previews in `assets/3d/build/previews/`; neighbour shops, a street light and a camera-only dawn sky were added.
- [x] **R3** Baking and export: Blender works out the light (sun through the shutter, tube lights, bounce light,
      soft shadows, dark corners) and stores it; then exports one compressed `.glb` to `public/story/`.
      *Learn: global illumination, lightmaps, mesh and texture compression.*
      Done 18 Dec: `npm run story:bake` (`scripts/blender/bake_shop.py`, about 35 minutes on this laptop's
      processor). Walls, floor, furniture and the street get light maps (four WebP pictures, 240 KB); the detailed
      downloaded models get their light baked into their corners (vertex colours). 605,000 → 142,000 triangles;
      `public/story/shop.glb` is 7.3 MB; `lightmaps.json` holds each map's brightness.
- [x] **R4** The page loads the `.glb` in place of the code-built shop; the shutter, fan, clock, signboard glow and
      monitor screens keep moving; the credits section.
      Done: `components/story/ShopModel.tsx` (+ `bakedLight.ts`, `drawings.ts`), `app/story/Credits.tsx`; the
      code-built shop files were removed.
- [x] **R5** Camera effects early (were step 8): soft focus, glow round lights, colour grading, so the look can be
      judged now. Done: `components/story/Effects.tsx` (glow, AgX colour as in Blender, grading, vignette).
- [x] **4** The equipment, one machine per sub-step, each with its animation and its service card:
      4.1 xerox · 4.2 printer + laminator · 4.3 fingerprint scanner · 4.4 card machine · 4.5 laptop, tablet, monitors.
      Done: `components/story/Machines.tsx`: copies and printouts slide out, a pouch feeds through the laminator,
      the fingerprint sensor glows red then green ("Fingerprint matched"), a card taps the card machine and a
      receipt prints ("Payment approved"). Each plays only near its stop. Service cards became chips under each
      caption (`services` in `storyPath.ts`). The monitors show the dashboard; the laptop and tablet keep their
      own screens.
- [x] **5** The realistic sample dad: download the Mixamo character and animations, convert to one compressed `.glb`,
      load it at the desk sitting and typing, headphones on the head bone. *Learn: skeletons and skinning, animation
      clips and mixing between them.*
      Done: the sample is "Indian Man In Kurta" (ar.jethin, Sketchfab; Mixamo skeleton) with Sony headphones.
      `npm run story:dad` (`scripts/blender/prepare_dad.py`) poses him in code: "Sit_Typing" (2 s loop) and
      "Sit_Driving" (6 s loop, made with Blender's IK and baked). `public/story/dad.glb`, 2 MB.
- [x] **6** The white Kia Carens and the road, in three parts:
      6.1 the outside (body, white clear-coat paint, glass, wheels, lights; doors that open);
      6.2 the cabin (dashboard, steering wheel, gear lever, instrument cluster and touchscreen that light up, seats,
      pedals, mirrors), and dad in the driver's seat: hands on the wheel, the wheel turning with the road, a gear shift;
      6.3 the road scene (winding road, trees, sunset sky) seen from outside and through the windows.
      Done: `npm run story:car` (`scripts/blender/prepare_car.py`) repaints the Carens white with a clear coat,
      lightens the window tint, swaps the automatic selector for a 6-speed manual stick (boot, knob with the 1-6
      pattern) and adds a clutch pedal; wheels, steering wheel and gear stick move; 6.3 MB. `car.json` holds its
      measurements, `drive.json` the driving loop's timing, so the steering wheel and gear stick move with dad's
      hands. `components/story/Car.tsx` drives it down the road with the scroll; the camera rides in the back
      seat at "Tours & Travels". Road: the same straight morning street (a winding sunset road would need a second
      world and bake), lined with coconut palms (`npm run story:roadside`, evolveduk, CC-BY) and street lights
      (`components/story/Roadside.tsx`). Doors stay shut.
- [x] **7** Linking the scenes: headphones off, walk out, open the door and sit in, drive (cabin, then outside),
      park — one continuous film.
      Done in a simpler form: when the film leaves the shop, dad at the desk is swapped for dad already at the
      wheel of the parked car (no headphones); then the cabin ride and the drive away. Not done: walking out and
      getting in (needs a walking clip and the door animation) and parking at the end.
- [x] **8** Final look: bloom, depth of field, colour grading, film grain.
      Done: film grain added to `Effects.tsx`. Depth of field left out: with the camera always moving it blurred
      what the visitor was looking at, and it is costly on phones.
- [x] **9** Phones and reach: lighter quality on phones, loading screen with progress, reduced-motion pictures, link
      from the home page.
      Done: `components/story/viewer.ts`: phones and modest computers get fewer pixels, no edge smoothing pass and
      no grain; "reduce motion" makes the camera follow the scroll exactly and the machines hold still. Loading
      bar: "Opening the shop… N%". Home page: "Step inside in 3D" button in the hero.
- [x] **10** Swapping in the real dad: written steps from his photo to a realistic rigged model with the same
      animations, replacing the sample `.glb`. Plus swapping in a bought car, if ever wanted.
      Done: `docs/3d-story-real-dad.md`; `npm run story:dad -- --model <file>` takes any Mixamo-skeleton model.
