# Rain sequence

The deployed tree is dist. Serve it with python -m http.server --directory dist.
The entry point is rain.js. The original compiled portfolio is loaded during
the camera move. Both Experience entries are always expanded. The static fallback
and project gallery remain in place.

Water.blend packs the landscape and the Cycles mesh animation. To regenerate
the frames from the project root, make /tmp/bead3, run blender -b -P water.py
and then python encode.py with Pillow. The animated WebP loops independently
of scrolling. The browser combines those frames with WebGL surface shading
(liquid.js), Canvas rain, ripple and split effects, and CSS glass layers.
The shader samples weather0 and the three product textures. It does not
capture DOM pixels. Reduced motion skips the opening and uses still.webp.

Typography uses Quicksand Variable (OFL). Technology marks are from Simple
Icons except the generic angle brackets. The environment plates were
generated for this project.

The water-body canvas is the only water subject between the rain and the
forest pool. In lens mode its background plays the Blender sequence. In
motion the same canvas shades a distance field. The technology icons supply
the positions for the split and reunion.

canopy.js projects the wet leaf texture onto a bending mesh. Each leaf and
the travelling lens share a midrib curve. The WebGL pass samples the rendered blade through a tapered stream of
water. A damped spring moves the tip as the load shifts. The canvas fallback
uses textured strips and a simplified wet trail. forest.css controls the alternating roles and mobile layout.

The footer loads pond.js near the viewport. Run python swells.py with
NumPy and Pillow to regenerate the height and slope texture. The projected
WebGL grid combines this field with a procedural impact, small rain waves
and spray. woodland.webp supplies the forest and reflections. Browsers
without GPU acceleration use Canvas ripples over the same forest plate.
Reduced motion skips the impact.

camera.js computes the scroll and time dependent view angles and project
colors. Only the project water and technology beads use the color ramps.
The leaf vertex shader and water contact points share one projection.
The transition to the pool samples the forest for clear transmission.

buttons.js uses one WebGL 2 context to render the visible control meshes
into an atlas. Controls retain their native click targets and accessible
labels. pointer.js hit tests the projected stream, project arc and stack
beads. Reduced motion disables the cursor, camera and surface oscillations.

surface.js supplies the expanded project state inside the portfolio root.
The timeline passes the current screenshot stage bounds to rain.js through
window.projectDive so the project orbit can unwind into the reflection.
reflection.js samples the selected screenshot directly on a rippling plane.
The 2D path uses scanlines when WebGL 2 is unavailable. Arrow keys, swipe
and navigation buttons share one screenshot index. Back restores the
original scroll position and focus, and Escape dismisses zoom first.

The gallery water canvas sits above the screenshot, with a transparent
cutout above the contact line. Immersion comes from the difference between
the current image bounds and the water plane. Contact starts the wave
packet and spray. Zoom removes the surface and reveals the entire image.

Rain Bead uses an oblate Blender mesh with ten animated shape keys.
The lens shader adds view-dependent lighting during close-ups. camera.js
uses scroll thresholds with hysteresis and a timed return so stationary
scroll positions never hold the page in the transition. Reduced motion
bypasses the crossings. The pool waits for the camera before impact.
