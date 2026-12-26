import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { isAvailableForItem, isTaken, pickSpot, spotsFor } from '../src/game/interactions';
import { fridgeOpenAmount, FRIDGE_DURATION } from '../src/game/kitchenEffects';

const kitchen = DEFAULT_FURNITURE.filter((item) => item.room === 'kitchen');
const item = (type: string) => {
  const found = kitchen.find((furniture) => furniture.item_type === type);
  assert.ok(found);
  return found;
};

test('dining actions use the same chair slots and face the table', () => {
  const chairs = kitchen.filter((furniture) => furniture.item_type === 'chair');
  for (const chair of chairs) {
    const sit = spotsFor('sit', DEFAULT_FURNITURE).find((spot) => spot.item.id === chair.id);
    const eat = spotsFor('eat', DEFAULT_FURNITURE).find((spot) => spot.item.id === chair.id);
    const drink = spotsFor('sip', DEFAULT_FURNITURE).find((spot) => spot.item.id === chair.id);
    assert.ok(sit && eat && drink);
    assert.equal(sit.id, eat.id);
    assert.equal(eat.id, drink.id);
    assert.deepEqual([sit.x, sit.y], [eat.x, eat.y]);
    assert.deepEqual([sit.x, sit.y], [drink.x, drink.y]);
    assert.equal(sit.face, chair.grid_x < item('dining_table').grid_x ? 'right' : 'left');
    assert.equal(drink.face, sit.face);
    assert.ok(isTaken(drink, [{ spot: sit.id }]));
    assert.equal(typeof pickSpot([eat], { x: 4, y: 21 }, 'kitchen', DEFAULT_FURNITURE, []), 'object');
  }
  assert.equal(isAvailableForItem('sip', item('fridge')), false);
  assert.equal(spotsFor('sip', DEFAULT_FURNITURE).some((spot) => spot.item.id === item('fridge').id), false);
});

test('kitchen appliance actions approach from the front facing their furniture', () => {
  for (const [kind, type] of [['open_fridge', 'fridge'], ['cook', 'stove'], ['wash_dishes', 'sink']] as const) {
    const furniture = item(type);
    const spots = spotsFor(kind, DEFAULT_FURNITURE).filter((spot) => spot.item.id === furniture.id);
    assert.ok(spots.length);
    assert.ok(spots.every((spot) => spot.y >= furniture.grid_y + (furniture.h ?? 1)));
    assert.ok(spots.every((spot) => spot.face === 'up'));
    assert.ok(spots.every((spot) => spot.id === `${furniture.id}#0`));
    assert.equal(typeof pickSpot(spots, { x: 4, y: 21 }, 'kitchen', DEFAULT_FURNITURE, []), 'object');
  }
});

test('fridge door opens, stays open, and closes', () => {
  assert.equal(fridgeOpenAmount(0), 0);
  assert.equal(fridgeOpenAmount(350), 0.5);
  assert.equal(fridgeOpenAmount(700), 1);
  assert.equal(fridgeOpenAmount(2000), 1);
  assert.equal(fridgeOpenAmount(FRIDGE_DURATION - 450), 0.5);
  assert.equal(fridgeOpenAmount(FRIDGE_DURATION), 0);
  assert.equal(fridgeOpenAmount(FRIDGE_DURATION + 1), 0);
});
