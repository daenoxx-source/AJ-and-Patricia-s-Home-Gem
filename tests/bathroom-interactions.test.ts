import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { ACTIVITIES, isAvailableForItem, isTaken, pickSpot, spotsFor } from '../src/game/interactions';

const bathroom = DEFAULT_FURNITURE.filter((item) => item.room === 'bathroom');
const item = (type: string) => {
  const found = bathroom.find((furniture) => furniture.item_type === type);
  assert.ok(found);
  return found;
};
const actions = (type: string) => ACTIVITIES
  .filter(([kind, , types]) => types.includes(type) && isAvailableForItem(kind, item(type)))
  .map(([kind]) => kind);

test('bathroom furniture exposes only its requested actions', () => {
  assert.deepEqual(actions('bathtub'), ['shower', 'bathe']);
  assert.deepEqual(actions('toilet'), ['toilet']);
  assert.deepEqual(actions('basin'), ['toothbrush', 'wash_face']);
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
