import React, { useEffect, useRef } from 'react';
import type { SkyPhase } from '../utils/worldClocks';
import { playPurrSound } from '../utils/soundEffects';

const W = 480;
const H = 270;

type SmokePuff = { x: number; y: number; r: number; a: number; vx: number; vy: number };
type Ember = { x: number; y: number; vx: number; vy: number; life: number; max: number };
type Star = { x: number; y: number; phase: number; size: number };

const STARS: Star[] = Array.from({ length: 48 }, (_, i) => ({
  x: Math.floor(((i * 97 + 23) % 470) + 5),
  y: Math.floor(((i * 53 + 11) % 105) + 6),
  phase: i * 0.9,
  size: i % 5 === 0 ? 2 : 1,
}));

interface SkyPalette {
  skyBands: string[];
  sunGlowOuter: string;
  sunGlowInner: string;
  sunCore: string;
  sunRim: string;
  beamColor: string;
  cloudShadow: string;
  cloudMid: string;
  cloudTop: string;
  mountainFar: string;
  mountainNear: string;
  oceanHorizon: string;
  oceanMid: string;
  oceanDeep: string;
  oceanFoam: string;
  sunReflect: string;
  sandTop: string;
  sandMid: string;
  sandLit: string;
  sandWet: string;
  windowGlow: string;
  windowCore: string;
  nightTint: number;
  starsAlpha: number;
}

const PALETTES: Record<SkyPhase, SkyPalette> = {
  sunset: {
    skyBands: ['#c488a4', '#d89396', '#eb9e84', '#f6ae72', '#fcca6e', '#fde18c', '#fff0b2'],
    sunGlowOuter: 'rgba(255, 224, 140, 0.24)',
    sunGlowInner: 'rgba(255, 240, 175, 0.42)',
    sunCore: '#fffad4',
    sunRim: '#ffe694',
    beamColor: 'rgba(255, 232, 165, 0.14)',
    cloudShadow: '#e28f82',
    cloudMid: '#fbb782',
    cloudTop: '#ffe7b3',
    mountainFar: '#aa7789',
    mountainNear: '#8f6473',
    oceanHorizon: '#48889e',
    oceanMid: '#37778d',
    oceanDeep: '#285e75',
    oceanFoam: '#ebfbf9',
    sunReflect: '#ffe38d',
    sandTop: '#e3b37a',
    sandMid: '#d5a16a',
    sandLit: '#f2ca8f',
    sandWet: '#b17e4f',
    windowGlow: 'rgba(255, 194, 92, 0.34)',
    windowCore: '#ffd670',
    nightTint: 0.04,
    starsAlpha: 0.35,
  },
  dawn: {
    skyBands: ['#8e7ea6', '#b88ca5', '#de9b97', '#f3b088', '#fbc985', '#fde09f', '#fff2c4'],
    sunGlowOuter: 'rgba(255, 215, 155, 0.22)',
    sunGlowInner: 'rgba(255, 238, 190, 0.38)',
    sunCore: '#fff7d2',
    sunRim: '#ffdfa0',
    beamColor: 'rgba(255, 228, 178, 0.12)',
    cloudShadow: '#cb8d94',
    cloudMid: '#f4b596',
    cloudTop: '#ffe8c2',
    mountainFar: '#92738c',
    mountainNear: '#795f76',
    oceanHorizon: '#4f8da6',
    oceanMid: '#3c7a93',
    oceanDeep: '#2b5f78',
    oceanFoam: '#eefcfb',
    sunReflect: '#ffdf9b',
    sandTop: '#dfb483',
    sandMid: '#cfa070',
    sandLit: '#eec997',
    sandWet: '#a87d56',
    windowGlow: 'rgba(255, 196, 98, 0.32)',
    windowCore: '#ffd573',
    nightTint: 0.08,
    starsAlpha: 0.45,
  },
  day: {
    skyBands: ['#4f93c9', '#62a8d8', '#78bde4', '#94d0eb', '#b2e1f1', '#cfedf6', '#e6f6fa'],
    sunGlowOuter: 'rgba(255, 250, 210, 0.20)',
    sunGlowInner: 'rgba(255, 252, 220, 0.38)',
    sunCore: '#fffef0',
    sunRim: '#fff3a8',
    beamColor: 'rgba(255, 255, 225, 0.10)',
    cloudShadow: '#b8d7ea',
    cloudMid: '#e8f5fc',
    cloudTop: '#ffffff',
    mountainFar: '#6d99af',
    mountainNear: '#588296',
    oceanHorizon: '#3ba2ba',
    oceanMid: '#2a8aa6',
    oceanDeep: '#1f708d',
    oceanFoam: '#f5ffff',
    sunReflect: '#fff7cc',
    sandTop: '#eed29c',
    sandMid: '#e0bf84',
    sandLit: '#fae4b5',
    sandWet: '#bd9762',
    windowGlow: 'rgba(255, 210, 120, 0.16)',
    windowCore: '#ffe294',
    nightTint: 0,
    starsAlpha: 0,
  },
  night: {
    skyBands: ['#12162c', '#18203f', '#212c54', '#2c3a68', '#38487a', '#48598c', '#5a6b9e'],
    sunGlowOuter: 'rgba(185, 208, 255, 0.16)',
    sunGlowInner: 'rgba(218, 232, 255, 0.28)',
    sunCore: '#f4f8ff',
    sunRim: '#d7e6ff',
    beamColor: 'rgba(190, 215, 255, 0.06)',
    cloudShadow: '#2a3761',
    cloudMid: '#3d4d7c',
    cloudTop: '#56689b',
    mountainFar: '#273054',
    mountainNear: '#1d2442',
    oceanHorizon: '#1d405e',
    oceanMid: '#16334f',
    oceanDeep: '#10263d',
    oceanFoam: '#b6d8e6',
    sunReflect: '#c9ddff',
    sandTop: '#8e7c6d',
    sandMid: '#7a685b',
    sandLit: '#a8927c',
    sandWet: '#5d4f46',
    windowGlow: 'rgba(255, 190, 82, 0.45)',
    windowCore: '#ffcf5c',
    nightTint: 0.28,
    starsAlpha: 1,
  },
};

function makePainter(ctx: CanvasRenderingContext2D) {
  const px = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  };
  const ellipse = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      const t = 1 - (dy * dy) / (ry * ry);
      if (t <= 0) continue;
      const hw = Math.floor(rx * Math.sqrt(t));
      ctx.fillRect(Math.floor(cx - hw), Math.floor(cy + dy), hw * 2 + 1, 1);
    }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, color: string) => {
    ctx.fillStyle = color;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = Math.floor(x0);
    let y = Math.floor(y0);
    const tx = Math.floor(x1);
    const ty = Math.floor(y1);
    while (true) {
      ctx.fillRect(x, y, 1, 1);
      if (x === tx && y === ty) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  };
  return { px, rect, ellipse, line };
}

function drawSkyAndSun(ctx: CanvasRenderingContext2D, pal: SkyPalette, phase: SkyPhase, t: number) {
  const { rect, ellipse, px } = makePainter(ctx);
  const bandH = 20;
  for (let i = 0; i < pal.skyBands.length; i++) {
    rect(0, i * bandH, W, bandH + 2, pal.skyBands[i]);
    if (i < pal.skyBands.length - 1) {
      const dy = (i + 1) * bandH;
      for (let x = 0; x < W; x += 2) {
        if ((x + i) % 4 === 0) rect(x, dy - 1, 1, 1, pal.skyBands[i + 1]);
        if ((x + i) % 4 === 2) rect(x, dy, 1, 1, pal.skyBands[i]);
      }
    }
  }

  // Twinkling stars
  if (pal.starsAlpha > 0) {
    for (const s of STARS) {
      const twinkle = 0.45 + 0.55 * Math.sin(t * 2.2 + s.phase);
      ctx.fillStyle = `rgba(255, 248, 224, ${(pal.starsAlpha * twinkle * 0.85).toFixed(2)})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
  }

  // Sun / Moon position in center-left gap between cottage and right panel
  const sunX = 232;
  const sunY = phase === 'day' ? 76 : phase === 'night' ? 68 : 114;

  // Radial sunbeams
  ctx.save();
  ctx.fillStyle = pal.beamColor;
  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI * 0.92 + (i / 8) * Math.PI * 0.84 + Math.sin(t * 0.25 + i) * 0.015;
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + Math.cos(angle - 0.055) * 280, sunY + Math.sin(angle - 0.055) * 280);
    ctx.lineTo(sunX + Math.cos(angle + 0.055) * 280, sunY + Math.sin(angle + 0.055) * 280);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Glow & disk
  ellipse(sunX, sunY, 46, 36, pal.sunGlowOuter);
  ellipse(sunX, sunY, 31, 25, pal.sunGlowInner);
  if (phase === 'night') {
    ellipse(sunX, sunY, 13, 13, pal.sunCore);
    ellipse(sunX + 5, sunY - 3, 11, 11, pal.skyBands[3]);
  } else {
    ellipse(sunX, sunY, 17, 16, pal.sunRim);
    ellipse(sunX, sunY, 14, 14, pal.sunCore);
  }

  // Layered pixel clouds drifting gently across horizon
  const drawCloud = (cx: number, cy: number, scale: number, speed: number) => {
    const x = ((cx + t * speed) % (W + 120)) - 60;
    const s = scale;
    ellipse(x, cy + 4 * s, 26 * s, 5 * s, pal.cloudShadow);
    ellipse(x - 14 * s, cy + 4 * s, 14 * s, 4 * s, pal.cloudShadow);
    ellipse(x + 15 * s, cy + 4 * s, 15 * s, 4 * s, pal.cloudShadow);
    ellipse(x - 12 * s, cy + 1 * s, 14 * s, 6 * s, pal.cloudMid);
    ellipse(x + 12 * s, cy + 1 * s, 15 * s, 6 * s, pal.cloudMid);
    ellipse(x, cy - 2 * s, 17 * s, 8 * s, pal.cloudMid);
    ellipse(x, cy - 5 * s, 12 * s, 4.5 * s, pal.cloudTop);
    ellipse(x - 11 * s, cy - 2 * s, 8 * s, 3.5 * s, pal.cloudTop);
    ellipse(x + 11 * s, cy - 2 * s, 9 * s, 3.5 * s, pal.cloudTop);
  };

  drawCloud(48, 62, 1.35, 1.4);
  drawCloud(150, 44, 1.05, 1.1);
  drawCloud(255, 58, 1.2, 0.9);
  drawCloud(365, 38, 1.3, 1.2);
  drawCloud(440, 74, 0.95, 1.0);

  // Distant seabirds gliding slowly
  for (let b = 0; b < 3; b++) {
    const bx = ((165 + b * 28 + t * (4 + b)) % 300) + 120;
    const by = 78 + b * 9 + Math.round(Math.sin(t * 2.4 + b * 1.3) * 2);
    const wing = Math.sin(t * 5 + b) > 0 ? -1 : 1;
    px(bx, by, pal.mountainFar);
    px(bx - 1, by + wing, pal.mountainFar);
    px(bx - 2, by + wing, pal.mountainFar);
    px(bx + 1, by + wing, pal.mountainFar);
    px(bx + 2, by + wing, pal.mountainFar);
  }
}

function drawMountains(ctx: CanvasRenderingContext2D, pal: SkyPalette) {
  const { rect } = makePainter(ctx);
  const horizonY = 136;

  // Far misty mountains left and right of sun
  for (let x = 0; x < W; x++) {
    const leftPeak = Math.max(0, 28 - Math.abs(x - 24) * 0.45);
    const midLeft = Math.max(0, 22 - Math.abs(x - 180) * 0.48);
    const rightPeak = Math.max(0, 26 - Math.abs(x - 292) * 0.36);
    const farRight = Math.max(0, 20 - Math.abs(x - 420) * 0.35);
    const ridge = Math.round(horizonY - Math.max(leftPeak, midLeft, rightPeak, farRight) - Math.sin(x * 0.04) * 2);
    if (ridge < horizonY) {
      rect(x, ridge, 1, horizonY - ridge, pal.mountainFar);
    }
  }

  // Closer coastal hill left behind cottage
  for (let x = 0; x < 210; x++) {
    const h = Math.round(horizonY - Math.max(0, 24 - Math.abs(x - 36) * 0.25) - Math.max(0, 12 - Math.abs(x - 165) * 0.3));
    if (h < horizonY) {
      rect(x, h, 1, horizonY - h, pal.mountainNear);
    }
  }
}

function drawOceanAndShore(ctx: CanvasRenderingContext2D, pal: SkyPalette, t: number) {
  const { rect, ellipse, px } = makePainter(ctx);
  const horizonY = 136;

  // Curved shoreline boundary x(y) separating beach (left) and ocean (right)
  const shoreX = (y: number): number => {
    const wave = Math.sin(y * 0.14 - t * 2.2) * 2.5;
    if (y < 146) return 188 + (y - 136) * 3.8 + wave;
    if (y < 185) return 226 - (y - 146) * 0.35 + Math.sin(y * 0.09) * 6 + wave;
    if (y < 232) return 212 - (y - 185) * 1.15 + wave;
    return 158 - (y - 232) * 3.1 + wave;
  };

  // Fill ocean bands
  for (let y = horizonY; y < H; y++) {
    const sx = Math.max(0, Math.floor(shoreX(y)));
    const depthRatio = (y - horizonY) / (H - horizonY);
    const waterColor =
      depthRatio < 0.28 ? pal.oceanHorizon : depthRatio < 0.65 ? pal.oceanMid : pal.oceanDeep;
    rect(sx, y, W - sx, 1, waterColor);

    // Wet sand & seafoam crest right along the curved beach edge
    if (sx > 4 && sx < W - 4) {
      rect(sx - 6, y, 6, 1, pal.sandWet);
      const foamWidth = 3 + Math.round(Math.abs(Math.sin(y * 0.15 + t * 2.1)) * 4);
      rect(sx, y, foamWidth, 1, pal.oceanFoam);
      if (y % 4 === 0) rect(sx + foamWidth + 3, y, 5, 1, 'rgba(235, 251, 249, 0.55)');
    }
  }

  // Shimmering sun reflection path across ocean
  for (let y = horizonY + 2; y < 228; y += 2) {
    const spread = 10 + (y - horizonY) * 0.36;
    const waveOffset = Math.sin(t * 2.8 + y * 0.28) * 4;
    const rx = Math.round(232 - spread / 2 + waveOffset);
    const sx = shoreX(y) + 8;
    const startX = Math.max(rx, Math.ceil(sx));
    const endX = rx + spread;
    if (endX > startX) {
      for (let x = startX; x < endX; x += 6) {
        const segW = Math.min(4, Math.floor(endX - x));
        if (segW > 0) rect(x, y, segW, 1, pal.sunReflect);
      }
    }
  }

  // Distant wave sparkles
  for (let i = 0; i < 24; i++) {
    const wy = 148 + ((i * 19) % 108);
    const wx = Math.round(shoreX(wy) + 18 + ((i * 47 + Math.floor(t * 8)) % 220));
    if (wx < W - 12) rect(wx, wy, 7, 1, 'rgba(255, 255, 255, 0.35)');
  }

  // Ocean rocks
  const rocks: [number, number, number, number][] = [
    [250, 152, 7, 4],
    [275, 166, 4, 2.5],
    [206, 206, 5, 3],
  ];
  for (const [rx, ry, rwx, rwy] of rocks) {
    ellipse(rx, ry + 1, rwx + 1, rwy, '#23313d');
    ellipse(rx, ry, rwx, rwy, '#6b6764');
    ellipse(rx - 1, ry - 1, rwx * 0.65, rwy * 0.55, '#9d958c');
  }

  // Fill sandy beach on the left side of shoreline
  for (let y = horizonY; y < H; y++) {
    const sx = Math.max(0, Math.floor(shoreX(y)) - 6);
    if (sx <= 0) continue;
    const baseSand = y < 176 ? pal.sandTop : y < 224 ? pal.sandLit : pal.sandMid;
    rect(0, y, sx, 1, baseSand);
  }

  // Gentle curved beach grass knoll at top-left behind cottage
  ellipse(58, 146, 68, 18, '#536e27');
  ellipse(52, 142, 58, 14, '#708d32');
  ellipse(44, 139, 44, 10, '#86a23b');

  // Subtle sand speckles & seashells
  for (let i = 0; i < 160; i++) {
    const sy = 152 + ((i * 29) % 112);
    const maxS = Math.max(10, Math.floor(shoreX(sy)) - 12);
    const sx = (i * 53) % maxS;
    px(sx, sy, i % 2 === 0 ? pal.sandTop : pal.sandLit);
  }
  // Seashells & starfish on foreground sand
  ellipse(22, 234, 3, 2, '#f5ebd8');
  px(22, 234, '#d9a4a0');
  ellipse(106, 255, 3.5, 2.2, '#f4c5bc');
  px(106, 255, '#d1807b');
  px(105, 255, '#ffe7de');
  // Driftwood log bottom-left
  rect(26, 244, 34, 5, '#3b2116');
  rect(27, 245, 32, 3, '#7d4a2b');
  rect(28, 245, 30, 1, '#a4683f');
  rect(56, 241, 7, 3, '#673b21');

  // Foreground bottom-left tropical plant cluster
  const bushLeaf = (bx: number, by: number) => {
    ellipse(bx, by, 7, 3, '#2b4717');
    ellipse(bx - 1, by - 1, 5, 2, '#5a8225');
  };
  bushLeaf(12, 260);
  bushLeaf(24, 263);
  bushLeaf(6, 252);
  rect(14, 252, 3, 3, '#f07b2d');
  px(15, 253, '#ffe26f');
  rect(24, 256, 3, 3, '#f07b2d');
  px(25, 257, '#ffe26f');
}

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  curveX: number,
  height: number,
  scale: number,
  t: number,
  seed: number,
) {
  const { ellipse, rect } = makePainter(ctx);
  const sway = Math.sin(t * 1.15 + seed) * 2.2 * scale;
  const topX = baseX + curveX + sway;
  const topY = baseY - height;

  // Curved segmented trunk
  const steps = Math.max(10, Math.floor(height / 3));
  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    const x = baseX + curveX * p * p + sway * p;
    const y = baseY - height * p;
    const w = Math.max(3, Math.round((6.5 - p * 3.2) * scale));
    rect(x - w / 2 - 1, y - 1, w + 2, 4, '#2a160f');
    rect(x - w / 2, y, w, 3, i % 2 === 0 ? '#784628' : '#5e341c');
    rect(x - w / 2, y, Math.max(1, Math.floor(w / 2)), 2, '#995b34');
  }

  // Coconuts tucked under fronds
  ellipse(topX - 2, topY + 2, 2.5 * scale, 2.2 * scale, '#422214');
  ellipse(topX + 3, topY + 2, 2.5 * scale, 2.2 * scale, '#422214');

  // 7 lush swaying palm fronds
  const fronds = [
    [-1.05, -0.35],
    [-0.75, -0.75],
    [-0.2, -1.0],
    [0.35, -0.92],
    [0.9, -0.62],
    [1.08, -0.15],
    [-0.95, 0.15],
  ];
  for (let f = 0; f < fronds.length; f++) {
    const [dx, dy] = fronds[f];
    const fSway = Math.sin(t * 1.4 + seed + f * 0.6) * 1.4;
    const len = Math.round(28 * scale);
    for (let s = 2; s <= len; s += 2) {
      const p = s / len;
      const fx = topX + dx * s + fSway * p;
      const fy = topY + dy * s + p * p * 11 * scale;
      const leafW = Math.max(1.5, (1 - Math.abs(p - 0.45)) * 5.2 * scale);
      ellipse(fx, fy + 1, leafW, leafW * 0.65, '#1f3611');
      ellipse(fx, fy, leafW * 0.9, leafW * 0.55, p < 0.5 ? '#5c8424' : '#3d6319');
      if (p < 0.65) ellipse(fx, fy - 0.6, leafW * 0.55, leafW * 0.3, '#8fb234');
    }
  }
}

function drawWoodenPier(ctx: CanvasRenderingContext2D, pal: SkyPalette, t: number) {
  const { rect } = makePainter(ctx);
  // Perspective wooden dock jutting right-down into surf
  for (let row = 0; row < 13; row++) {
    const p = row / 12;
    const y = 216 + row * 2.3;
    const xLeft = Math.round(176 + p * 28);
    const width = Math.round(48 + p * 12);
    rect(xLeft - 1, y, width + 2, 3, '#2d170f');
    rect(xLeft, y, width, 2, row % 2 === 0 ? '#a46133' : '#8a4c25');
    rect(xLeft + 1, y, width - 2, 1, '#c47b43');
  }

  // Timber dock posts standing in foam
  const posts: [number, number, number][] = [
    [176, 206, 15],
    [222, 208, 15],
    [194, 232, 19],
    [244, 234, 22],
    [206, 244, 20],
    [258, 244, 21],
  ];
  for (const [pxX, pyY, ph] of posts) {
    rect(pxX - 1, pyY - 1, 6, ph + 2, '#2d170f');
    rect(pxX, pyY, 4, ph, '#7a4222');
    rect(pxX, pyY, 2, ph, '#a65e32');
    rect(pxX, pyY, 4, 2, '#c87e48');
    // Foam ring around submerged post base
    if (pyY > 220) {
      const ripple = Math.round(Math.sin(t * 2.5 + pxX) * 1.2);
      rect(pxX - 2 + ripple, pyY + ph - 1, 8, 1, pal.oceanFoam);
    }
  }
}

function drawCottageAndWell(
  ctx: CanvasRenderingContext2D,
  pal: SkyPalette,
  t: number,
  smoke: SmokePuff[],
) {
  const { rect, ellipse, line, px } = makePainter(ctx);

  // Soft cast shadow on sand
  ellipse(115, 204, 62, 10, 'rgba(62, 38, 22, 0.34)');

  // --- WOODPILE LEFT OF VERANDA ---
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4 - (r % 2); c++) {
      const lx = 39 + c * 4 + (r % 2) * 2;
      const ly = 185 - r * 3;
      ellipse(lx, ly, 2.5, 2, '#2c170f');
      ellipse(lx, ly, 1.8, 1.4, '#b87643');
    }
  }

  // --- LEFT SIDE VERANDA ---
  rect(44, 147, 36, 42, '#2c170f');
  rect(45, 148, 34, 40, '#7c4826');
  // Window on side porch
  rect(53, 157, 18, 14, '#2c170f');
  rect(54, 158, 16, 12, pal.windowCore);
  rect(61, 158, 2, 12, '#4a2614');
  rect(54, 163, 16, 2, '#4a2614');
  ellipse(62, 164, 15, 11, pal.windowGlow);
  // Window flower box
  rect(52, 170, 20, 4, '#2c170f');
  rect(53, 171, 18, 2, '#9a5429');
  for (let fx = 54; fx < 70; fx += 3) {
    rect(fx, 168, 2, 3, '#527c23');
    px(fx, 168, fx % 2 === 0 ? '#f45b48' : '#ffd55a');
  }
  // Veranda posts & deck
  rect(44, 146, 3, 44, '#2c170f');
  rect(45, 147, 1, 42, '#9f582b');
  rect(42, 176, 38, 11, '#2c170f');
  rect(43, 177, 36, 3, '#b56c38');
  for (let pxX = 48; pxX < 76; pxX += 5) rect(pxX, 178, 1, 7, '#582c17');
  rect(44, 186, 36, 4, '#5e5652');

  // --- MAIN CABIN WALL & FRONT DOOR ---
  rect(79, 126, 86, 68, '#2c170f');
  rect(80, 127, 84, 66, '#96562c');
  for (let y = 131; y < 191; y += 5) {
    rect(80, y, 84, 1, '#5e3117');
    rect(80, y + 1, 84, 1, '#b66c39');
  }
  // Stone foundation
  rect(79, 186, 86, 9, '#2c170f');
  for (let bx = 81; bx < 162; bx += 7) {
    rect(bx, 187, 6, 3, bx % 2 === 0 ? '#776d69' : '#8c807a');
    rect(bx + 2, 191, 5, 3, '#635955');
  }

  // Front Door + glowing porthole & window
  rect(91, 157, 17, 15, '#2c170f');
  rect(92, 158, 15, 13, pal.windowCore);
  rect(99, 158, 1, 13, '#4e2815');
  rect(92, 164, 15, 1, '#4e2815');
  ellipse(100, 164, 15, 11, pal.windowGlow);

  rect(118, 155, 17, 30, '#2c170f');
  rect(119, 156, 15, 28, '#8a4621');
  rect(121, 158, 11, 24, '#aa5b2d');
  ellipse(126, 164, 3, 3, pal.windowCore);
  px(130, 171, '#ffd96a');

  // --- ATTIC GABLE & GLOWING UPPER WINDOW ---
  for (let row = 0; row < 38; row++) {
    const hw = Math.round(row * 1.18);
    const y = 90 + row;
    rect(122 - hw, y, hw * 2, 1, row < 2 ? '#2c170f' : row % 4 === 0 ? '#7a401f' : '#a35d31');
  }
  // Upper attic window
  rect(114, 107, 16, 15, '#2c170f');
  rect(115, 108, 14, 13, pal.windowCore);
  rect(121, 108, 2, 13, '#4c2614');
  rect(115, 114, 14, 2, '#4c2614');
  ellipse(122, 114, 16, 13, pal.windowGlow);

  // --- CHIMNEY & ANIMATED SMOKE PUFFS ---
  rect(103, 66, 14, 25, '#2c170f');
  rect(104, 67, 12, 23, '#6d6563');
  for (let sy = 70; sy < 88; sy += 5) {
    rect(104, sy, 12, 1, '#443d3b');
    rect(106, sy + 2, 4, 2, '#8b817d');
  }
  rect(101, 64, 18, 4, '#2c170f');
  rect(102, 65, 16, 2, '#998e89');

  for (const p of smoke) {
    ctx.fillStyle = `rgba(255, 244, 232, ${p.a.toFixed(2)})`;
    ellipse(p.x, p.y, p.r, p.r * 0.78, `rgba(255, 244, 232, ${p.a.toFixed(2)})`);
  }

  // --- STEEP TERRACOTTA SHINGLED ROOF ---
  for (let y = 84; y <= 132; y++) {
    const p = (y - 84) / 48;
    const x0 = Math.round(74 - p * 36);
    const x1 = Math.round(122 + p * 48);
    // Left roof slope (warm shaded rust)
    const leftEdge = Math.round(122 - p * 44);
    const shingleRow = Math.floor(y / 5) % 2;
    rect(x0, y, Math.max(2, leftEdge - x0), 1, shingleRow ? '#8d3626' : '#a8442f');
    // Front roof gable eaves
    rect(leftEdge - 2, y, 4, 1, '#3b1c12');
    rect(x1 - 2, y, 4, 1, '#3b1c12');
  }
  // Roof ridge cap
  line(74, 84, 122, 84, '#2c170f');
  rect(74, 85, 48, 3, '#b85038');
  line(122, 84, 170, 132, '#2c170f');
  line(122, 85, 169, 132, '#d87848');
  line(74, 84, 38, 132, '#2c170f');
  // Side veranda sloping roof
  for (let y = 132; y <= 148; y++) {
    const p = (y - 132) / 16;
    const x0 = Math.round(38 - p * 6);
    rect(x0, y, 45, 1, y % 3 === 0 ? '#742c1f' : '#963b2a');
  }
  rect(32, 147, 50, 3, '#2c170f');

  // --- FRONT PORCH ROOF, STAIRS & TWINKLING STRING LIGHTS ---
  for (let y = 136; y <= 152; y++) {
    const p = (y - 136) / 16;
    rect(82 - p * 4, y, 88 + p * 8, 1, y % 3 === 0 ? '#782e20' : '#9c402c');
  }
  rect(78, 151, 96, 3, '#2c170f');
  rect(79, 152, 94, 1, '#b85c2d');

  // Twinkling warm bistro lights along eaves
  for (let i = 0; i < 11; i++) {
    const lx = 83 + i * 8;
    const sag = Math.round(Math.sin((i % 5) * 0.7) * 2.5);
    const ly = 154 + sag;
    const twinkle = 0.65 + 0.35 * Math.sin(t * 3.5 + i * 1.4);
    ctx.fillStyle = `rgba(255, 224, 120, ${(0.35 * twinkle).toFixed(2)})`;
    ctx.fillRect(lx - 2, ly - 1, 5, 5);
    px(lx, ly + 1, twinkle > 0.75 ? '#fffbe0' : '#ffd25a');
  }

  // Hanging lantern on right porch post (gently swaying)
  const lSway = Math.round(Math.sin(t * 1.9) * 0.7);
  rect(168, 153, 2, 10, '#2c170f');
  ellipse(169 + lSway, 166, 9, 8, pal.windowGlow);
  rect(166 + lSway, 162, 6, 8, '#2c170f');
  rect(167 + lSway, 163, 4, 6, '#ffdb6e');

  // Porch railing & wooden steps down to sand
  rect(82, 178, 84, 4, '#2c170f');
  rect(83, 179, 82, 2, '#9e582b');
  for (let step = 0; step < 3; step++) {
    const sy = 186 + step * 4;
    rect(116, sy, 26, 4, '#2c170f');
    rect(117, sy + 1, 24, 2, '#bd713d');
  }

  // Front sunflower planter box
  rect(74, 184, 34, 13, '#2c170f');
  rect(75, 189, 32, 7, '#8d4822');
  rect(75, 189, 32, 2, '#b66935');
  const sunflowers = [80, 88, 96, 103];
  for (const sx of sunflowers) {
    rect(sx, 180, 2, 9, '#4c731d');
    ellipse(sx + 1, 178, 3.5, 3, '#f7c839');
    ellipse(sx + 1, 178, 1.5, 1.5, '#643219');
  }

  // Potted flower bush right of stairs
  ellipse(158, 195, 7, 5, '#466a1d');
  ellipse(158, 193, 6, 3.5, '#6c992c');
  px(156, 192, '#ff7878');
  px(160, 193, '#ffdf6b');
  rect(154, 197, 8, 5, '#9d532b');

  // --- STONE WISHING WELL (right of cottage) ---
  ellipse(205, 188, 13, 4, 'rgba(55, 36, 20, 0.28)');
  rect(195, 173, 20, 14, '#2c170f');
  rect(196, 174, 18, 12, '#7c7875');
  for (let by = 176; by < 185; by += 4) {
    rect(196, by, 18, 1, '#4c4947');
    rect(198 + (by % 3), by + 1, 5, 2, '#a39c96');
  }
  ellipse(205, 173, 10, 3, '#2c170f');
  ellipse(205, 173, 8, 2, '#9d958f');
  ellipse(205, 173, 6, 1.3, '#29303b');
  rect(197, 159, 2, 14, '#2c170f');
  rect(211, 159, 2, 14, '#2c170f');
  rect(198, 164, 14, 2, '#64361b');
  rect(204, 165, 2, 7, '#ccb080');
  // Wishing well pitched roof
  for (let r = 0; r < 10; r++) {
    const hw = r + 3;
    const ry = 150 + r;
    rect(205 - hw, ry, hw * 2, 1, r === 0 || r === 9 ? '#2c170f' : r % 2 === 0 ? '#9e432d' : '#7b3020');
  }
}

function drawCampfireAndCharacters(
  ctx: CanvasRenderingContext2D,
  pal: SkyPalette,
  t: number,
  embers: Ember[],
  heartAt: number | null,
) {
  const { rect, ellipse, line, px } = makePainter(ctx);

  // --- CAMPFIRE & FIRELIGHT ---
  const fireX = 91;
  const fireY = 230;
  const flicker = Math.sin(t * 9.5) * 0.12 + Math.cos(t * 14.3) * 0.08;
  ellipse(fireX, fireY + 2, 24 + flicker * 8, 9, `rgba(255, 164, 62, ${(0.22 + flicker * 0.08).toFixed(2)})`);
  ellipse(fireX, fireY + 2, 14, 5, 'rgba(255, 200, 90, 0.25)');

  // Ring of stones
  const stones = [
    [-9, 3], [-5, 5], [0, 6], [5, 5], [9, 3], [-7, 0], [7, 0],
  ];
  for (const [ox, oy] of stones) {
    ellipse(fireX + ox, fireY + oy, 3, 2, '#2d2624');
    ellipse(fireX + ox, fireY + oy - 0.5, 2.2, 1.4, '#8b817b');
  }
  // Crossed logs
  line(fireX - 7, fireY + 2, fireX + 7, fireY - 1, '#4f2814');
  line(fireX - 6, fireY - 1, fireX + 6, fireY + 3, '#6b371b');

  // Dancing multi-layer flames
  const fh = Math.round(10 + Math.sin(t * 11) * 2.5);
  const fw = Math.round(6 + Math.cos(t * 8.5) * 1.2);
  ellipse(fireX, fireY - 3, fw, fh * 0.55, '#eb5b25');
  ellipse(fireX + Math.round(Math.sin(t * 13)), fireY - 5, fw * 0.72, fh * 0.45, '#ff9c2a');
  ellipse(fireX, fireY - 3, fw * 0.42, fh * 0.3, '#fff09c');

  // Rising glowing embers
  for (const e of embers) {
    const alpha = Math.max(0, 1 - e.life / e.max);
    ctx.fillStyle = `rgba(255, 214, 102, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
  }

  // --- AJ SITTING ON LOG HOLDING MUG (left of campfire) ---
  ellipse(60, 232, 14, 5, 'rgba(62, 38, 22, 0.34)');
  // Timber log bench
  rect(47, 222, 24, 9, '#2b170f');
  rect(48, 223, 22, 7, '#8c512c');
  rect(48, 223, 22, 2, '#b87240');
  ellipse(48, 226, 3, 4, '#d9ab75');

  // AJ shoes & legs
  rect(60, 224, 5, 6, '#231610');
  rect(61, 225, 3, 4, '#5a3622');
  rect(65, 224, 5, 6, '#231610');
  rect(66, 225, 3, 4, '#5a3622');
  rect(56, 219, 12, 6, '#21273a');
  rect(57, 220, 10, 4, '#36446b');

  // AJ white tee
  rect(55, 208, 12, 12, '#241712');
  rect(56, 209, 10, 10, '#f5f1e6');
  rect(58, 209, 6, 10, '#ffffff');
  // Waving right arm
  const ajWave = Math.round(Math.sin(t * 2.8) * 1.4);
  rect(67, 206 + ajWave, 4, 8, '#241712');
  rect(68, 207 + ajWave, 2, 6, '#efc596');
  // Mug in left hand + tiny coffee steam
  rect(58, 213, 5, 5, '#241712');
  rect(59, 214, 3, 3, '#d7b89c');
  const steamY = Math.round((t * 8) % 6);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(60, 211 - steamY, 1, 2);

  // AJ head, hair & glasses
  rect(54, 194, 13, 14, '#241712');
  rect(55, 195, 11, 12, '#efc596');
  rect(54, 194, 13, 5, '#2c2824');
  rect(55, 195, 11, 3, '#413b35');
  // Glasses frames
  rect(57, 200, 4, 3, '#241712');
  rect(62, 200, 4, 3, '#241712');
  px(58, 201, '#cde7f2');
  px(63, 201, '#cde7f2');
  px(61, 201, '#241712');

  // Fishing rod leaning by AJ into surf
  line(54, 219, 24, 201, '#2c170f');
  line(54, 218, 25, 200, '#8d532a');
  const bob = Math.round(Math.sin(t * 2.3) * 0.9);
  line(24, 201, 24, 224 + bob, '#dcecf2');
  rect(23, 224 + bob, 3, 3, '#2c170f');
  px(24, 224 + bob, '#e44c3c');
  px(24, 225 + bob, '#ffffff');

  // --- PATRICIA SITTING ON LOG (right of campfire) ---
  ellipse(122, 226, 13, 4.5, 'rgba(62, 38, 22, 0.32)');
  rect(111, 217, 23, 8, '#2b170f');
  rect(112, 218, 21, 6, '#8c512c');
  rect(112, 218, 21, 2, '#b87240');
  ellipse(132, 221, 2.5, 3.5, '#d9ab75');

  // Patricia boots & skirt/legs
  rect(112, 220, 5, 6, '#231610');
  rect(113, 221, 3, 4, '#5a3622');
  rect(118, 220, 5, 6, '#231610');
  rect(119, 221, 3, 4, '#5a3622');
  rect(113, 214, 12, 6, '#241712');
  rect(114, 215, 10, 4, '#54352c');

  // Patricia cozy rust-brown sweater + waving arm
  rect(114, 203, 12, 12, '#241712');
  rect(115, 204, 10, 10, '#8d4330');
  rect(117, 204, 6, 10, '#aa543c');
  const patWave = Math.round(Math.cos(t * 2.6) * 1.4);
  rect(109, 201 + patWave, 4, 8, '#241712');
  rect(110, 202 + patWave, 2, 6, '#f4cfb0');

  // Patricia head & wavy brown hair
  rect(113, 189, 14, 14, '#241712');
  rect(115, 191, 10, 11, '#f4cfb0');
  rect(113, 189, 14, 5, '#593320');
  rect(112, 193, 3, 9, '#593320');
  rect(125, 193, 3, 9, '#593320');
  px(117, 196, '#241712');
  px(122, 196, '#241712');
  px(116, 198, '#ec9892');
  px(123, 198, '#ec9892');

  // --- LUCY ON STRIPED BEACH BLANKET ---
  // Fringed warm woven rug
  rect(124, 227, 27, 14, '#5e231c');
  rect(125, 228, 25, 12, '#c8533b');
  rect(125, 231, 25, 2, '#f4c46b');
  rect(125, 236, 25, 2, '#f4c46b');
  for (let fx = 125; fx < 149; fx += 3) px(fx, 241, '#f6dfb2');

  // Lucy curled up orange tabby
  const tailCurl = Math.round(Math.sin(t * 2.0) * 0.9);
  rect(131, 229, 13, 8, '#2b170f');
  rect(132, 230, 11, 6, '#ee9442');
  rect(134, 230, 2, 5, '#c45e20');
  rect(138, 230, 2, 5, '#c45e20');
  // Tail
  rect(143 + tailCurl, 232, 4, 3, '#2b170f');
  rect(144 + tailCurl, 233, 2, 1, '#ee9442');
  // Head & ears
  rect(129, 224, 9, 8, '#2b170f');
  rect(130, 225, 7, 6, '#f4a550');
  rect(130, 222, 2, 3, '#2b170f');
  px(130, 223, '#f4a550');
  rect(135, 222, 2, 3, '#2b170f');
  px(136, 223, '#f4a550');
  // Blinking cozy eyes
  const blink = Math.sin(t * 1.1) > 0.94;
  px(131, 228, blink ? '#9c4e1c' : '#2b170f');
  px(135, 228, blink ? '#9c4e1c' : '#2b170f');
  px(133, 229, '#f38e96');

  // Floating pixel heart when Lucy is petted
  if (heartAt !== null) {
    const elapsed = (performance.now() - heartAt) / 1000;
    if (elapsed < 1.3) {
      const hy = Math.round(216 - elapsed * 18);
      const hx = 133;
      const heartColor = '#ff5a79';
      px(hx - 2, hy, heartColor);
      px(hx + 2, hy, heartColor);
      rect(hx - 3, hy + 1, 3, 2, heartColor);
      rect(hx + 1, hy + 1, 3, 2, heartColor);
      rect(hx - 2, hy + 2, 5, 2, heartColor);
      rect(hx - 1, hy + 4, 3, 1, heartColor);
      px(hx, hy + 5, heartColor);
    }
  }
}

export interface LobbyCottageSceneProps {
  className?: string;
  skyPhase?: SkyPhase;
  onDoorClick?: () => void;
}

export const LobbyCottageScene: React.FC<LobbyCottageSceneProps> = ({
  className = '',
  skyPhase = 'sunset',
  onDoorClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<SkyPhase>(skyPhase);
  phaseRef.current = skyPhase;
  const heartAtRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const smoke: SmokePuff[] = Array.from({ length: 8 }, (_, i) => ({
      x: 110 + i * 2.5,
      y: 62 - i * 7,
      r: 3 + i * 0.85,
      a: 0.45 - i * 0.045,
      vx: 3.6,
      vy: -8.5,
    }));

    const embers: Ember[] = Array.from({ length: 12 }, (_, i) => ({
      x: 91 + ((i * 5) % 9) - 4,
      y: 224 - ((i * 7) % 24),
      vx: (((i % 3) - 1) * 3.5),
      vy: -12 - (i % 4) * 3,
      life: (i * 0.25) % 2.4,
      max: 2.4,
    }));

    let rafId = 0;
    let lastTs = 0;

    const render = (ts: number) => {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      const t = reduceMotion ? 0 : ts / 1000;
      const activePhase = phaseRef.current;
      const pal = PALETTES[activePhase];

      if (!reduceMotion) {
        for (const p of smoke) {
          p.x += (p.vx + Math.sin(t + p.y * 0.1) * 1.8) * dt;
          p.y += p.vy * dt;
          p.r += 2.2 * dt;
          p.a -= 0.095 * dt;
          if (p.a <= 0.02 || p.y < 10) {
            p.x = 110;
            p.y = 62;
            p.r = 2.8;
            p.a = 0.46;
          }
        }
        for (const e of embers) {
          e.life += dt;
          e.x += (e.vx + Math.sin(t * 4 + e.y) * 2.5) * dt;
          e.y += e.vy * dt;
          if (e.life >= e.max) {
            e.life = 0;
            e.x = 91 + (Math.random() - 0.5) * 9;
            e.y = 225;
          }
        }
      }

      ctx.imageSmoothingEnabled = false;
      drawSkyAndSun(ctx, pal, activePhase, t);
      drawMountains(ctx, pal);
      drawOceanAndShore(ctx, pal, t);
      // Background palms
      drawPalmTree(ctx, 20, 146, -12, 74, 1.05, t, 0.4);
      drawPalmTree(ctx, 56, 142, 8, 56, 0.78, t, 1.7);
      drawPalmTree(ctx, 198, 145, 16, 76, 1.02, t, 2.8);
      drawWoodenPier(ctx, pal, t);
      drawCottageAndWell(ctx, pal, t, smoke);
      drawCampfireAndCharacters(ctx, pal, t, embers, heartAtRef.current);

      if (!reduceMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    render(0);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    // Object-cover mapping calculation
    const scale = Math.max(rect.width / W, rect.height / H);
    const drawnW = W * scale;
    const drawnH = H * scale;
    const offsetX = (rect.width - drawnW) / 2;
    const offsetY = (rect.height - drawnH) / 2;
    const gx = (e.clientX - rect.left - offsetX) / scale;
    const gy = (e.clientY - rect.top - offsetY) / scale;

    // Clicking Lucy on the blanket purrs & pops a pixel heart!
    if (gx >= 122 && gx <= 152 && gy >= 218 && gy <= 245) {
      heartAtRef.current = performance.now();
      playPurrSound();
      return;
    }
    // Clicking the cottage door enters if ready
    if (gx >= 114 && gx <= 140 && gy >= 152 && gy <= 188) {
      onDoorClick?.();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      onClick={handleCanvasClick}
      role="img"
      aria-label="Animated pixel-art beach cottage at sunset with palm trees, crackling campfire, AJ, Patricia, and Lucy the cat"
      className={`pixel-canvas block w-full h-full object-cover ${className}`}
    />
  );
};
