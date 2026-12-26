# Phase 1 Spatial Integration Dependency Map

## Existing architecture

- `src/game/HouseScene.ts` owns the Phaser scene, local movement, keyboard/touch input,
  character containers, furniture rendering, interaction settlement, depth sorting,
  camera positioning, and local/remote character state.
- `src/game/interactions.ts` derives interaction spots and A* approach points from
  furniture dimensions and room membership. It is the primary legacy interaction
  coordinator.
- `src/game/pathfinding.ts` provides grid A* path calculation. It is separate from
  furniture geometry and currently relies on a walkability callback.
- `src/game/animations.ts` renders action props and the bed quilt. It derives coverage
  and scale from the active character sprite.
- `src/game/avatarRenderer.ts` and `src/game/spriteAtlas.ts` own character appearance,
  frame dimensions, tinting, and sheet metadata.
- `src/game/pixelArt.ts` and `src/data/directionalSprites.ts` support fallback art and
  directional furniture rendering.
- `src/data/defaultHouse.ts` owns room zones, doorways, grid dimensions, furniture
  defaults, and coarse footprint sizes.
- `src/data/customFurnitureSprites.ts` owns actual custom sprite draw sizes, offsets,
  modes, and depth overrides.
- `src/data/storageSprites.ts` owns catalog items that can become runtime furniture.
- `src/App.tsx` owns React state, save/load, furniture broadcasts, presence, and
  animation-state synchronization.
- Supabase is used for presence/broadcast state and optional furniture/pet persistence.
  Multiplayer movement is not database-driven per frame.

## Current dependencies

1. Character movement:
   `App` touch/gait state -> `HouseScene.handleWasd` / `stepPlayerAlongPath` ->
   `interactions.pickSpot` -> `pathfinding.findPathAStar` -> `HouseScene.pose` ->
   `avatarRenderer` / `animations` -> `App.onMovePlayer`.

2. Furniture interaction:
   `App` action menu -> `HouseScene.doAction` -> `HouseScene.spots` ->
   `interactions.spotsFor` / `pickSpot` -> A* approach point -> `settle` ->
   `HouseScene.pose` -> synchronized `PlayerPresenceState.spot/action/face`.

3. Furniture rendering:
   `FurnitureItem` -> `customFurnitureSprites` or fallback `SPRITE_ATLAS` ->
   `HouseScene.renderFurniture` -> custom/container depth and hitboxes.

4. Multiplayer:
   Supabase channel presence/broadcast -> `App.livesRef` ->
   `HouseScene.updateRemotePlayers` -> `HouseScene.pose` ->
   remote sprite/action/depth rendering.

## Known coupling and legacy gaps

- Grid movement is currently integer/tile based while rendered character and furniture
  positions include fractional and sprite-offset positions.
- `makeWalkable` uses coarse `SIZES`, while custom sprite rendering has independent
  dimensions and offsets.
- `spotsFor` derives furniture anchors independently per action; there is no reusable
  shared furniture geometry API.
- Furniture movement and resizing update spots, but the static scene floor map is not
  fully rebuilt from furniture geometry in every update path.
- Character collision is implicit in the tile grid. Character rendered dimensions and
  feet/origin are not centrally defined.
- Depth sorting is partly centralized in `pose`, but furniture and interaction depth
  rules still depend on item-specific custom specs or local heuristics.
- Remote cancellation and unavailable interaction slots are handled heuristically;
  meaningful state is synchronized, but destination and transition lifecycle are not
  explicit.
- Bed coverage is calculated in `HouseScene.sleepCoverFor` and duplicated in
  `animations.animate`; it is coupled to the specific bed close to the character.
- `drawSofaBack` is legacy/fallback-only in the custom-house branch and has no general
  foreground/background layer model.

## Required migration surfaces

- New shared spatial module:
  character dimensions, furniture geometry, interaction anchors, collision footprint,
  rendered bounds, and world/grid conversion.
- `src/game/interactions.ts`: consume shared geometry and expose stable, reusable anchors.
- `src/game/pathfinding.ts`: no interface change; retain A* as the path primitive.
- `src/game/HouseScene.ts`: consume shared geometry for movement, settlement, collision,
  depth, bed coverage, and cancel/recovery behavior.
- `src/data/defaultHouse.ts`: keep as source for coarse footprints and add no competing
  universal collision assumptions.
- `src/App.tsx`: add synchronized movement destination/transition fields if retained
  for remote cancellation/conflict handling.
- `src/types/game.ts`: extend presence state backward-compatibly if explicit
  destination/interaction lifecycle fields are added.
- `src/utils/playerProgress.ts`: retain existing saved positions and add no required
  migration for grid-based profiles.

## Implementation order

1. Add centralized spatial types and geometry helpers.
2. Migrate interaction spot and walkability calculations to shared geometry.
3. Add transition-safe interaction cancellation and occupied-anchor checks.
4. Migrate character and furniture position/depth calculations to shared world units.
5. Add focused TypeScript build and interaction-geometry tests.
