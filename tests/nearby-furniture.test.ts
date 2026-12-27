import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isNearFurniture, spotsFor } from '../src/game/interactions';
import type { FurnitureItem } from '../src/types/game';

test('nearby furniture actions do not appear at distant pathfinding approaches', () => {
  const desk: FurnitureItem = {
    id: 'nearby-test-desk', item_type: 'desk', room: 'living',
    grid_x: 18, grid_y: 17, w: 1, h: 1, rotation: 0,
  };
  const spots = spotsFor('write', [desk]);
  assert.ok(spots.some((spot) => spot.approach.some((point) => point.x === 15 && point.y === 17)));
  assert.equal(isNearFurniture(desk, { x: 15, y: 17 }), false);
  assert.equal(isNearFurniture(desk, { x: 17, y: 17 }), true);
  assert.equal(isNearFurniture({ ...desk, grid_x: 22 }, { x: 17, y: 17 }), false);
});
