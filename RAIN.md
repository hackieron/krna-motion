# Rain sequence

The deployed tree is dist. Serve it with python -m http.server --directory dist.
The entry point is rain.js. The original compiled portfolio is loaded during
the camera move. Its experience accordion starts closed. The static fallback
and project gallery remain in place.

Water.blend packs the landscape and the Cycles mesh animation. To regenerate
the frames from the project root, make /tmp/water2, run blender -b -P water.py
and then python encode.py with Pillow. The animated WebP loops independently
of scrolling. The browser combines those frames with WebGL surface shading
(liquid.js), Canvas rain, ripple and split effects, and CSS glass layers.
The shader samples weather0 and the three product textures. It does not
capture DOM pixels. Reduced motion skips the opening and uses still.webp.

Typography uses Quicksand Variable (OFL). Technology marks are from Simple
Icons except the generic angle brackets. The environment plates were
generated for this project.

The water-body canvas is the only water subject between the rain and the
sea. In lens mode its background plays the Blender sequence. In motion the
same canvas shades a distance field. The arc has two rounded caps that meet
when its angular span reaches a full turn. Experience uses an extending
vertical capsule. The technology icons supply positions for the split
and reunion. Keep those icons transparent and avoid separate water layers.
