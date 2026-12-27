import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { animate } from '../src/game/animations';
import { drawFireplaceEffect } from '../src/game/furnitureEffects';
import { drawKitchenEffect } from '../src/game/kitchenEffects';

test('fireplace flames stay inside and scale with the measured hearth', () => {
  const rectangles: { x: number; y: number; width: number; height: number }[] = [];
  const graphics = { fillStyle: () => ({ fillRect: (x: number, y: number, width: number, height: number) => {
    rectangles.push({ x, y, width, height });
  } }) };
  const hearth = { x: 10, y: 20, width: 90, height: 60 };
  drawFireplaceEffect(graphics, hearth, 500);
  assert.ok(rectangles.length > 0);
  assert.ok(rectangles.every((r) => r.x >= hearth.x && r.x + r.width <= hearth.x + hearth.width + 1e-9
    && r.y >= hearth.y && r.y + r.height <= hearth.y + hearth.height));
  const original = rectangles.map((r) => ({ ...r }));
  rectangles.length = 0;
  drawFireplaceEffect(graphics, { x: 20, y: 40, width: 180, height: 120 }, 500);
  rectangles.forEach((r, i) => {
    assert.deepEqual(r, {
      x: original[i].x * 2, y: original[i].y * 2,
      width: original[i].width * 2, height: original[i].height * 2,
    });
  });
});

test('fridge animation uses the measured door instead of the full sprite', () => {
  const panels: { x: number; y: number }[][] = [];
  const graphics = {
    fillStyle() { return this; },
    lineStyle() { return this; },
    fillPoints(points: { x: number; y: number }[]) { panels.push(points); return this; },
    fillRect() { return this; },
    lineBetween() { return this; },
  };
  drawKitchenEffect(graphics as never, 'open_fridge', { x: 0, y: 0, width: 100, height: 200 },
    700, { x: 40, y: 80, width: 50, height: 100 }, 15);
  assert.deepEqual(panels[0], [{ x: 40, y: 80 }, { x: 90, y: 65 }, { x: 90, y: 165 }, { x: 40, y: 180 }]);
  assert.equal(panels[2][0].x, -10);
});

test('writing and watering effects use nearby furniture targets', () => {
  const pixels: { color: number; x: number; y: number }[] = [];
  let color = 0;
  const graphics = {
    setPosition() { return this; },
    fillStyle(value: number) { color = value; return this; },
    fillRect(x: number, y: number) { pixels.push({ color, x, y }); return this; },
  };
  const body = {
    displayWidth: 44, displayHeight: 66, x: 0, y: 0,
    setPosition() { return this; },
    setAngle() { return this; },
  };
  animate(graphics as never, body as never, 'write', 0, 'right', false, false, false, undefined, { x: 20, y: -10 });
  assert.ok(pixels.some((p) => p.color === 0xf4ead2 && p.x === 12 && p.y === -14));
  pixels.length = 0;
  animate(graphics as never, body as never, 'water', 699, 'right', false, false, false, undefined, { x: 30, y: 4 });
  assert.ok(pixels.some((p) => p.color === 0x8cc7d8 && p.x === 30 && p.y === 4));
});
