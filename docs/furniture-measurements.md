# Furniture artwork measurements

`src/data/furnitureMeasurements.json` inventories the house and storage
furniture artwork. Entries are keyed by the original furniture or storage ID;
duplicates and swapped furniture use their `spriteKey` to identify the source.

All rectangles use source PNG pixels, with `(0, 0)` at the top left. The
`sourceWidth` and `sourceHeight` are image dimensions; `visibleBounds` is the
bounding box of pixels with nonzero alpha. These are measured from the artwork.

`surfaces` and `projectedCollision` are **visual estimates**, not measured 3D
dimensions. A surface marks a visible seat cushion, mattress, tabletop,
interior, or floor covering. Multiple rectangles describe separate areas, such
as the theater sectional. An empty surface list means there is no visible
usable surface; for example, the backs of storage sofas do not show cushions.

`projectedCollision` approximates where the object contacts or occupies the
floor in the front-view artwork. Multiple rectangles approximate shapes such
as the sectional; an empty list identifies wall-mounted, hanging, and walkable
floor decorations. The rectangles do not encode physical height, vertical
clearance, exact collision shapes, or hidden furniture surfaces.
They must be calibrated against the game's floor plane and transformed for
size, flip, rotation, and directional artwork before use for movement or
interactions. They do not currently change gameplay.

The PNG and WebP furniture assets are corresponding versions of the same
artwork. If either the artwork or its layout changes, remeasure the visible
bounds and review the estimated areas before using these values.
