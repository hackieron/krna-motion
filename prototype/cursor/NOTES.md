# Water cursor (approved by the owner)

Build after step 3, before step 4. Look: `../stills/cursor.webp`. Source:
`slosh.js`. `demo.html` plays a scripted path when `go(frames)` is called.

- Replaces the drop drawn in `dist/pointer.js`. Keep what that file already does:
  joining the water and the droplet buttons, click ripples, `kick`, hiding over
  text fields, dialogs, video and the project viewer.
- The main drop stays exactly on the pointer. Mouse only, off for reduced
  motion and lite, with the normal cursor as fallback when WebGL 2 is missing.
- Calmer over paragraphs: a smaller drop and little splashing, so reading is
  not disturbed.
- Take `dt` and quality from `motion.js`. Stop drawing once everything has
  merged and settled, and when the pointer leaves or the tab is hidden.
- Handle long frames: clamp `dt`, or fast moves will fling drops too far.
- Not tested on a real GPU.
