import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { sleepMotion, sleepZSize } from '../src/game/animations';
import { ACTIVITIES, spotsFor } from '../src/game/interactions';
import { bedAnchors, bedBlanketCropFraction, bedSleepPlacement, furnitureSurfaceInferred, furnitureSurfacePosition } from '../src/game/spatial';

test('the bed offers sleep on two separate spots and no nap option', () => {
  const actions = ACTIVITIES.filter(([, , types]) => types.includes('bed')).map(([kind]) => kind);
  assert.deepEqual(actions, ['lie', 'make_bed', 'change_pillowcases']);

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

test('sleep slots follow the estimated mattress when a bed is moved or flipped', () => {
  const bed = DEFAULT_FURNITURE.find((f) => f.item_type === 'bed')!;
  const center = furnitureSurfacePosition(bed, 'mattress');
  assert.ok(center);
  const [left, right] = bedAnchors(bed);
  assert.ok(left.x < right.x);
  assert.ok(Math.abs((left.x + right.x) / 2 - center.x) < 1e-9);
  const [moved] = bedAnchors({ ...bed, grid_x: bed.grid_x + 2, grid_y: bed.grid_y + 1 });
  assert.ok(Math.abs(moved.x - left.x - 2) < 1e-9);
  assert.ok(Math.abs(moved.y - left.y - 1) < 1e-9);
  const [flippedLeft, flippedRight] = bedAnchors({ ...bed, flipX: true });
  assert.ok(flippedLeft.x > flippedRight.x);
  const [sideFirst, sideSecond] = bedAnchors({ ...bed, rotation: 90 });
  assert.ok(sideFirst.y < sideSecond.y);
});

test('sleep Zs shrink as they rise', () => {
  assert.ok(sleepZSize(0) > sleepZSize(1));
});

test('a rear-facing bed uses its inferred mattress as it moves and flips', () => {
  const bed = { ...DEFAULT_FURNITURE.find((f) => f.item_type === 'bed')!, rotation: 180 };
  assert.equal(furnitureSurfaceInferred(bed, ['mattress']), true);
  const center = furnitureSurfacePosition(bed, 'mattress');
  assert.ok(center);
  const [left, right] = bedAnchors(bed);
  assert.ok(left.x < right.x);
  assert.ok(Math.abs((left.x + right.x) / 2 - center.x) < 1e-8);
  const [moved] = bedAnchors({ ...bed, grid_x: bed.grid_x + 2, grid_y: bed.grid_y + 1 });
  assert.ok(Math.abs(moved.x - left.x - 2) < 1e-8 && Math.abs(moved.y - left.y - 1) < 1e-8);
  const [flippedLeft, flippedRight] = bedAnchors({ ...bed, flipX: true });
  assert.ok(flippedLeft.x > flippedRight.x);
});

test('upright beds expose blanket cuff crop and align scaled sleep sprites cleanly', () => {
  const bed = DEFAULT_FURNITURE.find((f) => f.item_type === 'bed')!;
  const crop = bedBlanketCropFraction(bed, false);
  assert.ok(crop !== undefined && crop > 0.3 && crop < 0.5);
  assert.equal(bedBlanketCropFraction({ ...bed, rotation: 90 }, false), undefined);
  assert.equal(bedBlanketCropFraction({ ...bed, rotation: 180 }, true), undefined);

  const fullArt = { x: 500, y: 220, width: 104, height: 140, angle: 0, flipX: false, directional: false };
  const smallArt = { x: 500, y: 220, width: 62, height: 84, angle: 0, flipX: false, directional: false };
  const p0 = bedSleepPlacement(bed, fullArt, 0);
  const p1 = bedSleepPlacement(bed, fullArt, 1);
  assert.ok(p0.x < p1.x);
  assert.equal(p0.y, p1.y);
  const pSmall = bedSleepPlacement({ ...bed, scale: 0.6 }, smallArt, 0);
  assert.ok(pSmall.scale < p0.scale);
});
