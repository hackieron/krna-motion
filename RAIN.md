# How the water works

`dist` is the deployed site. There is no build step: serve it with
`python -m http.server --directory dist`. A push to `main` deploys it.

The page itself (`dist/assets/index-water.js`, with the devices in
`studio-rain.js`) is compiled React and is only edited in small places.
Everything about water is in readable modules beside it. `PLAN.md` holds the
approved look, the rules for motion and the notes of every step.

## Order of the page

| Part | Module |
| --- | --- |
| Entry point, one frame loop for everything | `rain.js` |
| Clock, gravity, springs, frame pacing and quality | `motion.js` |
| Rain drop that bursts and opens the page | `intro.js` |
| Ring around the devices | `hero.js`, drawn by `water.js` |
| Ring gathers into a drop, drop feeds the tech stack | `stack.js`, drawn by `flow.js` and `water.js` |
| Change of project, the device turns with the text | `stand.js` |
| Drop on the two leaves and into the pond | `descent.js`, leaves by `canopy.js` |
| Pond | `pond.js` |
| Ripple, splash, contact form made of water | `contact.js`, drawn by `spill.js` |
| Sending the form | `form.js` |
| Blue ribbons and forest behind the page | `ribbons.js`, `ink.js`, `camera.js` |
| Water pointer | `pointer.js`, `slosh.js` |
| Water buttons | `buttons.js` |
| Opened project | `surface.js`, `reflection.js` |
| Top bar that hides on the way down | `bar.js` |

## Rules worth knowing

- Scroll only picks a goal. Movement toward it runs on the clock, under one
  gravity, so it always finishes and can turn round at any moment.
- `pace.quality` lowers resolution when frames take too long. After that the
  page gets the class `economy`: 30 frames a second and smaller canvases.
- `?performance=lite` shows still pictures. Reduced motion does too. Without
  WebGL 2 or on a software renderer there are pictures and plain canvas.
- A module is imported with the same `?v=` everywhere, or it is loaded twice.
  Raise the number in every place when the module changes. `index-water.js` is
  imported by `index.html` and by `studio-rain.js`.
- `pond.js` and `spill.js` share the shape of the opening ripple. The pond
  skips what the ripple already covers, so change both together.
- The form goes to Web3Forms. Its access key is public by design. Checks always
  use a mocked service.

## Checks

`tools/capture.js` takes the whole page both ways on desktop and phone,
`tools/frames.js` makes a strip of one movement, `tools/contact.js` tests the
contact section and `tools/pacing.mjs` the frame pacing. Each file starts with
how to use it. They run on a software renderer with a fake clock, so they show
looks and relative cost, never real frame rates.

## Sources

`swells.py` makes the pond's height texture `swell.png`. `prototype` holds the
drawings the owner approved and the pages that rendered them. `Rain.blend`,
`Water.blend`, `water.py`, `encode.py` and `numerals.py` belong to the earlier
version of the site.

Quicksand Variable is under the OFL. Technology marks are from Simple Icons
except the generic angle brackets. The forest and rain plates were generated
for this project.
