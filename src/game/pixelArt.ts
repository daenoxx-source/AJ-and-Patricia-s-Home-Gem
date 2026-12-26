import Phaser from 'phaser';
import { AvatarConfig } from '../types/game';

type Ctx = CanvasRenderingContext2D;
export type View = 'front' | 'back' | 'side' | 'sit' | 'sleep' | 'sitback' | 'sitside' | 'bath';
const box = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};
const dither = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => {
  for (let j = y; j < y + h; j++) for (let i = x + (j % 2); i < x + w; i += 2) box(c, col, i, j, 1, 1);
};
// redraw on screen once a late-loading photo has been painted
function refresh(scene: Phaser.Scene, key: string) {
  const t = scene.textures?.exists(key) ? scene.textures.get(key) : undefined;
  if (t instanceof Phaser.Textures.CanvasTexture) t.refresh();
}
function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void) {
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.getContext());
    t.refresh();
  }
  return key;
}
const hash = (s = '') => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return s ? h.toString(36) : '';
};
const faces = new Map<string, HTMLImageElement>();

/** draws the photo inside an oval, now or as soon as it has loaded */
function paintFace(c: Ctx, url: string, cx: number, cy: number, rx: number, ry: number, done?: () => void) {
  let img = faces.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    faces.set(url, img);
  }
  const photo = img;
  const paint = () => {
    c.save();
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    c.clip();
    c.imageSmoothingEnabled = false;
    c.drawImage(photo, cx - rx, cy - ry, rx * 2, ry * 2);
    c.restore();
    done?.();
  };
  if (photo.complete && photo.naturalWidth) paint();
  else photo.addEventListener('load', paint, { once: true });
}

/** the character at 4x size, so that a face photo stays recognisable */
export function drawAvatar(c: Ctx, a: AvatarConfig, frame = 0, view: View = 'front', done?: () => void) {
  c.save();
  c.scale(4, 4);
  drawCharacter(c, a, frame, view);
  c.restore();
  if (a.faceDataUrl && (view === 'front' || view === 'sit' || view === 'sleep' || view === 'bath')) paintFace(c, a.faceDataUrl, 32, 66, 17, 19, done);
  if (a.faceDataUrl && (view === 'side' || view === 'sitside')) paintFace(c, a.faceDataUrl, 39, 66, 11, 18, done);
}

const id = (a: AvatarConfig) =>
  [a.skinTone, a.hairColor, a.shirtColor, a.pantsColor, a.hairStyle, a.eyeColor, a.glasses, a.beard, a.dress, hash(a.faceDataUrl)].join('');
const INK = '#2a1810';
const SHADE = 'rgba(40,10,30,0.35)';
const LIGHT = 'rgba(255,240,200,0.35)';

/** profile facing right; the game mirrors it to face left */
function drawSide(c: Ctx, a: AvatarConfig, frame: number, seated = false) {
  const style = a.hairStyle ?? 'short';
  const hair = (x: number, y: number, w: number, h: number) => box(c, a.hairColor, x, y, w, h);
  box(c, INK, 4, 10, 9, 12); box(c, a.skinTone, 5, 13, 7, 7); box(c, a.skinTone, 12, 17, 1, 1);
  hair(5, 11, 7, 4); hair(5, 15, 3, 5);
  if (style === 'bun') { box(c, INK, 3, 9, 5, 5); hair(4, 10, 3, 3); }
  if (style === 'spiky') for (const x of [5, 8, 10]) hair(x, 8, 2, 3);
  if (style === 'curly') for (const [x, y] of [[5, 9], [8, 9], [3, 12], [3, 16]]) hair(x, y, 2, 2);
  box(c, a.eyeColor ?? INK, 10, 16, 1, 2); box(c, '#8a3b3b', 10, 19, 2, 1);
  if (a.beard) hair(8, 19, 4, 2);
  if (a.glasses) { box(c, INK, 9, 15, 3, 1); box(c, INK, 9, 18, 3, 1); box(c, INK, 8, 16, 1, 1); }
  box(c, INK, 5, 21, 7, 7); box(c, a.shirtColor, 6, 21, 5, 6); box(c, a.skinTone, frame === 1 ? 10 : frame === 2 ? 6 : 8, 26, 2, 2);
  // legs apart on one step, passing each other on the next
  if (seated) {
    const leg = a.dress ? a.shirtColor : a.pantsColor;
    box(c, leg, 7, 27, 7, 2);
    box(c, a.dress ? a.skinTone : a.pantsColor, 12, 29, 2, 2);
    box(c, INK, 12, 31, 3, 1);
  } else for (const x of frame === 1 ? [5, 10] : frame === 2 ? [7, 8] : [7]) {
    box(c, a.dress ? a.skinTone : a.pantsColor, x, 27, 2, 4);
    box(c, INK, x, 31, 3, 1);
  }
  if (a.dress) { box(c, a.shirtColor, 6, 26, 5, 2); box(c, a.shirtColor, 5, 28, 7, 1); }
  if (style === 'long') hair(4, 13, 4, 12);
  if (style === 'ponytail') { hair(3, 13, 2, 3); hair(2, 15, 2, 8); }
}

/** draws the 16x32 character; also used for the lobby preview */
export function drawCharacter(c: Ctx, a: AvatarConfig, frame = 0, view: View = 'front') {
  if (view === 'side' || view === 'sitside') return drawSide(c, a, frame, view === 'sitside');
  const back = view === 'back' || view === 'sitback';
  const style = a.hairStyle ?? 'short';
  const hair = (x: number, y: number, w: number, h: number) => box(c, a.hairColor, x, y, w, h);
  box(c, INK, 3, 10, 10, 12); hair(4, 11, 8, 10);
  box(c, a.skinTone, 4, 13, 8, 7);
  hair(4, 11, 8, 4); hair(4, 15, 1, 3); hair(11, 15, 1, 3);
  if (style === 'bun') { box(c, INK, 5, 6, 6, 5); hair(6, 7, 4, 4); }
  if (style === 'spiky') for (const x of [4, 7, 10]) { hair(x, 8, 2, 3); hair(x, 7, 1, 1); }
  if (style === 'curly') for (const [x, y] of [[4, 9], [7, 8], [10, 9], [2, 11], [12, 11], [2, 15], [12, 15]]) hair(x, y, 2, 2);
  dither(c, LIGHT, 5, 11, 5, 2);
  if (back) hair(4, 13, 8, 8);
  else {
    const eye = a.eyeColor ?? INK;
    if (view === 'sleep') { box(c, INK, 5, 17, 2, 1); box(c, INK, 9, 17, 2, 1); }
    else { box(c, eye, 6, 16, 1, 2); box(c, eye, 9, 16, 1, 2); hair(6, 15, 1, 1); hair(9, 15, 1, 1); }
    box(c, '#e58a8a', 5, 18, 1, 1); box(c, '#e58a8a', 10, 18, 1, 1);
    if (a.beard) { hair(4, 18, 1, 2); hair(11, 18, 1, 2); hair(5, 19, 6, 2); }
    box(c, '#8a3b3b', 7, 19, 2, 1);
    if (a.glasses) {
      for (const x of [5, 8]) { box(c, INK, x, 15, 3, 1); box(c, INK, x, 18, 3, 1); }
      for (const x of [5, 7, 8, 10]) box(c, INK, x, 16, 1, 2);
    }
  }
  if (view === 'bath') {
    box(c, INK, 2, 21, 12, 8);
    box(c, a.skinTone, 3, 21, 10, 7);
    box(c, '#f1f5ee', 4, 23, 8, 6);
    box(c, '#b4c6c6', 11, 23, 1, 6);
    for (const x of [5, 9]) box(c, a.skinTone, x, 29, 2, 3);
    if (style === 'long') { hair(3, 14, 2, 11); hair(11, 14, 2, 11); }
    if (style === 'ponytail') { hair(12, 13, 2, 3); hair(13, 15, 2, 8); }
    return;
  }
  box(c, INK, 3, 21, 10, 7); box(c, a.shirtColor, 4, 21, 8, 6); dither(c, SHADE, 9, 22, 3, 5);
  // arms with sleeves, collar and a soft highlight
  for (const x of [2, 13]) box(c, INK, x, 22, 1, 6);
  box(c, a.shirtColor, 3, 22, 1, 4); box(c, a.shirtColor, 12, 22, 1, 4);
  box(c, a.skinTone, 3, 26, 1, 2); box(c, a.skinTone, 12, 26, 1, 2);
  if (!back) { box(c, a.skinTone, 7, 21, 2, 1); box(c, LIGHT, 4, 22, 2, 3); }
  if (view === 'sitback') box(c, a.dress ? a.shirtColor : a.pantsColor, 3, 27, 10, 3);
  else if (view === 'sit') {
    // thighs toward the viewer, short shins below the knees
    const leg = a.dress ? a.skinTone : a.pantsColor;
    box(c, a.dress ? a.shirtColor : a.pantsColor, 3, 27, 10, 2);
    for (const x of [4, 10]) { box(c, leg, x, 29, 2, 2); box(c, INK, x, 31, 2, 1); }
  } else for (const [x, up] of [[5, frame === 1], [9, frame === 2]] as const) {
    box(c, a.dress ? a.skinTone : a.pantsColor, x, 27, 2, up ? 3 : 4);
    box(c, INK, x, up ? 30 : 31, 2, 1);
  }
  if (a.dress) { box(c, a.shirtColor, 4, 26, 8, 2); box(c, a.shirtColor, 3, 28, 10, 1); }
  if (style === 'long') { hair(3, 14, 2, 11); hair(11, 14, 2, 11); if (back) hair(5, 20, 6, 5); }
  if (style === 'ponytail') { hair(12, 13, 2, 3); hair(13, 15, 2, 8); }
}

/** character texture; frame 0 stands, 1 and 2 are walking steps */
export function sprite(scene: Phaser.Scene, a: AvatarConfig, frame = 0, view: View = 'front') {
  const key = `spr${id(a)}${frame}${view}`;
  return make(scene, key, 64, 128, (c) =>
    drawAvatar(c, a, frame, view, () => refresh(scene, key))
  );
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
    if (a.hairStyle === 'long' || a.hairStyle === 'ponytail') { box(c, a.hairColor, 14, 24, 5, 28); box(c, a.hairColor, 45, 24, 5, 28); }
    if (a.beard) { box(c, a.hairColor, 20, 44, 24, 6); }
    if (a.glasses) for (const x of [22, 34]) { box(c, INK, x, 28, 9, 2); box(c, INK, x, 36, 9, 2); box(c, INK, x, 28, 2, 10); box(c, INK, x + 7, 28, 2, 10); }
    if (a.faceDataUrl) paintFace(c, a.faceDataUrl, 32, 33, 14, 16, () => refresh(scene, `por${id(a)}`));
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
