import { AvatarConfig, PlayerAction } from '../types/game';
import { SPRITE_ATLAS } from './spriteAtlas';

export type RGB = [number, number, number];

export const DEFAULT_LOOKS: Record<'aj' | 'pat', {
  skinTone: string;
  hairColor: string;
  shirtColor: string;
  jacketColor: string;
  pantsColor: string;
  shoeColor: string;
}> = {
  aj: {
    skinTone: '#efc596',
    hairColor: '#363430',
    shirtColor: '#edc9a8',
    jacketColor: '#736848',
    pantsColor: '#303a4a',
    shoeColor: '#70452e',
  },
  pat: {
    skinTone: '#efc596',
    hairColor: '#70452e',
    shirtColor: '#ad6848',
    jacketColor: '#89492f',
    pantsColor: '#4e372c',
    shoeColor: '#70452e',
  },
};

export function whoFromConfig(cfg: AvatarConfig): 'aj' | 'pat' {
  return cfg.name.trim().toLowerCase().startsWith('p') ? 'pat' : 'aj';
}

export function usesBathingAppearance(action: PlayerAction): boolean {
  return action === 'bathe' || action === 'shower';
}

function hexToRgb(hex?: string): RGB | null {
  if (!hex) return null;
  const h = hex.replace('#', '');
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function dist(a: RGB, b: RGB): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function lum(c: RGB): number {
  return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
}

function tint(target: RGB, srcLum: number, refLum: number): RGB {
  const ratio = refLum > 1 ? Math.max(0.45, Math.min(1.45, srcLum / refLum)) : 1;
  return [
    Math.max(0, Math.min(255, Math.round(target[0] * ratio))),
    Math.max(0, Math.min(255, Math.round(target[1] * ratio))),
    Math.max(0, Math.min(255, Math.round(target[2] * ratio))),
  ];
}

function sameHex(a?: string, b?: string): boolean {
  return (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
}

export function avatarRenderKey(cfg: AvatarConfig, frameName: string): string {
  const hash = (s = '') => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return s ? h.toString(36) : '';
  };
  return [
    'av2',
    frameName,
    cfg.skinTone,
    cfg.hairColor,
    cfg.shirtColor,
    cfg.jacketColor ?? '',
    cfg.pantsColor,
    cfg.shoeColor ?? '',
    cfg.outfitStyle ?? '',
    cfg.glasses ? 'g' : '',
    cfg.beard ? 'b' : '',
    cfg.dress ? 'd' : '',
    hash(cfg.faceDataUrl),
  ].join('_');
}

const faceImageCache = new Map<string, HTMLImageElement>();

function getFaceImage(url: string, onLoad?: () => void): HTMLImageElement | null {
  let img = faceImageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    faceImageCache.set(url, img);
  }
  if (img.complete && img.naturalWidth) return img;
  if (onLoad) img.addEventListener('load', onLoad, { once: true });
  return null;
}

/**
 * Draws the exact in-game character frame from sprites.png onto a canvas context,
 * applying luminance-preserving pixel recoloring for skin, hair, jacket, shirt,
 * pants, shoes, optional accessories, and pixelated face photo overlay.
 */
export function renderStyledSprite(
  ctx: CanvasRenderingContext2D,
  sheetImg: HTMLImageElement | HTMLCanvasElement,
  frameName: string,
  cfg: AvatarConfig,
  onAsyncReady?: () => void
): void {
  const rect = SPRITE_ATLAS[frameName];
  if (!rect) return;
  const [sx, sy, sw, sh] = rect;
  const who = whoFromConfig(cfg);
  const def = DEFAULT_LOOKS[who];

  ctx.clearRect(0, 0, sw, sh);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheetImg, sx, sy, sw, sh, 0, 0, sw, sh);

  const changeSkin = !sameHex(cfg.skinTone, def.skinTone);
  const changeHair = !sameHex(cfg.hairColor, def.hairColor);
  const changeJacket = cfg.jacketColor ? !sameHex(cfg.jacketColor, def.jacketColor) : false;
  const changeShirt = !sameHex(cfg.shirtColor, def.shirtColor);
  const changePants = !sameHex(cfg.pantsColor, def.pantsColor);
  const changeShoes = cfg.shoeColor ? !sameHex(cfg.shoeColor, def.shoeColor) : false;

  if (changeSkin || changeHair || changeJacket || changeShirt || changePants || changeShoes) {
    const imgData = ctx.getImageData(0, 0, sw, sh);
    const d = imgData.data;

    const targetSkin = hexToRgb(cfg.skinTone);
    const targetHair = hexToRgb(cfg.hairColor);
    const targetJacket = hexToRgb(cfg.jacketColor ?? cfg.shirtColor);
    const targetShirt = hexToRgb(cfg.shirtColor);
    const targetPants = hexToRgb(cfg.pantsColor);
    const targetShoes = hexToRgb(cfg.shoeColor ?? def.shoeColor);

    const ajSkinRefs: RGB[] = [[239, 197, 150], [236, 184, 145], [237, 201, 168], [218, 168, 128]];
    const ajHairRefs: RGB[] = [[54, 52, 48], [78, 55, 44], [60, 48, 42]];
    const ajJacketRefs: RGB[] = [[115, 104, 72], [82, 69, 49], [115, 85, 55], [96, 86, 58]];
    const ajPantsRefs: RGB[] = [[48, 58, 74], [57, 69, 76], [76, 73, 73]];

    const patHairRefs: RGB[] = [[112, 69, 46], [78, 39, 23], [109, 57, 41], [78, 55, 44]];
    const patTopRefs: RGB[] = [[173, 104, 72], [137, 73, 47], [78, 55, 44]];
    const patPantsRefs: RGB[] = [[78, 55, 44], [112, 69, 46], [56, 44, 38]];

    const shoeRefs: RGB[] = [[112, 69, 46], [115, 85, 55], [78, 55, 44]];

    for (let y = 0; y < sh; y++) {
      const ny = y / sh;
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        const a = d[i + 3];
        if (a < 180) continue;
        const c: RGB = [d[i], d[i + 1], d[i + 2]];
        const L = lum(c);

        // Preserve crisp dark outlines
        if (L < 38) continue;

        let out: RGB | null = null;

        // 1. Hair band (top of head)
        if (changeHair && targetHair && ny < (who === 'pat' ? 0.56 : 0.34)) {
          const refs = who === 'pat' ? patHairRefs : ajHairRefs;
          const isSkin = ny > 0.19 && ajSkinRefs.some((r) => dist(c, r) < 28);
          if (!isSkin && refs.some((r) => dist(c, r) < 42) && L > 38) {
            out = tint(targetHair, L, lum(refs[0]));
          }

        }

        // 2. Skin (face, neck, hands)
        if (!out && changeSkin && targetSkin && ny > 0.18 && ny < 0.78) {
          if (ajSkinRefs.some((r) => dist(c, r) < 34)) {
            out = tint(targetSkin, L, 198);
          }
        }

        // 3. Torso: jacket & inner shirt
        if (!out && ny >= 0.44 && ny < 0.76) {
          const isSkin = ajSkinRefs.some((r) => dist(c, r) < 26);
          if (!isSkin) {
            if (who === 'aj') {
              if ((changeJacket || changeShirt) && targetJacket && ajJacketRefs.some((r) => dist(c, r) < 42)) {
                out = tint(targetJacket, L, 98);
              } else if (changeShirt && targetShirt && x > sw * 0.36 && x < sw * 0.64 && L > 155) {
                out = tint(targetShirt, L, 200);
              }
            } else {
              if ((changeShirt || changeJacket) && targetShirt && patTopRefs.some((r) => dist(c, r) < 46)) {
                out = tint(targetShirt, L, 118);
              }
            }
          }
        }

        // 4. Pants / Skirt
        if (!out && changePants && targetPants && ny >= 0.72 && ny < 0.91) {
          const refs = who === 'pat' ? patPantsRefs : ajPantsRefs;
          if (refs.some((r) => dist(c, r) < 48) && L > 38) {
            out = tint(targetPants, L, lum(refs[0]));
          }
        }

        // 5. Shoes
        if (!out && changeShoes && targetShoes && ny >= 0.89) {
          if (shoeRefs.some((r) => dist(c, r) < 48) && L > 38) {
            out = tint(targetShoes, L, 82);
          }
        }

        if (out) {
          d[i] = out[0];
          d[i + 1] = out[1];
          d[i + 2] = out[2];
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Face direction detection for overlays
  const isBack = frameName.includes('up') || frameName.includes('sitback');
  const isLeft = frameName.includes('left');
  const isRight = frameName.includes('right');
  const isSide = isLeft || isRight;

  // Optional pixelated face photo composited cleanly onto the real sprite's face!
  if (cfg.faceDataUrl && !isBack) {
    const face = getFaceImage(cfg.faceDataUrl, onAsyncReady);
    if (face) {
      const cx = isSide ? (isLeft ? sw * 0.41 : sw * 0.59) : sw * 0.5;
      const cy = sh * 0.305;
      const rx = isSide ? sw * 0.16 : sw * 0.22;
      const ry = sh * 0.12;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(face, cx - rx, cy - ry, rx * 2, ry * 2);
      ctx.restore();
    }
  }

  // Optional crisp pixel glasses overlay (front view)
  if (cfg.glasses && !isBack && !isSide) {
    const gy = Math.round(sh * 0.28);
    ctx.fillStyle = '#241812';
    // Left lens frame
    ctx.fillRect(Math.round(sw * 0.28), gy, 13, 2);
    ctx.fillRect(Math.round(sw * 0.28), gy + 9, 13, 2);
    ctx.fillRect(Math.round(sw * 0.28), gy, 2, 11);
    ctx.fillRect(Math.round(sw * 0.28) + 11, gy, 2, 11);
    // Bridge
    ctx.fillRect(Math.round(sw * 0.28) + 13, gy + 3, 5, 2);
    // Right lens frame
    const rx = Math.round(sw * 0.28) + 18;
    ctx.fillRect(rx, gy, 13, 2);
    ctx.fillRect(rx, gy + 9, 13, 2);
    ctx.fillRect(rx, gy, 2, 11);
    ctx.fillRect(rx + 11, gy, 2, 11);
  }

  // Optional beard overlay (front view)
  if (cfg.beard && !isBack && !isSide && !cfg.faceDataUrl) {
    ctx.fillStyle = cfg.hairColor || '#2e1a15';
    ctx.fillRect(Math.round(sw * 0.34), Math.round(sh * 0.39), Math.round(sw * 0.32), 6);
    ctx.fillRect(Math.round(sw * 0.39), Math.round(sh * 0.42), Math.round(sw * 0.22), 4);
  }
}

/** Keep the styled head while replacing the outfit with a covered bathing pose. */
export function renderBathingSprite(
  ctx: CanvasRenderingContext2D,
  sheetImg: HTMLImageElement | HTMLCanvasElement,
  cfg: AvatarConfig,
  onAsyncReady?: () => void,
): void {
  const frame = `${whoFromConfig(cfg)}_down`;
  const [, , width, height] = SPRITE_ATLAS[frame];
  renderStyledSprite(ctx, sheetImg, frame, cfg, onAsyncReady);
  const neckY = Math.round(height * 0.4);
  if (whoFromConfig(cfg) === 'pat') {
    ctx.clearRect(Math.round(width * 0.22), neckY, Math.round(width * 0.56), height);
    ctx.clearRect(0, Math.round(height * 0.5), width, height);
  } else {
    ctx.clearRect(0, neckY, width, height);
  }

  ctx.save();
  ctx.scale(width / 67, height / 151);
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const outline = '#49322d';
  const shadow = '#b4c6c6';
  rect(outline, 27, 59, 13, 13);
  rect(cfg.skinTone, 29, 59, 9, 12);
  rect(outline, 17, 66, 33, 5);
  rect(outline, 13, 70, 41, 6);
  rect(outline, 10, 75, 47, 31);
  rect(outline, 12, 104, 7, 7);
  rect(outline, 48, 104, 7, 7);
  rect(cfg.skinTone, 19, 68, 29, 5);
  rect(cfg.skinTone, 15, 72, 37, 5);
  rect(cfg.skinTone, 12, 77, 43, 26);
  rect(cfg.skinTone, 14, 102, 5, 6);
  rect(cfg.skinTone, 48, 102, 5, 6);
  rect(outline, 18, 123, 13, 21);
  rect(outline, 36, 123, 13, 21);
  rect(cfg.skinTone, 20, 124, 9, 17);
  rect(cfg.skinTone, 38, 124, 9, 17);
  rect(outline, 17, 77, 33, 51);
  rect(outline, 19, 75, 29, 55);
  rect(shadow, 19, 77, 29, 51);
  rect('#f1f5ee', 20, 77, 26, 48);
  rect('#ffffff', 20, 77, 26, 3);
  rect('#dce7e2', 41, 81, 4, 42);
  ctx.restore();
}

/** Reuse the styled standing artwork to give front-facing sitters visible bent legs. */
export function renderSeatedFront(
  ctx: CanvasRenderingContext2D,
  sheetImg: HTMLImageElement | HTMLCanvasElement,
  cfg: AvatarConfig,
  onAsyncReady?: () => void,
): void {
  const frame = `${whoFromConfig(cfg)}_down`;
  const [, , width, height] = SPRITE_ATLAS[frame];
  const source = document.createElement('canvas');
  source.width = width;
  source.height = height;
  const sourceCtx = source.getContext('2d');
  if (!sourceCtx) throw new Error('Unable to create seated avatar canvas');
  renderStyledSprite(sourceCtx, sheetImg, frame, cfg, onAsyncReady);

  const hip = Math.round(height * 0.69);
  const shoe = Math.round(height * 0.87);
  const legWidth = Math.round(width * 0.24);
  const left = Math.round(width * 0.21);
  const right = width - left - legWidth;
  const padding = 12;
  ctx.clearRect(0, 0, width + padding * 2, height + 18);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, width, hip, padding, 0, width, hip);
  const armWidth = Math.round(width * 0.22);
  const armTop = hip - 26;
  ctx.clearRect(padding, armTop, armWidth, hip - armTop);
  ctx.clearRect(padding + width - armWidth, armTop, armWidth, hip - armTop);
  for (const [sourceX, side] of [[left, -1], [right, 1]]) {
    const x = padding + sourceX + side * 7;
    ctx.save();
    ctx.translate(padding + sourceX + legWidth / 2, hip - 2);
    ctx.rotate(-side * Math.PI / 6);
    ctx.drawImage(source, sourceX, hip, legWidth, 14, -legWidth / 2, 0, legWidth + 2, 19);
    ctx.restore();
    ctx.drawImage(source, sourceX, shoe - 12, legWidth, 12, x, hip + 13, legWidth, 37);
    ctx.drawImage(source, sourceX, shoe, legWidth, 8, x - 1, hip + 49, legWidth + 2, 9);
  }
  for (const side of [-1, 1]) {
    const armX = side < 0 ? 0 : width - armWidth;
    ctx.save();
    ctx.translate(padding + armX + armWidth / 2, armTop);
    ctx.rotate(side * 0.3);
    ctx.drawImage(source, armX, armTop, armWidth, hip - armTop,
      -armWidth / 2, 0, armWidth, hip - armTop + 7);
    ctx.restore();
  }
}

export function isDefaultLook(cfg: AvatarConfig): boolean {
  if (cfg.faceDataUrl || cfg.facePublicUrl || cfg.glasses || cfg.beard) return false;
  const def = DEFAULT_LOOKS[whoFromConfig(cfg)];
  return (
    sameHex(cfg.skinTone, def.skinTone) &&
    sameHex(cfg.hairColor, def.hairColor) &&
    sameHex(cfg.shirtColor, def.shirtColor) &&
    (!cfg.jacketColor || sameHex(cfg.jacketColor, def.jacketColor)) &&
    sameHex(cfg.pantsColor, def.pantsColor) &&
    (!cfg.shoeColor || sameHex(cfg.shoeColor, def.shoeColor))
  );
}
