/**
 * Real-world anatomical pixel-art pose renderer (Stardew matte style, #2e1a12 outline).
 * Replaces cut-and-pasted standing sprites with genuine seated, toilet, bath, shower,
 * sleeping, crouching, and active arm/prop poses in all 4 directions while keeping
 * the wearer's real rendered head, hair, face photo, hat, accessories, and wardrobe colors.
 */
import type { Dir, PlayerAction } from '../types/game';
import type { Wearer } from '../data/outfits';

export type RGB = [number, number, number];

export type PoseKind =
  | 'stand'
  | 'sit'
  | 'sit_floor'
  | 'toilet'
  | 'bathe'
  | 'relax'
  | 'shower'
  | 'sleep'
  | 'crouch_pet'
  | 'crouch_feed'
  | 'wave'
  | 'dance'
  | 'read_sit'
  | 'read_stand'
  | 'eat_sit'
  | 'game_sit'
  | 'watch_sit'
  | 'cook'
  | 'wash'
  | 'wash_face'
  | 'toothbrush'
  | 'sip'
  | 'sweep'
  | 'water'
  | 'laundry'
  | 'mirror'
  | 'hug'
  | 'kiss'
  | 'cuddle'
  | 'hold'
  | 'warm'
  | 'log'
  | 'tidy'
  | 'write'
  | 'open_fridge'
  | 'flush'
  | 'popcorn'
  | 'admire'
  | 'time'
  | 'play'
  | 'dress'
  | 'listen'
  | 'stargaze'
  | 'make_bed'
  | 'brew'
  | 'sketch'
  | 'stretch'
  | 'breathe'
  | 'face_mask'
  | 'clean_litter'
  | 'compliment'
  | 'gift';

export interface PosePalette {
  skin: RGB;
  top: RGB;
  bottom: RGB;
  hair: RGB;
  shoes: RGB;
  sleeveLong: boolean;
  isSkirt: boolean;
  isShorts: boolean;
  isBack: boolean;
  outline?: string;
}

export function actionToPose(action: PlayerAction, isSeatedSpot: boolean): PoseKind {
  switch (action) {
    case 'sit':
    case 'fresh_air':
      return 'sit';
    case 'floor':
      return 'sit_floor';
    case 'watch':
    case 'pick_movie':
      return 'watch_sit';
    case 'read':
      return isSeatedSpot ? 'read_sit' : 'read_stand';
    case 'eat':
      return 'eat_sit';
    case 'game':
      return 'game_sit';
    case 'toilet':
    case 'pee':
    case 'poop':
      return 'toilet';
    case 'flush':
      return 'flush';
    case 'bathe':
      return 'bathe';
    case 'relax':
      return 'relax';
    case 'shower':
    case 'condition_hair':
      return 'shower';
    case 'lie':
      return 'sleep';
    case 'make_bed':
    case 'change_pillowcases':
      return 'make_bed';
    case 'pet':
    case 'brush_lucy':
      return 'crouch_pet';
    case 'feed':
      return 'crouch_feed';
    case 'clean_litter':
      return 'clean_litter';
    case 'wave':
      return 'wave';
    case 'dance':
    case 'duet':
      return 'dance';
    case 'cook':
    case 'bake':
    case 'prep_lunch':
      return 'cook';
    case 'brew':
      return 'brew';
    case 'open_fridge':
    case 'close_fridge':
      return 'open_fridge';
    case 'wash':
    case 'wash_dishes':
      return 'wash';
    case 'wash_face':
      return 'wash_face';
    case 'face_mask':
      return 'face_mask';
    case 'toothbrush':
      return 'toothbrush';
    case 'sip':
      return 'sip';
    case 'popcorn':
      return 'popcorn';
    case 'sweep':
      return 'sweep';
    case 'water':
      return 'water';
    case 'laundry':
      return 'laundry';
    case 'mirror':
      return 'mirror';
    case 'admire':
      return 'admire';
    case 'time':
      return 'time';
    case 'play':
      return 'play';
    case 'dress':
      return 'dress';
    case 'listen':
      return 'listen';
    case 'stargaze':
      return 'stargaze';
    case 'sketch':
      return 'sketch';
    case 'stretch':
      return 'stretch';
    case 'breathe':
      return 'breathe';
    case 'hug':
      return 'hug';
    case 'kiss':
      return 'kiss';
    case 'cuddle':
      return 'cuddle';
    case 'hold':
      return 'hold';
    case 'compliment':
      return 'compliment';
    case 'gift':
      return 'gift';
    case 'warm':
      return 'warm';
    case 'log':
      return 'log';
    case 'tidy':
      return 'tidy';
    case 'write':
      return 'write';
    default:
      return 'stand';
  }
}

export function isFullBodyPose(pose: PoseKind): boolean {
  return pose !== 'stand';
}

export function poseCanvasHeight(pose: PoseKind): number {
  switch (pose) {
    case 'sit':
    case 'toilet':
    case 'read_sit':
    case 'eat_sit':
    case 'game_sit':
    case 'watch_sit':
      return 140;
    case 'sit_floor':
    case 'breathe':
      return 128;
    case 'bathe':
    case 'relax':
      return 112;
    case 'sleep':
      return 136;
    case 'crouch_pet':
    case 'crouch_feed':
    case 'clean_litter':
      return 134;
    default:
      return 151;
  }
}

export function poseAnimFrames(pose: PoseKind): number {
  return pose === 'stand' ? 1 : 2;
}

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const shade = (c: RGB, f: number): string => `rgb(${clamp(c[0] * f)},${clamp(c[1] * f)},${clamp(c[2] * f)})`;

function pxBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#2e1a12',
  hi?: string,
  sh?: string,
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.max(2, Math.round(w));
  const rh = Math.max(2, Math.round(h));
  ctx.fillStyle = outline;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = fill;
  ctx.fillRect(rx + 2, ry + 2, Math.max(1, rw - 4), Math.max(1, rh - 4));
  if (hi && rh > 5 && rw > 5) {
    ctx.fillStyle = hi;
    ctx.fillRect(rx + 2, ry + 2, Math.max(1, rw - 4), 2);
  }
  if (sh && rh > 6 && rw > 5) {
    ctx.fillStyle = sh;
    ctx.fillRect(rx + 2, ry + rh - 4, Math.max(1, rw - 4), 2);
  }
}

function pxRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#2e1a12',
  hi?: string,
  sh?: string,
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.max(4, Math.round(w));
  const rh = Math.max(4, Math.round(h));
  ctx.fillStyle = outline;
  ctx.fillRect(rx + 2, ry, rw - 4, rh);
  ctx.fillRect(rx, ry + 2, rw, rh - 4);
  ctx.fillStyle = fill;
  ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
  if (hi && rh > 6) {
    ctx.fillStyle = hi;
    ctx.fillRect(rx + 3, ry + 2, Math.max(1, rw - 6), 2);
  }
  if (sh && rh > 7) {
    ctx.fillStyle = sh;
    ctx.fillRect(rx + 3, ry + rh - 4, Math.max(1, rw - 6), 2);
  }
}

/** Draws a crisp pixel-art segment connecting two points (for natural bent arms, forearms & wrists). */
function pxLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
  outline = '#2e1a12',
) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(dist / 2));
  const r = Math.round(thickness / 2);
  const or = r + 2;
  ctx.fillStyle = outline;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x1 + (x2 - x1) * t);
    const cy = Math.round(y1 + (y2 - y1) * t);
    ctx.fillRect(cx - or, cy - or, or * 2, or * 2);
  }
  ctx.fillStyle = fill;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x1 + (x2 - x1) * t);
    const cy = Math.round(y1 + (y2 - y1) * t);
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}

/** Draws a crisp pixel hand attached directly to a wrist coordinate. */
function pxHand(ctx: CanvasRenderingContext2D, x: number, y: number, skin: RGB, outline = '#2e1a12', size = 8) {
  pxRounded(ctx, x - size / 2, y - size / 2, size, size, shade(skin, 1), outline, shade(skin, 1.12), shade(skin, 0.84));
}

/** Draws a crisp pixel arm with shoulder -> elbow -> wrist -> hand (optionally with short or long sleeve). */
function drawArm(
  ctx: CanvasRenderingContext2D,
  shoulder: [number, number],
  elbow: [number, number],
  wrist: [number, number],
  pal: PosePalette,
  opts: { bare?: boolean; thickness?: number; sleeveLong?: boolean; handSize?: number } = {},
) {
  const outline = pal.outline ?? '#2e1a12';
  const th = opts.thickness ?? 9;
  const bare = Boolean(opts.bare);
  const long = !bare && (opts.sleeveLong ?? pal.sleeveLong);
  const upperCol = bare ? shade(pal.skin, 0.98) : shade(pal.top, 0.96);
  const foreCol = long ? shade(pal.top, 0.9) : shade(pal.skin, 0.96);

  // Upper arm
  pxLimb(ctx, shoulder[0], shoulder[1], elbow[0], elbow[1], th, upperCol, outline);
  // Short sleeve cuff at elbow if top is short-sleeved
  if (!bare && !long) {
    const mx = Math.round((shoulder[0] + elbow[0]) / 2);
    const my = Math.round((shoulder[1] + elbow[1]) / 2);
    pxLimb(ctx, shoulder[0], shoulder[1], mx, my, th + 1, shade(pal.top, 1), outline);
  }
  // Forearm
  pxLimb(ctx, elbow[0], elbow[1], wrist[0], wrist[1], Math.max(7, th - 1), foreCol, outline);
  // Attached hand
  pxHand(ctx, wrist[0], wrist[1], pal.skin, outline, opts.handSize ?? 8);
}

/** Draws a soft cluster of matte bath/shower foam bubbles. */
function drawFoamCluster(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed = 0) {
  const bubbles: [number, number, number][] = [];
  const count = Math.max(5, Math.round((rx + ry) / 4.2));
  for (let i = 0; i < count; i++) {
    const a = ((i * 2.3999 + seed * 0.7) % (Math.PI * 2));
    const rFactor = 0.25 + ((i * 37 + seed * 13) % 75) / 100;
    const bx = Math.round(cx + Math.cos(a) * rx * rFactor);
    const by = Math.round(cy + Math.sin(a) * ry * rFactor);
    const br = 5 + ((i * 19 + seed * 7) % 6);
    bubbles.push([bx, by, br]);
  }
  // Outer soft slate-blue outline
  ctx.fillStyle = '#8db4c4';
  for (const [bx, by, br] of bubbles) {
    ctx.fillRect(bx - br - 1, by - br + 1, (br + 1) * 2, (br + 1) * 2 - 2);
    ctx.fillRect(bx - br + 1, by - br - 1, (br + 1) * 2 - 2, (br + 1) * 2);
  }
  // Cool foam shadow base
  ctx.fillStyle = '#d4eef7';
  for (const [bx, by, br] of bubbles) {
    ctx.fillRect(bx - br, by - br + 1, br * 2, br * 2 - 2);
  }
  // Crisp pure white bubble tops
  ctx.fillStyle = '#ffffff';
  for (const [bx, by, br] of bubbles) {
    ctx.fillRect(bx - br + 2, by - br, Math.max(2, br * 2 - 4), Math.max(2, br - 1));
  }
}

/** Draws closed peaceful eyelids on the copied head canvas. */
function drawClosedEyesOverlay(ctx: CanvasRenderingContext2D, who: Wearer, dir: Dir, skin: RGB, headOffsetY = 0) {
  if (dir === 'up') return;
  const eyeY = (who === 'man' ? 45 : 39) + headOffsetY;
  ctx.fillStyle = shade(skin, 1);
  if (dir === 'left' || dir === 'right') {
    const ex = dir === 'left' ? 30 : 53;
    ctx.fillRect(ex, eyeY - 3, 11, 7);
    ctx.fillStyle = '#2e1a12';
    ctx.fillRect(ex + 2, eyeY + 1, 7, 2);
    ctx.fillRect(ex + 1, eyeY, 2, 1);
    ctx.fillRect(ex + 8, eyeY, 2, 1);
  } else {
    ctx.fillRect(31, eyeY - 3, 11, 7);
    ctx.fillRect(51, eyeY - 3, 11, 7);
    ctx.fillStyle = '#2e1a12';
    ctx.fillRect(33, eyeY + 1, 7, 2);
    ctx.fillRect(53, eyeY + 1, 7, 2);
    ctx.fillRect(32, eyeY, 2, 1);
    ctx.fillRect(39, eyeY, 2, 1);
    ctx.fillRect(52, eyeY, 2, 1);
    ctx.fillRect(59, eyeY, 2, 1);
  }
}

/** Copies the real rendered head from `srcHead` (93×151) cleanly cropped at the neck. */
function stampHead(
  ctx: CanvasRenderingContext2D,
  srcHead: HTMLCanvasElement,
  who: Wearer,
  dir: Dir,
  dx = 0,
  dy = 0,
  tiltRad = 0,
  keepLongHairBack = false,
) {
  const neckCutY = who === 'woman' && keepLongHairBack ? 72 : who === 'woman' ? 62 : 63;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (tiltRad !== 0) {
    const pivotX = 46.5 + dx;
    const pivotY = neckCutY - 6 + dy;
    ctx.translate(pivotX, pivotY);
    ctx.rotate(tiltRad);
    ctx.drawImage(srcHead, 0, 0, 93, neckCutY, -46.5, -(neckCutY - 6), 93, neckCutY);
  } else {
    ctx.drawImage(srcHead, 0, 0, 93, neckCutY, Math.round(dx), Math.round(dy), 93, neckCutY);
  }
  ctx.restore();

  // Subtle neck stub so head connects seamlessly to torso/shoulders
  if (dir === 'up' && who === 'woman' && !keepLongHairBack) {
    ctx.fillStyle = '#2e1a12';
    ctx.fillRect(Math.round(35 + dx), Math.round(neckCutY - 2 + dy), 23, 5);
  }
}

function drawNeck(ctx: CanvasRenderingContext2D, cx: number, topY: number, skin: RGB, outline = '#2e1a12') {
  ctx.fillStyle = outline;
  ctx.fillRect(Math.round(cx - 8), Math.round(topY), 16, 10);
  ctx.fillStyle = shade(skin, 0.9);
  ctx.fillRect(Math.round(cx - 6), Math.round(topY), 12, 9);
  ctx.fillStyle = shade(skin, 0.78);
  ctx.fillRect(Math.round(cx - 6), Math.round(topY), 12, 2);
}

/** Draws a seated torso (upright or leaning slightly) with collar/shading matching the real top color. */
function drawTorso(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  pal: PosePalette,
  bare = false,
) {
  const outline = pal.outline ?? '#2e1a12';
  const fill = bare ? shade(pal.skin, 0.98) : shade(pal.top, 1);
  const hi = bare ? shade(pal.skin, 1.1) : shade(pal.top, 1.14);
  const sh = bare ? shade(pal.skin, 0.84) : shade(pal.top, 0.78);
  pxRounded(ctx, cx - w / 2, topY, w, h, fill, outline, hi, sh);

  if (!bare && !pal.isBack) {
    // Crew collar neckline showing skin + subtle shirt folds
    ctx.fillStyle = outline;
    ctx.fillRect(Math.round(cx - 8), Math.round(topY), 16, 6);
    ctx.fillStyle = shade(pal.skin, 0.94);
    ctx.fillRect(Math.round(cx - 6), Math.round(topY), 12, 4);
    // Subtle matte center fold
    ctx.fillStyle = sh;
    ctx.fillRect(Math.round(cx - w * 0.25), Math.round(topY + h - 7), Math.round(w * 0.5), 2);
  }
  if (!bare && pal.isBack) {
    ctx.fillStyle = sh;
    ctx.fillRect(Math.round(cx - 1), Math.round(topY + 6), 2, Math.max(4, h - 14));
  }
  if (bare && !pal.isBack) {
    // Gentle collarbone pixel line
    ctx.fillStyle = shade(pal.skin, 0.78);
    ctx.fillRect(Math.round(cx - 11), Math.round(topY + 5), 8, 2);
    ctx.fillRect(Math.round(cx + 3), Math.round(topY + 5), 8, 2);
  }
}

/** Draws crisp pixel shoes. */
function drawShoe(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, shoes: RGB, outline = '#2e1a12') {
  pxRounded(ctx, x, y, w, h, shade(shoes, 1), outline, shade(shoes, 1.18), shade(shoes, 0.65));
  // Crisp matte sole stripe
  ctx.fillStyle = '#1f120c';
  ctx.fillRect(Math.round(x + 2), Math.round(y + h - 3), Math.max(2, Math.round(w - 4)), 2);
}

/** Draws an open hardcover book held between two hands. */
function drawOpenBook(ctx: CanvasRenderingContext2D, cx: number, cy: number, side: Dir) {
  if (side === 'left' || side === 'right') {
    const dir = side === 'left' ? -1 : 1;
    pxBox(ctx, cx - 8, cy - 8, 16, 18, '#3f6b8a', '#2e1a12', '#5b8dad');
    ctx.fillStyle = '#f6eed7';
    ctx.fillRect(cx + (dir > 0 ? -5 : -3), cy - 6, 8, 14);
    return;
  }
  // Open two-page spread
  pxBox(ctx, cx - 18, cy - 10, 36, 20, '#3f6b8a', '#2e1a12', '#5b8dad');
  ctx.fillStyle = '#f6eed7';
  ctx.fillRect(cx - 15, cy - 8, 13, 15);
  ctx.fillRect(cx + 2, cy - 8, 13, 15);
  ctx.fillStyle = '#8b6f47';
  ctx.fillRect(cx - 1, cy - 8, 2, 16);
  // Subtle text lines
  ctx.fillStyle = '#9c8b70';
  for (let ly = cy - 5; ly <= cy + 4; ly += 3) {
    ctx.fillRect(cx - 13, ly, 9, 1);
    ctx.fillRect(cx + 4, ly, 9, 1);
  }
}

/** Draws a real-world plate & fork meal held/eaten on lap/table. */
function drawFork(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#2e1a12';
  ctx.fillRect(Math.round(x - 2), Math.round(y - 10), 4, 14);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(Math.round(x - 1), Math.round(y - 9), 2, 12);
  ctx.fillRect(Math.round(x - 3), Math.round(y - 11), 6, 3);
}

/** Draws a real handheld controller. */
function drawController(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  pxRounded(ctx, cx - 13, cy - 5, 26, 11, '#333b4a', '#1b1d24', '#4d586e', '#202630');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - 9, cy - 1, 5, 2);
  ctx.fillRect(cx - 7, cy - 3, 2, 6);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(cx + 5, cy - 2, 2, 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx + 8, cy, 2, 2);
}

/** Draws a real wooden-handled broom held diagonally with straw bristles. */
function drawBroom(ctx: CanvasRenderingContext2D, handX: number, handY: number, swingX: number) {
  const bx = Math.round(handX + swingX);
  const by = 143;
  pxLimb(ctx, handX - swingX * 0.3, handY - 22, bx, by - 12, 4, '#8a5530', '#2e1a12');
  pxBox(ctx, bx - 9, by - 14, 18, 6, '#a86e3b', '#2e1a12');
  pxBox(ctx, bx - 12, by - 9, 24, 11, '#dfb25c', '#2e1a12', '#f0cf80', '#a97a2c');
  ctx.fillStyle = '#8b5f1e';
  for (let sx = bx - 8; sx <= bx + 8; sx += 4) ctx.fillRect(sx, by - 5, 1, 6);
}

/** Draws a real watering can angled cleanly toward the plant. */
function drawWateringCan(ctx: CanvasRenderingContext2D, x: number, y: number, facingLeft: boolean) {
  const d = facingLeft ? -1 : 1;
  pxBox(ctx, x - 9, y - 6, 18, 13, '#4b7b9e', '#2e1a12', '#6fa2c7', '#2f536e');
  // Spout
  pxLimb(ctx, x + d * 8, y + 1, x + d * 17, y - 6, 4, '#4b7b9e', '#2e1a12');
  ctx.fillStyle = '#8cc7d8';
  ctx.fillRect(x + d * 17 - 1, y - 8, 4, 4);
  // Handle arch
  ctx.fillStyle = '#2e1a12';
  ctx.fillRect(x - d * 11, y - 5, 3, 9);
}

/** Draws a real cold glass cup with straw. */
function drawCup(ctx: CanvasRenderingContext2D, x: number, y: number) {
  pxBox(ctx, x - 5, y - 7, 10, 14, '#7dd3fc', '#2e1a12', '#e0f2fe', '#38bdf8');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 1, y - 11, 2, 6);
}

/** Draws a real toothbrush with toothpaste foam. */
function drawToothbrush(ctx: CanvasRenderingContext2D, x: number, y: number, sideDir: number) {
  const d = sideDir || -1;
  ctx.fillStyle = '#2e1a12';
  ctx.fillRect(Math.round(x - 10), Math.round(y - 2), 20, 5);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(Math.round(x - 9), Math.round(y - 1), 18, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(d < 0 ? x - 9 : x + 4), Math.round(y - 4), 5, 3);
}

/**
 * Renders a TRUE, anatomically accurate full-body pixel-art pose into `ctx` (93×targetH).
 * `srcHead` is the wearer's real rendered standing composite canvas (93×151) including
 * custom face photo, hair, hat, glasses, and accessories.
 */
export function renderPose(
  ctx: CanvasRenderingContext2D,
  srcHead: HTMLCanvasElement,
  who: Wearer,
  dir: Dir,
  pose: PoseKind,
  pal: PosePalette,
  animFrame: number,
  targetH: number,
): void {
  ctx.clearRect(0, 0, 93, targetH);
  ctx.imageSmoothingEnabled = false;
  const cx = 46.5;
  const outline = pal.outline ?? '#2e1a12';
  const f = animFrame % 2;

  const isSide = dir === 'left' || dir === 'right';
  const sd = dir === 'left' ? -1 : 1;

  // ── 1. SEATED POSES (upright natural torso, bent knees, shoes planted flush at y=140!) ──
  if (pose === 'sit' || pose === 'read_sit' || pose === 'eat_sit' || pose === 'game_sit' || pose === 'watch_sit') {
    const breath = pose === 'sit' || pose === 'watch_sit' ? (f === 1 ? -1 : 0) : 0;
    const hipY = 90; // anchored firmly on seat cushion, with legs dropping to y=140 ground
    const topY = (who === 'woman' ? 54 : 56) + breath;
    const torsoH = 36;
    const shoeY = 129; // +11px height = 140 (EXACT canvas bottom / floor contact!)
    const botFill = shade(pal.bottom, 1);
    const botHi = shade(pal.bottom, 1.18);
    const botSh = shade(pal.bottom, 0.72);
    const skinCol = shade(pal.skin, 1);

    if (isSide) {
      // TRUE upright L-shaped side-profile sitting pose with grounded feet
      const kneeX = cx + sd * 21;
      const shinX = kneeX - sd * 3;
      const shoeX = shinX + sd * 1;
      const shoeW = 16;

      // Back leg slightly shaded behind
      if (!pal.isSkirt) {
        pxBox(ctx, shinX - 5 + sd * 2, hipY + 10, 10, 32, shade(pal.bottom, 0.76), outline);
        drawShoe(ctx, shoeX - (sd < 0 ? 11 : 3), shoeY - 1, shoeW, 11, pal.shoes, outline);
      }

      // Seated torso (upright full proportion, no crouching)
      const bodyCx = cx - sd * 3;
      drawNeck(ctx, bodyCx, topY - 4, pal.skin, outline);
      drawTorso(ctx, bodyCx, topY, 27, torsoH, pal);

      // Horizontal thigh extending cleanly from hip to bent knee
      if (pal.isSkirt) {
        pxRounded(ctx, Math.min(bodyCx - sd * 6, kneeX + sd * 6), hipY - 2, 34, 17, botFill, outline, botHi, botSh);
        pxBox(ctx, shinX - 4, hipY + 12, 9, 30, skinCol, outline);
      } else if (pal.isShorts) {
        pxRounded(ctx, Math.min(bodyCx - sd * 6, kneeX + sd * 3), hipY - 1, 28, 14, botFill, outline, botHi, botSh);
        pxBox(ctx, kneeX - 6, hipY + 2, 11, 13, skinCol, outline);
        pxBox(ctx, shinX - 5, hipY + 12, 10, 30, skinCol, outline);
      } else {
        pxRounded(ctx, Math.min(bodyCx - sd * 8, kneeX + sd * 6), hipY - 2, 36, 15, botFill, outline, botHi, botSh);
        pxBox(ctx, shinX - 5, hipY + 9, 11, 33, botFill, outline, undefined, botSh);
        ctx.fillStyle = botHi;
        ctx.fillRect(Math.round(kneeX - 4), Math.round(hipY + 1), 6, 3);
      }

      // Front foot flat on exact ground line (y=140)
      drawShoe(ctx, shoeX - (sd < 0 ? 12 : 4), shoeY, shoeW, 11, pal.shoes, outline);

      // Bent seated arm resting on thigh (or active prop!)
      if (pose === 'read_sit') {
        drawArm(ctx, [bodyCx + sd * 3, topY + 7], [bodyCx + sd * 9, topY + 21], [cx + sd * 18, topY + 16 + (f === 1 ? -1 : 0)], pal);
        drawOpenBook(ctx, cx + sd * 21, topY + 13 + (f === 1 ? -1 : 0), dir);
      } else if (pose === 'eat_sit') {
        const up = f === 1;
        drawArm(ctx, [bodyCx + sd * 3, topY + 7], [bodyCx + sd * 9, topY + 21], [cx + sd * (up ? 12 : 17), topY + (up ? -4 : 16)], pal);
        drawFork(ctx, cx + sd * (up ? 12 : 17), topY + (up ? -6 : 14));
      } else if (pose === 'game_sit') {
        drawArm(ctx, [bodyCx + sd * 3, topY + 7], [bodyCx + sd * 10, topY + 21], [cx + sd * 18, topY + 17 + (f === 1 ? -1 : 1)], pal);
        drawController(ctx, cx + sd * 20, topY + 17 + (f === 1 ? -1 : 1));
      } else if (pose === 'watch_sit') {
        drawArm(ctx, [bodyCx + sd * 2, topY + 7], [bodyCx + sd * 8, topY + 21], [cx + sd * 17, topY + (f === 1 ? 10 : 16)], pal);
      } else {
        drawArm(ctx, [bodyCx + sd * 2, topY + 7], [bodyCx + sd * 5, topY + 22], [cx + sd * 15, hipY + 1], pal);
      }

      const headTilt = pose === 'read_sit' ? sd * 0.1 : pose === 'eat_sit' && f === 1 ? sd * 0.04 : 0;
      stampHead(ctx, srcHead, who, dir, -sd * 2, -6 + breath, headTilt);
      return;
    }

    if (dir === 'up') {
      // Clean seated back view: hips squarely wider, bent calves reaching exact floor y=140
      drawNeck(ctx, cx, topY - 4, pal.skin, outline);
      pxRounded(ctx, cx - 19, hipY, 38, 17, botFill, outline, botHi, botSh);
      const legFill = pal.isSkirt || pal.isShorts ? shade(pal.skin, 0.92) : shade(pal.bottom, 0.85);
      pxBox(ctx, cx - 15, hipY + 12, 11, 30, legFill, outline);
      pxBox(ctx, cx + 4, hipY + 12, 11, 30, legFill, outline);
      drawShoe(ctx, cx - 16, shoeY, 13, 11, pal.shoes, outline);
      drawShoe(ctx, cx + 3, shoeY, 13, 11, pal.shoes, outline);
      drawArm(ctx, [cx - 17, topY + 7], [cx - 21, topY + 21], [cx - 18, hipY + 3], pal);
      drawArm(ctx, [cx + 17, topY + 7], [cx + 21, topY + 21], [cx + 18, hipY + 3], pal);
      drawTorso(ctx, cx, topY, 35, torsoH, pal);
      stampHead(ctx, srcHead, who, dir, 0, -6 + breath, 0, true);
      return;
    }

    // TRUE FRONT SEATED POSE (upright torso, distinct bent knees, feet flush at y=140!)
    drawNeck(ctx, cx, topY - 4, pal.skin, outline);
    drawTorso(ctx, cx, topY, 35, torsoH, pal);

    // Legs dropping straight down from bent knees to exact ground line
    const shinFill = pal.isSkirt || pal.isShorts ? skinCol : shade(pal.bottom, 0.82);
    pxBox(ctx, cx - 18, hipY + 11, 13, 30, shinFill, outline, undefined, shade(pal.bottom, 0.62));
    pxBox(ctx, cx + 5, hipY + 11, 13, 30, shinFill, outline, undefined, shade(pal.bottom, 0.62));

    // Feet firmly planted on exact bottom ground edge (y=129 + 11 = 140)
    drawShoe(ctx, cx - 20, shoeY, 16, 11, pal.shoes, outline);
    drawShoe(ctx, cx + 4, shoeY, 16, 11, pal.shoes, outline);

    // Foreshortened thighs + bent knee caps
    if (pal.isSkirt) {
      pxRounded(ctx, cx - 21, hipY - 3, 42, 20, botFill, outline, botHi, botSh);
      ctx.fillStyle = botSh;
      ctx.fillRect(cx - 10, hipY + 2, 2, 13);
      ctx.fillRect(cx + 8, hipY + 2, 2, 13);
      pxRounded(ctx, cx - 17, hipY + 13, 12, 9, skinCol, outline, shade(pal.skin, 1.1));
      pxRounded(ctx, cx + 5, hipY + 13, 12, 9, skinCol, outline, shade(pal.skin, 1.1));
    } else {
      pxRounded(ctx, cx - 19, hipY - 3, 38, 12, botFill, outline, botHi);
      pxRounded(ctx, cx - 19, hipY + 1, 16, 16, botFill, outline, botHi, botSh);
      pxRounded(ctx, cx + 3, hipY + 1, 16, 16, botFill, outline, botHi, botSh);
      ctx.fillStyle = botHi;
      ctx.fillRect(cx - 15, hipY + 5, 8, 3);
      ctx.fillRect(cx + 7, hipY + 5, 8, 3);
      if (pal.isShorts) {
        pxRounded(ctx, cx - 18, hipY + 12, 13, 8, skinCol, outline, shade(pal.skin, 1.1));
        pxRounded(ctx, cx + 5, hipY + 12, 13, 8, skinCol, outline, shade(pal.skin, 1.1));
      }
    }

    // Arms & hands resting naturally on thighs / holding active props
    if (pose === 'read_sit') {
      const pageTilt = f === 1 ? -1 : 0;
      drawArm(ctx, [cx - 16, topY + 7], [cx - 21, topY + 22], [cx - 15, topY + 22 + pageTilt], pal);
      drawArm(ctx, [cx + 16, topY + 7], [cx + 21, topY + 22], [cx + 15, topY + 22 + pageTilt], pal);
      drawOpenBook(ctx, cx, topY + 20 + pageTilt, 'down');
    } else if (pose === 'eat_sit') {
      const up = f === 1;
      drawArm(ctx, [cx - 16, topY + 7], [cx - 19, topY + 23], [cx - 10, hipY - 1], pal);
      drawArm(ctx, [cx + 16, topY + 7], [cx + 21, topY + 19], [cx + (up ? 6 : 12), up ? topY - 4 : hipY - 2], pal);
      drawFork(ctx, cx + (up ? 4 : 11), up ? topY - 6 : hipY - 4);
    } else if (pose === 'game_sit') {
      const jitter = f === 1 ? -1 : 1;
      drawArm(ctx, [cx - 16, topY + 7], [cx - 20, topY + 21], [cx - 11, topY + 24 + jitter], pal);
      drawArm(ctx, [cx + 16, topY + 7], [cx + 20, topY + 21], [cx + 11, topY + 24 - jitter], pal);
      drawController(ctx, cx, topY + 24);
    } else if (pose === 'watch_sit') {
      const up = f === 1;
      drawArm(ctx, [cx - 16, topY + 7], [cx - 20, topY + 22], [cx - 10, hipY + 1], pal);
      drawArm(ctx, [cx + 16, topY + 7], [cx + 20, topY + 20], [cx + 10, up ? topY + 6 : hipY - 1], pal);
      pxRounded(ctx, cx - 10, hipY - 4, 14, 14, '#c23b3b', outline, '#e35e5e', '#8c2222');
      pxBox(ctx, cx - 9, hipY - 6, 12, 5, '#fef08a', outline);
    } else {
      drawArm(ctx, [cx - 16, topY + 7], [cx - 20, topY + 22], [cx - 11, hipY + 5], pal);
      drawArm(ctx, [cx + 16, topY + 7], [cx + 20, topY + 22], [cx + 11, hipY + 5], pal);
    }

    stampHead(ctx, srcHead, who, dir, 0, -6 + breath, pose === 'read_sit' ? 0.03 : 0);
    return;
  }

  // ── 2. SITTING ON FLOOR / BREATHING MEDITATION (cross-legged relaxed pose!) ──
  if (pose === 'sit_floor' || pose === 'breathe') {
    const inhale = pose === 'breathe' && f === 1 ? -2 : 0;
    const topY = (who === 'woman' ? 68 : 70) + inhale;
    const hipY = 96;
    drawNeck(ctx, cx, topY - 4, pal.skin, outline);
    drawTorso(ctx, cx, topY, 34, 29, pal);

    const botFill = shade(pal.bottom, 1);
    const botHi = shade(pal.bottom, 1.15);
    const botSh = shade(pal.bottom, 0.72);
    pxRounded(ctx, cx - 25, hipY, 24, 15, botFill, outline, botHi, botSh);
    pxRounded(ctx, cx + 1, hipY, 24, 15, botFill, outline, botHi, botSh);
    pxRounded(ctx, cx - 18, hipY + 9, 36, 12, shade(pal.bottom, 0.85), outline);
    drawShoe(ctx, cx - 19, hipY + 12, 13, 8, pal.shoes, outline);
    drawShoe(ctx, cx + 7, hipY + 12, 13, 8, pal.shoes, outline);

    if (pose === 'breathe') {
      drawArm(ctx, [cx - 16, topY + 6], [cx - 22, topY + 18], [cx - 6, topY + 16], pal);
      drawArm(ctx, [cx + 16, topY + 6], [cx + 22, topY + 18], [cx + 6, topY + 16], pal);
    } else {
      drawArm(ctx, [cx - 16, topY + 6], [cx - 22, topY + 20], [cx - 16, hipY + 4], pal);
      drawArm(ctx, [cx + 16, topY + 6], [cx + 22, topY + 20], [cx + 16, hipY + 4], pal);
    }
    stampHead(ctx, srcHead, who, dir, 0, 5 + inhale);
    if (pose === 'breathe' && dir === 'down') drawClosedEyesOverlay(ctx, who, 'down', pal.skin, 5 + inhale);
    return;
  }

  // ── 3. TOILET (upright seated posture with soles flush on floor y=140!) ──
  if (pose === 'toilet') {
    const breath = f === 1 ? -1 : 0;
    const topY = (who === 'woman' ? 56 : 58) + breath;
    const hipY = 90;
    const shoeY = 129; // +11 = 140 exact floor line
    const skinCol = shade(pal.skin, 1);
    const botFill = shade(pal.bottom, 1);
    const botSh = shade(pal.bottom, 0.72);

    drawNeck(ctx, cx, topY - 4, pal.skin, outline);
    drawTorso(ctx, cx, topY, 34, 35, pal);

    pxBox(ctx, cx - 15, hipY + 10, 12, 30, skinCol, outline);
    pxBox(ctx, cx + 3, hipY + 10, 12, 30, skinCol, outline);
    pxRounded(ctx, cx - 17, 114, 34, 15, botFill, outline, shade(pal.bottom, 1.1), botSh);
    ctx.fillStyle = botSh;
    ctx.fillRect(cx - 1, 116, 2, 11);
    drawShoe(ctx, cx - 18, shoeY, 15, 11, pal.shoes, outline);
    drawShoe(ctx, cx + 3, shoeY, 15, 11, pal.shoes, outline);
    pxRounded(ctx, cx - 16, hipY - 1, 14, 16, skinCol, outline, shade(pal.skin, 1.1), shade(pal.skin, 0.85));
    pxRounded(ctx, cx + 2, hipY - 1, 14, 16, skinCol, outline, shade(pal.skin, 1.1), shade(pal.skin, 0.85));
    pxRounded(ctx, cx - 17, topY + 27, 34, 10, shade(pal.top, 0.94), outline, shade(pal.top, 1.08), shade(pal.top, 0.78));

    drawArm(ctx, [cx - 16, topY + 7], [cx - 19, topY + 23], [cx - 9, hipY + 4], pal);
    drawArm(ctx, [cx + 16, topY + 7], [cx + 19, topY + 23], [cx + 9, hipY + 4], pal);
    stampHead(ctx, srcHead, who, 'down', 0, -5 + breath);
    return;
  }

  // ── 4. TAKING A BATH / RELAXING IN TUB (reclined bare shoulders, bent knees, bath foam, NO towel!) ──
  if (pose === 'bathe' || pose === 'relax') {
    const isRelax = pose === 'relax';
    const shoulderY = 66;
    const skinCol = shade(pal.skin, 1);
    const skinHi = shade(pal.skin, 1.12);
    const skinSh = shade(pal.skin, 0.84);

    // Submerged warm bathwater glow band behind knees
    ctx.fillStyle = '#a9dceb';
    ctx.fillRect(10, 82, 73, 24);
    ctx.fillStyle = '#7ec0d6';
    ctx.fillRect(10, 96, 73, 12);

    // Bare neck, shoulders, and upper chest (NO towel, NO clothes!)
    drawNeck(ctx, cx, shoulderY - 5, pal.skin, outline);
    pxRounded(ctx, cx - 22, shoulderY, 44, 24, skinCol, outline, skinHi, skinSh);
    // Collarbone & gentle chest shading
    ctx.fillStyle = skinSh;
    ctx.fillRect(cx - 12, shoulderY + 6, 8, 2);
    ctx.fillRect(cx + 4, shoulderY + 6, 8, 2);

    // Bent knees peeking warmly above the waterline in front!
    pxRounded(ctx, cx - 20, 82, 14, 15, skinCol, outline, skinHi, skinSh);
    pxRounded(ctx, cx + 6, 82, 14, 15, skinCol, outline, skinHi, skinSh);

    if (isRelax) {
      // Arms draped peacefully out over the sides of the tub!
      drawArm(ctx, [cx - 20, shoulderY + 4], [cx - 29, shoulderY + 12], [cx - 33, shoulderY + 20], pal, { bare: true, thickness: 9 });
      drawArm(ctx, [cx + 20, shoulderY + 4], [cx + 29, shoulderY + 12], [cx + 33, shoulderY + 20], pal, { bare: true, thickness: 9 });
    } else {
      // Active washing pose with yellow bath sponge scrubbing opposite shoulder/arm!
      const scrub = f === 1 ? -4 : 2;
      drawArm(ctx, [cx - 20, shoulderY + 4], [cx - 24, shoulderY + 18], [cx - 15, shoulderY + 22], pal, { bare: true, thickness: 9 });
      drawArm(ctx, [cx + 20, shoulderY + 4], [cx + 22, shoulderY + 16], [cx + 1 + scrub, shoulderY + 10], pal, { bare: true, thickness: 9 });
      // Yellow bath sponge right in the hand!
      pxRounded(ctx, cx - 4 + scrub, shoulderY + 5, 11, 8, '#facc15', '#854d0e', '#fef08a');
    }

    // Thick fluffy bath foam covering the entire waterline & knees base cleanly!
    drawFoamCluster(ctx, cx - 22, 92, 15, 9, 1);
    drawFoamCluster(ctx, cx, 93, 20, 10, 2);
    drawFoamCluster(ctx, cx + 22, 92, 15, 9, 3);
    // Cute tiny soap bubble atop one shoulder during bathe
    if (!isRelax) {
      drawFoamCluster(ctx, cx - 15, shoulderY + 1, 7, 5, 4);
    }

    // Real head resting warmly above shoulders (eyes closed & tilted back slightly when relaxing!)
    stampHead(ctx, srcHead, who, 'down', 0, isRelax ? 5 : 4, isRelax ? 0.06 : 0);
    if (isRelax) drawClosedEyesOverlay(ctx, who, 'down', pal.skin, 5);
    return;
  }

  // ── 5. SHOWERING (standing bare-shoulder wet shower pose, shampooing hair / scrubbing, foam modesty!) ──
  if (pose === 'shower') {
    const topY = who === 'woman' ? 62 : 64;
    const skinCol = shade(pal.skin, 0.98);
    const skinHi = shade(pal.skin, 1.12);
    const skinSh = shade(pal.skin, 0.82);

    // Wet bare legs & bare feet planted inside the shower/tub
    pxBox(ctx, cx - 15, 108, 12, 33, skinCol, outline, undefined, skinSh);
    pxBox(ctx, cx + 3, 108, 12, 33, skinCol, outline, undefined, skinSh);
    // Bare feet
    pxRounded(ctx, cx - 16, 138, 14, 9, skinCol, outline, skinHi, skinSh);
    pxRounded(ctx, cx + 2, 138, 14, 9, skinCol, outline, skinHi, skinSh);

    // Bare neck, shoulders, torso & hips
    drawNeck(ctx, cx, topY - 4, pal.skin, outline);
    pxRounded(ctx, cx - 19, topY, 38, 49, skinCol, outline, skinHi, skinSh);
    ctx.fillStyle = skinSh;
    ctx.fillRect(cx - 10, topY + 6, 7, 2);
    ctx.fillRect(cx + 3, topY + 6, 7, 2);

    // Tasteful thick soap-foam cloud across chest & waist-to-mid-thigh (NO dry towel!)
    drawFoamCluster(ctx, cx - 10, topY + 21, 14, 10, 1);
    drawFoamCluster(ctx, cx + 10, topY + 21, 14, 10, 2);
    drawFoamCluster(ctx, cx, topY + 36, 19, 13, 3);
    drawFoamCluster(ctx, cx - 10, topY + 46, 12, 9, 4);
    drawFoamCluster(ctx, cx + 10, topY + 46, 12, 9, 5);

    // Active washing arms!
    if (f === 0) {
      // Both elbows bent high, hands lathering shampoo into hair!
      drawArm(ctx, [cx - 18, topY + 5], [cx - 28, topY - 8], [cx - 16, topY - 26], pal, { bare: true });
      drawArm(ctx, [cx + 18, topY + 5], [cx + 28, topY - 8], [cx + 16, topY - 26], pal, { bare: true });
      drawFoamCluster(ctx, cx, topY - 36, 16, 8, 6);
    } else {
      // One hand washing shoulder with bubbly lather, other bent rinsing!
      drawArm(ctx, [cx - 18, topY + 5], [cx - 26, topY + 14], [cx - 8, topY + 12], pal, { bare: true });
      drawArm(ctx, [cx + 18, topY + 5], [cx + 26, topY - 6], [cx + 16, topY - 24], pal, { bare: true });
      drawFoamCluster(ctx, cx - 8, topY + 6, 9, 6, 7);
    }

    stampHead(ctx, srcHead, who, 'down', 0, -1);
    drawClosedEyesOverlay(ctx, who, 'down', pal.skin, -1);

    // Glistening water droplets falling off shoulders & skin
    ctx.fillStyle = '#bae6fd';
    for (const [wx, wy] of [[-17, topY + 12], [17, topY + 15], [-11, 122], [11, 129], [0, topY + 8]]) {
      ctx.fillRect(Math.round(cx + wx), Math.round(wy + f * 3), 2, 4);
    }
    return;
  }

  // ── 6. SLEEPING (genuine supine lying-in-bed pose, tucked peacefully under bed's terracotta damask blanket!) ──
  if (pose === 'sleep') {
    // Cream pillow tucked snugly inside the headboard width matching bedroom_bed.png (#f0d4a9)
    pxRounded(ctx, cx - 20, 23, 40, 21, '#f0d4a9', '#5e4b3a', '#fae8c8', '#d5b384');
    // Head nestled peacefully on pillow with eyes closed!
    stampHead(ctx, srcHead, who, 'down', 0, 4);
    drawClosedEyesOverlay(ctx, who, 'down', pal.skin, 4);

    // Shoulders & upper pajama/top chest peeking neatly above the bed cuff
    const topY = who === 'woman' ? 60 : 62;
    drawNeck(ctx, cx, topY - 4, pal.skin, outline);
    drawTorso(ctx, cx, topY, 34, 24, pal);

    // Relaxed hands resting softly near chest/top edge of blanket cuff
    drawArm(ctx, [cx - 16, topY + 5], [cx - 20, topY + 15], [cx - 11, topY + 16], pal);
    drawArm(ctx, [cx + 16, topY + 5], [cx + 20, topY + 15], [cx + 11, topY + 16], pal);

    // Cream folded bedsheet cuff + terracotta/rust damask blanket matching bedroom_bed.png
    const bTop = topY + 13;
    const bCol = '#ae4d33';
    const bHi = '#c26941';
    const bSh = '#8d3a2c';
    const bGold = '#d28c54';
    // Folded cream cuff matching bedroom_bed.png (#edd1a7 / #cfa475)
    pxRounded(ctx, cx - 22, bTop, 44, 11, '#edd1a7', outline, '#f7e2be', '#cca474');
    ctx.fillStyle = '#cfa475';
    ctx.fillRect(cx - 16, bTop + 4, 32, 1);
    // Main terracotta damask quilt tucked over chest & legs
    pxRounded(ctx, cx - 22, bTop + 9, 44, 46, bCol, outline, bHi, bSh);
    // Subtle raised knee/leg contours + warm damask motif matching bed blanket
    ctx.fillStyle = bHi;
    ctx.fillRect(cx - 14, bTop + 20, 9, 14);
    ctx.fillRect(cx + 5, bTop + 20, 9, 14);
    ctx.fillStyle = bGold;
    ctx.fillRect(cx - 12, bTop + 24, 5, 4);
    ctx.fillRect(cx + 7, bTop + 24, 5, 4);
    ctx.fillRect(cx - 4, bTop + 36, 8, 4);
    ctx.fillStyle = bSh;
    ctx.fillRect(cx - 2, bTop + 17, 4, 34);
    return;
  }

  // ── 7. CROUCHING (petting Lucy / feeding kibble bowl) ──
  if (pose === 'crouch_pet' || pose === 'crouch_feed' || pose === 'clean_litter') {
    const topY = who === 'woman' ? 66 : 68;
    const hipY = 92;
    const botFill = shade(pal.bottom, 1);
    const botHi = shade(pal.bottom, 1.15);
    const botSh = shade(pal.bottom, 0.72);
    const reachOffset = f === 1 ? 4 : 0;

    if (isSide) {
      // Genuine deep side crouch/kneel!
      drawNeck(ctx, cx + sd * 3, topY - 4, pal.skin, outline);
      // Bent legs kneeling/crouching
      pxRounded(ctx, cx - sd * 14, hipY, 26, 17, botFill, outline, botHi, botSh);
      pxBox(ctx, cx + sd * 6 - 5, hipY + 8, 11, 22, botFill, outline, undefined, botSh);
      drawShoe(ctx, cx - sd * 10 - 6, 118, 14, 9, pal.shoes, outline);
      drawShoe(ctx, cx + sd * 6 - 6, 118, 14, 9, pal.shoes, outline);
      drawTorso(ctx, cx + sd * 2, topY, 26, 29, pal);

      if (pose === 'crouch_feed') {
        drawArm(ctx, [cx + sd * 4, topY + 6], [cx + sd * 12, topY + 18], [cx + sd * 22, topY + 14], pal);
        // Tilted kibble bag pouring
        pxBox(ctx, cx + sd * 22 - 7, topY + 4, 14, 16, '#c99352', '#2e1a12', '#e8be84');
      } else if (pose === 'clean_litter') {
        drawArm(ctx, [cx + sd * 4, topY + 6], [cx + sd * 13, topY + 18], [cx + sd * (22 + reachOffset), topY + 22], pal);
        pxLimb(ctx, cx + sd * (22 + reachOffset), topY + 22, cx + sd * (28 + reachOffset), topY + 32, 3, '#a66d3e', outline);
        pxBox(ctx, cx + sd * (28 + reachOffset) - 5, topY + 30, 10, 7, '#d8c39b', outline, '#efe3c6');
      } else {
        // Extended gentle stroking arm reaching toward Lucy!
        drawArm(ctx, [cx + sd * 4, topY + 6], [cx + sd * 13, topY + 18], [cx + sd * (24 + reachOffset), topY + 24], pal);
      }
      stampHead(ctx, srcHead, who, dir, sd * 4, 3, sd * 0.14);
      return;
    }

    // Front / Back crouch
    drawNeck(ctx, cx, topY - 4, pal.skin, outline);
    pxRounded(ctx, cx - 19, hipY, 16, 20, botFill, outline, botHi, botSh);
    pxRounded(ctx, cx + 3, hipY, 16, 20, botFill, outline, botHi, botSh);
    drawShoe(ctx, cx - 19, 117, 15, 9, pal.shoes, outline);
    drawShoe(ctx, cx + 4, 117, 15, 9, pal.shoes, outline);
    drawTorso(ctx, cx, topY, 34, 28, pal);

    if (pose === 'crouch_feed') {
      drawArm(ctx, [cx - 15, topY + 6], [cx - 19, topY + 20], [cx - 8, topY + 22], pal);
      drawArm(ctx, [cx + 15, topY + 6], [cx + 19, topY + 18], [cx + 8, topY + 20], pal);
      pxBox(ctx, cx - 8, topY + 16, 16, 18, '#c99352', '#2e1a12', '#e8be84');
    } else if (pose === 'clean_litter') {
      drawArm(ctx, [cx - 15, topY + 6], [cx - 18, topY + 20], [cx - 10, hipY + 6], pal);
      drawArm(ctx, [cx + 15, topY + 6], [cx + 21, topY + 18], [cx + 10 + reachOffset, hipY + 14], pal);
      pxLimb(ctx, cx + 10 + reachOffset, hipY + 14, cx + 16 + reachOffset, hipY + 24, 3, '#a66d3e', outline);
      pxBox(ctx, cx + 11 + reachOffset, hipY + 22, 10, 7, '#d8c39b', outline, '#efe3c6');
    } else {
      drawArm(ctx, [cx - 15, topY + 6], [cx - 19, topY + 20], [cx - 11, hipY + 4], pal);
      drawArm(ctx, [cx + 15, topY + 6], [cx + 21, topY + 18], [cx + 8 + reachOffset, hipY + 16], pal);
    }
    stampHead(ctx, srcHead, who, dir, 0, 3, 0, dir === 'up');
    return;
  }

  // ── 8. ACTIVE STANDING POSES (reuses real standing body with crisp articulated arms & props!) ──
  const bob = (pose === 'dance' || pose === 'cook' || pose === 'wash' || pose === 'toothbrush' || pose === 'listen' || pose === 'stretch') && f === 1 ? -2 : 0;
  const shY = (who === 'woman' ? 68 : 70) + bob;
  const backFacing = dir === 'up';

  const replaceLeft =
    pose === 'read_stand' ||
    pose === 'dance' ||
    pose === 'wash' ||
    pose === 'wash_face' ||
    pose === 'face_mask' ||
    pose === 'sweep' ||
    pose === 'laundry' ||
    pose === 'warm' ||
    pose === 'log' ||
    pose === 'make_bed' ||
    pose === 'stretch' ||
    pose === 'popcorn' ||
    pose === 'gift' ||
    pose === 'listen' ||
    (pose === 'water' && dir === 'left') ||
    ((pose === 'hug' || pose === 'cuddle' || pose === 'hold' || pose === 'kiss') && dir === 'left');
  const replaceRight =
    pose === 'wave' ||
    pose === 'read_stand' ||
    pose === 'dance' ||
    pose === 'cook' ||
    pose === 'brew' ||
    pose === 'wash' ||
    pose === 'wash_face' ||
    pose === 'face_mask' ||
    pose === 'toothbrush' ||
    pose === 'sip' ||
    pose === 'popcorn' ||
    pose === 'sweep' ||
    pose === 'laundry' ||
    pose === 'mirror' ||
    pose === 'warm' ||
    pose === 'log' ||
    pose === 'tidy' ||
    pose === 'write' ||
    pose === 'open_fridge' ||
    pose === 'flush' ||
    pose === 'admire' ||
    pose === 'time' ||
    pose === 'play' ||
    pose === 'dress' ||
    pose === 'listen' ||
    pose === 'stargaze' ||
    pose === 'make_bed' ||
    pose === 'sketch' ||
    pose === 'stretch' ||
    pose === 'compliment' ||
    pose === 'gift' ||
    (pose === 'water' && dir !== 'left') ||
    ((pose === 'hug' || pose === 'cuddle' || pose === 'hold' || pose === 'kiss') && dir !== 'left');

  const bodyCanvas = copyStandingWithoutArms(srcHead, who, dir, replaceLeft, replaceRight);

  const drawActiveArmsAndProps = () => {
    if (pose === 'wave') {
      // Raised right shoulder & bent forearm waving cleanly beside the head!
      const waveX = f === 0 ? 70 : 77;
      drawArm(ctx, [cx + 14, shY], [cx + 26, shY - 8], [waveX, shY - 29], pal);
      return;
    }

    if (pose === 'read_stand') {
      if (backFacing) {
        drawOpenBook(ctx, cx, shY + 12, dir);
        drawArm(ctx, [cx - 15, shY], [cx - 23, shY + 12], [cx - 16, shY + 14], pal);
        drawArm(ctx, [cx + 15, shY], [cx + 23, shY + 12], [cx + 16, shY + 14], pal);
        return;
      }
      drawArm(ctx, [cx - 15, shY], [cx - 21, shY + 16], [cx - 14, shY + 16], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 21, shY + 16], [cx + 14, shY + 16], pal);
      drawOpenBook(ctx, cx, shY + 14, dir);
      return;
    }

    if (pose === 'dance') {
      const leftUp = f === 0;
      drawArm(ctx, [cx - 15, shY], [cx - 24, leftUp ? shY - 8 : shY + 14], [cx - 20, leftUp ? shY - 26 : shY + 8], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 24, leftUp ? shY + 14 : shY - 8], [cx + 20, leftUp ? shY + 8 : shY - 26], pal);
      return;
    }

    if (pose === 'cook') {
      const sx = f === 0 ? -4 : 4;
      if (backFacing) {
        // Wooden spoon & bent right elbow peek subtly past right shoulder toward stove
        pxLimb(ctx, cx + 22 + sx * 0.5, shY - 2, cx + 25 + sx * 0.5, shY - 18, 3, '#8a5530', outline);
        drawArm(ctx, [cx + 14, shY], [cx + 26, shY + 8], [cx + 22 + sx * 0.5, shY - 2], pal);
        return;
      }
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY + 12], [cx + 10 + sx, shY + 6], pal);
      pxLimb(ctx, cx + 10 + sx, shY + 6, cx + 12 + sx, shY - 8, 3, '#8a5530', outline);
      return;
    }

    if (pose === 'wash') {
      const sx = f === 0 ? -4 : 4;
      if (backFacing) {
        // Subtle outward elbows peeking past ribs as hands scrub in the basin in front
        drawArm(ctx, [cx - 14, shY], [cx - 23, shY + 12], [cx - 14 + sx * 0.4, shY + 14], pal);
        drawArm(ctx, [cx + 14, shY], [cx + 23, shY + 12], [cx + 14 - sx * 0.4, shY + 14], pal);
        return;
      }
      drawArm(ctx, [cx - 14, shY], [cx - 18, shY + 14], [cx - 6 + sx, shY + 16], pal);
      drawArm(ctx, [cx + 14, shY], [cx + 18, shY + 14], [cx + 6 - sx, shY + 16], pal);
      return;
    }

    if (pose === 'wash_face') {
      const dy = f === 0 ? -2 : 2;
      if (backFacing) {
        // Elbows raised beside ears/cheeks behind the head — no hands drawn across back of hair
        drawArm(ctx, [cx - 15, shY], [cx - 27, shY - 4], [cx - 18, shY - 19 + dy], pal);
        drawArm(ctx, [cx + 15, shY], [cx + 27, shY - 4], [cx + 18, shY - 19 + dy], pal);
        return;
      }
      drawArm(ctx, [cx - 15, shY], [cx - 24, shY - 2], [cx - 9, shY - 19 + dy], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 24, shY - 2], [cx + 9, shY - 19 + dy], pal);
      return;
    }

    if (pose === 'toothbrush') {
      const sx = f === 0 ? -3 : 3;
      if (backFacing) {
        // Facing sink away from camera: elbow bends out to the right behind head, brushing in front (no brush on back of head!)
        drawArm(ctx, [cx + 15, shY], [cx + 27, shY + 1], [cx + 19 + sx * 0.5, shY - 16], pal);
        return;
      }
      drawArm(ctx, [cx + 15, shY], [cx + 24, shY + 2], [cx + 11 + sx, shY - 14], pal);
      drawToothbrush(ctx, cx + 4 + sx, shY - 14, sd);
      return;
    }

    if (pose === 'sip') {
      const up = f === 1;
      if (backFacing) {
        drawArm(ctx, [cx + 15, shY], [cx + 26, shY + (up ? 0 : 11)], [cx + (up ? 19 : 21), shY + (up ? -14 : 5)], pal);
        if (!up) drawCup(ctx, cx + 23, shY + 2);
        return;
      }
      drawArm(ctx, [cx + 15, shY], [cx + 22, shY + (up ? 2 : 12)], [cx + (up ? 6 : 12), shY + (up ? -14 : 6)], pal);
      drawCup(ctx, cx + (up ? 4 : 11), shY + (up ? -17 : 3));
      return;
    }

    if (pose === 'sweep') {
      const sx = f === 0 ? -7 : 7;
      if (backFacing) {
        drawBroom(ctx, cx + 18, shY + 12, sx * 0.8);
        drawArm(ctx, [cx - 14, shY], [cx - 21, shY + 11], [cx - 14, shY + 13], pal);
        drawArm(ctx, [cx + 14, shY], [cx + 24, shY + 10], [cx + 18 + sx * 0.3, shY + 14], pal);
        return;
      }
      drawBroom(ctx, cx + (isSide ? sd * 14 : 8), shY + 14, sx);
      drawArm(ctx, [cx - 14, shY], [cx - 12, shY + 12], [cx + 4, shY + 4], pal);
      drawArm(ctx, [cx + 14, shY], [cx + 18, shY + 12], [cx + 8 + sx * 0.4, shY + 18], pal);
      return;
    }

    if (pose === 'water') {
      const d = dir === 'left' ? -1 : 1;
      drawArm(ctx, [cx + d * 14, shY], [cx + d * 22, shY + 12], [cx + d * 20, shY + 18], pal);
      drawWateringCan(ctx, cx + d * 24, shY + 18, dir === 'left');
      return;
    }

    if (pose === 'laundry') {
      const dy = f === 0 ? -3 : 3;
      if (backFacing) {
        pxBox(ctx, cx - 18, shY + 8 + dy, 36, 12, '#d8c6a8', outline, '#f2e8d5');
        drawArm(ctx, [cx - 15, shY], [cx - 24, shY + 12], [cx - 16, shY + 14 + dy], pal);
        drawArm(ctx, [cx + 15, shY], [cx + 24, shY + 12], [cx + 16, shY + 14 + dy], pal);
        return;
      }
      drawArm(ctx, [cx - 15, shY], [cx - 21, shY + 15], [cx - 10, shY + 16 + dy], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 21, shY + 15], [cx + 10, shY + 16 + dy], pal);
      pxBox(ctx, cx - 13, shY + 10 + dy, 26, 12, '#d8c6a8', outline, '#f2e8d5');
      return;
    }

    if (pose === 'mirror') {
      drawArm(ctx, [cx + 15, shY], [cx + 25, shY - 2], [cx + 18, shY - 22], pal);
      return;
    }

    if (pose === 'hug' || pose === 'cuddle') {
      const d = dir === 'left' ? -1 : 1;
      drawArm(ctx, [cx + d * 12, shY], [cx + d * 24, shY + 6], [cx + d * 32, shY + 6], pal);
      return;
    }

    if (pose === 'hold') {
      const d = dir === 'left' ? -1 : 1;
      drawArm(ctx, [cx + d * 12, shY], [cx + d * 18, shY + 16], [cx + d * 24, shY + 22], pal);
      return;
    }

    if (pose === 'kiss') {
      const d = dir === 'left' ? -1 : 1;
      drawArm(ctx, [cx + d * 12, shY], [cx + d * 22, shY + 6], [cx + d * 29, shY - 2], pal);
      return;
    }

    if (pose === 'warm') {
      const dy = f === 0 ? -1 : 2;
      drawArm(ctx, [cx - 15, shY], [cx - 22, shY + 11], [cx - 10, shY + 12 + dy], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 22, shY + 11], [cx + 10, shY + 12 + dy], pal);
      return;
    }

    if (pose === 'log') {
      const dy = f === 0 ? -2 : 1;
      if (backFacing) {
        pxRounded(ctx, cx - 17, shY + 7 + dy, 34, 10, '#6d4023', outline, '#945b35', '#4a2815');
      }
      drawArm(ctx, [cx - 15, shY], [cx - 23, shY + 13], [cx - 12, shY + 13 + dy], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 23, shY + 13], [cx + 12, shY + 13 + dy], pal);
      if (!backFacing) {
        pxRounded(ctx, cx - 15, shY + 8 + dy, 30, 10, '#6d4023', outline, '#945b35', '#4a2815');
      }
      return;
    }

    if (pose === 'tidy') {
      const sx = f === 0 ? -4 : 5;
      drawArm(ctx, [cx + 14, shY], [cx + 24, shY + 8], [cx + 16 + sx, shY + 2], pal);
      // Small warm cloth / duster puff
      pxRounded(ctx, cx + 12 + sx, shY - 5, 10, 7, '#f2e4c4', outline, '#fffaf0', '#cbb68e');
      return;
    }

    if (pose === 'write') {
      const sx = f === 0 ? -2 : 3;
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY + 12], [cx + 12 + sx, shY + 10], pal);
      pxLimb(ctx, cx + 11 + sx, shY + 10, cx + 17 + sx, shY - 2, 2, '#f4ebd4', outline);
      return;
    }

    if (pose === 'open_fridge') {
      const reach = f === 1 ? 6 : 2;
      drawArm(ctx, [cx + 14, shY], [cx + 21, shY + 5], [cx + 24 + reach, shY + 2], pal);
      return;
    }

    if (pose === 'flush') {
      drawArm(ctx, [cx + 14, shY], [cx + 24, shY + 4], [cx + 20, shY + (f === 1 ? 9 : 3)], pal);
      return;
    }

    if (pose === 'popcorn') {
      const up = f === 1;
      drawArm(ctx, [cx - 14, shY], [cx - 18, shY + 14], [cx - 8, shY + 15], pal);
      drawArm(ctx, [cx + 14, shY], [cx + 21, shY + 10], [cx + (up ? 6 : 10), shY + (up ? -12 : 8)], pal);
      pxRounded(ctx, cx - 14, shY + 8, 15, 16, '#c23b3b', outline, '#e35e5e', '#8c2222');
      pxBox(ctx, cx - 13, shY + 5, 13, 5, '#fef08a', outline);
      return;
    }

    if (pose === 'admire') {
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY + 8], [cx + 10, shY - 6 + (f === 1 ? -1 : 1)], pal);
      return;
    }

    if (pose === 'time') {
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY + 12], [cx + 10, shY + 8 + (f === 1 ? -2 : 0)], pal);
      pxBox(ctx, cx + 6, shY + 5 + (f === 1 ? -2 : 0), 7, 7, '#f8fafc', outline);
      return;
    }

    if (pose === 'play') {
      const swing = f === 1 ? 6 : -4;
      drawArm(ctx, [cx + 14, shY], [cx + 24, shY + 4], [cx + 26, shY - 4 + swing * 0.4], pal);
      pxLimb(ctx, cx + 26, shY - 4 + swing * 0.4, cx + 38, shY - 22 + swing, 2, '#9a6537', outline);
      pxRounded(ctx, cx + 35, shY - 20 + swing, 8, 8, '#f472b6', outline, '#fbcfe8');
      return;
    }

    if (pose === 'dress') {
      const dy = f === 1 ? -2 : 1;
      drawArm(ctx, [cx + 14, shY], [cx + 23, shY + 2], [cx + 22, shY - 12 + dy], pal);
      pxBox(ctx, cx + 15, shY - 14 + dy, 14, 16, '#93c5fd', outline, '#dbeafe');
      return;
    }

    if (pose === 'listen') {
      const sway = f === 1 ? -3 : 3;
      drawArm(ctx, [cx - 14, shY], [cx - 21, shY + 1], [cx - 15 + sway * 0.2, shY - 18], pal);
      drawArm(ctx, [cx + 14, shY], [cx + 21, shY + 1], [cx + 15 + sway * 0.2, shY - 18], pal);
      return;
    }

    if (pose === 'stargaze') {
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY - 2], [cx + 24, shY - 14 + (f === 1 ? -1 : 0)], pal);
      return;
    }

    if (pose === 'make_bed') {
      const dy = f === 1 ? 3 : -2;
      drawArm(ctx, [cx - 15, shY], [cx - 24, shY + 12], [cx - 14, shY + 18 + dy], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 24, shY + 12], [cx + 14, shY + 18 - dy], pal);
      return;
    }

    if (pose === 'brew') {
      const tilt = f === 1 ? 3 : 0;
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY + 10], [cx + 14, shY + 4 + tilt], pal);
      pxRounded(ctx, cx + 9, shY - 1 + tilt, 11, 10, '#f8fafc', outline, '#ffffff', '#cbd5e1');
      ctx.fillStyle = '#6f4e37';
      ctx.fillRect(cx + 11, shY + 1 + tilt, 7, 3);
      return;
    }

    if (pose === 'sketch') {
      const sx = f === 1 ? 3 : -2;
      drawArm(ctx, [cx + 14, shY], [cx + 23, shY + 6], [cx + 15 + sx, shY - 4], pal);
      pxLimb(ctx, cx + 14 + sx, shY - 4, cx + 22 + sx, shY - 14, 2, '#f59e0b', outline);
      return;
    }

    if (pose === 'stretch') {
      const up = f === 1 ? -4 : 0;
      drawArm(ctx, [cx - 15, shY], [cx - 24, shY - 10], [cx - 14, shY - 30 + up], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 24, shY - 10], [cx + 14, shY - 30 + up], pal);
      return;
    }

    if (pose === 'face_mask') {
      const dy = f === 1 ? 2 : -1;
      if (!backFacing) {
        pxRounded(ctx, cx - 12, shY - 26, 24, 15, '#bbf7d0', '#4d7c0f', '#dcfce7');
      }
      drawArm(ctx, [cx - 15, shY], [cx - 24, shY - 1], [cx - 10, shY - 18 + dy], pal);
      drawArm(ctx, [cx + 15, shY], [cx + 24, shY - 1], [cx + 10, shY - 18 + dy], pal);
      return;
    }

    if (pose === 'compliment') {
      const dy = f === 1 ? -2 : 0;
      drawArm(ctx, [cx + 14, shY], [cx + 24, shY + 4], [cx + 20, shY - 16 + dy], pal);
      return;
    }

    if (pose === 'gift') {
      const dy = f === 1 ? -2 : 2;
      drawArm(ctx, [cx - 14, shY], [cx - 22, shY + 12], [cx - 10, shY + 10 + dy], pal);
      drawArm(ctx, [cx + 14, shY], [cx + 22, shY + 12], [cx + 10, shY + 10 + dy], pal);
      pxBox(ctx, cx - 8, shY + 5 + dy, 16, 13, '#f472b6', outline, '#fbcfe8');
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 1, shY + 6 + dy, 3, 11);
      ctx.fillRect(cx - 7, shY + 10 + dy, 14, 2);
      return;
    }
  };

  if (backFacing) {
    drawActiveArmsAndProps();
    ctx.drawImage(bodyCanvas, 0, bob);
  } else {
    ctx.drawImage(bodyCanvas, 0, bob);
    drawActiveArmsAndProps();
  }
}

/** Clears the resting hanging arm strips from `srcHead` so articulated poses never show 3–4 arms. */
function copyStandingWithoutArms(
  srcHead: HTMLCanvasElement,
  who: Wearer,
  dir: Dir,
  clearLeft: boolean,
  clearRight: boolean,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 93;
  c.height = 151;
  const g = c.getContext('2d')!;
  g.drawImage(srcHead, 0, 0);
  const yStart = who === 'woman' ? 66 : 64;
  const yEnd = 109;
  if (dir === 'left' || dir === 'right') {
    if (clearLeft || clearRight) {
      const armX = dir === 'right' ? 40 : 28;
      g.clearRect(armX, yStart + 6, 25, 28);
    }
    return c;
  }
  const innerL = who === 'woman' ? 30 : 29;
  const innerR = who === 'woman' ? 63 : 64;
  if (clearLeft) {
    g.clearRect(8, yStart, innerL - 8, yEnd - yStart);
    g.clearRect(innerL - 2, yStart + 6, 3, 28);
  }
  if (clearRight) {
    g.clearRect(innerR, yStart, 85 - innerR, yEnd - yStart);
    g.clearRect(innerR - 1, yStart + 6, 3, 28);
  }
  return c;
}

