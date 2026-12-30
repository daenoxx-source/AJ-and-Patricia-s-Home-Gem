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
import { SPRITE_ATLAS } from './spriteAtlas';
import {
  isFullBodyPose,
  poseCanvasHeight,
  PoseKind,
  PosePalette,
  renderPose,
} from './poseRenderer';

/**
 * Modular 4-direction outfit animation frames backed by true PNG layers in
 * public/avatars/outfits/<who>/{base,tops/*,bottoms/*}/{front,back,left,right}_*.png.
 */
export const outfitFrameForDir = (dir: Dir, walking: boolean, step: number) => {
  const dirPrefix = dir === 'up' ? 'back' : dir === 'left' ? 'left' : dir === 'right' ? 'right' : 'front';
  if (!walking) return `${dirPrefix}_2_idle`;
  const phase = ((Math.floor(step) % 4) + 4) % 4;
  return `${dirPrefix}_${
    phase === 1 ? '1_step_left' : phase === 3 ? '3_step_right' : phase === 2 ? '4_idle2' : '2_idle'
  }`;
};

export const outfitFrame = (up: boolean, walking: boolean, step: number) =>
  outfitFrameForDir(up ? 'up' : 'down', walking, step);

export const ALL_OUTFIT_FRAMES = [
  'front_2_idle',
  'front_1_step_left',
  'front_4_idle2',
  'front_3_step_right',
  'back_2_idle',
  'back_1_step_left',
  'back_4_idle2',
  'back_3_step_right',
  'left_2_idle',
  'left_1_step_left',
  'left_4_idle2',
  'left_3_step_right',
  'right_2_idle',
  'right_1_step_left',
  'right_4_idle2',
  'right_3_step_right',
] as const;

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

const PROCEDURAL_BOTTOM_PALETTE: Record<string, { main: string; hi: string; sh: string }> = {
  pleated_skirt: { main: '#b95876', hi: '#d67895', sh: '#8c3d57' },
  breeze_shorts: { main: '#649bb8', hi: '#8abdd6', sh: '#46748f' },
  tailored_trousers: { main: '#443d48', hi: '#605865', sh: '#2d2830' },
  cargo_pants: { main: '#586e4c', hi: '#738d64', sh: '#3e4f35' },
};

const PROCEDURAL_TOP_PALETTE: Record<string, { main: string; hi: string; sh: string; trim: string }> = {
  oversized_tee: { main: '#f2e4ce', hi: '#fff8ec', sh: '#cfc0a8', trim: '#c97b63' },
  cozy_hoodie: { main: '#698a6f', hi: '#84a68b', sh: '#4c6751', trim: '#f4ead2' },
  knit_cardigan: { main: '#b9774d', hi: '#d6956a', sh: '#8c5331', trim: '#f7ecda' },
  denim_jacket: { main: '#3c5d8f', hi: '#5a7fb5', sh: '#284066', trim: '#f4ead2' },
  sunset_linen: { main: '#ec9c58', hi: '#f9ba7c', sh: '#bf7537', trim: '#fff4de' },
};

/** Fallback exact swatches matching the PNG assets so side profiles stay 100% consistent. */
const SPRITE_TOP_COLORS: Record<Wearer, Record<string, RGB>> = {
  man: {
    white_tee: [232, 228, 220],
    navy_polo: [44, 68, 108],
    olive_jacket: [108, 114, 76],
    red_sweater: [164, 58, 52],
    striped_shirt: [92, 128, 152],
    couple_pajamas: [128, 164, 188],
  },
  woman: {
    white_tee: [232, 228, 220],
    pink_blouse: [212, 134, 148],
    rust_sweater: [168, 82, 54],
    mustard_sweater: [204, 158, 66],
    striped_top: [192, 120, 128],
    couple_pajamas: [208, 158, 174],
  },
};

const SPRITE_BOTTOM_COLORS: Record<Wearer, Record<string, RGB>> = {
  man: {
    blue_jeans: [66, 98, 144],
    black_jeans: [44, 46, 52],
    beige_chinos: [186, 156, 116],
    grey_joggers: [124, 126, 130],
    khaki_shorts: [172, 146, 104],
    couple_pajamas: [128, 164, 188],
  },
  woman: {
    blue_jeans: [66, 98, 144],
    navy_pants: [46, 62, 98],
    denim_shorts: [78, 114, 158],
    black_skirt: [42, 42, 48],
    plum_skirt: [112, 62, 92],
    couple_pajamas: [208, 158, 174],
  },
};

const sampledColorCache = new Map<string, RGB>();

/** Samples the median non-outline color from a garment PNG so side views match front/back exactly. */
function sampleGarmentColor(img: HTMLImageElement, cacheKey: string, yMin: number, yMax: number): RGB | null {
  const cached = sampledColorCache.get(cacheKey);
  if (cached) return cached;
  try {
    const c = document.createElement('canvas');
    c.width = 93;
    c.height = 151;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 93, 151);
    const data = ctx.getImageData(26, yMin, 41, Math.max(1, yMax - yMin)).data;
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Skip dark outlines
      if (0.299 * r + 0.587 * g + 0.114 * b < 38) continue;
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
    if (rs.length < 16) return null;
    rs.sort((a, b) => a - b);
    gs.sort((a, b) => a - b);
    bs.sort((a, b) => a - b);
    const mid = rs.length >> 1;
    const out: RGB = [rs[mid], gs[mid], bs[mid]];
    sampledColorCache.set(cacheKey, out);
    return out;
  } catch {
    return null;
  }
}

/**
 * Normalizes the raw PNG base so the neutral undershirt/shorts underneath become cohesive
 * unclothed skin + minimal base brief, while customizing skinTone and hairColor seamlessly.
 */
/**
 * Composites a custom uploaded face photo cleanly onto front or left/right angled poses:
 * - Front views frame the full face inside a soft jawline contour.
 * - Side/profile views crop the leading 62% of the photo, orient gently toward the nose,
 *   apply an elliptical cheek/jaw alpha feather, and softly harmonize with the skin tone
 *   so the character's hair and temple stay naturally crisp.
 */
export function applyFaceOverlay(
  ctx: CanvasRenderingContext2D,
  face: HTMLImageElement,
  dir: Dir,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  skinHex: string,
): void {
  if (dir === 'up') return;
  const fw = face.naturalWidth || face.width;
  const fh = face.naturalHeight || face.height;
  if (!fw || !fh) return;

  const isLeft = dir === 'left';
  const isRight = dir === 'right';
  const isSide = isLeft || isRight;

  // Source crop focuses on the leading side of the photo for profile poses
  const sx = isLeft ? 0 : isRight ? Math.round(fw * 0.38) : 0;
  const sw = isSide ? Math.max(1, Math.round(fw * 0.62)) : fw;
  const sy = 0;
  const sh = fh;

  const ow = Math.max(4, Math.round(rx * 2));
  const oh = Math.max(4, Math.round(ry * 2));
  const off = document.createElement('canvas');
  off.width = ow;
  off.height = oh;
  const octx = off.getContext('2d');
  if (!octx) return;

  // 1. Draw directional crop slightly angled for natural profile fit
  octx.imageSmoothingEnabled = false;
  octx.drawImage(face, sx, sy, sw, sh, 0, 0, ow, oh);

  // 2. Soft skin-tone edge tint for seamless seam integration
  octx.globalCompositeOperation = 'source-atop';
  octx.fillStyle = skinHex;
  octx.globalAlpha = isSide ? 0.18 : 0.1;
  octx.fillRect(0, 0, ow, oh);

  // 3. Elliptical cheek/jaw feathered alpha mask (so temples fade naturally into hair)
  octx.globalCompositeOperation = 'destination-in';
  octx.globalAlpha = 1;
  const grad = octx.createRadialGradient(
    ow * (isLeft ? 0.42 : isRight ? 0.58 : 0.5),
    oh * 0.48,
    Math.min(ow, oh) * (isSide ? 0.22 : 0.30),
    ow * 0.5,
    oh * 0.5,
    Math.max(ow, oh) * 0.52,
  );
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.76, 'rgba(255,255,255,0.92)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  octx.fillStyle = grad;
  octx.fillRect(0, 0, ow, oh);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, isLeft ? -0.06 : isRight ? 0.06 : 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, Math.round(cx - rx), Math.round(cy - ry), ow, oh);
  ctx.restore();
}

function prepareBaseCanvas(
  baseImg: HTMLImageElement,
  who: Wearer,
  frame: string,
  cfg?: AvatarConfig,
  onFaceLoad?: () => void,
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

  const isLeft = frame.startsWith('left');
  const isRight = frame.startsWith('right');
  const isBack = frame.startsWith('back');
  const isSide = isLeft || isRight;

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

      if (y >= 63 && y <= 111 && x >= 20 && x <= 73 && isAchromatic && L >= 105) {
        if (y >= 94 && y <= 110 && x >= 31 && x <= 61) {
          const briefShade = L > 140 ? [226, 218, 206] : [192, 184, 174];
          d[i] = briefShade[0];
          d[i + 1] = briefShade[1];
          d[i + 2] = briefShade[2];
        } else {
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

  if (cfg?.faceDataUrl && !isBack) {
    const face = getFaceImage(cfg.faceDataUrl, onFaceLoad);
    if (face) {
      const faceDir: Dir = isLeft ? 'left' : isRight ? 'right' : 'down';
      const cx = isLeft ? 39 : isRight ? 54 : 46.5;
      const cy = who === 'man' ? 46 : 41;
      const rx = isSide ? 11.5 : 16.5;
      const ry = isSide ? 13.5 : 14.5;
      applyFaceOverlay(ctx, face, faceDir, cx, cy, rx, ry, skinHex);
    }
  }

  if (cfg?.beard && !isBack && !isSide && !cfg.faceDataUrl) {
    ctx.fillStyle = cfg.hairColor || '#2e1a15';
    const beardTop = who === 'man' ? 53 : 48;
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

  const pal = PROCEDURAL_BOTTOM_PALETTE[id];
  if (!pal) return;

  if (id === 'pleated_skirt') {
    drawPixelBox(ctx, 29, waistY, 35, 22, pal.main, '#2e1a12', pal.hi);
    ctx.fillStyle = pal.sh;
    for (const px of [35, 42, 49, 56]) ctx.fillRect(px, waistY + 4, 2, 16);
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

  const pal = PROCEDURAL_TOP_PALETTE[id];
  if (!pal) return;

  const torsoH = id === 'oversized_tee' || id === 'cozy_hoodie' ? 35 : 32;
  drawPixelBox(ctx, 29, topY, 35, torsoH, pal.main, '#2e1a12', pal.hi);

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
      for (let by = topY + 6; by < topY + torsoH - 6; by += 6) ctx.fillRect(46, by, 2, 2);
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
      drawPixelBox(ctx, 12, topY + 10, 30, 6, '#233b5c', '#172338');
    } else if (dir === 'right') {
      drawPixelBox(ctx, 51, topY + 10, 30, 6, '#233b5c', '#172338');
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
  const isSide = dir === 'left' || dir === 'right';
  const eyeY = who === 'man' ? 44 : 38;
  const centerX = dir === 'left' ? 36 : dir === 'right' ? 57 : 46.5;

  if (accessory === 'sunglasses' && dir !== 'up') {
    if (isSide) {
      const lx = dir === 'left' ? 24 : 55;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(lx, eyeY, 14, 9);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(lx + 2, eyeY + 2, 3, 2);
      ctx.fillStyle = '#18181b';
      if (dir === 'left') ctx.fillRect(lx + 14, eyeY + 2, 16, 2);
      else ctx.fillRect(lx - 16, eyeY + 2, 16, 2);
    } else {
      const drawDarkLens = (lx: number) => {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(Math.round(lx), eyeY, 13, 10);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(Math.round(lx) + 2, eyeY + 2, 3, 2);
        ctx.fillRect(Math.round(lx) + 5, eyeY + 4, 2, 2);
      };
      drawDarkLens(centerX - 15.5);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(Math.round(centerX - 2.5), eyeY + 2, 5, 2);
      drawDarkLens(centerX + 2.5);
    }
    return;
  }

  if (accessory === 'round_glasses' && dir !== 'up') {
    drawGlasses(ctx, isSide ? dir : 'front', centerX, eyeY);
    return;
  }

  if (accessory === 'blush_bow') {
    if (dir !== 'up' && !isSide) {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.5)';
      ctx.fillRect(Math.round(centerX - 16), eyeY + 10, 7, 4);
      ctx.fillRect(Math.round(centerX + 9), eyeY + 10, 7, 4);
    }
    const bx = dir === 'left' ? 50 : dir === 'right' ? 30 : 56;
    drawPixelBox(ctx, bx, who === 'woman' ? 14 : 18, 12, 8, '#f45d8b', '#54192d', '#ffa6c1');
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(bx + 4, who === 'woman' ? 16 : 20, 4, 4);
  }

  if (hasGlassesFlag && dir !== 'up') {
    drawGlasses(ctx, isSide ? dir : 'front', centerX, eyeY);
  }
}

/**
 * Renders a TRUE hand-drawn pixel-art left/right side profile from /sprites.png
 * recolored to match the wearer's exact active wardrobe colors, skin tone, and hair color.
 */
async function renderSideProfile(
  ctx: CanvasRenderingContext2D,
  who: Wearer,
  resolved: Required<Outfit>,
  dir: 'left' | 'right',
  frame: string,
  seated: boolean,
  glasses: boolean,
  cfg?: AvatarConfig,
  onFaceLoad?: () => void,
): Promise<boolean> {
  let sheet: HTMLImageElement;
  try {
    sheet = await loadOutfitImage('/sprites.png');
  } catch {
    return false;
  }
  const char = who === 'man' ? 'aj' : 'pat';
  const stepping = frame.includes('step_left') || frame.includes('step_right');
  const atlasKey = `${char}_${dir}${stepping ? '2' : ''}`;
  const rect = SPRITE_ATLAS[atlasKey];
  if (!rect) return false;

  // Determine exact top & bottom RGB matching the active wardrobe (sampled from PNG if loaded!)
  let topColor: RGB | null = PROCEDURAL_TOP_PALETTE[resolved.top]
    ? hexToRgb(PROCEDURAL_TOP_PALETTE[resolved.top].main)
    : SPRITE_TOP_COLORS[who][resolved.top] ?? null;
  let bottomColor: RGB | null = PROCEDURAL_BOTTOM_PALETTE[resolved.bottom]
    ? hexToRgb(PROCEDURAL_BOTTOM_PALETTE[resolved.bottom].main)
    : SPRITE_BOTTOM_COLORS[who][resolved.bottom] ?? null;

  const [topImg, botImg] = await Promise.all([
    isSpriteAssetTop(who, resolved.top)
      ? loadOutfitImage(`/avatars/outfits/${who}/tops/${resolved.top}/front_2_idle.png`).catch(() => null)
      : Promise.resolve(null),
    isSpriteAssetBottom(who, resolved.bottom)
      ? loadOutfitImage(`/avatars/outfits/${who}/bottoms/${resolved.bottom}/front_2_idle.png`).catch(() => null)
      : Promise.resolve(null),
  ]);

  if (topImg) {
    topColor = sampleGarmentColor(topImg, `t_${who}_${resolved.top}`, 66, 94) ?? topColor;
  }
  if (botImg) {
    bottomColor = sampleGarmentColor(botImg, `b_${who}_${resolved.bottom}`, 96, 128) ?? bottomColor;
  }

  const [sx, sy, sw, sh] = rect;
  const targetH = seated ? 122 : 151;
  const work = document.createElement('canvas');
  work.width = 93;
  work.height = 151;
  const wctx = work.getContext('2d')!;
  wctx.imageSmoothingEnabled = false;

  const drawX = Math.round((93 - sw) / 2);
  const drawY = 151 - sh;
  wctx.drawImage(sheet, sx, sy, sw, sh, drawX, drawY, sw, sh);

  // Recolor side-profile pixels with exact wardrobe colors + skin/hair/shoes
  const def = DEFAULT_LOOKS[char];
  const targetSkin = hexToRgb(cfg?.skinTone ?? def.skinTone);
  const targetHair = hexToRgb(cfg?.hairColor ?? def.hairColor);
  const targetShoes = hexToRgb(cfg?.shoeColor ?? def.shoeColor);
  const changeSkin = Boolean(cfg?.skinTone && cfg.skinTone.toLowerCase() !== def.skinTone.toLowerCase());
  const changeHair = Boolean(cfg?.hairColor && cfg.hairColor.toLowerCase() !== def.hairColor.toLowerCase());
  const changeShoes = Boolean(cfg?.shoeColor && cfg.shoeColor.toLowerCase() !== def.shoeColor.toLowerCase());

  const imgData = wctx.getImageData(0, 0, 93, 151);
  const d = imgData.data;

  const skinRefs: RGB[] = [[239, 197, 150], [236, 184, 145], [237, 201, 168], [218, 168, 128]];
  const ajHairRefs: RGB[] = [[54, 52, 48], [78, 55, 44], [60, 48, 42]];
  const patHairRefs: RGB[] = [[112, 69, 46], [78, 39, 23], [109, 57, 41], [78, 55, 44]];
  const ajTopRefs: RGB[] = [[115, 104, 72], [82, 69, 49], [115, 85, 55], [96, 86, 58], [237, 201, 168], [218, 196, 164]];
  const patTopRefs: RGB[] = [[173, 104, 72], [137, 73, 47], [78, 55, 44], [156, 86, 56]];
  const ajPantsRefs: RGB[] = [[48, 58, 74], [57, 69, 76], [76, 73, 73]];
  const patPantsRefs: RGB[] = [[78, 55, 44], [112, 69, 46], [56, 44, 38]];
  const shoeRefs: RGB[] = [[112, 69, 46], [115, 85, 55], [78, 55, 44]];

  for (let y = drawY; y < 151; y++) {
    const ny = (y - drawY) / sh;
    for (let x = drawX; x < drawX + sw; x++) {
      const i = (y * 93 + x) * 4;
      if (d[i + 3] < 180) continue;
      const c: RGB = [d[i], d[i + 1], d[i + 2]];
      const L = lum(c);
      if (L < 38) continue;

      let out: RGB | null = null;
      const isSkinPixel = ny > 0.18 && ny < 0.78 && skinRefs.some((r) => colorDist(c, r) < 32);

      // 1. Hair
      if (changeHair && targetHair && ny < (char === 'pat' ? 0.54 : 0.34)) {
        const refs = char === 'pat' ? patHairRefs : ajHairRefs;
        if (!isSkinPixel && refs.some((r) => colorDist(c, r) < 42)) {
          out = tintColor(targetHair, L, lum(refs[0]));
        }
      }

      // 2. Skin (face, neck, hands)
      if (!out && changeSkin && targetSkin && isSkinPixel && ny < 0.62) {
        out = tintColor(targetSkin, L, 198);
      }

      // 3. Torso / top garment (recolor to exact active wardrobe top!)
      if (!out && topColor && ny >= 0.44 && ny < 0.74) {
        // Keep hands/wrists skin-colored while recoloring sleeves/torso
        const isHandArea = ny > 0.62 && (dir === 'left' ? x < drawX + sw * 0.46 : x > drawX + sw * 0.54);
        if (isHandArea && skinRefs.some((r) => colorDist(c, r) < 28)) {
          if (changeSkin && targetSkin) out = tintColor(targetSkin, L, 198);
        } else {
          const refs = char === 'pat' ? patTopRefs : ajTopRefs;
          if (refs.some((r) => colorDist(c, r) < 58)) {
            out = tintColor(topColor, L, char === 'pat' ? 118 : 104);
          }
        }
      }

      // 4. Pants / skirt / legs (recolor to exact active wardrobe bottom!)
      if (!out && bottomColor && ny >= 0.72 && ny < 0.90) {
        const refs = char === 'pat' ? patPantsRefs : ajPantsRefs;
        if (refs.some((r) => colorDist(c, r) < 56)) {
          out = tintColor(bottomColor, L, lum(refs[0]));
        }
      }

      // 5. Shoes
      if (!out && changeShoes && targetShoes && ny >= 0.89 && shoeRefs.some((r) => colorDist(c, r) < 48)) {
        out = tintColor(targetShoes, L, 82);
      }

      if (out) {
        d[i] = out[0];
        d[i + 1] = out[1];
        d[i + 2] = out[2];
      }
    }
  }
  wctx.putImageData(imgData, 0, 0);

  // Angled/profile custom face photo blending on side fallback view
  if (cfg?.faceDataUrl) {
    const face = getFaceImage(cfg.faceDataUrl, onFaceLoad);
    if (face) {
      const cx = dir === 'left' ? 37 : 56;
      const cy = drawY + sh * 0.305;
      const skinHex = cfg?.skinTone ?? def.skinTone;
      applyFaceOverlay(wctx, face, dir, cx, cy, 11.5, 13.5, skinHex);
    }
  }

  // Side-oriented hat, glasses, sunglasses & accessories
  drawHatLayer(wctx, resolved.hat, dir, who);
  drawAccessoryLayer(wctx, resolved.accessory, Boolean(glasses || cfg?.glasses), dir, who);

  ctx.clearRect(0, 0, 93, targetH);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(work, 0, 0, 93, 151);
  return true;
}

const LONG_SLEEVE_TOPS = new Set([
  'cozy_hoodie',
  'knit_cardigan',
  'denim_jacket',
  'olive_jacket',
  'red_sweater',
  'rust_sweater',
  'mustard_sweater',
  'couple_pajamas',
]);

const SKIRT_BOTTOMS = new Set(['pleated_skirt', 'black_skirt', 'plum_skirt']);
const SHORT_BOTTOMS = new Set(['breeze_shorts', 'khaki_shorts', 'denim_shorts']);

async function resolvePosePalette(
  who: Wearer,
  resolved: Required<Outfit>,
  cfg: AvatarConfig | undefined,
  dir: Dir,
): Promise<PosePalette> {
  const def = DEFAULT_LOOKS[who === 'man' ? 'aj' : 'pat'];
  const skin = hexToRgb(cfg?.skinTone ?? def.skinTone) ?? [239, 197, 150];
  const hair = hexToRgb(cfg?.hairColor ?? def.hairColor) ?? [70, 52, 42];
  const shoes = hexToRgb(cfg?.shoeColor ?? def.shoeColor) ?? [112, 69, 46];

  let top: RGB = (PROCEDURAL_TOP_PALETTE[resolved.top]
    ? hexToRgb(PROCEDURAL_TOP_PALETTE[resolved.top].main)
    : SPRITE_TOP_COLORS[who][resolved.top]) ?? [216, 206, 190];
  let bottom: RGB = (PROCEDURAL_BOTTOM_PALETTE[resolved.bottom]
    ? hexToRgb(PROCEDURAL_BOTTOM_PALETTE[resolved.bottom].main)
    : SPRITE_BOTTOM_COLORS[who][resolved.bottom]) ?? [66, 98, 144];

  const [topImg, botImg] = await Promise.all([
    isSpriteAssetTop(who, resolved.top)
      ? loadOutfitImage(`/avatars/outfits/${who}/tops/${resolved.top}/front_2_idle.png`).catch(() => null)
      : Promise.resolve(null),
    isSpriteAssetBottom(who, resolved.bottom)
      ? loadOutfitImage(`/avatars/outfits/${who}/bottoms/${resolved.bottom}/front_2_idle.png`).catch(() => null)
      : Promise.resolve(null),
  ]);
  if (topImg) top = sampleGarmentColor(topImg, `t_${who}_${resolved.top}`, 66, 94) ?? top;
  if (botImg) bottom = sampleGarmentColor(botImg, `b_${who}_${resolved.bottom}`, 96, 128) ?? bottom;

  return {
    skin,
    top,
    bottom,
    hair,
    shoes,
    sleeveLong: LONG_SLEEVE_TOPS.has(resolved.top),
    isSkirt: SKIRT_BOTTOMS.has(resolved.bottom),
    isShorts: SHORT_BOTTOMS.has(resolved.bottom),
    isBack: dir === 'up',
  };
}

export async function renderCompositeOutfit(
  ctx: CanvasRenderingContext2D,
  who: Wearer,
  outfit: Outfit | undefined,
  frame: string,
  options: {
    dir?: Dir;
    seated?: boolean;
    pose?: PoseKind;
    animFrame?: number;
    glasses?: boolean;
    cfg?: AvatarConfig;
    onFaceLoad?: () => void;
  } = {},
): Promise<void> {
  const dir = options.dir ?? (frame.startsWith('back') ? 'up' : 'down');
  const resolved = resolveOutfit(who, outfit);
  const pose: PoseKind = options.pose ?? (options.seated ? 'sit' : 'stand');
  const animFrame = options.animFrame ?? 0;

  // For full-body anatomical poses facing front (like bath, shower, toilet, sleep), render head from front view
  const headDir: Dir =
    pose === 'bathe' || pose === 'relax' || pose === 'shower' || pose === 'toilet' || pose === 'sleep' || pose === 'sit_floor'
      ? 'down'
      : dir;

  // First build the wearer's real standing composite into `work` (93×151) so head, face photo, hair, hat, glasses & colors are 100% authentic.
  const work = document.createElement('canvas');
  work.width = 93;
  work.height = 151;
  const wctx = work.getContext('2d')!;
  wctx.imageSmoothingEnabled = false;

  const phaseSuffix = frame.replace(/^(front|back|left|right)_/, '') || '2_idle';
  const dirPrefix = headDir === 'up' ? 'back' : headDir === 'left' ? 'left' : headDir === 'right' ? 'right' : 'front';
  const baseFrame = isFullBodyPose(pose) ? `${dirPrefix}_2_idle` : `${dirPrefix}_${phaseSuffix}`;

  const srcs: { part: 'base' | 'bottom' | 'top'; src: string }[] = [
    { part: 'base', src: `/avatars/outfits/${who}/base/${baseFrame}.png` },
  ];
  if (isSpriteAssetBottom(who, resolved.bottom)) {
    srcs.push({ part: 'bottom', src: `/avatars/outfits/${who}/bottoms/${resolved.bottom}/${baseFrame}.png` });
  }
  if (isSpriteAssetTop(who, resolved.top)) {
    srcs.push({ part: 'top', src: `/avatars/outfits/${who}/tops/${resolved.top}/${baseFrame}.png` });
  }

  let loaded: { part: 'base' | 'bottom' | 'top'; img: HTMLImageElement }[] | null;
  try {
    loaded = await Promise.all(srcs.map(async (entry) => ({
      part: entry.part,
      img: await loadOutfitImage(entry.src),
    })));
  } catch {
    loaded = null;
  }

  // Fallback to recolored /sprites.png side profile only if true side PNG layers are unavailable
  if (!loaded && (headDir === 'left' || headDir === 'right')) {
    const ok = await renderSideProfile(
      wctx,
      who,
      resolved,
      headDir,
      baseFrame,
      false,
      Boolean(options.glasses),
      options.cfg,
      options.onFaceLoad,
    );
    if (ok) {
      if (isFullBodyPose(pose)) {
        const pal = await resolvePosePalette(who, resolved, options.cfg, headDir);
        renderPose(ctx, work, who, headDir, pose, pal, animFrame, poseCanvasHeight(pose));
      } else {
        ctx.clearRect(0, 0, 93, 151);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(work, 0, 0, 93, 151);
      }
      return;
    }
  }

  if (!loaded) {
    throw new Error(`Unable to load outfit frames for ${who}/${baseFrame}`);
  }

  const baseEntry = loaded.find((l) => l.part === 'base')!;
  const bottomEntry = loaded.find((l) => l.part === 'bottom');
  const topEntry = loaded.find((l) => l.part === 'top');

  const baseCanvas = prepareBaseCanvas(baseEntry.img, who, baseFrame, options.cfg, options.onFaceLoad);
  wctx.drawImage(baseCanvas, 0, 0);

  if (bottomEntry) {
    wctx.drawImage(bottomEntry.img, 0, 0, 93, 151);
  } else {
    drawProceduralBottom(wctx, resolved.bottom, baseFrame, who);
  }

  if (topEntry) {
    wctx.drawImage(topEntry.img, 0, 0, 93, 151);
  } else {
    drawProceduralTop(wctx, resolved.top, baseFrame, who);
  }

  drawHatLayer(wctx, resolved.hat, headDir, who);
  drawAccessoryLayer(wctx, resolved.accessory, Boolean(options.glasses || options.cfg?.glasses), headDir, who);

  if (isFullBodyPose(pose)) {
    const pal = await resolvePosePalette(who, resolved, options.cfg, headDir);
    renderPose(ctx, work, who, headDir, pose, pal, animFrame, poseCanvasHeight(pose));
  } else {
    ctx.clearRect(0, 0, 93, 151);
    ctx.imageSmoothingEnabled = false;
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
  pose: PoseKind,
  animFrame: number,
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
    pose,
    animFrame ? 'f1' : '',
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
  poseOverride?: PoseKind,
  animFrame = 0,
): string | undefined {
  const activeOutfit = outfit ?? DEFAULT_WARDROBE[who];
  const facing = dir ?? (frame.startsWith('back') ? 'up' : 'down');
  const pose: PoseKind = poseOverride ?? (seated ? 'sit' : 'stand');
  const key = keyFor(who, activeOutfit, frame, facing, pose, animFrame, glasses, cfg);
  if (scene.textures.exists(key)) return key;

  const height = poseCanvasHeight(pose);
  const work = document.createElement('canvas');
  work.width = 93;
  work.height = height;
  const wctx = work.getContext('2d');
  if (!wctx) return undefined;

  void renderCompositeOutfit(wctx, who, activeOutfit, frame, {
    dir: facing,
    seated,
    pose,
    animFrame,
    glasses,
    cfg,
    onFaceLoad: () => {
      if (scene.textures.exists(key)) {
        scene.textures.remove(key);
      }
      onReady();
    },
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
