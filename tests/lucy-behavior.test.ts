import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_FURNITURE } from '../src/data/defaultHouse';
import { makeWalkable } from '../src/game/interactions';
import { chooseLucyActivity, lucyFrame, lucyFurnitureApproaches, lucyRoute, normalizeLucyPose } from '../src/game/lucyBehavior';

test('independent activities dominate occasional social visits', () => {
  const choices = Array.from({ length: 100 }, (_, i) => chooseLucyActivity((i + 0.5) / 100));
  assert.equal(choices.filter((choice) => choice === 'approach' || choice === 'rub').length, 10);
  for (const activity of ['wander', 'explore', 'run', 'sit', 'sleep', 'stretch', 'groom', 'play', 'rest']) {
    assert.ok(choices.includes(activity as ReturnType<typeof chooseLucyActivity>));
  }
});

test('Lucy uses animated frames for each activity and accepts older movement states', () => {
  for (const pose of ['walking', 'running', 'sitting', 'sleeping', 'stretching', 'grooming', 'playing'] as const) {
    const frames = new Set(Array.from({ length: 24 }, (_, i) => lucyFrame(pose, i * 120)));
    assert.equal(frames.size, 2, pose);
    for (const frame of frames) assert.ok(frame >= 0 && frame < 16);
  }
  assert.equal(normalizeLucyPose('following'), 'walking');
  assert.equal(normalizeLucyPose('unknown'), 'sitting');
});

test('routes distinguish a reached goal from an unreachable or occupied goal', () => {
  const free = (x: number, y: number) => y === 0 && x >= 0 && x <= 3;
  assert.deepEqual(lucyRoute({ x: 0, y: 0 }, [{ x: 0, y: 0 }], free), []);
  assert.equal(lucyRoute({ x: 0, y: 0 }, [{ x: 3, y: 0 }], free, [{ x: 1, y: 0 }]), undefined);
  assert.equal(lucyRoute({ x: 0, y: 0 }, [{ x: 3, y: 0 }], free, [{ x: 3, y: 0 }]), undefined);
  assert.deepEqual(lucyRoute({ x: 0, y: 0 }, [{ x: 3, y: 0 }, { x: 2, y: 0 }], free),
    [{ x: 1, y: 0 }, { x: 2, y: 0 }]);
});

test('default sofa, bed and bowl have reachable approaches outside their footprints', () => {
  const walkable = makeWalkable(DEFAULT_FURNITURE);
  for (const type of ['sofa', 'bed', 'bowls'] as const) {
    const item = DEFAULT_FURNITURE.find((f) => f.item_type === type && f.room !== 'theater')!;
    const candidates = lucyFurnitureApproaches(item);
    const path = lucyRoute({ x: 23, y: 18 }, candidates, walkable);
    assert.notEqual(path, undefined, type);
    const end = path!.at(-1) ?? { x: 23, y: 18 };
    assert.ok(walkable(end.x, end.y));
    assert.ok(candidates.some((p) => p.x === end.x && p.y === end.y));
  }
});
