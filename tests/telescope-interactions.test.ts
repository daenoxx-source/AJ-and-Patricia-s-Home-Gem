import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { isTaken, pickSpot, spotsFor, toward } from '../src/game/interactions';

test('telescope has one shared reservation and reachable approaches facing the instrument', () => {
  const telescope = DEFAULT_FURNITURE.find((item) => item.item_type === 'telescope');
  assert.ok(telescope);
  const spots = spotsFor('stargaze', DEFAULT_FURNITURE).filter((spot) => spot.item.id === telescope.id);
  assert.ok(spots.length);
  assert.equal(new Set(spots.map((spot) => spot.id)).size, 1);
  assert.ok(spots.some((spot) => spot.x === 31 && spot.y === 16 && spot.face === 'right'));
  for (const spot of spots) {
    assert.equal(spot.face, toward(spot, { x: telescope.grid_x, y: telescope.grid_y }));
    assert.ok(isTaken(spot, [{ spot: spots[0].id }]));
  }
  const choice = pickSpot(spots, { x: 29, y: 16 }, 'living', DEFAULT_FURNITURE, []);
  assert.notEqual(typeof choice, 'string');
  assert.equal(pickSpot(spots, { x: 29, y: 16 }, 'living', DEFAULT_FURNITURE, [{ spot: spots[0].id }]), 'taken');
});
