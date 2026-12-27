# Furniture artwork measurements

`src/data/furnitureMeasurements.json` inventories the house and storage
furniture artwork, including directional views. Entries are keyed by the
original furniture or storage ID; duplicates and swapped furniture use their
`spriteKey` to identify the source. Directional entries use their texture key.

All rectangles use source PNG pixels, with `(0, 0)` at the top left. The
`sourceWidth` and `sourceHeight` are image dimensions; `visibleBounds` is the
bounding box of pixels with nonzero alpha. These are measured from the artwork.

`surfaces` and `projectedCollision` are **visual estimates**, not measured 3D
dimensions. A surface can mark a visible seat cushion, mattress, tabletop,
interior, floor covering, fireplace hearth, refrigerator door, or estimated
watering target. Door `rise` records the estimated upward slope of an
isometric door in source pixels. Telescope eyepiece and objective regions
are estimated from each view. Multiple rectangles describe separate areas, such
as the theater sectional. An empty surface list means there is no visible
usable surface. Rear-facing seats and beds include `inferred` cushion or mattress
regions projected from their front views; these are not visible measurements.

`projectedCollision` approximates where the object contacts or occupies the
floor in the front-view artwork. Multiple rectangles approximate shapes such
as the sectional; an empty list identifies wall-mounted, hanging, and walkable
floor decorations. The rectangles do not encode physical height, vertical
clearance, exact collision shapes, or hidden furniture surfaces.
The game transforms these projected rectangles for the rendered size, flip,
rotation, and directional artwork and uses them for movement and interaction
approaches. They are estimates on the 2D screen plane, not exact 3D collision
volumes, and the walk grid rounds them to tiles.

Visible seat, mattress, bathtub, and worktop surfaces position the corresponding
avatars or effects. Fireplace and refrigerator effects follow their artwork's
hearth and door, including scale, flip and rotation. Writing, tidying, sweeping
and watering effects use their target surfaces when close enough; otherwise
they retain their avatar-relative positioning. Rear-facing seat avatars are drawn behind the backrest. Other views without a
surface retain the existing fallback positioning. Artwork without a
measurement also retains its existing grid footprint.

Rear-view artwork is opaque: a tall sofa back can hide most of a seated
avatar, and a sleeping avatar can appear over a bed's wooden back rather
than on a visible mattress. These poses need artwork or compositing changes
for accurate occlusion.

The PNG and WebP furniture assets are corresponding versions of the same
artwork. If either the artwork or its layout changes, remeasure the visible
bounds and review the estimated areas before using these values.
