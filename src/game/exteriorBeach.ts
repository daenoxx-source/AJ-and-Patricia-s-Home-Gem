import type { SkyPhase } from '../utils/worldClocks';

export const EXTERIOR_X = 944;
// Lowered so the sky & horizon sit visibly inside the playable map, aligned with the bathroom (world Y 96..288).
export const EXTERIOR_Y = -20;
export const EXTERIOR_W = 504;
export const EXTERIOR_H = 820;

// Render on a crisp 2x pixel grid (252x410 -> 504x820) for authentic Stardew Valley pixel art
const PX = 2;
const BW = EXTERIOR_W / PX; // 252
const BH = EXTERIOR_H / PX; // 410
// World Y of horizon = EXTERIOR_Y + HORIZON_Y * PX = -20 + 96 * 2 = 172 (right in line with bathroom!)
const HORIZON_Y = 96;
// East outer wall of bathroom in house.png sits at world X ~1097 -> buffer X ~ (1097 - 944)/2 = 76
const WALL_EDGE_X = 76;

interface BeachPalette {
  skyBands: string[];
  sunGlow: string;
  sunCore: string;
  sunRim: string;
  cloudDark: string;
  cloudMid: string;
  cloudLight: string;
  mountainFar: string;
  mountainNear: string;
  oceanHorizon: string;
  oceanMid: string;
  oceanDeep: string;
  oceanShallow: string;
  oceanFoam: string;
  waterReflect: string;
  sandLit: string;
  sandMid: string;
  sandShade: string;
  sandWet: string;
  sandSpeck: string;
  birdFill: string;
  birdOutline: string;
  lanternGlow: string;
  starsAlpha: number;
}

const PALETTES: Record<SkyPhase, BeachPalette> = {
  dawn: {
    skyBands: ['#6b4f82', '#9d6688', '#d47f75', '#ee9e6c', '#f8c37c', '#ffe4a2'],
    sunGlow: 'rgba(255, 212, 132, 0.34)',
    sunCore: '#fff9dc',
    sunRim: '#ffd47d',
    cloudDark: '#b87687',
    cloudMid: '#f2ac84',
    cloudLight: '#ffecc4',
    mountainFar: '#7d5b84',
    mountainNear: '#5e436c',
    oceanHorizon: '#4c7ea0',
    oceanMid: '#36688c',
    oceanDeep: '#234a6b',
    oceanShallow: '#6fb3c4',
    oceanFoam: '#f8f0df',
    waterReflect: '#ffe194',
    sandLit: '#efd29b',
    sandMid: '#dfb579',
    sandShade: '#c6955f',
    sandWet: '#9c6e49',
    sandSpeck: '#a87848',
    birdFill: '#fff4e4',
    birdOutline: '#4e3329',
    lanternGlow: '#ffd466',
    starsAlpha: 0.3,
  },
  day: {
    skyBands: ['#2a74c4', '#408fd4', '#5ca9e2', '#82c3ee', '#b2dcf6', '#dcf2fb'],
    sunGlow: 'rgba(255, 248, 198, 0.32)',
    sunCore: '#fffef0',
    sunRim: '#ffea91',
    cloudDark: '#a8cde4',
    cloudMid: '#e4f4fc',
    cloudLight: '#ffffff',
    mountainFar: '#6b9ab5',
    mountainNear: '#53809b',
    oceanHorizon: '#3aa6be',
    oceanMid: '#2487a8',
    oceanDeep: '#186382',
    oceanShallow: '#6bd1da',
    oceanFoam: '#f7ffff',
    waterReflect: '#fff7c2',
    sandLit: '#f7e1ad',
    sandMid: '#e9cc8e',
    sandShade: '#d2ae70',
    sandWet: '#a88150',
    sandSpeck: '#b88d54',
    birdFill: '#ffffff',
    birdOutline: '#3c4d5a',
    lanternGlow: '#ffe088',
    starsAlpha: 0,
  },
  sunset: {
    skyBands: ['#5d4375', '#8b4c7a', '#c96263', '#e06d53', '#f29f4b', '#ffd873'],
    sunGlow: 'rgba(255, 200, 102, 0.40)',
    sunCore: '#fffad4',
    sunRim: '#ffcf64',
    cloudDark: '#b45c72',
    cloudMid: '#f29263',
    cloudLight: '#ffe59c',
    mountainFar: '#7f5173',
    mountainNear: '#5c3b5b',
    oceanHorizon: '#596b96',
    oceanMid: '#395782',
    oceanDeep: '#233b60',
    oceanShallow: '#639db4',
    oceanFoam: '#ffecd0',
    waterReflect: '#ffcf75',
    sandLit: '#ebc388',
    sandMid: '#d6a469',
    sandShade: '#bb8854',
    sandWet: '#90613f',
    sandSpeck: '#9c6a42',
    birdFill: '#ffebd0',
    birdOutline: '#4e2d24',
    lanternGlow: '#ffcf5c',
    starsAlpha: 0.35,
  },
  night: {
    skyBands: ['#0d142c', '#131f40', '#1c2f59', '#253f6e', '#325285', '#42689a'],
    sunGlow: 'rgba(218, 234, 255, 0.22)',
    sunCore: '#eef4ff',
    sunRim: '#c4d8f5',
    cloudDark: '#1c2d4e',
    cloudMid: '#2e456e',
    cloudLight: '#496592',
    mountainFar: '#192a4a',
    mountainNear: '#12203a',
    oceanHorizon: '#1d3c63',
    oceanMid: '#152e4f',
    oceanDeep: '#0d1f3a',
    oceanShallow: '#2f5d84',
    oceanFoam: '#9ec4e0',
    waterReflect: '#d7e6ff',
    sandLit: '#8c7868',
    sandMid: '#766456',
    sandShade: '#5f4f44',
    sandWet: '#41352d',
    sandSpeck: '#52443a',
    birdFill: '#c8daee',
    birdOutline: '#1d2838',
    lanternGlow: '#ffcf5c',
    starsAlpha: 1,
  },
};

const STARS = Array.from({ length: 30 }, (_, i) => ({
  x: WALL_EDGE_X + 6 + ((i * 53 + 17) % (BW - WALL_EDGE_X - 12)),
  y: 8 + ((i * 29 + 7) % (HORIZON_Y - 18)),
  phase: i * 1.15,
  big: i % 5 === 0,
}));

const BIRDS = [
  { baseX: 90, baseY: 32, speed: 12, phase: 0.2, dir: 1 },
  { baseX: 155, baseY: 50, speed: 9.5, phase: 1.8, dir: 1 },
  { baseX: 205, baseY: 26, speed: 14, phase: 3.1, dir: -1 },
  { baseX: 128, baseY: 132, speed: 10.5, phase: 4.5, dir: -1 },
  { baseX: 192, baseY: 185, speed: 8.5, phase: 2.6, dir: 1 },
];

const px = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

export function resolveExteriorPhase(phHour: number, isDaytime: boolean): { phase: SkyPhase; progress: number } {
  if (!isDaytime && phHour >= 6 && phHour < 18) {
    return { phase: 'night', progress: 0.5 };
  }
  if (phHour >= 5.2 && phHour < 7.5) {
    return { phase: 'dawn', progress: (phHour - 5.2) / 13.0 };
  }
  if (phHour >= 7.5 && phHour < 16.5) {
    return { phase: 'day', progress: (phHour - 5.2) / 13.0 };
  }
  if (phHour >= 16.5 && phHour < 18.5) {
    return { phase: 'sunset', progress: (phHour - 5.2) / 13.0 };
  }
  const nightHours = phHour >= 18.5 ? phHour - 18.5 : phHour + (24 - 18.5);
  return { phase: 'night', progress: Math.max(0, Math.min(1, nightHours / 10.7)) };
}

/** Curved cove shoreline X in pixel buffer coords [0..BW] for vertical Y (`HORIZON_Y..BH`). */
export function shorelineBufferX(y: number, t: number): number {
  const p = Math.max(0, Math.min(1, (y - HORIZON_Y) / (BH - HORIZON_Y)));
  const coveBase =
    110 +
    Math.sin(p * Math.PI * 1.4) * 20 +
    Math.sin(p * Math.PI * 3.0 + 0.5) * 6 +
    (p > 0.72 ? (p - 0.72) * 56 : 0);
  const tideSurge = Math.sin(t * 1.3 - p * 4.1) * 4 + Math.cos(t * 0.8 + p * 6.0) * 1.5;
  return Math.round(coveBase + tideSurge);
}

/** Masks out static beach/ocean/horizon/boat pixels from source house.png (989x545). */
export function buildCroppedHouseCanvas(srcImg: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const w = srcImg.width || 989;
  const h = srcImg.height || 545;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.drawImage(srcImg, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const maxHouseX =
      y < 90
        ? 774
        : y < 272
          ? 774
          : y < 516
            ? 753
            : 684;

    for (let x = maxHouseX + 1; x < w; x++) {
      d[(y * w + x) * 4 + 3] = 0;
    }

    const edgeStart = Math.max(0, maxHouseX - 18);
    for (let x = edgeStart; x <= maxHouseX && x < w; x++) {
      const i = (y * w + x) * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const isFlatSand = r > 218 && g > 176 && b > 112 && b < 172 && x > (y < 272 ? 758 : y < 516 ? 736 : 676);
      const isFlatOcean = b > 142 && r < 120 && x > 740;
      const isFlatSky = r > 185 && g > 135 && b > 145 && y < 130 && x > 760;
      if (isFlatSand || isFlatOcean || isFlatSky) {
        d[i + 3] = 0;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

function drawPixelCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, pal: BeachPalette) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  // Warm lavender/coral shaded under-belly
  px(ctx, rx + 2, ry + 7, w - 4, 4, pal.cloudDark);
  px(ctx, rx + 7, ry + 11, w - 14, 1, pal.cloudDark);
  // Fluffy layered mid-tone puffs
  px(ctx, rx - 1, ry + 4, w + 2, 4, pal.cloudMid);
  px(ctx, rx + 2, ry + 1, w - 4, 4, pal.cloudMid);
  px(ctx, rx + 6, ry - 3, w - 12, 5, pal.cloudMid);
  px(ctx, rx + Math.floor(w * 0.24), ry - 6, Math.floor(w * 0.46), 4, pal.cloudMid);
  // Sunlit golden crown highlights
  px(ctx, rx + 2, ry + 2, w - 6, 2, pal.cloudLight);
  px(ctx, rx + 7, ry - 2, w - 14, 2, pal.cloudLight);
  px(ctx, rx + Math.floor(w * 0.28), ry - 5, Math.floor(w * 0.34), 2, pal.cloudLight);
  px(ctx, rx + Math.floor(w * 0.36), ry - 6, Math.floor(w * 0.16), 1, '#fff9df');
}

function drawPixelPalm(ctx: CanvasRenderingContext2D, x: number, y: number, lean: number, t: number, seed: number) {
  const sway = Math.round(Math.sin(t * 1.35 + seed) * 1.4);
  // Soft sandy ground shadow
  px(ctx, x - 7, y + 1, 20, 4, 'rgba(54,32,16,0.26)');
  // Segmented curved trunk with warm sunlit left edge
  const segs = 11;
  let tx = x;
  let ty = y;
  for (let i = 0; i < segs; i++) {
    const p = i / segs;
    tx = Math.round(x + lean * p * p + sway * p * 0.4);
    ty = Math.round(y - i * 4.3);
    px(ctx, tx - 4, ty - 2, 8, 5, '#3b2016');
    px(ctx, tx - 3, ty - 1, 6, 3, i % 2 === 0 ? '#a16439' : '#804b29');
    px(ctx, tx - 3, ty - 1, 2, 2, '#c88b55');
  }
  const cx = tx + sway;
  const cy = ty - 2;
  // Cluster of rich brown coconuts
  px(ctx, cx - 3, cy + 1, 4, 4, '#2e1a12');
  px(ctx, cx + 1, cy + 2, 4, 4, '#2e1a12');
  px(ctx, cx - 2, cy + 2, 2, 2, '#7c4522');
  px(ctx, cx + 2, cy + 3, 2, 2, '#7c4522');
  px(ctx, cx - 2, cy + 1, 1, 1, '#aa6838');
  // Lush fuller multi-tone drooping fronds (#214b27 / #3d7b38 / #6da948)
  const fronds = [
    [-20, -1], [-18, 8], [-13, -10], [-5, -15], [4, -14], [13, -9], [20, 0], [16, 9],
  ];
  for (const [fx, fy] of fronds) {
    const mx = cx + Math.round(fx * 0.52);
    const my = cy + Math.round(fy * 0.48) - 4;
    const ex = cx + fx + Math.round(sway * 0.65);
    const ey = cy + fy + (fy >= 0 ? 4 : 1);
    for (let s = 0; s <= 14; s++) {
      const u = s / 14;
      const lx = Math.round((1 - u) * (1 - u) * cx + 2 * (1 - u) * u * mx + u * u * ex);
      const ly = Math.round((1 - u) * (1 - u) * cy + 2 * (1 - u) * u * my + u * u * ey);
      // Leaf outline & drooping leaflets
      px(ctx, lx - 1, ly - 1, 3, 3, '#1e3c20');
      if (s > 1 && s % 2 === 0) {
        const drop = u > 0.4 ? 3 : 2;
        px(ctx, lx, ly + 1, 2, drop, '#214b27');
      }
    }
    for (let s = 0; s <= 14; s++) {
      const u = s / 14;
      const lx = Math.round((1 - u) * (1 - u) * cx + 2 * (1 - u) * u * mx + u * u * ex);
      const ly = Math.round((1 - u) * (1 - u) * cy + 2 * (1 - u) * u * my + u * u * ey);
      px(ctx, lx, ly, 2, 2, s % 2 === 0 ? '#3d7b38' : '#2f652c');
      if (u < 0.78) px(ctx, lx, ly - 1, 2, 1, '#6da948');
      if (s > 2 && s % 3 === 0) px(ctx, lx, ly + 2, 1, 2, '#3d7b38');
    }
  }
}

function drawGrassWildflowerEdge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  // Soft grassy shrub cluster matching reference cottage edge
  px(ctx, x, y + 1, w, h - 1, '#1e3c20');
  px(ctx, x + 1, y, w - 2, h, '#2f652c');
  px(ctx, x + 2, y + 1, w - 4, h - 3, '#4c8c38');
  px(ctx, x + 3, y + 1, Math.max(2, w - 7), 2, '#7ab84c');
  // Tiny pink & cream wildflowers tucked into the tuft
  const fx = x + 3 + (seed % Math.max(3, w - 6));
  const fy = y + 2 + ((seed * 3) % Math.max(2, h - 4));
  px(ctx, fx, fy, 2, 2, seed % 2 === 0 ? '#f29ab0' : '#ffecd2');
  px(ctx, fx + 1, fy, 1, 1, '#ffd473');
  if (w > 12) {
    px(ctx, x + w - 5, y + 3, 2, 2, '#e87f9a');
  }
}

function drawWoodenPier(ctx: CanvasRenderingContext2D, startX: number, y: number, length: number, t: number, pal: BeachPalette) {
  const deckH = 22;
  // Rippling piling reflections in water
  for (const pxOff of [14, 34, 54]) {
    if (pxOff > length - 6) continue;
    const rx = startX + pxOff;
    const shimmer = Math.round(Math.sin(t * 2.2 + pxOff) * 1.5);
    ctx.globalAlpha = 0.28;
    px(ctx, rx + shimmer, y + deckH + 5, 5, 9, '#23160f');
    ctx.globalAlpha = 0.36;
    px(ctx, rx - 1, y + deckH + 6 + (pxOff % 3), 7, 1, pal.oceanFoam);
  }
  ctx.globalAlpha = 1;

  // Front wooden pilings standing firmly in the turquoise surf
  for (const pxOff of [14, 34, 54]) {
    if (pxOff > length - 6) continue;
    const rx = startX + pxOff;
    px(ctx, rx - 1, y + deckH - 2, 7, 12, '#2e1a12');
    px(ctx, rx, y + deckH - 1, 5, 10, '#6e4023');
    px(ctx, rx, y + deckH - 1, 2, 9, '#9c6239');
    // Subtle surf ring around piling base
    px(ctx, rx - 2, y + deckH + 7, 9, 1, pal.oceanFoam);
  }

  // Dark espresso under-deck shadow / stringer beam
  px(ctx, startX, y + deckH - 2, length, 5, '#2e1a12');
  px(ctx, startX, y + deckH - 1, length - 1, 3, '#5e361d');

  // Weathered horizontal pier deck frame & individual pixel planks
  px(ctx, startX, y - 2, length, deckH + 1, '#2e1a12');
  for (let i = 0; i < length - 3; i += 6) {
    const pw = Math.min(5, length - 2 - i);
    const col = i % 12 === 0 ? '#a96e3f' : '#965e34';
    px(ctx, startX + i + 1, y, pw, deckH - 3, col);
    // Warm golden sunlit plank highlight edge
    px(ctx, startX + i + 1, y, pw, 2, '#cf9458');
    // Dark seam shadow between planks
    px(ctx, startX + i + 1, y + deckH - 5, pw, 2, '#6e4023');
    // Iron nail dots
    px(ctx, startX + i + 2, y + 3, 1, 1, '#3b2016');
    px(ctx, startX + i + 2, y + deckH - 6, 1, 1, '#3b2016');
  }

  // Rear mooring bollards (short posts along top edge)
  for (const pxOff of [14, 34, 54]) {
    if (pxOff > length - 6) continue;
    const rx = startX + pxOff;
    px(ctx, rx - 1, y - 8, 7, 9, '#2e1a12');
    px(ctx, rx, y - 7, 5, 7, '#8f5830');
    px(ctx, rx, y - 7, 2, 6, '#c48750');
    px(ctx, rx, y - 7, 5, 1, '#e0ac70');
  }

  // Cute coiled rope / folded striped beach towel draped over front plank edge
  px(ctx, startX + 22, y + 6, 11, 12, '#2e1a12');
  px(ctx, startX + 23, y + 7, 9, 10, '#f3ebd8');
  px(ctx, startX + 25, y + 7, 2, 10, '#4f9bb8');
  px(ctx, startX + 29, y + 7, 2, 10, '#4f9bb8');
}

function drawBeachUmbrellaAndTowel(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Striped beach towel resting on warm sand
  px(ctx, x - 20, y + 4, 24, 15, 'rgba(65,40,20,0.22)');
  px(ctx, x - 21, y + 2, 24, 15, '#3b2016');
  for (let i = 0; i < 6; i++) {
    px(ctx, x - 20 + i * 4, y + 3, 4, 13, i % 2 === 0 ? '#f6ecd2' : '#58a8c4');
  }
  px(ctx, x - 20, y + 3, 22, 2, '#f9e3b2');
  // Pole shadow & wooden pole
  px(ctx, x - 1, y + 3, 14, 3, 'rgba(54,32,16,0.26)');
  px(ctx, x - 1, y - 16, 3, 20, '#3b2016');
  px(ctx, x, y - 15, 1, 18, '#c2834b');
  // Cozy coral-and-cream striped umbrella canopy
  px(ctx, x - 15, y - 19, 31, 9, '#3b2016');
  px(ctx, x - 12, y - 24, 25, 6, '#3b2016');
  px(ctx, x - 7, y - 27, 15, 4, '#3b2016');
  const stripes = [-14, -9, -4, 1, 6, 11];
  stripes.forEach((dx, idx) => {
    const col = idx % 2 === 0 ? '#e36452' : '#fff3db';
    const hi = idx % 2 === 0 ? '#f28b78' : '#ffffff';
    px(ctx, x + dx, y - 18, 4, 7, col);
    if (dx >= -11 && dx <= 7) px(ctx, x + dx, y - 23, 4, 5, col);
    if (dx >= -6 && dx <= 4) px(ctx, x + dx, y - 26, 4, 3, hi);
  });
  // Finial knob
  px(ctx, x - 1, y - 29, 3, 3, '#3b2016');
  px(ctx, x, y - 28, 1, 1, '#ffd473');
}

function drawBeachLanternPost(ctx: CanvasRenderingContext2D, x: number, y: number, phase: SkyPhase, t: number) {
  const glow = phase === 'night' || phase === 'sunset' || phase === 'dawn';
  px(ctx, x - 2, y + 1, 9, 3, 'rgba(54,32,16,0.28)');
  px(ctx, x - 1, y - 18, 4, 20, '#3b2016');
  px(ctx, x, y - 17, 2, 18, '#915830');
  // Crossarm
  px(ctx, x + 2, y - 18, 7, 3, '#3b2016');
  px(ctx, x + 2, y - 17, 6, 1, '#b57442');
  // Lantern housing
  px(ctx, x + 5, y - 15, 7, 9, '#3b2016');
  const flicker = glow ? (0.85 + Math.sin(t * 9) * 0.12) : 1;
  px(ctx, x + 6, y - 13, 5, 5, glow ? '#ffda6b' : '#b8c4cc');
  if (glow) {
    px(ctx, x + 7, y - 12, 3, 3, '#fff7cc');
    ctx.save();
    ctx.globalAlpha = 0.24 * flicker;
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath();
    ctx.arc(x + 8.5, y - 10.5, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.12 * flicker;
    ctx.beginPath();
    ctx.arc(x + 8.5, y - 10.5, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawTidepoolAndRocks(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  // Tiny sparkling tidepool
  px(ctx, x - 12, y - 2, 24, 10, '#5a4438');
  px(ctx, x - 10, y - 1, 20, 8, '#388ea4');
  px(ctx, x - 8, y, 16, 5, '#64cad2');
  if (Math.sin(t * 3 + x) > 0.2) px(ctx, x - 4, y + 1, 2, 1, '#f4ffff');
  if (Math.cos(t * 2.4 + y) > 0.3) px(ctx, x + 3, y + 3, 2, 1, '#f4ffff');
  // Mossy rocks framing it
  drawPixelRock(ctx, x - 11, y - 3, 8, 6, true);
  drawPixelRock(ctx, x + 9, y + 4, 7, 5, false);
}

function drawPixelRock(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, moss: boolean) {
  px(ctx, x - rx + 1, y + ry - 2, rx * 2, 3, 'rgba(54,32,16,0.28)');
  px(ctx, x - rx, y - ry + 1, rx * 2, ry * 2 - 2, '#3b2e2a');
  px(ctx, x - rx + 1, y - ry, rx * 2 - 2, ry * 2, '#3b2e2a');
  px(ctx, x - rx + 1, y - ry + 1, rx * 2 - 2, ry * 2 - 2, '#736c66');
  px(ctx, x - rx + 2, y - ry + 1, rx * 2 - 5, ry, '#9e958b');
  px(ctx, x - rx + 2, y - ry + 2, Math.max(2, rx - 2), 2, '#c6bdb2');
  if (moss) {
    px(ctx, x - rx + 2, y - ry + 1, Math.max(3, rx), 3, '#58822b');
    px(ctx, x - rx + 3, y - ry + 1, Math.max(2, rx - 2), 1, '#84b542');
  }
}

function drawPixelShell(ctx: CanvasRenderingContext2D, x: number, y: number, tint: string) {
  px(ctx, x - 3, y + 2, 7, 2, 'rgba(54,32,16,0.22)');
  px(ctx, x - 4, y - 2, 8, 5, '#4c3226');
  px(ctx, x - 3, y - 3, 6, 6, '#4c3226');
  px(ctx, x - 3, y - 1, 6, 3, tint);
  px(ctx, x - 2, y - 2, 4, 4, tint);
  px(ctx, x - 1, y - 2, 1, 3, '#c89b84');
  px(ctx, x + 1, y - 2, 1, 3, '#c89b84');
}

function drawPixelStarfish(ctx: CanvasRenderingContext2D, x: number, y: number) {
  px(ctx, x - 1, y - 4, 3, 9, '#4c2620');
  px(ctx, x - 4, y - 1, 9, 3, '#4c2620');
  px(ctx, x - 3, y - 3, 7, 7, '#4c2620');
  px(ctx, x, y - 3, 1, 7, '#ea7d64');
  px(ctx, x - 3, y, 7, 1, '#ea7d64');
  px(ctx, x - 2, y - 2, 5, 5, '#ea7d64');
  px(ctx, x, y, 1, 1, '#ffcab8');
}

function drawPixelDriftwood(ctx: CanvasRenderingContext2D, x: number, y: number) {
  px(ctx, x - 1, y + 3, 22, 3, 'rgba(54,32,16,0.22)');
  px(ctx, x, y, 20, 5, '#3b2016');
  px(ctx, x + 1, y + 1, 18, 3, '#8f5a36');
  px(ctx, x + 2, y + 1, 14, 1, '#b57b4e');
  px(ctx, x + 4, y + 2, 2, 1, '#5e3820');
  px(ctx, x + 12, y + 2, 3, 1, '#5e3820');
}

function drawSeaOats(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number) {
  const sway = Math.round(Math.sin(t * 2.1 + seed));
  const blades = [[-4, -7], [-1, -9], [2, -8], [5, -5]];
  for (const [bx, by] of blades) {
    px(ctx, x + bx * 0.5, y + by * 0.5, 2, Math.abs(by * 0.5), '#324d18');
    px(ctx, x + bx + sway, y + by, 2, Math.abs(by * 0.55), '#6fa130');
    px(ctx, x + bx + sway, y + by, 1, 2, '#9bd050');
  }
}

function drawPixelSailboat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  movingRight: boolean,
  t: number,
  pal: BeachPalette,
  phase: SkyPhase,
) {
  const bobY = Math.round(Math.sin(t * 2.0) * 1.6);
  const dir = movingRight ? 1 : -1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y + bobY));
  // Concentric wake pixels
  const wp = (Math.floor(t * 2) % 3);
  px(ctx, -16 - wp * 2, 6, 32 + wp * 4, 2, pal.oceanFoam);
  ctx.scale(dir, 1);
  // Mast
  px(ctx, -1, -24, 3, 25, '#3b1d0f');
  px(ctx, 0, -23, 1, 23, '#8f5228');
  // Main sail
  px(ctx, 1, -22, 12, 18, '#3b2419');
  px(ctx, 1, -21, 3, 16, '#fffdf4');
  px(ctx, 4, -17, 3, 12, '#fff9e6');
  px(ctx, 7, -13, 3, 8, '#f4e5c8');
  px(ctx, 10, -9, 2, 4, '#ebd4b0');
  // Terracotta stripe
  px(ctx, 2, -11, 8, 3, '#d4714a');
  // Jib sail
  px(ctx, -10, -7, 9, 4, '#3b2419');
  px(ctx, -6, -15, 5, 11, '#3b2419');
  px(ctx, -5, -13, 4, 9, '#f4e5c8');
  px(ctx, -8, -7, 7, 3, '#f4e5c8');
  // Fluttering pennant
  const flap = Math.sin(t * 7) > 0 ? -24 : -23;
  px(ctx, -6, flap, 6, 2, '#d94d3b');
  // Hull
  px(ctx, -14, 0, 29, 7, '#33170b');
  px(ctx, -12, 2, 25, 5, '#33170b');
  px(ctx, -13, 1, 27, 4, '#9e5026');
  px(ctx, -12, 1, 25, 1, '#de9758');
  px(ctx, -10, 4, 20, 2, '#6c3418');
  if (phase === 'night' || phase === 'sunset') {
    px(ctx, -3, 1, 3, 2, pal.lanternGlow);
  }
  ctx.restore();
}

function drawPixelGull(ctx: CanvasRenderingContext2D, x: number, y: number, wingPhase: number, pal: BeachPalette) {
  const up = Math.sin(wingPhase) > 0 ? -2 : 2;
  const rx = Math.round(x);
  const ry = Math.round(y);
  // Dark outline wings
  px(ctx, rx - 5, ry + up - 1, 4, 3, pal.birdOutline);
  px(ctx, rx + 2, ry + up - 1, 4, 3, pal.birdOutline);
  px(ctx, rx - 2, ry - 1, 5, 3, pal.birdOutline);
  // White feathered interior
  px(ctx, rx - 4, ry + up, 3, 1, pal.birdFill);
  px(ctx, rx + 2, ry + up, 3, 1, pal.birdFill);
  px(ctx, rx - 1, ry, 3, 1, pal.birdFill);
}

export function renderExteriorBeach(
  ctx: CanvasRenderingContext2D,
  t: number,
  phHour: number,
  isDaytime: boolean,
): void {
  ctx.imageSmoothingEnabled = false;
  const { phase, progress } = resolveExteriorPhase(phHour, isDaytime);
  const pal = PALETTES[phase];

  // 1. Smooth matte Stardew sky gradient (zero harsh vertical stripe banding!)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  pal.skyBands.forEach((col, i) => {
    skyGrad.addColorStop(i / Math.max(1, pal.skyBands.length - 1), col);
  });
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, BW, HORIZON_Y + 1);

  // 2. Twinkling Pixel Stars (aligned visibly above the bathroom horizon)
  if (pal.starsAlpha > 0) {
    for (const s of STARS) {
      const tw = 0.4 + 0.6 * Math.sin(t * 2.4 + s.phase);
      ctx.globalAlpha = pal.starsAlpha * tw;
      px(ctx, s.x, s.y, s.big ? 2 : 1, s.big ? 2 : 1, '#fff8dc');
    }
    ctx.globalAlpha = 1;
  }

  // 3. Smooth round Sun / Crescent Moon clearly visible right of the bathroom
  const arcX = WALL_EDGE_X + 26 + progress * (BW - WALL_EDGE_X - 54);
  const arcHeight = Math.sin(progress * Math.PI);
  const bodyX = Math.round(Math.max(WALL_EDGE_X + 22, Math.min(BW - 26, arcX)));
  const bodyY = Math.round(HORIZON_Y - 24 - arcHeight * (HORIZON_Y - 46));

  // Subtle matte atmospheric halo
  ctx.fillStyle = pal.sunGlow;
  ctx.beginPath();
  ctx.arc(bodyX, bodyY, 20 + Math.sin(t * 1.4) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = pal.sunRim;
  ctx.beginPath();
  ctx.arc(bodyX, bodyY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (phase === 'night') {
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.skyBands[2];
    ctx.beginPath();
    ctx.arc(bodyX + 4, bodyY - 2, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = pal.sunRim;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Drifting Pixel Clouds
  const cloudDrift = (cx: number, cy: number, w: number, speed: number) => {
    const x = ((cx + t * speed) % (BW + 64)) - 32;
    drawPixelCloud(ctx, x, cy, w, pal);
  };
  cloudDrift(88, 24, 34, 2.4);
  cloudDrift(152, 42, 28, 1.8);
  cloudDrift(208, 20, 32, 2.1);

  // 5. Layered Pixel Coastal Headland / Distant Islands
  for (let x = WALL_EDGE_X - 8; x < BW; x += 2) {
    const hFar = Math.round(
      Math.max(2, 9 + Math.sin(x * 0.06) * 5 + Math.cos(x * 0.14) * 3),
    );
    px(ctx, x, HORIZON_Y - hFar, 2, hFar, pal.mountainFar);
  }
  for (let x = WALL_EDGE_X - 12; x < WALL_EDGE_X + 74; x += 2) {
    const p = (x - (WALL_EDGE_X - 12)) / 86;
    const hNear = Math.round(Math.sin(p * Math.PI) * 9);
    px(ctx, x, HORIZON_Y - hNear, 2, hNear, pal.mountainNear);
  }

  // 6. Warm Pixel Sand Cove + Dithered Texture
  px(ctx, 0, HORIZON_Y, BW, 26, pal.sandShade);
  px(ctx, 0, HORIZON_Y + 26, BW, 120, pal.sandMid);
  px(ctx, 0, HORIZON_Y + 146, BW, BH - HORIZON_Y - 146, pal.sandLit);
  for (let i = 0; i < 90; i++) {
    const sx = 34 + ((i * 41) % 104);
    const sy = HORIZON_Y + 12 + ((i * 23) % (BH - HORIZON_Y - 22));
    px(ctx, sx, sy, i % 3 === 0 ? 2 : 1, 1, i % 4 === 0 ? pal.sandLit : pal.sandSpeck);
  }

  // 7. Crisp Pixel Ocean Cove + Animated Foam Crest
  for (let y = HORIZON_Y; y < BH; y += 2) {
    const sx = shorelineBufferX(y, t);
    const p = (y - HORIZON_Y) / (BH - HORIZON_Y);
    // Wet sand edge
    px(ctx, sx - 8, y, 8, 2, pal.sandWet);
    // Shallow turquoise ribbon
    const shallowW = 20 + Math.round(Math.sin(y * 0.06 + t * 1.4) * 3);
    px(ctx, sx, y, shallowW, 2, pal.oceanShallow);
    // Mid ocean & deep water bands
    const midCol = p < 0.32 ? pal.oceanHorizon : p < 0.65 ? pal.oceanMid : pal.oceanDeep;
    px(ctx, sx + shallowW, y, BW - (sx + shallowW), 2, midCol);
    // Primary frothy pixel surf crest
    const foamW = (Math.floor(y / 2 + t * 3) % 3 === 0) ? 4 : 3;
    px(ctx, sx - 1, y, foamW, 2, pal.oceanFoam);
    // Secondary trailing wave ripple
    const rX = sx + 16 + Math.round(Math.sin(y * 0.1 - t * 2.1) * 4);
    if (y % 6 === 0 && rX < BW - 4) {
      px(ctx, rX, y, 4, 1, pal.oceanFoam);
    }
  }

  // 8. Shimmering Horizontal Stepped Sun/Moon Reflection Column
  for (let y = HORIZON_Y + 4; y < HORIZON_Y + 148; y += 3) {
    const p = (y - HORIZON_Y) / 148;
    const width = Math.round(7 + p * 26 + Math.sin(t * 2.1 + y * 0.22) * 3);
    const drift = Math.round(Math.sin(t * 2.6 + y * 0.19) * 3.5);
    const rx = Math.max(shorelineBufferX(y, t) + 6, bodyX - Math.floor(width / 2) + drift);
    if (rx + width < BW) {
      ctx.globalAlpha = (1 - p * 0.85) * (0.55 + 0.35 * Math.sin(t * 3.4 + y * 0.28));
      px(ctx, rx, y, width, 2, p < 0.35 ? pal.sunCore : pal.waterReflect);
      // Sparkling side glints
      if (y % 9 === 0 && rx - 6 > shorelineBufferX(y, t) + 4) {
        px(ctx, rx - 5, y, 3, 1, pal.waterReflect);
      }
      if (y % 6 === 0 && rx + width + 6 < BW) {
        px(ctx, rx + width + 3, y, 3, 1, pal.waterReflect);
      }
    }
  }
  ctx.globalAlpha = 1;

  // 9. Animated Pixel Open-Sea Swell Marks
  for (let i = 0; i < 14; i++) {
    const wy = HORIZON_Y + 18 + ((i * 27) % (BH - HORIZON_Y - 30));
    const minX = shorelineBufferX(wy, t) + 22;
    const span = Math.max(18, BW - minX - 14);
    const drift = (i * 31 + t * (6 + (i % 3) * 2)) % span;
    const wx = Math.round(minX + drift);
    ctx.globalAlpha = 0.45 * Math.sin((drift / span) * Math.PI);
    px(ctx, wx - 4, wy + 1, 3, 1, pal.oceanFoam);
    px(ctx, wx - 1, wy, 3, 1, pal.oceanFoam);
    px(ctx, wx + 2, wy + 1, 3, 1, pal.oceanFoam);
  }
  ctx.globalAlpha = 1;

  // 10. Animated Wooden Sailboat
  const boatCycle = (t * 0.025) % 1;
  const bx = 186 + Math.sin(boatCycle * Math.PI * 2) * 22;
  const by = HORIZON_Y + 126 + Math.cos(boatCycle * Math.PI * 2) * 10;
  const movingRight = Math.cos(boatCycle * Math.PI * 2) >= 0;
  drawPixelSailboat(ctx, bx, by, movingRight, t, pal, phase);

  // 10b. Cozy wooden beach pier anchored firmly in shore & turquoise surf
  const pierY = HORIZON_Y + 196;
  drawWoodenPier(ctx, 104, pierY, 64, t, pal);

  // 11. Stardew Cozy Beach Props, Lush Grass Wildflower Tufts & Coastal Decorations
  drawPixelShell(ctx, 84, HORIZON_Y + 46, '#f6ebd6');
  drawPixelShell(ctx, 90, HORIZON_Y + 236, '#f4beb0');
  drawPixelStarfish(ctx, 96, HORIZON_Y + 272);
  drawPixelDriftwood(ctx, 62, HORIZON_Y + 288);

  drawTidepoolAndRocks(ctx, 88, HORIZON_Y + 108, t);
  drawPixelRock(ctx, 114, HORIZON_Y + 244, 7, 5, true);
  drawBeachUmbrellaAndTowel(ctx, 88, HORIZON_Y + 162);
  drawBeachLanternPost(ctx, 64, HORIZON_Y + 70, phase, t);
  drawBeachLanternPost(ctx, 68, HORIZON_Y + 252, phase, t);

  // Lush grassy wildflower tufts framing the house-to-sand edge
  drawGrassWildflowerEdge(ctx, 76, HORIZON_Y + 14, 18, 9, 1);
  drawGrassWildflowerEdge(ctx, 72, HORIZON_Y + 124, 14, 8, 4);
  drawGrassWildflowerEdge(ctx, 70, HORIZON_Y + 266, 17, 9, 7);
  drawGrassWildflowerEdge(ctx, 84, BH - 26, 20, 10, 11);

  // Swaying coastal sea oats & lush palm trees framing the cove
  drawSeaOats(ctx, 62, BH - 22, t, 0.3);
  drawSeaOats(ctx, 78, BH - 14, t, 1.9);
  drawSeaOats(ctx, 102, HORIZON_Y + 22, t, 2.7);
  drawPixelPalm(ctx, 94, HORIZON_Y + 20, 12, t, 0.5);
  drawPixelPalm(ctx, 98, BH - 18, 14, t, 2.1);

  // 12. Soaring Pixel Seagulls
  const activeBirds = phase === 'night' ? 2 : BIRDS.length;
  for (let i = 0; i < activeBirds; i++) {
    const b = BIRDS[i];
    const span = BW + 40;
    const raw = (t * b.speed + b.baseX) % span;
    const bxPos = b.dir > 0 ? raw - 20 : BW + 20 - raw;
    const byPos = b.baseY + Math.sin(t * 1.5 + b.phase) * 4.5;
    if (bxPos < WALL_EDGE_X - 4 || bxPos > BW - 4) continue;
    drawPixelGull(ctx, bxPos, byPos, t * 5.2 + b.phase, pal);
  }

  // 13. Warm twinkling fireflies near the lanterns & sea oats at dusk/night
  if (phase === 'night' || phase === 'sunset') {
    for (let i = 0; i < 6; i++) {
      const fx = 66 + (i % 3) * 18 + Math.sin(t * 1.3 + i * 2) * 8;
      const fy = HORIZON_Y + 60 + i * 38 + Math.cos(t * 1.1 + i * 1.7) * 6;
      const fa = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.8 + i * 1.4));
      ctx.globalAlpha = fa;
      px(ctx, fx, fy, 2, 2, '#ffe878');
    }
    ctx.globalAlpha = 1;
  }
}

export class ExteriorBeachLayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private phaserTex?: Phaser.Textures.CanvasTexture;
  private image?: Phaser.GameObjects.Image;
  private lastDrawAt = -1000;

  constructor(private scene: Phaser.Scene) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = BW;
    this.canvas.height = BH;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to create exterior beach canvas');
    this.ctx = ctx;
  }

  public mount() {
    const key = 'exterior_beach_anim';
    if (!this.scene.textures.exists(key)) {
      this.phaserTex = this.scene.textures.createCanvas(key, BW, BH) ?? undefined;
    } else {
      this.phaserTex = this.scene.textures.get(key) as Phaser.Textures.CanvasTexture;
    }
    this.image?.destroy();
    this.image = this.scene.add
      .image(EXTERIOR_X, EXTERIOR_Y, key)
      .setOrigin(0)
      .setDisplaySize(EXTERIOR_W, EXTERIOR_H)
      .setDepth(0.4);
    this.update(this.scene.time.now, true, true);
  }

  public update(nowMs: number, isDaytime: boolean, force = false) {
    if (!this.phaserTex) return;
    if (!force && nowMs - this.lastDrawAt < 60) return;
    this.lastDrawAt = nowMs;
    const d = new Date();
    const phHour = (d.getUTCHours() + 8 + d.getUTCMinutes() / 60) % 24;
    this.ctx.clearRect(0, 0, BW, BH);
    renderExteriorBeach(this.ctx, nowMs / 1000, phHour, isDaytime);
    const dst = this.phaserTex.getContext();
    dst.imageSmoothingEnabled = false;
    dst.clearRect(0, 0, BW, BH);
    dst.drawImage(this.canvas, 0, 0);
    this.phaserTex.refresh();
  }

  public destroy() {
    this.image?.destroy();
    this.image = undefined;
  }
}
