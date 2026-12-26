import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import measurements from '../src/data/furnitureMeasurements.json';
import { CUSTOM_FURNITURE_SPRITES } from '../src/data/customFurnitureSprites';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { STORAGE_CATALOG } from '../src/data/storageSprites';

type Rect = { x: number; y: number; width: number; height: number };
const entries: Record<string, {
  src: string;
  sourceWidth: number;
  sourceHeight: number;
  visibleBounds: Rect;
  surfaces: { kind: string; bounds: Rect }[];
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
  assert.equal(entries.storage_sofa_pink_back.surfaces.length, 0);
});
