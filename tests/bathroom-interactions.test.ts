import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { ACTIVITIES, isAvailableForItem, isTaken, makeWalkable, pickSpot, spotsFor } from '../src/game/interactions';
import { usesBathingAppearance } from '../src/game/avatarRenderer';

const bathroom = DEFAULT_FURNITURE.filter((item) => item.room === 'bathroom');
const item = (type: string) => {
  const found = bathroom.find((furniture) => furniture.item_type === type);
  assert.ok(found);
  return found;
};
const actions = (type: string) => ACTIVITIES
  .filter(([kind, , types]) => types.includes(type) && isAvailableForItem(kind, item(type)))
  .map(([kind]) => kind);

test('the bathing appearance applies only while bathing or showering', () => {
  assert.equal(usesBathingAppearance('bathe'), true);
  assert.equal(usesBathingAppearance('shower'), true);
  for (const action of ['idle', 'walk', 'relax', 'toilet', 'wash_face'] as const) {
    assert.equal(usesBathingAppearance(action), false);
  }
});

test('bathroom furniture exposes only its requested actions', () => {
  assert.deepEqual(actions('bathtub'), ['shower', 'condition_hair', 'bathe']);
  assert.deepEqual(actions('toilet'), ['toilet', 'flush']);
  assert.deepEqual(actions('basin'), ['toothbrush', 'wash_face', 'face_mask', 'mirror']);
  assert.deepEqual(actions('basket'), []);
  assert.deepEqual(actions('rug'), []);
});

test('bath and shower share an exclusive reachable tub slot', () => {
  const bath = spotsFor('bathe', DEFAULT_FURNITURE).find((s) => s.item.id === item('bathtub').id);
  const shower = spotsFor('shower', DEFAULT_FURNITURE).find((s) => s.item.id === item('bathtub').id);
  assert.ok(bath);
  assert.ok(shower);
  assert.equal(bath.id, shower.id);
  assert.ok(isTaken(shower, [{ spot: bath.id }]));
  assert.equal(typeof pickSpot([shower], { x: 28, y: 6 }, 'bathroom', DEFAULT_FURNITURE, []), 'object');
});

test('toilet use sits on the bowl, facing away, and returns to a walkable approach', () => {
  const toilet = item('toilet');
  const spots = spotsFor('toilet', DEFAULT_FURNITURE).filter((spot) => spot.item.id === toilet.id);
  assert.equal(spots.length, 1);
  const [spot] = spots;
  assert.equal(spot.x, toilet.grid_x);
  assert.equal(spot.y, toilet.grid_y + 0.35);
  assert.equal(spot.face, 'down');
  assert.ok(spot.approach.length);
  assert.ok(spot.approach.every((p) => p.y >= toilet.grid_y + (toilet.h ?? 1)
    && makeWalkable(DEFAULT_FURNITURE)(p.x, p.y)));
  const choice = pickSpot(spots, { x: 32, y: 7 }, 'bathroom', DEFAULT_FURNITURE, []);
  assert.equal(typeof choice, 'object');
  if (typeof choice === 'object') {
    assert.ok(spot.approach.some((p) => p.x === choice.stand.x && p.y === choice.stand.y));
    assert.ok(isTaken(spot, [{ spot: spot.id }]));
  }
});

test('toilet seat moves with the furniture', () => {
  const toilet = { ...item('toilet'), grid_x: 30, grid_y: 6 };
  const [spot] = spotsFor('toilet', [toilet]);
  assert.ok(spot);
  assert.equal(spot.x, toilet.grid_x);
  assert.equal(spot.y, toilet.grid_y + 0.35);
});

test('sink actions share a single occupied slot regardless of approach', () => {
  const brushing = spotsFor('toothbrush', DEFAULT_FURNITURE).filter((s) => s.item.id === item('basin').id);
  const washing = spotsFor('wash_face', DEFAULT_FURNITURE).filter((s) => s.item.id === item('basin').id);
  assert.ok(brushing.length && washing.length);
  assert.ok(washing.every((spot) => isTaken(spot, [{ spot: brushing[0].id }])));
});

test('bathroom restrictions do not suppress a rug in another room', () => {
  const livingRug = { ...item('rug'), room: 'living' as const };
  assert.equal(isAvailableForItem('sweep', livingRug), true);
  assert.equal(isAvailableForItem('sweep', item('rug')), false);
});
