import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { drawGlasses } from '../src/game/glasses';

test('glasses have two front lenses, one profile lens, and are hidden from behind', () => {
  const rectangles: number[][] = [];
  const ctx: Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect'> = {
    fillStyle: '',
    fillRect: (x, y, width, height) => { rectangles.push([x, y, width, height]); },
  };
  drawGlasses(ctx, 'front', 32, 38);
  assert.equal(rectangles.length, 9);
  rectangles.length = 0;
  drawGlasses(ctx, 'left', 20, 38);
  assert.equal(rectangles.length, 5);
  const leftArm = rectangles.at(-1)!;
  rectangles.length = 0;
  drawGlasses(ctx, 'right', 44, 38);
  assert.equal(rectangles.length, 5);
  assert.ok(leftArm[0] > 20);
  assert.ok(rectangles.at(-1)![0] < 44);
  rectangles.length = 0;
  drawGlasses(ctx, 'back', 32, 38);
  assert.equal(rectangles.length, 0);
});
