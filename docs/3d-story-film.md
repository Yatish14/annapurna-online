# The shop as a film: plan and how to run it

The film is the home page's first section: the hero and the rest of the landing page follow it, and a "Skip the
film" link jumps straight to the hero. Phones (under 768px wide) don't get the film: the page opens on the hero and
none of the videos download. The 3D credits are in the home page's footer. The real-time 3D `/story`
(docs/3d-story-plan.md) is retired and its page is kept commented out in `app/story/page.tsx`; `/story` and the film's
old address `/story/film` both redirect to the home page. This is the second approach, like the reference site
genzwebdeveloper.com: each chapter is rendered in Blender as a short video, and the page moves through the video as you
scroll. A pre-rendered film can use much heavier light, shadows and detail than a phone can draw live, and it plays the
same on every device.

Preview: the home page, **/**, with all seven chapters.

## Chapters

| #  | Shot          | Status                       | What it shows                                                                       |
| -- | ------------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| 01 | `road`        | done (first version, 18 Dec) | from across the street: all of Annapurna Lodge, then up over the railing onto the verandah |
| 02 | `verandah`    | done (first version, 18 Dec) | along the first-floor verandah: railing shadows, the banner, the open shop door     |
| 03 | `desk`        | done (first version, 18 Dec) | inside, from the back of the room to over dad's shoulder at his window desk         |
| 04 | `services`    | done (first version, 18 Dec) | across the back of the room: staff desk, Mee Seva board, wall fan, back desk, copier |
| 05 | `drive`       | built (18 Dec)               | outside: the Carens pulls out from the kerb, round to dad's window, then off down the road |
| 06 | `cabin`       | built (18 Dec)               | inside, from behind the front seats: his hands on the wheel, two gear changes, the road |
| 07 | `finale`      | built (18 Dec)               | evening: from our banner back across the road, dad by the Carens, the whole lodge |

**The drive.** The car is a full copy of `public/story/car.glb`, so its parts can move. A second copy of dad sits at
the wheel with no headphones, playing `Sit_Driving` (a 6-second loop made by `prepare_dad.py`). Only the drive shots
show him; every other shot has the car parked and empty. In those two shots:
- **The car.** It is keyed every frame: still for half a second, then it speeds up to 8 m/s (about 29 km/h) and eases
  from the kerb into the lane.
- **Its moving parts.** The wheels roll by the distance driven. The steering wheel and gear stick follow
  `public/story/drive.json`, the same timing the page's real-time car uses, so they move with his hands.
- **The camera.** It rides with the car: its path is written in the car's own frame (`drive_from` in `SHOTS`).
- **The street.** It carries on to x = 232 for the drive, ending at a T-junction. The autos and the bike on the near
  side of the road are left out of these two shots, so nothing drives through the Carens.

The rooms are rebuilt from the video of the real shop (18 Dec), not from guesses:
- **Verandah.** First floor, light stone tiles, white ornate iron railing on a low wall, square pillars, wires, meter
  boxes and a CCTV dome.
- **Shop front.** A window with posters, a white door, a green doormat with slippers, and the flex banner on the
  verandah's end wall.
- **Inside.** Orange walls.
- **Dad's desk.** The window desk: a white monitor, an Epson printer under a brown towel, a white chair, and the split AC
  on the wall.

The banner reads **Annapurna Graphics & Internet**.

**The outside is Annapurna Lodge**, rebuilt from a Street View picture the user shared (18 Dec; the picture stays on
their PC, not in the repo). The shop is on its first floor.
- **Front.** Pink plaster. Three tall arched windows of blue glass in moulded frames on the floors above; the middle
  one is in a tower that carries the raised Telugu sign "అన్నపూర్ణ లాడ్జి A/C".
- **First floor.** The verandah railing, with our banners tied to it over the shop.
- **Ground floor, left to right.** A clothes and fancy shop, Mobile World, the open steel stairs, an ATM (its board
  names no bank and has no logo), the New Pragathi shoe mart, and the lodge's open entrance hall.
- **Roof.** A railing along the parapet and the stair room's curved roof.
- **Made up.** The street around it: poles, parked two-wheelers, a fruit cart under a blue sheet, traffic.
- **Approximations.** The stairs rise straight back here, where the real ones turn as they climb, and the sizes are
  estimated from the picture.

**The finale** is the same street in the evening: a low orange sun, a dusk sky, a lamp on the lodge's front. Dad
stands by the parked Carens, in the model's own standing loop. No card over it: the hero, just below the film,
has the call button and the floating WhatsApp button is on screen throughout.

## Steps

**F1. Pictures with Telugu.** Run `npm run story:art`, which uses `scripts/story-art.mjs`. Blender can't join Telugu
letters, so the banner, window posters and monitor screen are drawn as web pages in Chromium (Playwright) and saved to
`assets/3d/build/art/`. The monitor shows the website's own dashboard with made-up orders.

**F2. The set.** Run `npm run story:film -- --check`, which uses `scripts/blender/build_film.py`. It builds the
verandah, the shop front, the inside and the street opposite, puts dad (`public/story/dad.glb`) at the desk with his
typing loop, drapes the towel with Blender's cloth simulation, and saves `assets/3d/build/film/film.blend`. `--check`
renders the start, middle and end of each shot into `assets/3d/build/film/check/`. Add `--only road,finale` for some
shots, and `--preview` to render them on the processor (Cycles) instead: rougher, but safe while a shot is rendering.

**F3. Render and encode.**
- Render every frame of a shot as PNGs: `npm run story:film -- --shot verandah --res 1280 --samples 24`.
- Then make the videos: `npm run story:encode`.
- The output is `public/story/film/<shot>.mp4` (H.264, a full picture every 6 frames, so jumping to any moment is quick)
  and `<shot>.jpg` (the first frame, shown while it loads).
- Rendering uses EEVEE on this laptop's graphics, about 10–15 s a frame at 1280×720 with 24 samples, so a 5-second
  shot (120 frames) takes 20–30 minutes.
- Run one render at a time, check stills included. Two at once run out of graphics memory, and one of them crashes
  (EXCEPTION_ACCESS_VIOLATION). If a shot stops part-way, carry on from the next frame with `--frames 39-144`.

**F4. The page.** `components/FilmPlayer.tsx`, placed first in `components/LandingMarkup.tsx`, styles in
`app/film.css`:
- **Scroll to time.** A tall track with a fixed full-screen stage; each chapter owns 3 screens of scrolling.
- **Smoothing.** The video never plays: every animation frame its time is eased towards the scroll's moment.
- **Download first.** Each video is downloaded whole before use, one after another in chapter order, so the first
  chapter is ready soonest and seeking is instant.
- **Text.** The chapter label (number, title, screenplay scene heading) and caption are HTML over the video. It keeps
  clear of the landing's fixed nav (top) and WhatsApp button (bottom right).

## Later

- **Phone versions.** Phones get no film for now. To give them one: render each shot again in a tall frame (e.g.
  720×1280), smaller files, and lift the phone rule in `app/film.css` and `components/FilmPlayer.tsx`.
- **Sound toggle.** Shop ambience, typing, the road.
- **Sharper final.** 1920×1080 and more samples once the chapters are settled.
- **Closer to the lodge.** A few more photos (straight on, the stairs, the roof) would let the sizes and the stairs
  match exactly. The verandah and desk videos were made before the lodge (18 Dec) and were not rendered again: run
  `--shot verandah` and `--shot desk` (about 2 hours together) so the railing banners and pink cladding match.
- **The real dad.** He goes through `prepare_dad.py` (docs/3d-story-real-dad.md), and the film is rendered again.
