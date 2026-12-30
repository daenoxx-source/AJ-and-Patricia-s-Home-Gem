/**
 * Art direction brief for AJ & Patricia — Cozy Beach House Sim.
 * The prompt below defines the visual reference and implementation standards.
 */

export const cozyPixelArtArtDirection = String.raw`# VISUAL ART DIRECTION: DETAILED COZY PIXEL-ART HOUSE ENVIRONMENT

Use the provided reference image as the primary visual reference for the game's environment, furniture, architecture, materials, lighting, and overall art direction.

Reproduce a detailed, warm, rustic cottage aesthetic using high-quality, hand-crafted pixel art.

## 1. Camera and perspective

- Use a top-down orthographic 2D camera.
- Maintain a slightly elevated perspective for furniture and environmental objects.
- Keep the floor layout readable and navigable.
- Render furniture with visible front-facing surfaces to communicate depth.
- Avoid introducing strong isometric distortion.
- Preserve the existing game's camera behavior, map dimensions, tile logic, and collision system unless a change is necessary for visual consistency.

## 2. Pixel-art rendering

- Use detailed pixel clusters with controlled outlines.
- Use dark warm-brown outlines instead of pure black wherever appropriate.
- Apply multiple shades to furniture and architectural elements.
- Include subtle highlights and shadows.
- Avoid excessively smooth gradients, vector-like artwork, or blurry textures.
- Maintain consistent pixel density across every asset.
- Avoid mixing crisp pixel art with anti-aliased or painterly assets.
- Keep edges clean at the game's native rendering scale.

## 3. Materials and textures

Give each material its own recognizable pixel-art texture:

- Wood: visible grain, individual floorboards, warm brown shading.
- Fabric: subtle patterns, folds, cushions, and textile detailing.
- Stone: irregular clusters and varied gray-brown shades.
- Brick: individually defined brick patterns.
- Plants: layered foliage with different green tones.
- Ceramic and glass: controlled highlights and material-specific shading.
- Metal: restrained highlights and darker structural edges.

Textures should be detailed enough to add character but not so noisy that they make the environment difficult to read.

## 4. Color palette

Use a warm, earthy palette consisting primarily of:

- Walnut brown.
- Medium wood brown.
- Golden brown.
- Muted beige.
- Terracotta.
- Burgundy.
- Cream.
- Forest green.
- Warm gray and muted stone tones.

Keep saturation controlled. Use brighter colors sparingly for focal details, flowers, fire, lamps, and small decorative objects.

## 5. Lighting and shadows

Use warm ambient lighting with subtle localized light sources.

- Fireplaces and lamps should provide warm orange and golden highlights.
- Maintain consistent light direction and shading logic.
- Use soft pixel-art shadows to anchor furniture and objects to the floor.
- Avoid harsh, photorealistic lighting or excessive bloom.
- Do not make the overall scene too dark; important furniture and walkable areas must remain readable.
- Keep lighting consistent across assets that appear in the same room.

## 6. Furniture and architecture

Create detailed, handcrafted furniture with consistent proportions, outlines, textures, and shading.

Maintain a rustic vintage cottage interior with elements such as:

- Wooden walls and architectural trim.
- Individual floorboards.
- Decorative rugs.
- Bookshelves and cabinets.
- Sofas and armchairs.
- Tables and bedside furniture.
- Lamps and fireplaces.
- Indoor plants.
- Household accessories.

Furniture should have clear silhouettes and visible front-facing surfaces. Preserve enough open floor space for player movement and interaction.

## 7. Room identity and environmental composition

Give each room a distinct but coordinated visual identity through its flooring, furniture, and decorations.

Examples include:

- Living room: wooden floorboards, upholstered seating, rugs, tables, bookshelves, and warm lighting.
- Bedroom: wooden furniture, patterned bedding, bedside lamps, and rugs.
- Kitchen: distinct tile flooring, cabinets, refrigerator, sink, and practical household details.
- Bathroom: lighter tile surfaces, bathtub, and bathroom accessories.
- Veranda or outdoor area: wooden decking, railings, benches, plants, and outdoor furniture.

These are examples, not a restrictive room list. Preserve the existing map layout and adapt the art direction to all current rooms and areas.

## 8. Environmental consistency

Every new sprite must look like it belongs in the same environment.

Match the reference's:

- Pixel density.
- Outline thickness.
- Material treatment.
- Color palette.
- Shading logic.
- Lighting direction.
- Object proportions.
- Detail level.

Do not mix different pixel-art styles or introduce modern flat illustrations, 3D-rendered objects, realistic photographs, or overly simplistic sprites.

## 9. Character and pet consistency

Character sprites and pet sprites must share the same visual language as the environment.

- Keep character scale consistent with furniture and doorways.
- Use clean silhouettes and readable details.
- Maintain consistent outlines, shading, and pixel density.
- Ensure animations do not introduce blurry edges or inconsistent proportions.
- Keep the character visually distinct from the floor and furniture.
- Preserve the established appearance and identity of existing characters and pets.

## 10. Sprite sheet and asset requirements

For every newly generated or updated sprite:

- Use consistent frame dimensions.
- Keep alignment and anchor points consistent.
- Use transparent backgrounds where appropriate.
- Avoid unnecessary transparent padding.
- Match the actual in-game display scale.
- Ensure sprite sheets are compatible with the existing animation and rendering systems.
- Preserve correct depth sorting and layering.
- Check that assets remain crisp at the game's intended scale.

Do not replace existing assets indiscriminately. Inspect the current asset library and update or replace only what is needed. When a sprite sheet is changed, update its references, frame mappings, animation definitions, and related code.

## 11. Final visual objective

The completed environment should resemble a carefully decorated, detailed pixel-art cottage interior from a polished cozy 2D life-simulation game.

Prioritize visual consistency, environmental depth, material definition, readable composition, and a warm, inviting atmosphere.

The reference image is an art-direction guide, not a requirement to copy its exact room layout or furniture placement. Retain the game's own world design and make its visual assets conform to the reference's coherent artistic treatment.

## 12. Important implementation recommendation

Treat the reference as a complete art-direction standard, not just a furniture reference.

The floor tiles, walls, furniture, plants, decorative objects, character sprites, pets, clothing, and animations should all share the same pixel density, outline treatment, shading logic, and warm color palette. This consistency is what will make the game look like one professionally illustrated world rather than a collection of unrelated pixel-art assets.

Before creating or replacing assets, inspect the existing game and establish a small visual consistency guide covering:

1. Native sprite/frame dimensions and in-game scale.
2. Outline color and approximate thickness.
3. Main palette and material-specific colors.
4. Light direction and shadow treatment.
5. Pixel cluster/detail density.
6. Character-to-furniture scale.
7. Floor tile dimensions and repeating texture rules.
8. Layering, anchor points, and depth-sorting conventions.

Use this guide for every new asset. Create a few representative test assets first, integrate them into the actual game, and verify that they match the existing environment at normal gameplay zoom before generating large batches.

Do not increase detail by simply adding more pixels or visual noise. The objective is coherent detail: every texture, highlight, outline, and decorative element should support the same art direction without reducing gameplay readability.

Most importantly, preserve gameplay functionality. Visual updates must not break collision boundaries, walkable paths, furniture interaction zones, object placement, animation timing, or multiplayer synchronization.`;

export default cozyPixelArtArtDirection;
