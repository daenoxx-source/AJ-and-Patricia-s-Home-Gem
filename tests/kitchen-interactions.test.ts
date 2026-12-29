import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { isAvailableForItem, isTaken, pickSpot, spotsFor } from '../src/game/interactions';
import {
  drawDiningMeal,
  fridgeDrinkGrabbed,
  fridgeOpenAmount,
  fridgeSipOpenAmount,
  FRIDGE_DURATION,
  kitchenEffectPosition,
  SIP_FRIDGE_DURATION,
} from '../src/game/kitchenEffects';
import { chairAnchors, diningSeatDepth } from '../src/game/spatial';
import { diningSeatCropHeight, EIGHT_VIEW_HEIGHT, EIGHT_VIEW_SEATED_HIP_Y } from '../src/game/avatarViews';

const kitchen = DEFAULT_FURNITURE.filter((item) => item.room === 'kitchen');
const item = (type: string) => {
  const found = kitchen.find((furniture) => furniture.item_type === type);
  assert.ok(found);
  return found;
};

test('dining eat actions use chair slots while Drink (sip) is strictly bound to the fridge', () => {
  const chairs = kitchen.filter((furniture) => furniture.item_type === 'chair');
  for (const chair of chairs) {
    const sit = spotsFor('sit', DEFAULT_FURNITURE).find((spot) => spot.item.id === chair.id);
    const eat = spotsFor('eat', DEFAULT_FURNITURE).find((spot) => spot.item.id === chair.id);
    assert.ok(sit && eat);
    assert.equal(sit.id, eat.id);
    assert.deepEqual([sit.x, sit.y], [eat.x, eat.y]);
    assert.ok(Math.abs(sit.y - (chair.grid_y - 0.2)) < 1e-9);
    assert.ok(sit.approach.length && sit.approach.every((point) =>
      point.x !== Math.round(sit.x) || point.y !== Math.round(sit.y)));
    assert.equal(sit.face, 'down');
    assert.equal(eat.face, sit.face);
    assert.ok(isTaken(eat, [{ spot: sit.id }]));
    assert.equal(typeof pickSpot([eat], { x: 4, y: 21 }, 'kitchen', DEFAULT_FURNITURE, []), 'object');
    assert.equal(isAvailableForItem('sip', chair), false);
    assert.equal(spotsFor('sip', DEFAULT_FURNITURE).some((spot) => spot.item.id === chair.id), false);
  }
  const fridge = item('fridge');
  assert.equal(isAvailableForItem('sip', fridge), true);
  const sipSpots = spotsFor('sip', DEFAULT_FURNITURE);
  assert.ok(sipSpots.length > 0);
  assert.ok(sipSpots.every((spot) => spot.item.id === fridge.id));
  assert.ok(sipSpots.every((spot) => spot.face === 'up'));
  assert.ok(sipSpots.every((spot) => spot.y >= fridge.grid_y + (fridge.h ?? 1)));
});

test('dining seat adjustment follows moved chairs without changing other seats', () => {
  const chair = item('chair');
  const moved = { ...chair, grid_y: chair.grid_y + 3 };
  assert.ok(Math.abs(chairAnchors(moved, 'right', 'dining_table')[0].y - (moved.grid_y - 0.2)) < 1e-9);
  assert.ok(Math.abs(chairAnchors(moved, 'right')[0].y - (moved.grid_y + 0.1)) < 1e-9);
  const otherRoom = { ...moved, room: 'living' as const };
  assert.ok(Math.abs(chairAnchors(otherRoom, 'right', 'dining_table')[0].y - (moved.grid_y + 0.1)) < 1e-9);
});

test('dining players render in front of their chair while respecting table depth', () => {
  assert.equal(diningSeatDepth(28, 30, true), 29.5);
  assert.equal(diningSeatDepth(30, 29, true), 30.3);
  assert.equal(diningSeatDepth(28, 30, false), 30.5);
  assert.equal(diningSeatDepth(18, 19, true), 18.5);
});

test('dining sitters are cropped just below the hips for each seated sprite style', () => {
  assert.equal(diningSeatCropHeight(EIGHT_VIEW_HEIGHT, 'eight'), EIGHT_VIEW_SEATED_HIP_Y + 4);
  assert.equal(diningSeatCropHeight(151 + 18, 'front'), Math.round(151 * 0.69) + 4);
  assert.equal(diningSeatCropHeight(150, 'atlas'), 108);
  assert.equal(diningSeatCropHeight(128, 'fallback'), 112);
});

test('meals are placed on the table near each diner', () => {
  const ellipses: { x: number; y: number; width: number; height: number }[] = [];
  const graphics = {
    fillStyle: () => ({
      fillEllipse: (x: number, y: number, width: number, height: number) => {
        ellipses.push({ x, y, width, height });
      },
    }),
  };
  const table = { x: 100, y: 200, width: 100, height: 80 };
  drawDiningMeal(graphics, table, { x: 110, y: 180 });
  drawDiningMeal(graphics, table, { x: 190, y: 300 });
  assert.equal(ellipses.length, 8);
  assert.deepEqual([ellipses[1].x, ellipses[1].y], [115, 216]);
  assert.deepEqual([ellipses[5].x, ellipses[5].y], [185, 236]);
  assert.ok(ellipses.every((ellipse) => ellipse.width > 0 && ellipse.height > 0));
});

test('cooking and washing effects use the measured work surface when available', () => {
  const art = { x: 0, y: 0, width: 100, height: 100 };
  const surface = { x: 20, y: 30, width: 40, height: 20 };
  assert.deepEqual(kitchenEffectPosition('wash_dishes', art, surface), { x: 40, y: 40 });
  assert.deepEqual(kitchenEffectPosition('cook', art, surface), { x: 45.6, y: 40 });
  assert.deepEqual(kitchenEffectPosition('cook', art), { x: 64, y: 43 });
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

test('fridge sip sequence opens door, hides chilled drink on grab, and shuts smoothly', () => {
  assert.equal(SIP_FRIDGE_DURATION, 5600);
  assert.equal(fridgeSipOpenAmount(0), 0);
  assert.equal(fridgeSipOpenAmount(350), 0.5);
  assert.equal(fridgeSipOpenAmount(700), 1);
  assert.equal(fridgeSipOpenAmount(2100), 1);
  assert.equal(fridgeSipOpenAmount(2800), 0);
  assert.equal(fridgeDrinkGrabbed(1000), false);
  assert.equal(fridgeDrinkGrabbed(1250), true);
});

