import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { isTaken, pickSpot, spotsFor, toward } from '../src/game/interactions';
import { getDirectionalOverride } from '../src/data/directionalSprites';
import { nextTelescopeIndex } from '../src/components/TelescopeView';

test('telescope navigation loops in both directions', () => {
  assert.equal(nextTelescopeIndex(0, -1, 7), 6);
  assert.equal(nextTelescopeIndex(6, 1, 7), 0);
  assert.equal(nextTelescopeIndex(2, 1, 7), 3);
  assert.equal(nextTelescopeIndex(2, -1, 7), 1);
});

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

test('the telescope uses its matching eyepiece side when rotated or flipped', () => {
  const telescope = DEFAULT_FURNITURE.find((item) => item.item_type === 'telescope');
  assert.ok(telescope);
  for (const [rotation, flipX, eyeOnLeft] of [
    [0, false, true], [90, false, false], [180, false, false],
    [270, false, true], [0, true, false], [90, true, true],
  ] as const) {
    const item = { ...telescope, grid_x: 20, grid_y: 18, rotation, flipX };
    const spots = spotsFor('stargaze', [item]);
    assert.ok(spots.some((spot) => spot.rank === 0));
    assert.ok(spots.filter((spot) => spot.rank === 0).every((spot) => eyeOnLeft
      ? spot.x < item.grid_x : spot.x > item.grid_x));
    if (rotation !== 0) assert.ok(getDirectionalOverride('storage_telescope', rotation));
  }
});
