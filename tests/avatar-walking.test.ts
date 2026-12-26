import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { walkingFrameIndex } from '../src/game/avatarViews';

test('front and back walking steps use the corresponding sprite sheet rows', () => {
  assert.deepEqual([walkingFrameIndex('down', 1), walkingFrameIndex('down', 2)], [0, 1]);
  assert.deepEqual([walkingFrameIndex('up', 1), walkingFrameIndex('up', 2)], [2, 3]);
});

test('side directions and non-walking steps keep their existing artwork', () => {
  assert.equal(walkingFrameIndex('left', 1), undefined);
  assert.equal(walkingFrameIndex('right', 2), undefined);
  assert.equal(walkingFrameIndex('down', 0), undefined);
  assert.equal(walkingFrameIndex('up', 3), undefined);
});
