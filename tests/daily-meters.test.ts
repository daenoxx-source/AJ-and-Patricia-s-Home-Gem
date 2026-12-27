import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createDaily, dailyMeters, mark } from '../src/utils/daily';

test('daily meters count only the selected day and reset for a new day', () => {
  const initial = createDaily();
  const yesterday = mark(initial, 1, 'solo', 'aj', 'done');
  const today = mark(yesterday, 2, 'solo', 'aj', 'loss');
  assert.deepEqual(dailyMeters(today, 2).earned, { aj: 10, pat: 0, love: 0, lucy: 0 });
  assert.deepEqual(dailyMeters(today, 3).earned, { aj: 0, pat: 0, love: 0, lucy: 0 });
  assert.deepEqual(dailyMeters(today, 1).earned, { aj: 15, pat: 0, love: 0, lucy: 0 });
});

test('daily maximum includes both players, Lucy, questions and the scheduled bonus', () => {
  const initial = createDaily();
  assert.deepEqual(dailyMeters(initial, 1).possible, { aj: 20, pat: 20, love: 85, lucy: 20 });
  assert.deepEqual(dailyMeters(initial, 4).possible, { aj: 30, pat: 30, love: 60, lucy: 45 });
});

test('undoing a task removes its points without changing the daily maximum', () => {
  const initial = createDaily();
  const done = mark(initial, 1, 'solo', 'aj', 'done');
  const undone = mark(done, 1, 'solo', 'aj', null);
  assert.equal(dailyMeters(done, 1).earned.aj, 15);
  assert.equal(dailyMeters(undone, 1).earned.aj, 0);
  assert.deepEqual(dailyMeters(done, 1).possible, dailyMeters(undone, 1).possible);
});
