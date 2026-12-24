import Phaser from 'phaser';
import { AvatarConfig } from '../types/game';

type Ctx = CanvasRenderingContext2D;
const box = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};
const dither = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => {
  for (let j = y; j < y + h; j++) for (let i = x + (j % 2); i < x + w; i += 2) box(c, col, i, j, 1, 1);
};
function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void) {
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.getContext());
    t.refresh();
  }
  return key;
}
const id = (a: AvatarConfig) => [a.skinTone, a.hairColor, a.shirtColor, a.pantsColor].join('');
const INK = '#2a1810';
const SHADE = 'rgba(40,10,30,0.35)';
const LIGHT = 'rgba(255,240,200,0.35)';

/** 16x32 character; frame 0 stands, 1 and 2 are walking steps */
export function sprite(scene: Phaser.Scene, a: AvatarConfig, frame = 0, back = false) {
  return make(scene, `spr${id(a)}${frame}${back}`, 16, 32, (c) => {
    box(c, INK, 3, 10, 10, 12); box(c, a.hairColor, 4, 11, 8, 10);
    box(c, a.skinTone, 4, 13, 8, 7);
    box(c, a.hairColor, 4, 11, 8, 4); box(c, a.hairColor, 4, 15, 1, 3); box(c, a.hairColor, 11, 15, 1, 3);
    dither(c, LIGHT, 5, 11, 5, 2);
    if (back) box(c, a.hairColor, 4, 13, 8, 8);
    else {
      box(c, INK, 6, 16, 1, 2); box(c, INK, 9, 16, 1, 2);
      box(c, '#e58a8a', 5, 18, 1, 1); box(c, '#e58a8a', 10, 18, 1, 1); box(c, '#8a3b3b', 7, 19, 2, 1);
    }
    box(c, INK, 3, 21, 10, 7); box(c, a.shirtColor, 4, 21, 8, 6); dither(c, SHADE, 9, 22, 3, 5);
    box(c, a.skinTone, 3, 26, 1, 2); box(c, a.skinTone, 12, 26, 1, 2);
    for (const [x, up] of [[5, frame === 1], [9, frame === 2]] as const) {
      box(c, a.pantsColor, x, 27, 2, up ? 3 : 4);
      box(c, INK, x, up ? 30 : 31, 2, 1);
    }
  });
}

/** 64x64 dialogue portrait */
export function portrait(scene: Phaser.Scene, a: AvatarConfig) {
  return make(scene, `por${id(a)}`, 64, 64, (c) => {
    box(c, '#f3d9a8', 0, 0, 64, 64); dither(c, '#e0b878', 0, 32, 64, 32);
    box(c, INK, 12, 6, 40, 46); box(c, a.hairColor, 14, 8, 36, 42);
    box(c, a.skinTone, 18, 18, 28, 30); box(c, a.hairColor, 18, 16, 28, 8); box(c, a.hairColor, 18, 24, 8, 4);
    dither(c, LIGHT, 20, 10, 18, 6); dither(c, SHADE, 40, 26, 6, 22);
    for (const x of [24, 36]) { box(c, INK, x, 30, 5, 6); box(c, '#fff', x + 1, 31, 2, 2); }
    box(c, '#e58a8a', 20, 38, 5, 3); box(c, '#e58a8a', 39, 38, 5, 3); box(c, '#8a3b3b', 28, 42, 8, 2);
    box(c, INK, 8, 50, 48, 14); box(c, a.shirtColor, 10, 52, 44, 12); dither(c, SHADE, 36, 54, 18, 10);
    box(c, a.skinTone, 27, 48, 10, 6);
  });
}

/** 16x16 floor tile with dithered grain, drawn at 2x */
export function floorTile(scene: Phaser.Scene, room: string, base: number, shade: number) {
  const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
  return make(scene, `floor_${room}`, 16, 16, (c) => {
    box(c, hex(base), 0, 0, 16, 16);
    if (room === 'kitchen') {
      box(c, hex(shade), 0, 0, 8, 8); box(c, hex(shade), 8, 8, 8, 8); dither(c, LIGHT, 1, 1, 4, 3);
    } else if (room === 'theater') {
      dither(c, hex(shade), 0, 0, 16, 16);
    } else {
      for (const y of [7, 15]) box(c, 'rgba(50,20,5,0.45)', 0, y, 16, 1);
      box(c, 'rgba(50,20,5,0.45)', 4, 0, 1, 7); box(c, 'rgba(50,20,5,0.45)', 12, 8, 1, 7);
      dither(c, hex(shade), 0, 5, 16, 2); dither(c, hex(shade), 0, 13, 16, 2);
      box(c, LIGHT, 6, 1, 6, 1); box(c, LIGHT, 1, 9, 6, 1);
    }
  });
}

/** circle made of 2px squares */
export function pixelDisc(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  for (let dy = -r; dy < r; dy += 2) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - (dy + 1) ** 2)) / 2) * 2;
    g.fillRect(Math.round(x) - w, Math.round(y) + dy, w * 2, 2);
  }
}
