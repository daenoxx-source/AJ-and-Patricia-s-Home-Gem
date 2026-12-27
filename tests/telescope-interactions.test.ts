import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { ACTIVITIES, isTaken, pickSpot, spotsFor, toward } from '../src/game/interactions';
import { getDirectionalOverride } from '../src/data/directionalSprites';
import { nextTelescopeIndex, TELESCOPE_VIEWS } from '../src/components/TelescopeView';
import { telescopePose } from '../src/game/animations';
import { furnitureSurfacePosition } from '../src/game/spatial';

test('telescope navigation loops in both directions', () => {
  const count = TELESCOPE_VIEWS.length;
  assert.equal(nextTelescopeIndex(0, -1, count), count - 1);
  assert.equal(nextTelescopeIndex(count - 1, 1, count), 0);
  assert.equal(nextTelescopeIndex(2, 1, count), 3);
  assert.equal(nextTelescopeIndex(2, -1, count), 1);
});

test('the telescope action is labeled Stargaze', () => {
  assert.equal(ACTIVITIES.find(([kind]) => kind === 'stargaze')?.[1], 'Stargaze');
});

test('new constellations have distinct telescope images', () => {
  for (const name of ['Leo', 'Cassiopeia', 'Ursa Major', 'Lyra']) {
    const view = TELESCOPE_VIEWS.find((item) => item.name === name);
    assert.ok(view, `missing ${name}`);
    assert.ok(existsSync(`public${view.image}`), `missing image for ${name}`);
    assert.equal(TELESCOPE_VIEWS.filter((item) => item.image === view.image).length, 1);
  }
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

test('eyepiece and objective follow each directional view, movement, and horizontal flip', () => {
  const telescope = DEFAULT_FURNITURE.find((item) => item.item_type === 'telescope')!;
  for (const rotation of [0, 90, 180, 270]) {
    const item = { ...telescope, rotation };
    const eye = furnitureSurfacePosition(item, 'eyepiece');
    const lens = furnitureSurfacePosition(item, 'objective');
    assert.ok(eye && lens);
    const expectedLeft = rotation === 0 || rotation === 270;
    assert.equal(eye.x < lens.x, expectedLeft);
    const flippedEye = furnitureSurfacePosition({ ...item, flipX: true }, 'eyepiece');
    const flippedLens = furnitureSurfacePosition({ ...item, flipX: true }, 'objective');
    assert.ok(flippedEye && flippedLens);
    assert.equal(flippedEye.x < flippedLens.x, !expectedLeft);
    const moved = furnitureSurfacePosition({ ...item, grid_x: item.grid_x + 2, grid_y: item.grid_y + 1 }, 'eyepiece');
    assert.ok(moved && Math.abs(moved.x - eye.x - 2) < 1e-8 && Math.abs(moved.y - eye.y - 1) < 1e-8);
  }
});

test('telescope pose aligns the avatar eye with a reachable eyepiece', () => {
  for (const x of [-30, 30]) {
    const target = { x, y: -10 };
    const pose = telescopePose(target, 40, 60, 1);
    const radians = pose.angle * Math.PI / 180;
    const eyeX = Math.sign(x) * 4;
    const eyeY = -60 * 0.76;
    assert.ok(Math.abs(pose.x + eyeX * Math.cos(radians) - eyeY * Math.sin(radians) - target.x) < 1e-8);
    assert.ok(Math.abs(pose.y + eyeX * Math.sin(radians) + eyeY * Math.cos(radians) - target.y) < 1e-8);
    assert.ok(Math.sign(pose.angle) === Math.sign(x));
  }
  assert.deepEqual(telescopePose({ x: 30, y: -10 }, 40, 60, 0), { x: 0, y: 10, angle: 0 });
  const distant = telescopePose({ x: 200, y: 200 }, 40, 60, 1);
  assert.ok(Math.hypot(distant.x, distant.y - 10) <= 48 + 1e-8);
});
