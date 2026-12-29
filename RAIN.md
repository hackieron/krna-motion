# Rain sequence

The deployed tree is dist. Serve it with python -m http.server --directory dist.
The entry point is rain.js. The original compiled portfolio is loaded during
the camera move. Both Experience entries are always expanded. The static fallback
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
when its angular span reaches a full turn. In Experience the water traces the card perimeter, passing behind
the upper rim and across the front edge with a velocity-dependent tail. The technology icons supply positions for the split
and reunion. Keep those icons transparent and avoid separate water layers.

The footer loads ocean.js near the viewport. Run python swells.py with
NumPy and Pillow to regenerate the height and slope texture. The projected
WebGL grid combines this field with a time-dependent impact, small rain
waves and spray. The sky and distant shoreline use weather1.webp. The
impact is procedural, with no offline fluid solver or DLSS dependency.

For software graphics and browsers without WebGL 2, tide.mp4 contains a
24 fps capture of the impact scene. The separate swell.mp4 ambient loop
keeps the splash from repeating. Both are muted. Reduced motion uses the
still environment and skips the ocean simulation.
