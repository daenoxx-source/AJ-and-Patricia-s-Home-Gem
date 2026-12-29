import type Phaser from 'phaser';
import type { AvatarConfig, Dir } from '../types/game';
import {
  DEFAULT_WARDROBE,
  isSpriteAssetBottom,
  isSpriteAssetTop,
  Outfit,
  resolveOutfit,
  Wearer,
} from '../data/outfits';
import { DEFAULT_LOOKS } from './avatarRenderer';
import { drawGlasses } from './glasses';

/** The clothes art has front and back views; left/right reuse front with directional accents. */
export const outfitFrame = (up: boolean, walking: boolean, step: number) =>
  `${up ? 'back' : 'front'}_${!walking ? '2_idle' : step === 2 ? '3_step_right' : '1_step_left'}`;

const images = new Map<string, Promise<HTMLImageElement>>();
export const loadOutfitImage = (src: string) => {
  let image = images.get(src);
  if (!image) {
    image = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(src);
        reject(new Error(`Missing ${src}`));
      };
      img.src = src;
    });
    images.set(src, image);
  }
  return image;
};

const faceCache = new Map<string, HTMLImageElement>();
function getFaceImage(url: string, onLoad?: () => void): HTMLImageElement | null {
  let img = faceCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    faceCache.set(url, img);
  }
  if (img.complete && img.naturalWidth) return img;
  if (onLoad) img.addEventListener('load', onLoad, { once: true });
  return null;
}

type RGB = [number, number, number];

function hexToRgb(hex?: string): RGB | null {
  if (!hex) return null;
  const h = hex.replace('#', '');
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorDist(a: RGB, b: RGB): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function lum(c: RGB): number {
  return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
}

function tintColor(target: RGB, srcLum: number, refLum: number): RGB {
  const ratio = refLum > 1 ? Math.max(0.45, Math.min(1.42, srcLum / refLum)) : 1;
  return [
    Math.max(0, Math.min(255, Math.round(target[0] * ratio))),
    Math.max(0, Math.min(255, Math.round(target[1] * ratio))),
    Math.max(0, Math.min(255, Math.round(target[2] * ratio))),
  ];
}

function shadeHex(hex: string, factor: number): string {
  const rgb = hexToRgb(hex) ?? [239, 197, 150];
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `#${[clamp(rgb[0]), clamp(rgb[1]), clamp(rgb[2])].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Normalizes the raw PNG base so the neutral undershirt/shorts underneath become cohesive
 * unclothed skin + minimal base brief, while customizing skinTone and hairColor seamlessly.
 */
function prepareBaseCanvas(
  baseImg: HTMLImageElement,
  who: Wearer,
  frame: string,
  cfg?: AvatarConfig,
): HTMLCanvasElement {
  const w = 93;
  const h = 151;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseImg, 0, 0, w, h);

  const skinHex = cfg?.skinTone ?? DEFAULT_LOOKS[who === 'man' ? 'aj' : 'pat'].skinTone;
  const targetSkin = hexToRgb(skinHex) ?? [239, 197, 150];
  const targetHair = cfg?.hairColor ? hexToRgb(cfg.hairColor) : null;
  const defaultHairHex = DEFAULT_LOOKS[who === 'man' ? 'aj' : 'pat'].hairColor;
  const changeHair = Boolean(cfg?.hairColor && cfg.hairColor.toLowerCase() !== defaultHairHex.toLowerCase());
  const defaultSkinHex = DEFAULT_LOOKS[who === 'man' ? 'aj' : 'pat'].skinTone;
  const changeSkin = Boolean(cfg?.skinTone && cfg.skinTone.toLowerCase() !== defaultSkinHex.toLowerCase());

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const skinRefs: RGB[] = [[252, 212, 169], [239, 197, 150], [226, 168, 125], [209, 155, 115]];
  const manHairRefs: RGB[] = [[67, 52, 42], [73, 60, 49], [84, 67, 54], [52, 38, 32]];
  const womanHairRefs: RGB[] = [[155, 79, 50], [149, 76, 50], [181, 98, 65], [139, 74, 48]];
  const hairRefs = who === 'woman' ? womanHairRefs : manHairRefs;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 140) continue;
      const c: RGB = [d[i], d[i + 1], d[i + 2]];
      const L = lum(c);
      if (L < 36) continue;

      const maxDiff = Math.max(Math.abs(c[0] - c[1]), Math.abs(c[1] - c[2]), Math.abs(c[0] - c[2]));
      const isAchromatic = maxDiff <= 14;

      // Normalize the grey-white base tank/shorts in the trunk region into continuous bare skin + minimal brief
      if (y >= 63 && y <= 111 && x >= 20 && x <= 73 && isAchromatic && L >= 105) {
        if (y >= 94 && y <= 110 && x >= 31 && x <= 61) {
          // Minimal modest lounge brief
          const briefShade = L > 140 ? [226, 218, 206] : [192, 184, 174];
          d[i] = briefShade[0];
          d[i + 1] = briefShade[1];
          d[i + 2] = briefShade[2];
        } else {
          // Bare torso skin matching character skin tone with subtle torso depth
          const shaded = tintColor(targetSkin, L * 0.92, 210);
          d[i] = shaded[0];
          d[i + 1] = shaded[1];
          d[i + 2] = shaded[2];
        }
        continue;
      }

      if (changeHair && targetHair && y < (who === 'woman' ? 84 : 54)) {
        const isSkin = y > 28 && skinRefs.some((r) => colorDist(c, r) < 34);
        if (!isSkin && hairRefs.some((r) => colorDist(c, r) < 46)) {
          const out = tintColor(targetHair, L, lum(hairRefs[0]));
          d[i] = out[0];
          d[i + 1] = out[1];
          d[i + 2] = out[2];
          continue;
        }
      }

      if (changeSkin && targetSkin && y > 26 && y < 130) {
        if (skinRefs.some((r) => colorDist(c, r) < 38)) {
          const out = tintColor(targetSkin, L, 204);
          d[i] = out[0];
          d[i + 1] = out[1];
          d[i + 2] = out[2];
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Overlay custom pixelated face photo when uploaded
  const isBack = frame.startsWith('back');
  if (cfg?.faceDataUrl && !isBack) {
    const face = getFaceImage(cfg.faceDataUrl);
    if (face) {
      const cy = who === 'man' ? 47 : 41;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(46.5, cy, 17, 15, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(face, 29, cy - 15, 35, 30);
      ctx.restore();
    }
  }

  // Optional beard overlay on front view
  if (cfg?.beard && !isBack && !cfg.faceDataUrl) {
    ctx.fillStyle = cfg.hairColor || '#2e1a15';
    const beardTop = who === 'man' ? 54 : 49;
    ctx.fillRect(36, beardTop, 21, 5);
    ctx.fillRect(39, beardTop + 5, 15, 4);
  }

  return canvas;
}

function drawPixelBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#2e1a12',
  highlight?: string,
) {
  ctx.fillStyle = outline;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.fillStyle = fill;
  ctx.fillRect(Math.round(x) + 2, Math.round(y) + 2, Math.max(1, Math.round(w) - 4), Math.max(1, Math.round(h) - 4));
  if (highlight) {
    ctx.fillStyle = highlight;
    ctx.fillRect(Math.round(x) + 2, Math.round(y) + 2, Math.max(1, Math.round(w) - 4), 2);
  }
}

function drawProceduralBottom(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: string,
  who: Wearer,
) {
  const stepL = frame.includes('step_left');
  const stepR = frame.includes('step_right');
  const lY = stepL ? -3 : 0;
  const rY = stepR ? -3 : 0;
  const waistY = who === 'woman' ? 91 : 94;

  const palette: Record<string, { main: string; hi: string; sh: string }> = {
    pleated_skirt: { main: '#b95876', hi: '#d67895', sh: '#8c3d57' },
    breeze_shorts: { main: '#649bb8', hi: '#8abdd6', sh: '#46748f' },
    tailored_trousers: { main: '#443d48', hi: '#605865', sh: '#2d2830' },
    cargo_pants: { main: '#586e4c', hi: '#738d64', sh: '#3e4f35' },
  };
  const pal = palette[id];
  if (!pal) return;

  if (id === 'pleated_skirt') {
    drawPixelBox(ctx, 29, waistY, 35, 22, pal.main, '#2e1a12', pal.hi);
    ctx.fillStyle = pal.sh;
    for (const px of [35, 42, 49, 56]) {
      ctx.fillRect(px, waistY + 4, 2, 16);
    }
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(31, waistY, 31, 3);
    return;
  }

  if (id === 'breeze_shorts') {
    drawPixelBox(ctx, 29, waistY, 35, 11, pal.main, '#2e1a12', pal.hi);
    drawPixelBox(ctx, 30, waistY + 8 + lY, 15, 10, pal.main, '#2e1a12');
    drawPixelBox(ctx, 48, waistY + 8 + rY, 15, 10, pal.main, '#2e1a12');
    ctx.fillStyle = '#f4ead2';
    ctx.fillRect(43, waistY + 3, 6, 2);
    return;
  }

  // Long pants: tailored_trousers & cargo_pants
  drawPixelBox(ctx, 29, waistY, 35, 12, pal.main, '#2e1a12', pal.hi);
  drawPixelBox(ctx, 31, waistY + 9 + lY, 14, 28, pal.main, '#2e1a12');
  drawPixelBox(ctx, 48, waistY + 9 + rY, 14, 28, pal.main, '#2e1a12');
  if (id === 'cargo_pants') {
    drawPixelBox(ctx, 30, waistY + 14 + lY, 7, 8, pal.hi, pal.sh);
    drawPixelBox(ctx, 56, waistY + 14 + rY, 7, 8, pal.hi, pal.sh);
  } else {
    ctx.fillStyle = pal.sh;
    ctx.fillRect(37, waistY + 11 + lY, 2, 23);
    ctx.fillRect(54, waistY + 11 + rY, 2, 23);
  }
  ctx.fillStyle = '#241812';
  ctx.fillRect(31, waistY, 31, 3);
}

function drawProceduralTop(
  ctx: CanvasRenderingContext2D,
  id: string,
  frame: string,
  who: Wearer,
) {
  const isBack = frame.startsWith('back');
  const stepL = frame.includes('step_left');
  const stepR = frame.includes('step_right');
  const topY = who === 'woman' ? 63 : 65;

  const palette: Record<string, { main: string; hi: string; sh: string; trim: string }> = {
    oversized_tee: { main: '#f2e4ce', hi: '#fff8ec', sh: '#cfc0a8', trim: '#c97b63' },
    cozy_hoodie: { main: '#698a6f', hi: '#84a68b', sh: '#4c6751', trim: '#f4ead2' },
    knit_cardigan: { main: '#b9774d', hi: '#d6956a', sh: '#8c5331', trim: '#f7ecda' },
    denim_jacket: { main: '#3c5d8f', hi: '#5a7fb5', sh: '#284066', trim: '#f4ead2' },
    sunset_linen: { main: '#ec9c58', hi: '#f9ba7c', sh: '#bf7537', trim: '#fff4de' },
  };
  const pal = palette[id];
  if (!pal) return;

  // Torso body
  const torsoH = id === 'oversized_tee' || id === 'cozy_hoodie' ? 35 : 32;
  drawPixelBox(ctx, 29, topY, 35, torsoH, pal.main, '#2e1a12', pal.hi);

  // Sleeves (left & right arms swing gently during steps)
  const sleeveH = id === 'oversized_tee' ? 18 : 29;
  drawPixelBox(ctx, 20, topY + 2 + (stepR ? -2 : 0), 11, sleeveH, pal.main, '#2e1a12', pal.hi);
  drawPixelBox(ctx, 62, topY + 2 + (stepL ? -2 : 0), 11, sleeveH, pal.main, '#2e1a12', pal.hi);

  if (id === 'cozy_hoodie') {
    if (isBack) {
      drawPixelBox(ctx, 32, topY - 4, 29, 14, pal.sh, '#2e1a12', pal.main);
    } else {
      drawPixelBox(ctx, 34, topY + 20, 25, 11, pal.sh, '#2e1a12');
      ctx.fillStyle = pal.trim;
      ctx.fillRect(42, topY + 2, 2, 11);
      ctx.fillRect(49, topY + 2, 2, 11);
    }
  } else if (id === 'knit_cardigan' || id === 'denim_jacket') {
    if (!isBack) {
      drawPixelBox(ctx, 41, topY + 2, 11, torsoH - 4, pal.trim, pal.sh);
      ctx.fillStyle = id === 'denim_jacket' ? '#d4a13e' : '#5a341e';
      for (let by = topY + 6; by < topY + torsoH - 6; by += 6) {
        ctx.fillRect(46, by, 2, 2);
      }
      if (id === 'denim_jacket') {
        drawPixelBox(ctx, 32, topY + 8, 8, 7, pal.hi, pal.sh);
        drawPixelBox(ctx, 53, topY + 8, 8, 7, pal.hi, pal.sh);
      }
    } else {
      ctx.fillStyle = pal.sh;
      ctx.fillRect(45, topY + 4, 3, torsoH - 8);
    }
  } else if (id === 'sunset_linen') {
    if (!isBack) {
      ctx.fillStyle = pal.trim;
      ctx.fillRect(44, topY + 2, 5, 6);
      ctx.fillStyle = pal.sh;
      ctx.fillRect(46, topY + 8, 2, torsoH - 12);
    }
  } else if (id === 'oversized_tee') {
    ctx.fillStyle = pal.trim;
    ctx.fillRect(39, topY + 2, 15, 3);
    if (!isBack) ctx.fillRect(51, topY + 10, 7, 7);
  }
}

function drawHatLayer(ctx: CanvasRenderingContext2D, hat: string, dir: Dir, who: Wearer) {
  if (!hat || hat === 'none') return;
  const topY = who === 'woman' ? 8 : 10;
  const isBack = dir === 'up';

  if (hat === 'straw_sunhat') {
    drawPixelBox(ctx, 25, topY, 43, 12, '#e6bd6b', '#4d3214', '#f7da92');
    ctx.fillStyle = '#c9564b';
    ctx.fillRect(27, topY + 8, 39, 3);
    drawPixelBox(ctx, 14, topY + 9, 65, 8, '#f0cc7a', '#4d3214', '#fff0b8');
    return;
  }

  if (hat === 'baseball_cap') {
    drawPixelBox(ctx, 24, topY + 1, 45, 13, '#2f4e78', '#172338', '#4f73a3');
    if (isBack) {
      ctx.fillStyle = '#e8dfd1';
      ctx.fillRect(38, topY + 10, 17, 3);
    } else if (dir === 'left') {
      drawPixelBox(ctx, 16, topY + 10, 26, 6, '#233b5c', '#172338');
    } else if (dir === 'right') {
      drawPixelBox(ctx, 51, topY + 10, 26, 6, '#233b5c', '#172338');
    } else {
      drawPixelBox(ctx, 23, topY + 10, 47, 5, '#233b5c', '#172338');
      ctx.fillStyle = '#f4ead2';
      ctx.fillRect(43, topY + 5, 7, 4);
    }
    return;
  }

  if (hat === 'knit_beanie') {
    drawPixelBox(ctx, 41, topY - 4, 11, 7, '#f4ead2', '#4a2614');
    drawPixelBox(ctx, 24, topY + 1, 45, 14, '#c2593f', '#4a2614', '#df765b');
    drawPixelBox(ctx, 22, topY + 11, 49, 7, '#a84730', '#4a2614');
    ctx.fillStyle = '#7c3220';
    for (let rx = 26; rx < 68; rx += 5) ctx.fillRect(rx, topY + 12, 2, 5);
    return;
  }

  if (hat === 'beret') {
    drawPixelBox(ctx, 44, topY - 2, 5, 4, '#4e1d2b', '#2b0d16');
    drawPixelBox(ctx, 20, topY + 1, 51, 11, '#8c2d45', '#2b0d16', '#b04862');
    ctx.fillStyle = '#2b0d16';
    ctx.fillRect(25, topY + 11, 43, 3);
  }
}

function drawAccessoryLayer(
  ctx: CanvasRenderingContext2D,
  accessory: string,
  hasGlassesFlag: boolean,
  dir: Dir,
  who: Wearer,
) {
  const eyeY = who === 'man' ? 45 : 38;
  const view = dir === 'up' ? 'back' : dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'front';
  const centerX = dir === 'left' ? 42.5 : dir === 'right' ? 50.5 : 46.5;

  if (accessory === 'sunglasses' && dir !== 'up') {
    const drawDarkLens = (lx: number) => {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(lx, eyeY, 13, 10);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(lx + 2, eyeY + 2, 3, 2);
      ctx.fillRect(lx + 5, eyeY + 4, 2, 2);
    };
    if (view === 'front') {
      drawDarkLens(31);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(44, eyeY + 2, 5, 2);
      drawDarkLens(49);
    } else {
      const lx = view === 'left' ? 36 : 45;
      drawDarkLens(lx);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(view === 'left' ? lx + 13 : lx - 5, eyeY + 2, 5, 2);
    }
    return;
  }

  if (accessory === 'round_glasses' && dir !== 'up') {
    drawGlasses(ctx, view, centerX, eyeY);
    return;
  }

  if (accessory === 'blush_bow') {
    if (dir !== 'up') {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
      ctx.fillRect(30, eyeY + 10, 7, 4);
      ctx.fillRect(56, eyeY + 10, 7, 4);
    }
    drawPixelBox(ctx, 56, who === 'woman' ? 14 : 18, 12, 8, '#f45d8b', '#54192d', '#ffa6c1');
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(60, who === 'woman' ? 16 : 20, 4, 4);
  }

  if (hasGlassesFlag && dir !== 'up') {
    drawGlasses(ctx, view, centerX, eyeY);
  }
}

export async function renderCompositeOutfit(
  ctx: CanvasRenderingContext2D,
  who: Wearer,
  outfit: Outfit | undefined,
  frame: string,
  options: {
    dir?: Dir;
    seated?: boolean;
    glasses?: boolean;
    cfg?: AvatarConfig;
  } = {},
): Promise<void> {
  const dir = options.dir ?? (frame.startsWith('back') ? 'up' : 'down');
  const resolved = resolveOutfit(who, outfit);
  const srcs: { part: 'base' | 'bottom' | 'top'; src: string }[] = [
    { part: 'base', src: `/avatars/outfits/${who}/base/${frame}.png` },
  ];
  if (isSpriteAssetBottom(who, resolved.bottom)) {
    srcs.push({ part: 'bottom', src: `/avatars/outfits/${who}/bottoms/${resolved.bottom}/${frame}.png` });
  }
  if (isSpriteAssetTop(who, resolved.top)) {
    srcs.push({ part: 'top', src: `/avatars/outfits/${who}/tops/${resolved.top}/${frame}.png` });
  }

  const loaded = await Promise.all(srcs.map(async (entry) => ({
    part: entry.part,
    img: await loadOutfitImage(entry.src),
  })));

  const baseEntry = loaded.find((l) => l.part === 'base')!;
  const bottomEntry = loaded.find((l) => l.part === 'bottom');
  const topEntry = loaded.find((l) => l.part === 'top');

  const work = document.createElement('canvas');
  work.width = 93;
  work.height = 151;
  const wctx = work.getContext('2d')!;
  wctx.imageSmoothingEnabled = false;

  // 1. Base avatar layer with skin/hair/face customization + clean base silhouette
  const baseCanvas = prepareBaseCanvas(baseEntry.img, who, frame, options.cfg);
  const shiftX = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  wctx.drawImage(baseCanvas, shiftX, 0);

  // 2. Bottom layer (sprite asset or pixel-art procedural garment)
  if (bottomEntry) {
    wctx.drawImage(bottomEntry.img, shiftX, 0, 93, 151);
  } else {
    wctx.save();
    wctx.translate(shiftX, 0);
    drawProceduralBottom(wctx, resolved.bottom, frame, who);
    wctx.restore();
  }

  // 3. Top layer (sprite asset or pixel-art procedural garment)
  if (topEntry) {
    wctx.drawImage(topEntry.img, shiftX, 0, 93, 151);
  } else {
    wctx.save();
    wctx.translate(shiftX, 0);
    drawProceduralTop(wctx, resolved.top, frame, who);
    wctx.restore();
  }

  // 4. Hat & Accessories + Glasses
  wctx.save();
  wctx.translate(shiftX, 0);
  drawHatLayer(wctx, resolved.hat, dir, who);
  drawAccessoryLayer(wctx, resolved.accessory, Boolean(options.glasses || options.cfg?.glasses), dir, who);
  wctx.restore();

  const outH = options.seated ? 122 : 151;
  ctx.clearRect(0, 0, 93, outH);
  ctx.imageSmoothingEnabled = false;
  if (options.seated) {
    // Upper torso + head (0..104) + bent knee/shoe tuck (104..122)
    ctx.drawImage(work, 0, 0, 93, 106, 0, 0, 93, 106);
    ctx.drawImage(work, 0, 114, 93, 24, 0, 102, 93, 20);
  } else {
    ctx.drawImage(work, 0, 0, 93, 151);
  }
}

const hashStr = (s = '') => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return s ? h.toString(36) : '';
};

const keyFor = (
  who: Wearer,
  outfit: Outfit,
  frame: string,
  dir: Dir,
  seated: boolean,
  glasses: boolean,
  cfg?: AvatarConfig,
) => {
  const r = resolveOutfit(who, outfit);
  return [
    'outfit2',
    who,
    r.top,
    r.bottom,
    r.hat,
    r.accessory,
    frame,
    dir,
    seated ? 's' : '',
    glasses ? 'g' : '',
    cfg?.skinTone ?? '',
    cfg?.hairColor ?? '',
    cfg?.beard ? 'b' : '',
    hashStr(cfg?.faceDataUrl),
  ].join('_');
};

/** Returns the texture key if ready. Otherwise starts loading/building it and calls onReady later. */
export function outfitTexture(
  scene: Phaser.Scene,
  who: Wearer,
  outfit: Outfit | undefined,
  frame: string,
  seated: boolean,
  glasses: boolean,
  onReady: () => void,
  cfg?: AvatarConfig,
  dir?: Dir,
): string | undefined {
  const activeOutfit = outfit ?? DEFAULT_WARDROBE[who];
  const facing = dir ?? (frame.startsWith('back') ? 'up' : 'down');
  const key = keyFor(who, activeOutfit, frame, facing, seated, glasses, cfg);
  if (scene.textures.exists(key)) return key;

  const height = seated ? 122 : 151;
  const work = document.createElement('canvas');
  work.width = 93;
  work.height = height;
  const wctx = work.getContext('2d');
  if (!wctx) return undefined;

  void renderCompositeOutfit(wctx, who, activeOutfit, frame, {
    dir: facing,
    seated,
    glasses,
    cfg,
  })
    .then(() => {
      if (!scene.sys?.textures || scene.textures.exists(key)) return onReady();
      const texture = scene.textures.createCanvas(key, 93, height);
      if (!texture) return;
      texture.getContext().drawImage(work, 0, 0);
      texture.refresh();
      onReady();
    })
    .catch((error) => console.warn('Outfit could not be loaded', error));

  return undefined;
}
