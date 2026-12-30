# Living water rebuild

One body of water travels through the whole site: rain drop, hero ring, single
drop, tech stack drops, leaf, pond. Work is split into six steps, run in order,
one session per step, all on branch `claude/bold-mayer-mli4yz`.

## Approved look (do not redesign)

See `prototype/stills/` and run `prototype/render.js`. `hero-a` and `hero-b` are
the current direction and win wherever they differ from the other stills, which
predate the ribbon and colour decisions.

- Water: two fat crescents chasing each other, long thin tails, torn edges,
  fine spray that hugs the rim. Clear and glossy, never pixelated or stony.
  Not a plain tube, and not separate tentacles.
- Colour keeps flowing round the water (green, cyan, blue, violet, some amber).
  Clustered carbonation bubbles rise inside it.
- Forest is always present. The original blue ribbons stay, run behind the
  foliage and cast light on it. The two must blend, not compete.
- The glass card behind the device is removed. Water passes behind and in front
  of the device. Opening a project from the device must still work by pointer,
  touch and keyboard, with a small label such as "HRIS ↗" near the arrows.
- Keep the organic droplet buttons (`dist/buttons.js`).
- Keep the leaf and the pond. The pond must be seen before any ribbons cover it.

## Motion rules

1. Scroll decides where the water goes, physics decides how it gets there.
   Falls and splits finish once triggered, and survive reverse scrolling,
   fast jumps, nav links and resize.
2. One gravity value, one clock, two or three shared spring presets.
3. Stretch follows speed, impact flattens, then a damped wobble. Small drops
   wobble fast, large drops slowly. Visible volume stays about constant.
4. The water never covers text people are reading.

## Constraints

- `dist/` is the deployed site and the only source. The React app and device
  renderer exist only compiled (`dist/assets/*.js`): prefer CSS or the
  hand-written modules, and keep any compiled edit tiny and exact.
- Bump the `?v=` query on every changed module and stylesheet import.
- Pushing to main deploys. Never push to main and never open a pull request.
- Keep `?performance=lite`, `prefers-reduced-motion`, the no-WebGL2 fallback,
  keyboard use and mobile portrait working at every step.
- No new runtime dependencies or build step.
- Cloud sessions have no real GPU. Do not claim an FPS number. Report
  relative costs (draw resolution, march steps, passes) and say what is untested.

## Steps

- [x] **1. Foundation.** Frame pacing in `rain.js` that is right at 60, 75, 90,
  120, 144 and 165 Hz (the 14 ms gate gives 38 fps at 75 Hz). Quality control
  from real cost, with recovery, and economy mode that can switch back off.
  Frame-rate independent smoothing everywhere (`buttons.js` hover). Cache
  uniform locations. A shared `motion.js` for gravity, springs and clock. A
  repeatable capture script in `tools/` covering every section on desktop and
  phone. No intended visual change.
- [x] **2. Hero.** Live version of the prototype water in its own module, forest
  and ribbon blend, card removed, device in the middle of the water. Reduced
  internal resolution with a clean upscale, bounded march steps, simpler spray,
  cheaper phone tier. The other sections must keep working.
- [x] **3. Drop, ring to drop, tech stack.** One water material for ring and
  drop. Ring breaks at its thin tail and gathers into one drop, routed clear of
  About text. The drop then becomes the approved "What flows into the work"
  section, described below. Everything merges back into one drop on the way to
  Experience.
- [x] **Water cursor** (added by the owner between steps 3 and 4). The mouse
  pointer is a sloshing drop that breaks apart in quick moves and gathers again.
  Look: `prototype/stills/cursor.webp`, notes in `prototype/cursor/NOTES.md`.
- [x] **4. Leaf and pond.** Leaf droops under a visible load, drop rolls, hangs,
  snaps free, leaf springs back. Less idle sway, occasional gusts. Constant
  gravity into the pond, matching splash gravity, soft ripples rather than
  spikes, then the ripples reveal contact.
- [x] **5. Intro and projects.** Rain drop bursts and its splash curls into the
  ring. Calmer camera (about 60% less), no 360 degree device spin between
  projects, device tint and shadow that match the scene.
- [x] **Contact** (added by the owner, build between steps 5 and 6). Ripple-shaped
  scene change, camera glide, and a drop that leaps back and becomes the contact
  form. See "Contact section" below.
- [x] **6. Polish.** Phone pass, lite, reduced motion and fallback pass, asset
  size (`rain.webp`, `deck.glb`, `veins.webp`), pre-blurred background, baked
  leaf shadow, full scroll check both ways, updated `RAIN.md`. List unused files
  for the owner to approve before deleting any.

## Tech stack section (approved by the owner)

`prototype/stills/stack-focus.webp` is the approved desktop look. It replaces
`tech-stack.webp`. `stack-phone.webp` is a proposed phone layout the owner has
seen but not commented on. Source: `prototype/tech-stack.html`, `streams.js`,
rendered by `render-stack.js`.

- Title "What flows into the work". The drop lands low in the centre and throws
  up three streams with torn edges and spray, like the hero water. Each stream
  is a project or job, and its technologies swell up on it as drops.
  - HRIS, web application: Laravel, React, MySQL
  - DateMate + Inventory, mobile apps: React Native, Expo, TypeScript
  - Pixel8, client REST APIs: PHP, CodeIgniter, MySQL
- Labels appear only after their drop settles and never overlap a drop, a
  stream or each other. In the still, "TypeScript" sits too close to MySQL.
- Selecting a stream by pointer, touch or keyboard brightens it and dims the
  others. A small panel shows a short description and "Explore project", which
  opens the existing project view. Pixel8 is a job, so its panel has no project
  link. Start with nothing selected and all streams at full strength. Selecting
  again, Escape or scrolling away clears it. The panel must stay readable over
  the ribbons, and all text must exist as real HTML.
- Fix from the still: the base of the water is too blocky and shows a hard
  horizontal seam where dimming starts. Fade the dimming, smooth the base.
- Phone: one stream down the side passing each project in turn.
- Shared tools still need a place: Git, Docker, Postman, VS Code, Claude Code,
  Redis, PostgreSQL, JavaScript, TanStack Query, MapLibre. Until the owner says
  which project used them, show them as a quiet row of small drops labelled as
  tools, with no claim about a project. Do not drop any and do not invent links.

## Contact section (approved by the owner)

Stills: `contact-ripple.webp` (scene change, "copy exactly how this is made"),
`contact-sequence.webp` (drop to form), `contact-splash.webp` (splash close-up),
`contact-form.webp`, `contact-form-phone.webp`. They replace `contact.webp`.
Source: `prototype/contact/demo.html`, rendered by `prototype/contact/render.js`.
The owner has seen all of it. The splash was redrawn after "too unnatural": do not
go back to even spikes, neon colour or a flat cut-out look.

**Scene change.** Replaces the CSS ellipse mask in `ink.js` `contactWave`. The new
scene opens inside the ripple where the drop landed and spreads ring by ring with
the ripple's wavy edge and refraction. It starts at the impact, not 0.75 s later.
Only when the ripple has covered the screen does the camera glide in and settle.
The final scene keeps the forest blended in at both sides.

**Drop to form.** Splash, rebound column throws a drop up, drop leaps out during the
glide, splats into a wobbly sheet, water pulls back from the fields, form is ready.
The splash and rebound are too heavy to march live. Render them ahead as a short
clip with transparency and refraction data, or an equally cheap method, and state
its size. Ripple, camera and form run live. Everything survives reverse scrolling,
fast jumps, nav links and resize, and a visitor who jumps straight to contact gets
a usable form without waiting for the animation.

**Form.** A sheet of water with a thick rounded edge, bubbles and flowing colour.
Each field is a dry patch the water does not cross, like the edge of a spill, with a
few beads left on it, never under the text. The focused field glows and the water
draws back a little. Send is a heavy green drop hanging from the lower edge.
- Real `<form>`, `<label>`, `<input>`, `<textarea>` over the water, with autocomplete
  attributes, visible focus, 16 px or larger field text on phones, and readable
  contrast. The canvas is decoration only. No WebGL2: a plain styled form.
- In the still "Message" touches the edge of its field. Give labels clear room.
- Typing must stay responsive. The sheet may drop its resolution and frame rate,
  and must stop when off screen. The phone keyboard must not restart the scene.
- Title "Let's talk", line "Send it straight from here, or find me on:", then drops
  with visible names: Copy email, Call, LinkedIn, GitHub, Facebook. Coloured drop,
  white icon. There is no "Email me" button. Keep all existing link targets.
- Phone: title, links, then form.

**Sending.** Web3Forms, chosen by the owner. The access key is public by design.
- `<form action="https://api.web3forms.com/submit" method="POST">` with hidden
  `access_key` = `97301cac-1fa3-4ef3-8e44-830609b17a3c`, fields `name`, `email`,
  `message` (all required), a hidden `subject`, and the hidden `botcheck` checkbox.
  It must work as a plain POST when JavaScript fails.
- With JavaScript, send JSON by `fetch` with `Accept: application/json` and stay on
  the page. Success is HTTP 200 with `success: true`. Handle 400, 429, 500, offline
  and a timeout. Block double sends. Announce results with `aria-live`.
- Sending: the water floods the fields, the card curls into a drop and shoots off,
  then "Message sent" with a way to write another. Show this only after a real
  success. On failure the form stays, keeps the text, says what went wrong and points
  to the other contact options. With reduced motion, only the text changes.
- Spam: the service filters on its side. Add `botcheck` and ignore sends within two
  seconds of load. No captcha for now.
- **Test with a mocked endpoint only.** Real submissions email the owner, and one
  real test needs their approval. Cloud sessions get 403 from the API host anyway.

## Log

Each session ticks its step and adds a short note: what changed, decisions the
next step needs, what is untested.

### Step 1, Foundation

- `dist/motion.js` (import it as `./motion.js?v=1` everywhere, a different query
  creates a second clock): `pace` (time, dt, quality, economy), `decay(rate, dt)`,
  `every(seconds)` to limit a layer, `spring(springs.water | droplet | settle)`,
  `GRAVITY`, `fallen`, `fallTime`. `dist/gl.js`: `uniforms(gl, program)`, a cached
  lookup. The springs, gravity and fall helpers are not used by the site yet.
- Pacing draws every nth refresh: 60, 75, 90, 60, 72, 82.5 fps at 60, 75, 90,
  120, 144, 165 Hz. Economy gives 30, 37.5, 30, 30, 36, 33.
- Multiply new water passes by `pace.quality` (0.55 to 1, or 0.36 to 0.52 in
  economy). It falls after a slow 1.5 s and climbs back when frames are on time.
  Economy leaves on a trial after about 9 s of steady frames, waits longer after
  each failure and stays on after five. Devices with 4 or fewer cores start in
  economy and can now leave it, which downloads `rain.webp` at that point.
- GRAVITY is 2.4 viewport heights/s^2, a starting value nobody has seen in
  motion. Pond and splash still use their own numbers until step 4.
- Checks: `node tools/pacing.mjs` (simulated displays) and
  `node tools/capture.js OUT` (55 to 60 s, 14 shots each on desktop and phone).
  Capture the old and new site, then `--compare A B`. Unchanged code compares at
  0.00, except up to about 0.7% on project shots and faint noise on drop-falls.
- Not changed: `surface.js` and `reflection.js` (their import version is inside
  the compiled app), and the compiled device renderer's own 32 ms gate, which
  gives 25 fps at 75 Hz. Step 5 touches both.
- Untested: any real GPU, phone or high refresh display. The step down in
  quality or the switch out of economy may be visible on real hardware.
- Do not read or grep `dist/assets/*.js` from the shell: a privacy guard can
  refuse it because the site's contact address is inside. Use the Read and Grep
  tools.

### Step 2, Hero

- `dist/water.js`: the water material and renderer, for reuse in step 3. It is a
  displaced mesh, not ray marched, so there are no march steps at all. Per frame:
  shape into a buffer (transform feedback), far walls at half resolution, then
  one shading pass per layer plus point sprites for bubbles and spray.
  `makeWater(canvas,{spine})` takes another GLSL `spine(a)` (center, outward, up,
  width, crest). The mesh is a closed loop today: open streams need end caps or
  widths that reach zero, and merging drops need their own blending.
- `dist/hero.js`: places the ring. One render, two canvases: `#far-water` under
  the page and `#near-water` inside `.theater`, above the device, below the text.
  `ringAt` repeats the spine in JS for pointer hits: keep both in step.
- What it refracts: a small canvas redrawn about 16 times a second from
  `woodland.webp` and the live ribbons, plus `product-N.webp` standing in for the
  3D device. The real device canvas cannot be read reliably. Thin water is
  slightly transparent, so the true device shows through as well.
- `dist/hero.css`: card hidden, project label beside the arrows (still part of
  the project button), forest layers. The ribbons canvas is now see-through with
  a glow layer (`#ribbon-light`, off in economy) and near leaves (`#foliage`).
  The forest is on from the end of the intro, so About, tech stack and leaf show
  it too, a little sharper and brighter than before.
- The ring stays through the projects, retracts to a point and hands over to the
  old drop in `liquid.js` when `grown` falls below 0.14. That cross-fade is a
  stopgap: step 3 replaces it with a real break at the tail. The orbit code in
  `liquid.js` is no longer reached and can go with it.
- `rest` and `lane` fade the water near the controls and project text.
- Tiers in `hero.js`: desktop 576x64 mesh, 3700 points; phone 416x52, 1360;
  economy 384x48, 1020. Resolution still follows `pace.quality`.
- Lite and no WebGL 2 use `ring-near.webp` and `ring-far.webp` (103 KB, made by
  `tools/ring.js`). Reduced motion draws one still frame of the real water.
- Relative cost on the software renderer, ring only, old ring = 1: desktop 1.5,
  phone 0.65, economy 0.53. About a third of the desktop figure is pixel work
  (half of the old ring's). The rest is vertices, which a CPU handles badly and a
  GPU well, so this needs a real device to settle.
- Untested: any real GPU or phone. Watch the `color-dodge` glow layer and the
  canvas copy for the near layer first if a phone struggles.

### Step 3, Drop and tech stack

- `dist/flow.js`: a second body for `water.js`, in the ring's own WebGL context
  and with its material. It is one mesh of tubes read from a small table: the
  drop, the streams, and a row of loose drops. Near the drop the vertices are
  pulled onto one blended surface, so joints have no crease. No perspective, no
  ray marching, one layer on `#far-water`.
- `dist/stack.js`: section markup, layout numbers, selection, and the journey.
  `way` counts stops (0 ring, 1 above About, 2 beside it, 3 stack, 4 leaf).
  Scroll picks the goal, springs and GRAVITY do the rest, both ways. A jump over
  several stops skips them. `dist/stack.css` holds the layout. Old column code
  is gone from `rain.js`, `rain.css` and `liquid.js`.
- The ring breaks at a thin tail (`cut`) and gathers in a crest (`anchor`).
  `ringSpine` in `water.js` and `ringAt` in `hero.js` must stay in step.
- For step 4: `rain.js` gives stack.js an `exit` (x, y, r, follow) for the leaf,
  the flight between leaves and the fall into the pond, so the new drop does all
  of these. The leaf still draws its own drop, but now waits for ours (`arrived`),
  which then fades (`veil`). `pale` in stack.js clears the colour on the way.
- For step 5: `liquid.js` is only the lens of the opening now. The ring still
  opens from it by the old cross-fade. It opens as one thick arc, no longer from
  two evenly shrinking ends.
- Pictures for lite and no WebGL 2: `flow-wide.webp`, `flow-tall.webp` (110 KB).
  Run `node tools/stack.js` again after changing the layout or the look.
- `node tools/frames.js` makes a contact sheet of any movement, see its header.
- Copy for DateMate + Inventory and Pixel8 is condensed from existing site text;
  the owner has not seen it. Their panel has two links, one per project.
- Opening a project from the stack drops the `#hash` from the address, or going
  back would scroll to the section an earlier menu link named.
- Relative cost on the software renderer, hero ring = 1: streams 0.51 on desktop
  and 0.42 on phone, the drop alone 0.10. Mesh: desktop 160x44x5, phone 256x32x3.
- Untested: any real GPU or phone, Safari, Firefox, a screen reader, and whether
  the flow shaders cause a hitch at their first use, just after the ring gathers.

### Water cursor

- `dist/slosh.js` draws it, `dist/pointer.js` decides where, how calm and how
  joined. Both are idle on touch devices: the canvas and its WebGL context are
  made at the first mouse move. Until its shader is ready the normal cursor stays.
- The old drop is kept in `pointer.js` (`simple`) for browsers without WebGL 2
  and while the context is lost.
- Near other water a neck reaches over, inside it the drop shrinks to a bead. The
  main drop no longer slides toward the water, it stays on the pointer. Shrinks
  further on the droplet buttons. `quiet` picks the calm places: paragraphs, long
  list items and the stack panel fully, links and buttons by half.
- Changed from the prototype: strands and swallowed drops shrink away instead of
  vanishing, colour is measured from the pointer so it no longer flickers when
  the canvas moves, the leash is 300 px instead of 330 so nothing meets the
  canvas edge, and it comes to rest after about 3 s without movement.
- The normal cursor now also stays over the new project viewer (`.dive`).
- For step 4: `surface()` in `pointer.js` finds the leaf and pond water from
  `leaf.strip` and `pond` in `pointer.update`. Keep those fields.
- Cost: canvas 680 px square at up to 1.5x, following `pace.quality`, split into
  289 cells of which only those with water are shaded: about 5 at rest and 31 in
  wild movement (11%). No drawing at rest, except close to moving water. Economy
  halves the loose drops. One more WebGL context: 9 at most with a project open.
- Checks: `node tools/cursor.js OUT.png --path swing` makes a contact sheet from
  real mouse input. Same number of drops and return time (under 2 s) at 30, 60,
  75 and 144 Hz.
- Untested: any real GPU or high refresh display, Safari, Firefox, how it feels
  in the hand, and the delay behind the system cursor on a slow machine.

### Step 4, Leaf and pond

- `dist/descent.js` (new) says where the drop is after the stack: onto leaf 1,
  leaf 2, into the pond, and back up. `stack.js` still draws it (`exit.own`), so
  one drop with one material makes the whole trip. Scroll picks the stop, then
  GRAVITY moves it in page coordinates. Out of sight it may skip stops and enters
  at the screen edge, which also cures the late drop after a jump.
- Going up, the leaf dips and throws the drop, and the pond lets it go again.
  Phones have two extra stops in the margin, where the drop passes behind the copy.
- `canopy.js` is rewritten: the blade is a curve that turns about its stem, with
  two springs (slow blade, quick tip). Droop at the tip is about 0.09 rad, idle
  sway about a tenth of that, with a gust roughly every 11 s. No texture was
  baked, `veins.webp` was good enough. Leaf green is stronger than before.
- To show the veins, `hero.js` copies the leaf under the drop into the `device`
  texture (`under`), and `close` in `flow.js` makes the water clear there.
- `pond.js`: splash uses GRAVITY, smooth crown, rounded swell, three soft ripple
  trains. `pondDepth` and `pondLine` place the impact, on phones below the buttons.
  `ink.js` opens the last scene as an ellipse from there, 0.75 s after the impact.
- Keep the drop's canvas inside the page (`inside` in stack.js). Past the right
  edge it made phones widen their layout.
- Also fixed: the substitute drop had no size after the ring's context was lost,
  and a leaf that lost its context showed white. It now comes back when restored.
- Reduced motion shows a still drop hanging from the leaf.
- Relative cost of a whole frame on the software renderer, hero ring = 1, before
  in brackets. Phone: leaf 0.35 (0.30), pond 0.89 (0.89), splash 0.98 (0.81),
  measured before the phone pond lost another 15% of its pixels. Desktop: leaf
  0.25 (0.21), pond 0.98 (0.78), splash 0.87 (0.66). No new WebGL context.
- Checked with frame sheets both ways on desktop and phone, and random scrolling.
- Open: on phones the falling drop crosses the contact buttons for a moment (they
  stay clickable), and it passes over the header when it enters from the top.
  Between about 460 and 820 px wide some tool drops of the stack are missing,
  seen once after a resize. That is step 3 code and was left alone.
- Untested: any real GPU or phone, Safari, Firefox, and whether the fixed gravity
  and the weight of the leaf feel right to the owner.

### Step 5, Intro and projects

- `dist/intro.js` (new): rain, a drop that gathers at the top edge, a fall with
  GRAVITY, the burst. It only says where the drop is and how far the splash has
  come. `stack.js` moves it (`led`, `script`), `flow.js` draws the drop and the
  ring draws the splash, so nothing cross-fades. The burst cuts a growing hole in
  `#opening`. About 4 s in all (7.4 before). `LONGEST` ends it if nothing is ready.
- Scroll, key, tap or the button skips it: the rain fades in 0.38 s and the drop
  opens into the ring with the normal spring from wherever it is.
- New ring uniforms in `water.js`: `curl` (height of the arms of a splash), `rough`
  (folds before the ring has grown), `burst` and `pullDown` (the crown of drops),
  `room` (0 to 1, the front makes way for a screen) and `gate` (depth from which
  the water passes in front). `curl` and `room` are repeated in `ringAt`.
- Projects: the ring's front is lower and 42% thinner and its sides pass behind the
  device. The page columns it keeps to (`lane`) now travel with the device, which
  removes the cut edges seen while it changed sides.
- `dist/stand.js` (new) turns the device: 49 degrees aside and out, the next one in
  from the other side, 0.77 s, on the clock. `rain.js` reads `stand.index` and
  `stand.light` so the water refracts the device that is really there.
- Compiled edits, all exact. In `index-water.js`: the import of `stand.js`, the frame
  gate, the hand-over, the scroll transform (no 360) and the `?v=` of
  `studio-rain.js`. In `studio-rain.js`: three colour lines of the device shader.
- `index-water.js` is now imported with `?v=2`, by `index.html` and `studio-rain.js`.
  Both must always name the same version, or the whole app loads twice.
  `LightFlow-rain.js` still imports it without one, but nothing loads that file.
- The device gate now follows `pace`: 30 fps at 60 Hz as before, 37.5 at 75 Hz
  instead of 25, and every water frame while a device turns on a large screen.
- `camera.js`: the camera moves in the opening, between projects and on the way out
  of them are cut by about 60 to 70%. Later sections keep theirs.
- Tool drops missing from 460 to 820 px: real, on a fresh load too. The canvas was as
  wide as the stage (460 px at most) while the tools use the page. Fixed in `box`.
- One WebGL context fewer: `liquid.js` is no longer loaded, and `#water-body` is a
  plain 2D picture for browsers without WebGL 2.
- For step 6, no longer used by the site: `liquid.js`, `rain.webp` (1.4 MB) and
  `LightFlow-rain.js`. Nothing was deleted. `RAIN.md` still describes the old opening.
- `tools/frames.js` has `--intro`, `--skip` and `--site`.
- Relative cost of a whole frame on the software renderer, new against old: phone hero
  1.00, phone project 0.95, desktop hero 1.01, desktop project 0.94, which is within
  noise. With the hero at 1, the opening while the drop hangs and falls is 0.42 on
  phone and 0.29 on desktop. The burst was not measured: it is the ring plus the rain.
- Closing a project also no longer jumps to the section named by a `#hash` in the
  address when it was opened from the hero or a project (step 3 did this for the stack).
- Open: the small floating screens still cover a corner of the devices, as before.
- Untested: any real GPU, phone or high refresh display, Safari, Firefox, and how
  the first use of the flow shader behaves while the drop gathers.

### Contact

- `dist/form.js` (new): the form as plain HTML, sending, validation and every result.
  The form itself is written in `index.html`, where it works as a plain POST without
  JavaScript. The module moves that same element into the section, so typed text stays.
  It knows nothing about the water and reports through `letter` events.
- `dist/contact.js` (new): what happens when. Two clocks: `open` for the ripple and the
  camera, which runs backwards when the visitor leaves, and one for the water of the form.
  `dist/spill.js` (new): the drawing, in one WebGL context.
- **No clip was needed for the splash.** Crown, threads, column and drop are thin meshes
  that use the shapes and the shading of the drawings, so there is nothing to download
  (0 KB) and it runs at any frame rate. About 90,000 vertices on desktop and 38,000 on
  phones, for 1.5 s. The splash falls a little faster than GRAVITY, as drawn.
- Times after the impact: ripple from 0, drop leaves the column at 0.83 s, page covered
  at about 1.5 s, camera 1.2 to 3 s, splat at about 1.5 s, form ready at about 2.6 s.
- `#contact` links, a jump down the page, or focusing anything in the section skip the
  show: the form is there at once and the water arrives around it.
- While the pond shows, the text of the section waits (`waiting`). If the drop does not
  come within 2.6 s, the section opens by itself.
- `descent.js` keeps the drop in the pond until the form has gone back into it (`hold`)
  and takes it there without a fall after a jump (`skip`). `pond.js` leaves crown and
  column to `spill.js` (`splash`) and its first ripple carries the edge (`lead`). It
  still draws its own splash where contact.js cannot run. The pond no longer zooms at
  the impact: the camera moves after the ripple, as the owner asked.
- `ink.js` still draws the ribbons. Its floor and its mask are only for browsers without
  WebGL 2 and lite, which get a styled form without water.
- An address with a `#section` now really goes there. It never did, because the app is
  drawn after the browser has looked for it. This holds for all sections.
- Differs from the drawings: "Message" has clear room, icons and labels sit on slightly
  darker water, error texts and notes have a dark backing, the header covers the top of
  the page, and phones keep "Back to top" and say "Copy email".
- Relative cost of a whole frame on the software renderer, hero = 1. Phone: pond 1.43,
  splash 1.57, ripple over everything 1.63, splat and camera 0.59, form at rest 0.34.
  Desktop: 1.64, 1.57, 1.69, 0.65, 0.40. The pond is most of it until the page is covered,
  then it stops. At rest the picture is drawn about 30 times a second, about 20 while
  someone types, not at all off screen. Canvas: at most 0.98 million pixels on phones,
  2.2 on desktop, 0.52 in economy. The shape of the water is half of that each way.
- Checks: `node tools/contact.js OUT TEST [phone]`, see its header. The service is always
  mocked. No real submission was made: the key, the delivery and the spam filter are
  untested, and one real test needs the owner's approval.
- Untested: any real GPU or phone, a real on-screen keyboard, autofill, Safari, Firefox, a
  screen reader, and whether the first use of the new shaders causes a hitch.
- Unused by the site, in addition to the list in step 5: nothing new.

### Step 6, polish

- **Top bar** (asked for by the owner): `bar.js` hides it on the way down. It returns on
  the way up, with the mouse at the top edge, for keyboard focus and with its menu open.
- **Projects:** the device begins to turn away while its text fades with the scroll, and
  goes on from there when the project changes. The ring is empty for about one frame in
  strips of 0.05 to 0.08 s, before it was about three.
- **Contact:** example texts wait until their patch is wide enough, drops settle without
  touching, and the email example fits at 844 px. Its canvas stays off until the drop falls.
- **Cost:** `pond.js` skips what the ripple covers. Shaders of the pond and the last scene
  draw once ahead of time, so their first use does not fall into the splash. Forest blur
  and darkness are baked (`forest-far.webp`, `forest-near.webp`), and the leaf has a plain
  shadow, so neither is filtered on every frame. Economy and lite now show the same dark
  blurred forest as everyone else.
- Whole frame on the software renderer, phone, before and after (two single runs; the
  crown was slower in the second): hero 386, 397; pond 550, 452; crown 569, 614; column
  647, 573; ripple over everything 735, 563; splat 250, 212; form at rest 144, 115.
  Measured before the forest was baked.
- **Size**, uncompressed, desktop before 4.62 MB for the first screen, now 4.00 on a phone:
  `veins.webp` waits until the leaves are near and `hoop.webp`, never visible, is not
  loaded. `weather0.webp` loads only when the opening plays. `deck.glb` stays: it is 633 KB
  on disk and 211 KB as sent.
- Checked: scroll both ways on desktop and phone, lite, reduced motion, no WebGL 2, and in
  `tools/contact.js` keys, reverse, hash (phone), reverse, resize, focus, variants, plain,
  hash (desktop). Not checked: a real GPU or phone, Safari, Firefox.
- **Unused files, for the owner to approve before deleting:** `tide.mp4` 6.8 MB, `swell.mp4`
  1.6 MB, `rain.webp` 1.4 MB, `assets/LightFlow-rain.js` 0.4 MB, `liquid.js`. Only named in
  the compiled stylesheet and not loaded: `prism.webp`, `spectrum.webp`, `hoop.webp`, 0.6 MB.
