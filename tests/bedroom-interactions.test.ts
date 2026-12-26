import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { sleepMotion, sleepZSize } from '../src/game/animations';
import { ACTIVITIES, spotsFor } from '../src/game/interactions';

test('the bed offers sleep on two separate spots and no nap option', () => {
  const actions = ACTIVITIES.filter(([, , types]) => types.includes('bed')).map(([kind]) => kind);
  assert.deepEqual(actions, ['lie']);

  const beds = DEFAULT_FURNITURE.filter((item) => item.item_type === 'bed' && item.room === 'bedroom');
  const sleepSpots = spotsFor('lie', DEFAULT_FURNITURE);
  assert.equal(sleepSpots.length, beds.length * 2);
  for (const bed of beds) {
    const spots = sleepSpots.filter((spot) => spot.item.id === bed.id);
    assert.deepEqual(spots.map((spot) => spot.id), [`${bed.id}#0`, `${bed.id}#1`]);
  }
});

test('sleep animation rocks solo avatars and pairs them into a kissing pose', () => {
  const resting = sleepMotion(0, 'up', false);
  const rocking = sleepMotion(1300, 'up', false);
  assert.equal(resting.kissing, false);
  assert.notEqual(resting.angle, rocking.angle);
  assert.equal(resting.x, 0);

  const leftCuddle = sleepMotion(0, 'right', true);
  const rightCuddle = sleepMotion(0, 'left', true);
  assert.equal(Math.abs(leftCuddle.angle), 0);
  assert.equal(Math.abs(rightCuddle.angle), 0);
  assert.equal(leftCuddle.kissing, false);

  const leftKiss = sleepMotion(4500, 'right', true);
  const rightKiss = sleepMotion(4500, 'left', true);
  assert.equal(leftKiss.kissing, true);
  assert.equal(rightKiss.kissing, true);
  assert.ok(Math.abs(leftKiss.angle) < 15);
  assert.ok(Math.abs(rightKiss.angle) < 15);
  assert.ok(leftKiss.angle > 0);
  assert.ok(rightKiss.angle < 0);
  assert.ok(leftKiss.x > 0);
  assert.ok(rightKiss.x < 0);
});

test('sleep Zs shrink as they rise', () => {
  assert.ok(sleepZSize(0) > sleepZSize(1));
});
