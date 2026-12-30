import React, { useEffect, useRef } from 'react';
import type { AvatarConfig } from '../types/game';
import { DEFAULT_LOOKS, whoFromConfig } from '../game/avatarRenderer';
import { DEFAULT_WARDROBE, resolveOutfit } from '../data/outfits';
import { outfitFrame, renderCompositeOutfit } from '../game/outfitRenderer';
import type { SkyPhase } from '../utils/worldClocks';
import { playPurrSound } from '../utils/soundEffects';

const W = 960;
const H = 540;

type SmokePuff = { x: number; y: number; r: number; a: number; vx: number; vy: number };
type Ember = { x: number; y: number; vx: number; vy: number; life: number; max: number };
type Star = { x: number; y: number; phase: number; size: number };

const STARS: Star[] = Array.from({ length: 52 }, (_, i) => ({
  x: ((i * 197 + 43) % (W - 24)) + 12,
  y: ((i * 97 + 19) % 210) + 12,
  phase: i * 0.9,
  size: i % 5 === 0 ? 2.4 : 1.5,
}));

interface SkyPalette {
  skyStops: [number, string][];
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
  oceanShallow: string;
  oceanFoam: string;
  sunReflect: string;
  sandTop: string;
  sandMid: string;
  sandLit: string;
  sandWet: string;
  windowGlow: string;
  windowCore: string;
  birdColor: string;
  starsAlpha: number;
}

const PALETTES: Record<SkyPhase, SkyPalette> = {
  sunset: {
    skyStops: [
      [0, '#b57b9c'],
      [0.24, '#d98f8d'],
      [0.52, '#f0a678'],
      [0.78, '#fbc774'],
      [1, '#ffefb5'],
    ],
    sunGlowOuter: 'rgba(255, 224, 140, 0.28)',
    sunGlowInner: 'rgba(255, 242, 182, 0.56)',
    sunCore: '#fffad8',
    sunRim: '#ffe694',
    beamColor: 'rgba(255, 234, 170, 0.14)',
    cloudShadow: '#df8c82',
    cloudMid: '#fbb782',
    cloudTop: '#ffebc2',
    mountainFar: '#a8748a',
    mountainNear: '#8b6172',
    oceanHorizon: '#48889e',
    oceanMid: '#35748c',
    oceanDeep: '#245870',
    oceanShallow: '#78c3ca',
    oceanFoam: '#eefcfb',
    sunReflect: '#ffe38d',
    sandTop: '#e3b37a',
    sandMid: '#d5a16a',
    sandLit: '#f5ce96',
    sandWet: 'rgba(155, 108, 65, 0.45)',
    windowGlow: 'rgba(255, 194, 92, 0.42)',
    windowCore: '#ffd670',
    birdColor: '#7a5264',
    starsAlpha: 0.35,
  },
  dawn: {
    skyStops: [
      [0, '#8577a2'],
      [0.28, '#ba8da5'],
      [0.56, '#e39e93'],
      [0.82, '#fbc788'],
      [1, '#fff0c0'],
    ],
    sunGlowOuter: 'rgba(255, 215, 155, 0.26)',
    sunGlowInner: 'rgba(255, 238, 190, 0.48)',
    sunCore: '#fff7d4',
    sunRim: '#ffdfa0',
    beamColor: 'rgba(255, 228, 178, 0.12)',
    cloudShadow: '#cb8d94',
    cloudMid: '#f4b596',
    cloudTop: '#ffe9c6',
    mountainFar: '#92738c',
    mountainNear: '#795f76',
    oceanHorizon: '#4f8da6',
    oceanMid: '#3c7a93',
    oceanDeep: '#285c75',
    oceanShallow: '#7bc3cb',
    oceanFoam: '#eefcfb',
    sunReflect: '#ffdf9b',
    sandTop: '#dfb483',
    sandMid: '#cfa070',
    sandLit: '#f0cc9a',
    sandWet: 'rgba(142, 100, 66, 0.45)',
    windowGlow: 'rgba(255, 196, 98, 0.38)',
    windowCore: '#ffd573',
    birdColor: '#6f5972',
    starsAlpha: 0.42,
  },
  day: {
    skyStops: [
      [0, '#3e84c5'],
      [0.32, '#62a9da'],
      [0.65, '#95d0ec'],
      [1, '#e6f6fb'],
    ],
    sunGlowOuter: 'rgba(255, 250, 210, 0.24)',
    sunGlowInner: 'rgba(255, 252, 224, 0.48)',
    sunCore: '#fffef2',
    sunRim: '#fff3a8',
    beamColor: 'rgba(255, 255, 225, 0.10)',
    cloudShadow: '#b8d7ea',
    cloudMid: '#e8f5fc',
    cloudTop: '#ffffff',
    mountainFar: '#6d99af',
    mountainNear: '#588296',
    oceanHorizon: '#3ba2ba',
    oceanMid: '#2a8aa6',
    oceanDeep: '#1d6b89',
    oceanShallow: '#73d4dc',
    oceanFoam: '#f6ffff',
    sunReflect: '#fff7cc',
    sandTop: '#eed29c',
    sandMid: '#e0bf84',
    sandLit: '#fae5b8',
    sandWet: 'rgba(164, 128, 82, 0.40)',
    windowGlow: 'rgba(255, 210, 120, 0.20)',
    windowCore: '#ffe294',
    birdColor: '#4e6c82',
    starsAlpha: 0,
  },
  night: {
    skyStops: [
      [0, '#0f1428'],
      [0.32, '#17203f'],
      [0.68, '#263560'],
      [1, '#44578a'],
    ],
    sunGlowOuter: 'rgba(185, 208, 255, 0.18)',
    sunGlowInner: 'rgba(218, 232, 255, 0.36)',
    sunCore: '#f4f8ff',
    sunRim: '#d7e6ff',
    beamColor: 'rgba(190, 215, 255, 0.06)',
    cloudShadow: '#2a3761',
    cloudMid: '#3d4d7c',
    cloudTop: '#56689b',
    mountainFar: '#273054',
    mountainNear: '#1d2442',
    oceanHorizon: '#1d405e',
    oceanMid: '#15314c',
    oceanDeep: '#0d2238',
    oceanShallow: '#2e5779',
    oceanFoam: '#b6d8e6',
    sunReflect: '#c9ddff',
    sandTop: '#8e7c6d',
    sandMid: '#7a685b',
    sandLit: '#a8927c',
    sandWet: 'rgba(65, 53, 44, 0.50)',
    windowGlow: 'rgba(255, 190, 82, 0.52)',
    windowCore: '#ffcf5c',
    birdColor: '#96b1cf',
    starsAlpha: 1,
  },
};

function drawPainterlyCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pal: SkyPalette,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const puff = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  puff(0, 8, 52, 11, pal.cloudShadow);
  puff(-28, 7, 28, 9, pal.cloudShadow);
  puff(30, 7, 30, 9, pal.cloudShadow);

  puff(-24, 1, 28, 13, pal.cloudMid);
  puff(24, 2, 30, 13, pal.cloudMid);
  puff(0, -4, 34, 16, pal.cloudMid);

  puff(-20, -4, 17, 8, pal.cloudTop);
  puff(20, -3, 18, 8, pal.cloudTop);
  puff(0, -10, 24, 10, pal.cloudTop);
  ctx.restore();
}

function drawSkyAndSun(ctx: CanvasRenderingContext2D, pal: SkyPalette, phase: SkyPhase, t: number) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 274);
  for (const [stop, color] of pal.skyStops) skyGrad.addColorStop(stop, color);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, 274);

  if (pal.starsAlpha > 0) {
    for (const s of STARS) {
      const tw = 0.42 + 0.58 * Math.sin(t * 2.1 + s.phase);
      ctx.fillStyle = `rgba(255, 248, 224, ${(pal.starsAlpha * tw * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const sunX = 464;
  const sunY = phase === 'day' ? 152 : phase === 'night' ? 136 : 228;

  // Subtle matte atmospheric rays (low opacity so sky stays warm, not shiny)
  ctx.save();
  ctx.fillStyle = pal.beamColor;
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI * 0.9 + (i / 5) * Math.PI * 0.8 + Math.sin(t * 0.2 + i) * 0.01;
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + Math.cos(angle - 0.04) * 440, sunY + Math.sin(angle - 0.04) * 440);
    ctx.lineTo(sunX + Math.cos(angle + 0.04) * 440, sunY + Math.sin(angle + 0.04) * 440);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Matte stepped pixel-art halo around sun/moon
  ctx.save();
  ctx.fillStyle = pal.sunGlowOuter;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.sunGlowInner;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (phase === 'night') {
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.skyStops[2]?.[1] ?? '#263560';
    ctx.beginPath();
    ctx.arc(sunX + 10, sunY - 6, 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = pal.sunRim;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  const cloud = (cx: number, cy: number, s: number, speed: number) => {
    const x = ((cx + t * speed) % (W + 240)) - 120;
    drawPainterlyCloud(ctx, x, cy, s, pal);
  };
  cloud(96, 124, 1.35, 3.0);
  cloud(300, 88, 1.05, 2.3);
  cloud(510, 116, 1.2, 1.9);
  cloud(730, 76, 1.3, 2.5);
  cloud(880, 148, 0.95, 2.1);

  // Curved-wing gulls soaring over sunlit cove
  for (let b = 0; b < 3; b++) {
    const bx = ((330 + b * 56 + t * (9 + b * 2.5)) % 600) + 240;
    const by = 154 + b * 18 + Math.sin(t * 2.2 + b * 1.4) * 5;
    const wingY = Math.sin(t * 5.2 + b * 1.3) * 4.5;
    ctx.strokeStyle = pal.birdColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 8, by + wingY);
    ctx.quadraticCurveTo(bx - 4, by - 3 + wingY * 0.3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 3 + wingY * 0.3, bx + 8, by + wingY);
    ctx.stroke();
  }
}

function drawMountains(ctx: CanvasRenderingContext2D, pal: SkyPalette) {
  const horizonY = 272;

  ctx.fillStyle = pal.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(48, horizonY - 62, 145, horizonY - 22);
  ctx.quadraticCurveTo(255, horizonY - 48, 370, horizonY - 8);
  ctx.quadraticCurveTo(425, horizonY - 3, 470, horizonY);
  ctx.quadraticCurveTo(580, horizonY - 56, 700, horizonY - 14);
  ctx.quadraticCurveTo(840, horizonY - 44, W, horizonY - 10);
  ctx.lineTo(W, horizonY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(72, horizonY - 50, 210, horizonY - 12);
  ctx.quadraticCurveTo(320, horizonY - 28, 415, horizonY);
  ctx.closePath();
  ctx.fill();
}

function lobbyShoreX(y: number, t: number): number {
  const wave = Math.sin(y * 0.065 - t * 1.9) * 5.2 + Math.cos(y * 0.035 + t * 1.1) * 2.4;
  if (y < 292) return 376 + (y - 272) * 3.8 + wave;
  if (y < 370) return 452 - (y - 292) * 0.35 + Math.sin(y * 0.045) * 12 + wave;
  if (y < 464) return 424 - (y - 370) * 1.15 + wave;
  return 316 - (y - 464) * 3.1 + wave;
}

function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, moss = false) {
  ctx.fillStyle = 'rgba(26, 38, 48, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 3, rx + 2, ry * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#312b29';
  ctx.beginPath();
  ctx.ellipse(x, y, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const rg = ctx.createLinearGradient(x, y - ry, x, y + ry);
  rg.addColorStop(0, '#9d958c');
  rg.addColorStop(0.6, '#6b6764');
  rg.addColorStop(1, '#4c4947');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 236, 224, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.22, y - ry * 0.3, rx * 0.45, ry * 0.32, -0.2, 0, Math.PI * 2);
  ctx.fill();

  if (moss) {
    ctx.fillStyle = '#5e8034';
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.15, y - ry * 0.4, rx * 0.48, ry * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOceanAndShore(ctx: CanvasRenderingContext2D, pal: SkyPalette, t: number) {
  const horizonY = 272;

  // Fill sandy beach first across entire lower half
  const sandGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  sandGrad.addColorStop(0, pal.sandTop);
  sandGrad.addColorStop(0.45, pal.sandLit);
  sandGrad.addColorStop(1, pal.sandMid);
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // Subtle curved wet-sand band inside shore curve
  const step = 8;
  ctx.fillStyle = pal.sandWet;
  ctx.beginPath();
  ctx.moveTo(W, horizonY);
  for (let y = horizonY; y <= H + step; y += step) {
    const cy = Math.min(H, y);
    ctx.lineTo(lobbyShoreX(cy, t) - 16, cy);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Deep ocean gradient clipping along curved cove shoreline
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  waterGrad.addColorStop(0, pal.oceanHorizon);
  waterGrad.addColorStop(0.42, pal.oceanMid);
  waterGrad.addColorStop(1, pal.oceanDeep);
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(W, horizonY);
  for (let y = horizonY; y <= H + step; y += step) {
    const cy = Math.min(H, y);
    ctx.lineTo(lobbyShoreX(cy, t), cy);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Translucent turquoise shallow shelf hugging the shore
  ctx.fillStyle = pal.oceanShallow;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  for (let y = horizonY; y <= H + step; y += step) {
    const cy = Math.min(H, y);
    const sx = lobbyShoreX(cy, t);
    if (y === horizonY) ctx.moveTo(sx, cy);
    else ctx.lineTo(sx, cy);
  }
  for (let y = H; y >= horizonY; y -= step) {
    ctx.lineTo(lobbyShoreX(y, t) + 38 + Math.sin(y * 0.04 + t) * 7, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Secondary rolling wave swell crest
  ctx.strokeStyle = pal.oceanFoam;
  ctx.globalAlpha = 0.36;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = horizonY + 8; y <= H; y += step) {
    const sx = lobbyShoreX(y, t) + 26 + Math.sin(y * 0.055 - t * 1.8) * 6;
    if (y === horizonY + 8) ctx.moveTo(sx, y);
    else ctx.lineTo(sx, y);
  }
  ctx.stroke();

  // Primary frosted curved foam lip along cove edge
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = pal.oceanFoam;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  for (let y = horizonY; y <= H + step; y += step) {
    const cy = Math.min(H, y);
    const sx = lobbyShoreX(cy, t) + 2;
    if (y === horizonY) ctx.moveTo(sx, cy);
    else ctx.lineTo(sx, cy);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Shimmering oval sun-path water glints
  ctx.fillStyle = pal.sunReflect;
  for (let y = horizonY + 8; y < 456; y += 7) {
    const p = (y - horizonY) / 184;
    const spread = 16 + p * 60;
    const drift = Math.sin(t * 2.4 + y * 0.12) * 7;
    const minWaterX = lobbyShoreX(y, t) + 18;
    const cx = Math.max(minWaterX + spread * 0.35, 464 + drift);
    ctx.globalAlpha = (1 - p * 0.72) * (0.4 + 0.25 * Math.sin(t * 3 + y * 0.2));
    ctx.beginPath();
    ctx.ellipse(cx, y, spread * 0.45, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Soft curved ocean wave swells (replaces rectangular horizontal line segments)
  for (let i = 0; i < 18; i++) {
    const wy = 294 + ((i * 38) % 216);
    const minX = lobbyShoreX(wy, t) + 34;
    const span = Math.max(40, W - minX - 24);
    const drift = (i * 85 + t * 14) % span;
    const wx = minX + drift;
    const alpha = Math.sin((drift / span) * Math.PI) * 0.34;
    ctx.strokeStyle = pal.oceanFoam;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 11, wy + 2);
    ctx.quadraticCurveTo(wx, wy - 2, wx + 11, wy + 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Coastal sea rocks
  drawRock(ctx, 500, 304, 14, 8, true);
  drawRock(ctx, 550, 332, 8, 5, false);
  drawRock(ctx, 412, 412, 10, 6, true);

  // Curved green coastal knoll behind cottage
  ctx.fillStyle = '#536e27';
  ctx.beginPath();
  ctx.ellipse(116, 292, 136, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#708d32';
  ctx.beginPath();
  ctx.ellipse(104, 284, 116, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#86a23b';
  ctx.beginPath();
  ctx.ellipse(88, 278, 88, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft deterministic sand pebbles & shells
  ctx.fillStyle = 'rgba(130, 88, 46, 0.14)';
  for (let i = 0; i < 95; i++) {
    const sy = 304 + ((i * 53) % 220);
    const maxS = Math.max(20, lobbyShoreX(sy, t) - 24);
    const sx = (i * 107) % maxS;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 2) + 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Painted seashells & starfish
  ctx.fillStyle = '#f5ebd8';
  ctx.beginPath();
  ctx.ellipse(44, 468, 6.5, 4.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a4a0';
  ctx.beginPath();
  ctx.arc(44, 468, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f4c5bc';
  ctx.beginPath();
  ctx.ellipse(212, 510, 7, 4.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d1807b';
  ctx.beginPath();
  ctx.arc(212, 510, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Smooth driftwood log bottom-left
  ctx.fillStyle = '#3b2116';
  ctx.beginPath();
  ctx.roundRect(52, 488, 68, 10, 4);
  ctx.fill();
  ctx.fillStyle = '#8b5431';
  ctx.beginPath();
  ctx.roundRect(54, 489, 64, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = '#b47448';
  ctx.beginPath();
  ctx.roundRect(56, 490, 58, 2.5, 1.5);
  ctx.fill();
  ctx.fillStyle = '#673b21';
  ctx.beginPath();
  ctx.roundRect(112, 482, 14, 6, 3);
  ctx.fill();

  // Foreground botanical tropical plant & coral blooms
  const leaf = (bx: number, by: number, rot: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.fillStyle = '#2b4717';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a8225';
    ctx.beginPath();
    ctx.ellipse(-1, -1.5, 11, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  leaf(24, 520, -0.2);
  leaf(48, 526, 0.25);
  leaf(12, 504, -0.5);
  for (const [fx, fy] of [[28, 506], [48, 514]]) {
    ctx.fillStyle = '#f07b2d';
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe26f';
    ctx.beginPath();
    ctx.arc(fx, fy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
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
  const sway = Math.sin(t * 1.15 + seed) * 4.5 * scale;
  const topX = baseX + curveX + sway;
  const topY = baseY - height;

  // Curved bark-ringed trunk
  const segments = Math.max(12, Math.floor(height / 6));
  for (let i = 0; i <= segments; i++) {
    const p = i / segments;
    const x = baseX + curveX * p * p + sway * p;
    const y = baseY - height * p;
    const w = Math.max(5.5, (13 - p * 6.5) * scale);
    ctx.fillStyle = '#2a160f';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.58, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? '#7c4829' : '#63371d';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.46, 3.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a06038';
    ctx.beginPath();
    ctx.ellipse(x - w * 0.14, y - 0.5, w * 0.2, 2.2 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coconuts nestled at crown
  for (const [ox, oy] of [[-4, 4], [5, 5], [0, 7]]) {
    ctx.fillStyle = '#3b1d10';
    ctx.beginPath();
    ctx.arc(topX + ox, topY + oy, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6e3d21';
    ctx.beginPath();
    ctx.arc(topX + ox - 1, topY + oy - 1, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth curved feathered palm fronds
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
    const fSway = Math.sin(t * 1.45 + seed + f * 0.65) * 3.5 * scale;
    const len = 58 * scale;
    const endX = topX + dx * len + fSway;
    const endY = topY + dy * len + 22 * scale;
    const midX = topX + dx * len * 0.5 + fSway * 0.4;
    const midY = topY + dy * len * 0.5 - 6 * scale;

    // Frond spine shadow + body
    for (let s = 4; s <= len; s += 5) {
      const p = s / len;
      const u = 1 - p;
      const px = u * u * topX + 2 * u * p * midX + p * p * endX;
      const py = u * u * topY + 2 * u * p * midY + p * p * endY;
      const leafSize = Math.max(3, Math.sin(p * Math.PI) * 10.5 * scale);
      ctx.fillStyle = '#1f3611';
      ctx.beginPath();
      ctx.ellipse(px, py + 1.5, leafSize, leafSize * 0.58, dx * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p < 0.5 ? '#5c8424' : '#3d6319';
      ctx.beginPath();
      ctx.ellipse(px, py, leafSize * 0.88, leafSize * 0.5, dx * 0.5, 0, Math.PI * 2);
      ctx.fill();
      if (p < 0.65) {
        ctx.fillStyle = '#8fb234';
        ctx.beginPath();
        ctx.ellipse(px, py - 1.2, leafSize * 0.5, leafSize * 0.25, dx * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawWoodenPier(ctx: CanvasRenderingContext2D, pal: SkyPalette, t: number) {
  // Perspective wooden dock jutting smoothly into surf
  for (let row = 0; row < 14; row++) {
    const p = row / 13;
    const y = 432 + row * 4.5;
    const xLeft = 352 + p * 56;
    const width = 96 + p * 24;
    ctx.fillStyle = '#2d170f';
    ctx.beginPath();
    ctx.roundRect(xLeft - 1.5, y - 0.5, width + 3, 5.5, 2);
    ctx.fill();
    ctx.fillStyle = row % 2 === 0 ? '#a46133' : '#8a4c25';
    ctx.beginPath();
    ctx.roundRect(xLeft, y, width, 4, 1.5);
    ctx.fill();
    ctx.fillStyle = '#c47b43';
    ctx.fillRect(xLeft + 2, y + 0.5, width - 4, 1.4);
  }

  const posts: [number, number, number][] = [
    [352, 412, 30],
    [444, 416, 30],
    [388, 464, 38],
    [488, 468, 44],
    [412, 488, 40],
    [516, 488, 42],
  ];
  for (const [pxX, pyY, ph] of posts) {
    ctx.fillStyle = '#2d170f';
    ctx.beginPath();
    ctx.roundRect(pxX - 1.5, pyY - 1.5, 11, ph + 3, 3);
    ctx.fill();
    ctx.fillStyle = '#7a4222';
    ctx.beginPath();
    ctx.roundRect(pxX, pyY, 8, ph, 2.5);
    ctx.fill();
    ctx.fillStyle = '#a65e32';
    ctx.fillRect(pxX + 1, pyY + 1, 3.5, ph - 2);
    ctx.fillStyle = '#c87e48';
    ctx.beginPath();
    ctx.ellipse(pxX + 4, pyY + 1.5, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (pyY > 440) {
      const ripple = Math.sin(t * 2.5 + pxX) * 2.4;
      ctx.strokeStyle = pal.oceanFoam;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pxX + 4 + ripple * 0.4, pyY + ph - 1, 9 + Math.abs(ripple), 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawCottageAndWell(
  ctx: CanvasRenderingContext2D,
  pal: SkyPalette,
  t: number,
  smoke: SmokePuff[],
) {
  // Soft elliptical sand shadow under cottage
  ctx.fillStyle = 'rgba(62, 38, 22, 0.34)';
  ctx.beginPath();
  ctx.ellipse(230, 408, 126, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stacked firewood pile left of veranda
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4 - (r % 2); c++) {
      const lx = 78 + c * 8 + (r % 2) * 4;
      const ly = 370 - r * 6;
      ctx.fillStyle = '#2c170f';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c5824c';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 3.6, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Left Side Veranda
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(88, 294, 72, 84, 3);
  ctx.fill();
  ctx.fillStyle = '#7c4826';
  ctx.fillRect(90, 296, 68, 80);

  // Side veranda glowing window
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(106, 314, 36, 28, 3);
  ctx.fill();
  ctx.fillStyle = pal.windowCore;
  ctx.fillRect(108, 316, 32, 24);
  ctx.fillStyle = '#4a2614';
  ctx.fillRect(122, 316, 4, 24);
  ctx.fillRect(108, 326, 32, 4);
  ctx.fillStyle = pal.windowGlow;
  ctx.beginPath();
  ctx.ellipse(124, 328, 30, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flower box on veranda window
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(104, 340, 40, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#9a5429';
  ctx.fillRect(106, 342, 36, 4);
  for (let fx = 108; fx < 140; fx += 6) {
    ctx.fillStyle = '#527c23';
    ctx.beginPath();
    ctx.arc(fx + 2, 338, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fx % 12 === 0 ? '#f45b48' : '#ffd55a';
    ctx.beginPath();
    ctx.arc(fx + 2, 336, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side veranda posts & deck
  ctx.fillStyle = '#2c170f';
  ctx.fillRect(88, 292, 6, 88);
  ctx.fillStyle = '#9f582b';
  ctx.fillRect(90, 294, 2.5, 84);
  ctx.fillStyle = '#2c170f';
  ctx.fillRect(84, 352, 76, 22);
  ctx.fillStyle = '#b56c38';
  ctx.fillRect(86, 354, 72, 6);
  for (let pxX = 96; pxX < 152; pxX += 10) {
    ctx.fillStyle = '#582c17';
    ctx.fillRect(pxX, 356, 2.5, 14);
  }
  ctx.fillStyle = '#5e5652';
  ctx.fillRect(88, 372, 72, 8);

  // Main Cabin Log Wall
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(158, 252, 172, 136, 4);
  ctx.fill();
  ctx.fillStyle = '#96562c';
  ctx.fillRect(160, 254, 168, 132);
  for (let y = 262; y < 380; y += 10) {
    ctx.fillStyle = '#5e3117';
    ctx.fillRect(160, y, 168, 2);
    ctx.fillStyle = '#b66c39';
    ctx.fillRect(160, y + 2, 168, 2.5);
  }
  // Stone foundation
  ctx.fillStyle = '#2c170f';
  ctx.fillRect(158, 372, 172, 18);
  for (let bx = 162; bx < 324; bx += 14) {
    ctx.fillStyle = bx % 28 === 0 ? '#776d69' : '#8c807a';
    ctx.beginPath();
    ctx.roundRect(bx, 374, 12, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#635955';
    ctx.beginPath();
    ctx.roundRect(bx + 4, 382, 10, 6, 2);
    ctx.fill();
  }

  // Front window & door with brass handle + warm porthole
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(182, 314, 34, 30, 3);
  ctx.fill();
  ctx.fillStyle = pal.windowCore;
  ctx.fillRect(184, 316, 30, 26);
  ctx.fillStyle = '#4e2815';
  ctx.fillRect(198, 316, 2.5, 26);
  ctx.fillRect(184, 328, 30, 2.5);
  ctx.fillStyle = pal.windowGlow;
  ctx.beginPath();
  ctx.ellipse(200, 328, 28, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(236, 310, 34, 60, 4);
  ctx.fill();
  ctx.fillStyle = '#8a4621';
  ctx.beginPath();
  ctx.roundRect(238, 312, 30, 56, 3);
  ctx.fill();
  ctx.fillStyle = '#aa5b2d';
  ctx.beginPath();
  ctx.roundRect(242, 316, 22, 48, 2);
  ctx.fill();
  ctx.fillStyle = pal.windowCore;
  ctx.beginPath();
  ctx.arc(253, 328, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd96a';
  ctx.beginPath();
  ctx.arc(261, 343, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Attic Gable Triangle
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.moveTo(244, 178);
  ctx.lineTo(154, 256);
  ctx.lineTo(334, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#a35d31';
  ctx.beginPath();
  ctx.moveTo(244, 183);
  ctx.lineTo(160, 254);
  ctx.lineTo(328, 254);
  ctx.closePath();
  ctx.fill();

  // Upper attic window
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(228, 214, 32, 30, 3);
  ctx.fill();
  ctx.fillStyle = pal.windowCore;
  ctx.fillRect(230, 216, 28, 26);
  ctx.fillStyle = '#4c2614';
  ctx.fillRect(242, 216, 4, 26);
  ctx.fillRect(230, 228, 28, 4);
  ctx.fillStyle = pal.windowGlow;
  ctx.beginPath();
  ctx.ellipse(244, 228, 32, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stone Chimney & Soft Curving Billowing Smoke
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(206, 132, 28, 50, 3);
  ctx.fill();
  ctx.fillStyle = '#6d6563';
  ctx.fillRect(208, 134, 24, 46);
  for (let sy = 140; sy < 176; sy += 10) {
    ctx.fillStyle = '#443d3b';
    ctx.fillRect(208, sy, 24, 2);
    ctx.fillStyle = '#8b817d';
    ctx.beginPath();
    ctx.roundRect(212 + ((sy % 20) ? 4 : 0), sy + 3, 9, 4.5, 1.5);
    ctx.fill();
  }
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(202, 128, 36, 8, 2.5);
  ctx.fill();
  ctx.fillStyle = '#998e89';
  ctx.fillRect(204, 130, 32, 4);

  for (const p of smoke) {
    const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(255, 245, 234, ${p.a.toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 245, 234, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 1.15, p.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steep Terracotta Shingled Roof
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.moveTo(148, 168);
  ctx.lineTo(244, 168);
  ctx.lineTo(340, 264);
  ctx.lineTo(76, 264);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#9c402c';
  ctx.beginPath();
  ctx.moveTo(150, 171);
  ctx.lineTo(242, 171);
  ctx.lineTo(154, 261);
  ctx.lineTo(80, 261);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#752b1d';
  ctx.lineWidth = 2;
  for (let sy = 182; sy < 258; sy += 11) {
    const p = (sy - 170) / 92;
    const x0 = 150 - p * 68;
    const x1 = 242 - p * 86;
    ctx.beginPath();
    ctx.moveTo(x0, sy);
    ctx.lineTo(x1, sy);
    ctx.stroke();
  }

  // Roof eaves fascia trim
  ctx.strokeStyle = '#2c170f';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(76, 264);
  ctx.lineTo(148, 168);
  ctx.lineTo(244, 168);
  ctx.lineTo(340, 264);
  ctx.moveTo(244, 168);
  ctx.lineTo(154, 264);
  ctx.stroke();

  ctx.strokeStyle = '#d87848';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(244, 170);
  ctx.lineTo(338, 263);
  ctx.stroke();

  // Side veranda sloped roof
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.moveTo(76, 264);
  ctx.lineTo(166, 264);
  ctx.lineTo(166, 298);
  ctx.lineTo(64, 298);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#923a29';
  ctx.beginPath();
  ctx.moveTo(78, 267);
  ctx.lineTo(163, 267);
  ctx.lineTo(163, 294);
  ctx.lineTo(67, 294);
  ctx.closePath();
  ctx.fill();

  // Front Porch Roof overhang + Twinkling Catenary String Lights
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.moveTo(164, 272);
  ctx.lineTo(340, 272);
  ctx.lineTo(356, 306);
  ctx.lineTo(156, 306);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9c402c';
  ctx.beginPath();
  ctx.moveTo(166, 275);
  ctx.lineTo(338, 275);
  ctx.lineTo(352, 302);
  ctx.lineTo(160, 302);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b85c2d';
  ctx.fillRect(158, 302, 192, 3);

  // Smooth catenary bistro wire + glowing bulbs
  ctx.strokeStyle = '#3b1c0e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(166, 306);
  ctx.quadraticCurveTo(256, 316, 344, 306);
  ctx.stroke();

  for (let i = 0; i < 11; i++) {
    const p = i / 10;
    const lx = Math.round(166 + p * 178);
    const ly = Math.round(306 + Math.sin(p * Math.PI) * 6.5);
    const twinkle = 0.65 + 0.35 * Math.sin(t * 3.5 + i * 1.4);
    ctx.fillStyle = `rgba(240, 198, 108, ${(0.18 * twinkle).toFixed(2)})`;
    ctx.fillRect(lx - 4, ly - 2, 8, 8);
    ctx.fillStyle = '#361c10';
    ctx.fillRect(lx - 2, ly - 1, 5, 5);
    ctx.fillStyle = twinkle > 0.75 ? '#f7e4a3' : '#d9a441';
    ctx.fillRect(lx - 1, ly, 3, 3);
  }

  // Gently swaying brass lantern hanging on porch corner (matte pixel style)
  const lSway = Math.round(Math.sin(t * 1.9) * 1.4);
  ctx.fillStyle = '#2c170f';
  ctx.fillRect(337 + lSway, 305, 2, 21);
  ctx.fillStyle = 'rgba(235, 190, 96, 0.16)';
  ctx.fillRect(324 + lSway, 318, 28, 28);
  ctx.fillStyle = '#2c170f';
  ctx.fillRect(332 + lSway, 324, 12, 16);
  ctx.fillStyle = '#e6b855';
  ctx.fillRect(334 + lSway, 326, 8, 12);
  ctx.fillStyle = '#f8e6ad';
  ctx.fillRect(336 + lSway, 328, 4, 6);

  // Porch Railing & Wooden Steps
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(164, 356, 168, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#9e582b';
  ctx.fillRect(166, 358, 164, 4);
  for (let step = 0; step < 3; step++) {
    const sy = 372 + step * 8;
    ctx.fillStyle = '#2c170f';
    ctx.beginPath();
    ctx.roundRect(232 - step * 2, sy, 52 + step * 4, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#bd713d';
    ctx.fillRect(234 - step * 2, sy + 2, 48 + step * 4, 4);
  }

  // Front Sunflower Planter Box
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(148, 368, 68, 26, 3);
  ctx.fill();
  ctx.fillStyle = '#8d4822';
  ctx.fillRect(150, 378, 64, 14);
  ctx.fillStyle = '#b66935';
  ctx.fillRect(150, 378, 64, 4);
  for (const sx of [160, 176, 192, 206]) {
    ctx.strokeStyle = '#4c731d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + 1, 378);
    ctx.lineTo(sx + 1, 356);
    ctx.stroke();
    ctx.fillStyle = '#f7c839';
    ctx.beginPath();
    ctx.arc(sx + 1, 356, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#643219';
    ctx.beginPath();
    ctx.arc(sx + 1, 356, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Potted floral bush right of stairs
  ctx.fillStyle = '#9d532b';
  ctx.beginPath();
  ctx.roundRect(308, 394, 16, 10, 2);
  ctx.fill();
  ctx.fillStyle = '#466a1d';
  ctx.beginPath();
  ctx.ellipse(316, 390, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6c992c';
  ctx.beginPath();
  ctx.ellipse(316, 386, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [bx, by, col] of [
    [312, 384, '#ff7878'],
    [320, 386, '#ffdf6b'],
    [316, 380, '#ff8e78'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stone Wishing Well
  ctx.fillStyle = 'rgba(55, 36, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(410, 376, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.roundRect(390, 346, 40, 28, 4);
  ctx.fill();
  ctx.fillStyle = '#7c7875';
  ctx.fillRect(392, 348, 36, 24);
  for (let by = 352; by < 370; by += 8) {
    ctx.fillStyle = '#4c4947';
    ctx.fillRect(392, by, 36, 2);
    ctx.fillStyle = '#a39c96';
    ctx.beginPath();
    ctx.roundRect(396 + (by % 6), by + 2, 10, 4, 1.5);
    ctx.fill();
  }
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.ellipse(410, 346, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9d958f';
  ctx.beginPath();
  ctx.ellipse(410, 346, 16, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#29303b';
  ctx.beginPath();
  ctx.ellipse(410, 346, 12, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2c170f';
  ctx.fillRect(394, 318, 4, 28);
  ctx.fillRect(422, 318, 4, 28);
  ctx.fillStyle = '#64361b';
  ctx.fillRect(396, 328, 28, 4);
  ctx.fillStyle = '#ccb080';
  ctx.fillRect(408, 330, 3.5, 14);

  // Wishing well pitched shingled roof
  ctx.fillStyle = '#2c170f';
  ctx.beginPath();
  ctx.moveTo(410, 298);
  ctx.lineTo(384, 320);
  ctx.lineTo(436, 320);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9e432d';
  ctx.beginPath();
  ctx.moveTo(410, 302);
  ctx.lineTo(389, 318);
  ctx.lineTo(431, 318);
  ctx.closePath();
  ctx.fill();
}

function drawCampfireAndCharacters(
  ctx: CanvasRenderingContext2D,
  t: number,
  embers: Ember[],
  heartAt: number | null,
  ajSprite: HTMLCanvasElement | null,
  patSprite: HTMLCanvasElement | null,
  lucySheet: HTMLImageElement | null,
) {
  const fireX = 182;
  const fireY = 460;
  const flicker = Math.sin(t * 9.5) * 0.12 + Math.cos(t * 14.3) * 0.08;

  // Subtle matte stepped campfire warmth on sand
  ctx.fillStyle = `rgba(218, 146, 62, ${(0.18 + flicker * 0.04).toFixed(2)})`;
  ctx.fillRect(fireX - 48, fireY - 8, 96, 28);
  ctx.fillStyle = `rgba(232, 174, 82, ${(0.22 + flicker * 0.05).toFixed(2)})`;
  ctx.fillRect(fireX - 30, fireY - 4, 60, 20);

  // Ring of smooth river stones
  const stones = [
    [-18, 6],
    [-10, 10],
    [0, 12],
    [10, 10],
    [18, 6],
    [-14, 0],
    [14, 0],
  ];
  for (const [ox, oy] of stones) {
    ctx.fillStyle = '#2d2624';
    ctx.beginPath();
    ctx.ellipse(fireX + ox, fireY + oy, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b817b';
    ctx.beginPath();
    ctx.ellipse(fireX + ox, fireY + oy - 1, 4.4, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crossed burning logs
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4f2814';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fireX - 14, fireY + 4);
  ctx.lineTo(fireX + 14, fireY - 2);
  ctx.stroke();
  ctx.strokeStyle = '#6b371b';
  ctx.beginPath();
  ctx.moveTo(fireX - 12, fireY - 2);
  ctx.lineTo(fireX + 12, fireY + 6);
  ctx.stroke();

  // Smooth curved licking campfire flames
  const fh = 22 + Math.sin(t * 11) * 5;
  const fw = 12 + Math.cos(t * 8.5) * 2.4;
  const swayTip = Math.sin(t * 13) * 3;
  const drawFlame = (w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(fireX, fireY + 3);
    ctx.quadraticCurveTo(fireX - w, fireY - h * 0.25, fireX + swayTip, fireY - h);
    ctx.quadraticCurveTo(fireX + w, fireY - h * 0.25, fireX, fireY + 3);
    ctx.closePath();
    ctx.fill();
  };
  drawFlame(fw, fh, '#eb5b25');
  drawFlame(fw * 0.7, fh * 0.76, '#ff9c2a');
  drawFlame(fw * 0.4, fh * 0.48, '#fff09c');

  // Floating pixel embers
  for (const e of embers) {
    const alpha = Math.max(0, 1 - e.life / e.max);
    ctx.fillStyle = `rgba(242, 198, 98, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(e.x), Math.round(e.y), 2, 2);
  }

  // --- AJ SITTING ON LOG (REAL IN-GAME MODULAR SPRITE!) ---
  const drawLog = (lx: number, ly: number, lw: number, lh: number, endLeft: boolean) => {
    ctx.fillStyle = 'rgba(62, 38, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(lx + lw * 0.5, ly + lh + 2, lw * 0.54, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b170f';
    ctx.beginPath();
    ctx.roundRect(lx - 1.5, ly - 1.5, lw + 3, lh + 3, 6);
    ctx.fill();
    ctx.fillStyle = '#8c512c';
    ctx.beginPath();
    ctx.roundRect(lx, ly, lw, lh, 5);
    ctx.fill();
    ctx.fillStyle = '#b87240';
    ctx.fillRect(lx + 4, ly + 1.5, lw - 8, 3);
    ctx.fillStyle = '#d9ab75';
    ctx.beginPath();
    ctx.ellipse(endLeft ? lx + 3 : lx + lw - 3, ly + lh * 0.5, 4.5, lh * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Left campfire log + AJ sprite
  drawLog(92, 444, 52, 17, true);
  const ajBob = Math.sin(t * 2.1) * 1.1;
  if (ajSprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ajSprite, 92, 378 + ajBob, 56, 74);
    ctx.restore();
  } else {
    ctx.fillStyle = '#efc596';
    ctx.beginPath();
    ctx.arc(120, 405 + ajBob, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // AJ steaming coffee mug + gently tilted fishing rod
  ctx.fillStyle = '#241712';
  ctx.beginPath();
  ctx.roundRect(128, 424 + ajBob, 8, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#e5ccb0';
  ctx.fillRect(129.5, 425.5 + ajBob, 5, 5);
  const steamPhase = (t * 0.9) % 1;
  ctx.strokeStyle = `rgba(255, 250, 240, ${(0.55 * (1 - steamPhase)).toFixed(2)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(132, 422 + ajBob - steamPhase * 10);
  ctx.quadraticCurveTo(135, 417 + ajBob - steamPhase * 10, 131, 412 + ajBob - steamPhase * 10);
  ctx.stroke();

  // Fishing rod arching gracefully into bobbing water float
  const bob = Math.sin(t * 2.3) * 2.2;
  ctx.strokeStyle = '#2c170f';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(106, 434 + ajBob);
  ctx.quadraticCurveTo(78, 412, 48, 402 + bob * 0.35);
  ctx.stroke();
  ctx.strokeStyle = '#8d532a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(106, 434 + ajBob);
  ctx.quadraticCurveTo(78, 412, 48, 402 + bob * 0.35);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(224, 240, 248, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(48, 402 + bob * 0.35);
  ctx.lineTo(48, 448 + bob);
  ctx.stroke();
  ctx.fillStyle = '#e44c3c';
  ctx.beginPath();
  ctx.arc(48, 448 + bob, 3, 0, Math.PI, true);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(48, 448 + bob, 3, 0, Math.PI, false);
  ctx.fill();

  // Right campfire log + Patricia sprite (modular sprite already has both arms/hands!)
  drawLog(222, 434, 48, 16, false);
  const patBob = Math.sin(t * 2.1 + 1.1) * 1.1;
  if (patSprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(patSprite, 218, 368 + patBob, 56, 74);
    ctx.restore();
  } else {
    ctx.fillStyle = '#f4cfb0';
    ctx.fillRect(236, 384 + patBob, 20, 20);
  }

  // --- LUCY ON FRINGED BEACH BLANKET (REAL IN-GAME LUCY SPRITESHEET!) ---
  ctx.fillStyle = '#5e231c';
  ctx.beginPath();
  ctx.roundRect(248, 454, 54, 28, 3);
  ctx.fill();
  ctx.fillStyle = '#c8533b';
  ctx.fillRect(250, 456, 50, 24);
  ctx.fillStyle = '#f4c46b';
  ctx.fillRect(250, 462, 50, 4);
  ctx.fillRect(250, 472, 50, 4);
  for (let fx = 250; fx < 299; fx += 6) {
    ctx.fillStyle = '#f6dfb2';
    ctx.fillRect(fx, 482, 2.5, 3);
  }

  const waking = heartAt !== null && performance.now() - heartAt < 1300;
  if (lucySheet && lucySheet.complete && lucySheet.naturalWidth > 0) {
    const fw = lucySheet.naturalWidth / 4;
    const fhSprite = lucySheet.naturalHeight / 4;
    // Row 1 Col 2 = curled sleeping tabby; Col 3 = cozy awake happy tabby when petted!
    const col = waking ? 2 : 3;
    const row = waking ? 3 : 1;
    const breathe = 1 + Math.sin(t * 2.2) * 0.025;
    ctx.save();
    ctx.translate(275, 472);
    ctx.scale(1, breathe);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(lucySheet, col * fw, row * fhSprite, fw, fhSprite, -22, -26, 44, 34);
    ctx.restore();
  } else {
    ctx.fillStyle = '#ee9442';
    ctx.beginPath();
    ctx.ellipse(275, 466, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth glowing pixel heart rising when Lucy is petted
  if (waking && heartAt !== null) {
    const elapsed = (performance.now() - heartAt) / 1000;
    const hy = 440 - elapsed * 36;
    const hx = 275;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - elapsed / 1.3);
    ctx.fillStyle = '#ff5a79';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 8);
    ctx.bezierCurveTo(hx - 10, hy + 1, hx - 9, hy - 7, hx, hy - 2);
    ctx.bezierCurveTo(hx + 9, hy - 7, hx + 10, hy + 1, hx, hy + 8);
    ctx.fill();
    ctx.restore();
  }
}

/** Cozy Stardew Valley pixel-art accents: beach umbrella, towel, sailboats, lanterns, shells, starfish & fireflies */
function drawCozyLobbyDecor(ctx: CanvasRenderingContext2D, phase: SkyPhase, t: number) {
  const px = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const glowOn = phase === 'night' || phase === 'sunset' || phase === 'dawn';

  // 1. Bobbing pixel-art wooden sailboat on the left cove horizon
  const boatX = 635 + Math.sin(t * 0.25) * 48;
  const boatY = 278 + Math.round(Math.sin(t * 1.6) * 2);
  ctx.save();
  ctx.translate(Math.round(boatX), boatY);
  // Wake shimmer
  px(-20, 10, 40, 2, 'rgba(255,248,224,0.55)');
  // Mast
  px(-1, -34, 4, 36, '#3b1d0f');
  px(0, -32, 2, 34, '#8e5128');
  // Main sail
  px(2, -32, 18, 25, '#3b2419');
  px(3, -30, 5, 22, '#fffdf4');
  px(8, -24, 5, 16, '#fff8e4');
  px(13, -18, 5, 10, '#f3e2c2');
  px(3, -16, 12, 4, '#d4714a');
  // Jib sail
  px(-14, -10, 13, 6, '#3b2419');
  px(-8, -22, 7, 16, '#3b2419');
  px(-7, -20, 6, 13, '#f3e2c2');
  px(-12, -9, 10, 4, '#f3e2c2');
  // Fluttering crimson flag
  const flap = Math.sin(t * 7) > 0 ? -35 : -33;
  px(-9, flap, 9, 3, '#d94d3b');
  // Hull
  px(-20, 0, 42, 10, '#33170b');
  px(-16, 4, 34, 7, '#33170b');
  px(-18, 2, 38, 6, '#9e5026');
  px(-17, 2, 36, 2, '#de9758');
  px(-14, 6, 28, 3, '#6c3418');
  if (glowOn) px(-4, 2, 4, 3, '#ffda6b');
  ctx.restore();

  // 2. Striped coral-and-cream beach umbrella & towel on right sand
  const ux = 456;
  const uy = 428;
  px(ux - 36, uy + 8, 44, 22, 'rgba(42,24,12,0.25)');
  px(ux - 38, uy + 4, 44, 22, '#3b2016');
  for (let i = 0; i < 7; i++) {
    px(ux - 36 + i * 6, uy + 6, 6, 18, i % 2 === 0 ? '#fff3db' : '#52a3be');
  }
  px(ux - 1, uy - 26, 4, 36, '#3b2016');
  px(ux, uy - 24, 2, 32, '#c9884d');
  px(ux - 28, uy - 30, 56, 14, '#3b2016');
  px(ux - 22, uy - 38, 44, 10, '#3b2016');
  px(ux - 12, uy - 44, 24, 8, '#3b2016');
  [-26, -17, -8, 1, 10, 19].forEach((dx, i) => {
    const col = i % 2 === 0 ? '#e36452' : '#fff3db';
    const hi = i % 2 === 0 ? '#f48d7a' : '#ffffff';
    px(ux + dx, uy - 28, 8, 11, col);
    if (dx >= -20 && dx <= 14) px(ux + dx, uy - 36, 8, 8, col);
    if (dx >= -10 && dx <= 6) px(ux + dx, uy - 42, 8, 6, hi);
  });
  px(ux - 2, uy - 48, 5, 4, '#3b2016');
  px(ux - 1, uy - 47, 3, 2, '#ffd473');

  // 3. Pixel-art shells, starfish & driftwood along the shore
  const drawShell = (sx: number, sy: number, tint: string) => {
    px(sx - 4, sy - 2, 10, 7, '#4c3226');
    px(sx - 2, sy - 4, 6, 9, '#4c3226');
    px(sx - 3, sy - 1, 8, 5, tint);
    px(sx - 1, sy - 3, 4, 7, tint);
    px(sx, sy - 2, 2, 5, '#c89b84');
  };
  drawShell(356, 466, '#f6ebd6');
  drawShell(524, 492, '#f5c2b4');
  drawShell(108, 498, '#f7ecd8');
  // Starfish
  px(332, 488, 4, 12, '#4c2620');
  px(328, 492, 12, 4, '#4c2620');
  px(333, 489, 2, 10, '#ea7d64');
  px(329, 493, 10, 2, '#ea7d64');
  px(332, 491, 4, 4, '#ffcab8');
  // Driftwood log
  px(74, 476, 42, 9, '#3b2016');
  px(76, 478, 38, 5, '#8f5a36');
  px(78, 478, 28, 2, '#b57b4e');

  // 4. Warm swaying string lanterns linking cottage eave to right palm tree
  ctx.save();
  ctx.strokeStyle = '#3b2016';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(316, 266);
  ctx.quadraticCurveTo(366, 300, 412, 256);
  ctx.stroke();
  for (let i = 1; i <= 5; i++) {
    const u = i / 6;
    const lx = (1 - u) * (1 - u) * 316 + 2 * (1 - u) * u * 366 + u * u * 412;
    const ly = (1 - u) * (1 - u) * 266 + 2 * (1 - u) * u * 300 + u * u * 256 + Math.sin(t * 2.1 + i) * 1.2;
    px(lx - 3, ly, 6, 7, '#3b2016');
    px(lx - 2, ly + 1, 4, 5, glowOn ? '#ffe173' : '#fff0c4');
    if (glowOn) {
      ctx.globalAlpha = 0.24 + Math.sin(t * 4 + i * 1.7) * 0.08;
      ctx.fillStyle = '#ffcf5c';
      ctx.beginPath();
      ctx.arc(lx, ly + 3, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();

  // 5. Gentle floating fireflies around palms & cottage at dawn/sunset/night
  if (glowOn) {
    for (let i = 0; i < 12; i++) {
      const fx = 60 + ((i * 78) % 520) + Math.sin(t * 1.2 + i * 1.9) * 18;
      const fy = 260 + ((i * 43) % 210) + Math.cos(t * 1.4 + i * 1.5) * 12;
      const alpha = 0.28 + 0.72 * Math.abs(Math.sin(t * 2.4 + i * 1.3));
      ctx.globalAlpha = alpha;
      px(fx - 1, fy - 1, 4, 4, 'rgba(255,228,112,0.45)');
      px(fx, fy, 2, 2, '#fff7be');
    }
    ctx.globalAlpha = 1;
  }
}

export interface LobbyCottageSceneProps {
  className?: string;
  skyPhase?: SkyPhase;
  avatar?: AvatarConfig;
  onDoorClick?: () => void;
}

export const LobbyCottageScene: React.FC<LobbyCottageSceneProps> = ({
  className = '',
  skyPhase = 'sunset',
  avatar,
  onDoorClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<SkyPhase>(skyPhase);
  phaseRef.current = skyPhase;
  const heartAtRef = useRef<number | null>(null);
  const ajSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const patSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const lucyImgRef = useRef<HTMLImageElement | null>(null);

  // Build real in-game character sprite canvases matching player & partner
  useEffect(() => {
    let cancelled = false;
    const loadSprites = async () => {
      const who = avatar ? whoFromConfig(avatar) : 'aj';
      const ajCfg: AvatarConfig =
        who === 'aj' && avatar
          ? avatar
          : {
              ...DEFAULT_LOOKS.aj,
              name: 'AJ',
              glasses: true,
              beard: false,
              wardrobe: DEFAULT_WARDROBE.man,
            };
      const patCfg: AvatarConfig =
        who === 'pat' && avatar
          ? avatar
          : {
              ...DEFAULT_LOOKS.pat,
              name: 'Patricia',
              glasses: false,
              beard: false,
              wardrobe: { ...DEFAULT_WARDROBE.woman, top: 'rust_sweater', bottom: 'black_skirt' },
            };

      const renderSeat = async (
        wearer: 'man' | 'woman',
        cfg: AvatarConfig,
      ): Promise<HTMLCanvasElement | null> => {
        const c = document.createElement('canvas');
        c.width = 93;
        c.height = 122;
        const cctx = c.getContext('2d');
        if (!cctx) return null;
        await renderCompositeOutfit(
          cctx,
          wearer,
          resolveOutfit(wearer, cfg.wardrobe ?? DEFAULT_WARDROBE[wearer]),
          outfitFrame(false, false, 0),
          { dir: 'down', glasses: cfg.glasses, cfg, seated: true },
        );
        return c;
      };

      const [ajCan, patCan] = await Promise.all([
        renderSeat('man', ajCfg).catch(() => null),
        renderSeat('woman', patCfg).catch(() => null),
      ]);
      if (!cancelled) {
        if (ajCan) ajSpriteRef.current = ajCan;
        if (patCan) patSpriteRef.current = patCan;
      }
    };

    void loadSprites();
    return () => {
      cancelled = true;
    };
  }, [avatar]);

  useEffect(() => {
    const img = new Image();
    img.src = '/avatars/lucy-sprites.png';
    img.onload = () => {
      lucyImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const smoke: SmokePuff[] = Array.from({ length: 8 }, (_, i) => ({
      x: 220 + i * 5,
      y: 124 - i * 14,
      r: 6 + i * 1.7,
      a: 0.45 - i * 0.045,
      vx: 7.2,
      vy: -17,
    }));

    const embers: Ember[] = Array.from({ length: 14 }, (_, i) => ({
      x: 182 + ((i * 10) % 18) - 9,
      y: 448 - ((i * 14) % 48),
      vx: ((i % 3) - 1) * 7,
      vy: -24 - (i % 4) * 6,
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
          p.x += (p.vx + Math.sin(t + p.y * 0.05) * 3.5) * dt;
          p.y += p.vy * dt;
          p.r += 4.2 * dt;
          p.a -= 0.09 * dt;
          if (p.a <= 0.02 || p.y < 20) {
            p.x = 220;
            p.y = 124;
            p.r = 5.5;
            p.a = 0.45;
          }
        }
        for (const e of embers) {
          e.life += dt;
          e.x += (e.vx + Math.sin(t * 4 + e.y * 0.1) * 5) * dt;
          e.y += e.vy * dt;
          if (e.life >= e.max) {
            e.life = 0;
            e.x = 182 + (Math.random() - 0.5) * 18;
            e.y = 450;
          }
        }
      }

      ctx.clearRect(0, 0, W, H);
      drawSkyAndSun(ctx, pal, activePhase, t);
      drawMountains(ctx, pal);
      drawOceanAndShore(ctx, pal, t);
      drawPalmTree(ctx, 40, 292, -24, 148, 1.05, t, 0.4);
      drawPalmTree(ctx, 112, 284, 16, 112, 0.78, t, 1.7);
      drawPalmTree(ctx, 396, 290, 32, 152, 1.02, t, 2.8);
      drawWoodenPier(ctx, pal, t);
      drawCottageAndWell(ctx, pal, t, smoke);
      drawCozyLobbyDecor(ctx, activePhase, t);
      drawCampfireAndCharacters(
        ctx,
        t,
        embers,
        heartAtRef.current,
        ajSpriteRef.current,
        patSpriteRef.current,
        lucyImgRef.current,
      );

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
    const scale = Math.max(rect.width / W, rect.height / H);
    const drawnW = W * scale;
    const drawnH = H * scale;
    const offsetX = (rect.width - drawnW) / 2;
    const offsetY = (rect.height - drawnH) / 2;
    const gx = (e.clientX - rect.left - offsetX) / scale;
    const gy = (e.clientY - rect.top - offsetY) / scale;

    if (gx >= 244 && gx <= 304 && gy >= 436 && gy <= 490) {
      heartAtRef.current = performance.now();
      playPurrSound();
      return;
    }
    if (gx >= 228 && gx <= 280 && gy >= 304 && gy <= 376) {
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
      aria-label="Animated cozy beach cottage with palm trees, crackling campfire, AJ, Patricia, and Lucy the cat"
      className={`block w-full h-full object-cover ${className}`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};
