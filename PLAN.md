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
- [ ] **2. Hero.** Live version of the prototype water in its own module, forest
  and ribbon blend, card removed, device in the middle of the water. Reduced
  internal resolution with a clean upscale, bounded march steps, simpler spray,
  cheaper phone tier. The other sections must keep working.
- [ ] **3. Drop, ring to drop, tech stack.** One water material for ring and
  drop. Ring breaks at its thin tail and gathers into one drop, routed clear of
  About text. Stretch, pinch and split into the skills, labels only after each
  drop settles. Merge back one by one on the way to Experience.
- [ ] **4. Leaf and pond.** Leaf droops under a visible load, drop rolls, hangs,
  snaps free, leaf springs back. Less idle sway, occasional gusts. Constant
  gravity into the pond, matching splash gravity, soft ripples rather than
  spikes, then the ripples reveal contact.
- [ ] **5. Intro and projects.** Rain drop bursts and its splash curls into the
  ring. Calmer camera (about 60% less), no 360 degree device spin between
  projects, device tint and shadow that match the scene.
- [ ] **6. Polish.** Phone pass, lite, reduced motion and fallback pass, asset
  size (`rain.webp`, `deck.glb`, `veins.webp`), pre-blurred background, baked
  leaf shadow, full scroll check both ways, updated `RAIN.md`. List unused files
  for the owner to approve before deleting any.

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
