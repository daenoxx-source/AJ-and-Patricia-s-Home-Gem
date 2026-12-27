import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import measurements from '../src/data/furnitureMeasurements.json';
import { CUSTOM_FURNITURE_SPRITES } from '../src/data/customFurnitureSprites';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { STORAGE_CATALOG } from '../src/data/storageSprites';
import { ALL_DIRECTIONAL_TEXTURES } from '../src/data/directionalSprites';
import { artworkSurfaceBounds, artworkSurfaceClosestPoint, artworkSurfacePoint, artworkSurfaceRise, furnitureCollisionCells, furnitureGeometry } from '../src/game/spatial';
import { makeWalkable, pickSpot, spotsFor } from '../src/game/interactions';

type Rect = { x: number; y: number; width: number; height: number };
const entries: Record<string, {
  src: string;
  sourceWidth: number;
  sourceHeight: number;
  visibleBounds: Rect;
  surfaces: { kind: string; bounds: Rect; inferred?: boolean }[];
  projectedCollision: Rect[];
}> = measurements;

function assertWithin(inner: Rect, outer: Rect, label: string) {
  assert.ok(inner.width > 0 && inner.height > 0, label);
  assert.ok(inner.x >= outer.x && inner.y >= outer.y, label);
  assert.ok(inner.x + inner.width <= outer.x + outer.width + 0.02, label);
  assert.ok(inner.y + inner.height <= outer.y + outer.height + 0.02, label);
}

test('measurements cover all house and storage sprites and fit their source images', () => {
  const expected = new Map([
    ...Object.entries(CUSTOM_FURNITURE_SPRITES).map(([id, spec]) => [id, spec.src] as const),
    ...STORAGE_CATALOG.map((entry) => [entry.id, entry.src] as const),
    ...ALL_DIRECTIONAL_TEXTURES.map((entry) => [entry.texKey, entry.src] as const),
  ]);
  assert.deepEqual(new Set(Object.keys(entries)), new Set(expected.keys()));
  for (const item of DEFAULT_FURNITURE) {
    assert.ok(entries[item.spriteKey ?? item.id], item.id);
  }
  for (const [id, src] of expected) {
    const entry = entries[id];
    assert.equal(entry.src, src);
    const png = readFileSync(`public/${src}`);
    assert.equal(png.readUInt32BE(16), entry.sourceWidth, id);
    assert.equal(png.readUInt32BE(20), entry.sourceHeight, id);
    assertWithin(entry.visibleBounds, { x: 0, y: 0, width: entry.sourceWidth, height: entry.sourceHeight }, id);
    for (const surface of entry.surfaces) assertWithin(surface.bounds, entry.visibleBounds, id);
    for (const collision of entry.projectedCollision) assertWithin(collision, entry.visibleBounds, id);
  }
});

test('cushions, mattress, swing and walkable decorations have distinct estimated regions', () => {
  assert.equal(entries.v6_bedroom_1_.surfaces[0].kind, 'mattress');
  assert.equal(entries.v6_living_0_.surfaces[0].kind, 'cushion');
  assert.equal(entries.v6_theater_2_back.surfaces.length, 2);
  assert.equal(entries.v6_theater_2_back.projectedCollision.length, 2);
  assert.deepEqual(entries.v6_living_16_deck_swing, entries.storage_deck_swing);
  assert.equal(entries.storage_rug.projectedCollision.length, 0);
  assert.equal(entries.storage_hanging_plant.projectedCollision.length, 0);
  for (const id of ['storage_sofa_pink_back', 'storage_sofa_red_back', 'dir_sofa_pink_back',
    'dir_sofa_red_back', 'dir_armchair_back', 'dir_armchair_leather_back', 'dir_chair_back', 'dir_bed_back']) {
    assert.equal(entries[id].surfaces[0].inferred, true, id);
  }
});

test('measured collision regions follow furniture movement, scaling and directional art', () => {
  const swing = DEFAULT_FURNITURE.find((item) => item.id === 'v6_living_16_deck_swing')!;
  const initial = furnitureGeometry(swing).collisions[0];
  const moved = furnitureGeometry({ ...swing, grid_x: swing.grid_x + 2, grid_y: swing.grid_y + 1 }).collisions[0];
  assert.ok(Math.abs(moved.x - initial.x - 2) < 1e-9);
  assert.ok(Math.abs(moved.y - initial.y - 1) < 1e-9);
  const scaled = furnitureGeometry({ ...swing, scale: 1.5 }).collisions[0];
  assert.ok(Math.abs(scaled.w - initial.w * 1.5) < 1e-9);
  assert.ok(Math.abs(scaled.h - initial.h * 1.5) < 1e-9);
  const sofa = DEFAULT_FURNITURE.find((item) => item.id === 'v6_living_0_')!;
  assert.notDeepEqual(furnitureGeometry({ ...sofa, rotation: 90 }).collisions, furnitureGeometry(sofa).collisions);
  assert.equal(furnitureGeometry(DEFAULT_FURNITURE.find((item) => item.id === 'v6_theater_2_back')!).collisions.length, 2);
  const wallArt = { ...DEFAULT_FURNITURE.find((item) => item.id === 'v6_living_15_art')!, grid_x: 20, grid_y: 17 };
  assert.deepEqual(furnitureCollisionCells(wallArt), []);
  assert.equal(makeWalkable([wallArt])(20, 17), true);
  const cells = furnitureCollisionCells(swing);
  assert.ok(cells.length);
  assert.equal(makeWalkable([swing])(cells[0].x, cells[0].y), false);
});

test('representative furniture actions remain reachable from the living room', () => {
  const cases = [
    ['sit', 'v6_living_0_'], ['sit', 'v6_living_16_deck_swing'], ['lie', 'v6_bedroom_1_'],
    ['sit', 'v6_theater_2_back'], ['sit', 'v6_library_3_'], ['cook', 'v6_kitchen_0_'],
    ['open_fridge', 'v6_kitchen_2_'], ['wash_dishes', 'v6_kitchen_3_'],
    ['toilet', 'v6_bathroom_1_'], ['bathe', 'v6_bathroom_0_'],
    ['water', 'v6_bedroom_8_plant_tl'], ['water', 'v6_living_19_deck_plant_br'],
    ['admire', 'v6_bedroom_10_art'], ['tidy', 'v6_bedroom_0_'],
  ] as const;
  for (const [action, id] of cases) {
    const spots = spotsFor(action, DEFAULT_FURNITURE).filter((spot) => spot.item.id === id);
    const choice = pickSpot(spots, { x: 22, y: 20 }, 'living', DEFAULT_FURNITURE, [], { nearestAcrossRooms: true });
    assert.equal(typeof choice, 'object', `${action} ${id}: ${choice}`);
  }
});

test('standing actions favor a nearby approach over a distant search-ring tile', () => {
  const fireplace = DEFAULT_FURNITURE.find((item) => item.id === 'v6_library_1_')!;
  const spots = spotsFor('warm', [fireplace]);
  const choice = pickSpot(spots, { x: 15, y: 8 }, 'library', [fireplace], []);
  assert.equal(typeof choice, 'object');
  if (typeof choice === 'object') assert.equal(choice.spot.approachDistance, 1);
});

test('surface effect targets follow rotation, flip, and sprite size', () => {
  const desk = DEFAULT_FURNITURE.find((item) => item.id === 'v6_bedroom_5_')!;
  const art = { x: 200, y: 300, width: 122, height: 128, angle: 0, flipX: false, directional: false };
  const point = artworkSurfaceClosestPoint(desk, art, 'top', { x: 300, y: 300 });
  assert.ok(point);
  const rotated = artworkSurfaceClosestPoint(desk, { ...art, angle: 90 }, 'top', { x: 200, y: 400 });
  assert.ok(rotated);
  assert.ok(Math.abs(rotated.x - (art.x - (point.y - art.y))) < 1e-8);
  assert.ok(Math.abs(rotated.y - (art.y + (point.x - art.x))) < 1e-8);
  const flipped = artworkSurfaceClosestPoint(desk, { ...art, flipX: true }, 'top', { x: 100, y: 300 });
  assert.ok(flipped);
  assert.ok(Math.abs(flipped.x - (2 * art.x - point.x)) < 1e-8);
  assert.ok(Math.abs(flipped.y - point.y) < 1e-8);
  assert.equal(artworkSurfaceClosestPoint(desk, art, 'door', { x: 200, y: 300 }), undefined);
});

test('cat bowl food surface follows its artwork and the legacy paired bowl food side', () => {
  const paired = DEFAULT_FURNITURE.find((item) => item.spriteKey === 'storage_bowls')!;
  const catBowl = { ...paired, id: 'cat-bowl-test', spriteKey: 'storage_cat_bowl' };
  const art = { x: 200, y: 300, width: 60, height: 24, angle: 0, flipX: false, directional: false };
  const center = artworkSurfacePoint(catBowl, art, 'interior')!;
  assert.ok(Math.abs(center.x - 199.6) < 0.01);
  const foodSide = artworkSurfacePoint(paired, art, 'interior', 0.75)!;
  assert.ok(foodSide.x > art.x);
  const flipped = artworkSurfacePoint(paired, { ...art, flipX: true }, 'interior', 0.75)!;
  assert.ok(Math.abs(flipped.x - (2 * art.x - foodSide.x)) < 1e-8);
  const rotated = artworkSurfacePoint(paired, { ...art, angle: 90 }, 'interior', 0.75)!;
  assert.ok(Math.abs(rotated.y - (art.y + foodSide.x - art.x)) < 1e-8);
});

test('fridge door measurements scale with the rendered artwork', () => {
  const fridge = DEFAULT_FURNITURE.find((item) => item.id === 'v6_kitchen_2_')!;
  const art = { x: 0, y: 0, width: 155, height: 280, angle: 0, flipX: false, directional: false };
  const door = artworkSurfaceBounds(fridge, art, 'door');
  assert.ok(door);
  assert.ok(Math.abs(door.x + 17.5) < 1e-8 && Math.abs(door.y - 7) < 1e-8);
  assert.ok(Math.abs(door.width - 88) < 1e-8 && Math.abs(door.height - 115) < 1e-8);
  assert.equal(artworkSurfaceRise(fridge, art, 'door'), 37);
  assert.equal(artworkSurfaceRise(fridge, { ...art, height: 140 }, 'door'), 18.5);
});
