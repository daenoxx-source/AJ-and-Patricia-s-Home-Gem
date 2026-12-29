import type { SkyPhase } from '../utils/worldClocks';

export const EXTERIOR_X = 944;
export const EXTERIOR_Y = -136;
export const EXTERIOR_W = 504;
export const EXTERIOR_H = 936;

// High-resolution native canvas matching world coordinates (smooth painterly game art)
const BW = EXTERIOR_W; // 504
const BH = EXTERIOR_H; // 936
const HORIZON_Y = 152; // Aligns cleanly with top wood wall / ocean horizon in public/house.png

interface BeachPalette {
  skyStops: [number, string][];
  sunGlowOuter: string;
  sunGlowInner: string;
  sunCore: string;
  sunRim: string;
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
  waterReflect: string;
  sandLit: string;
  sandMid: string;
  sandShade: string;
  sandWet: string;
  birdFill: string;
  birdOutline: string;
  lanternGlow: string;
  starsAlpha: number;
}

const PALETTES: Record<SkyPhase, BeachPalette> = {
  dawn: {
    skyStops: [
      [0, '#4f4d78'],
      [0.32, '#8b6e94'],
      [0.64, '#d98f88'],
      [0.86, '#f6b884'],
      [1, '#fde3a8'],
    ],
    sunGlowOuter: 'rgba(255, 212, 142, 0.28)',
    sunGlowInner: 'rgba(255, 240, 192, 0.56)',
    sunCore: '#fff9de',
    sunRim: '#ffe09b',
    cloudShadow: '#c78c96',
    cloudMid: '#f3ba98',
    cloudTop: '#ffebd0',
    mountainFar: 'rgba(132, 102, 138, 0.65)',
    mountainNear: 'rgba(104, 82, 114, 0.72)',
    oceanHorizon: '#4e8fa8',
    oceanMid: '#377792',
    oceanDeep: '#255a74',
    oceanShallow: '#79c2cb',
    oceanFoam: '#f1fcfc',
    waterReflect: '#ffe4a2',
    sandLit: '#edd09c',
    sandMid: '#dfb57d',
    sandShade: '#c99b68',
    sandWet: 'rgba(134, 92, 58, 0.44)',
    birdFill: '#fff4e6',
    birdOutline: '#6b4d42',
    lanternGlow: '#ffd466',
    starsAlpha: 0.35,
  },
  day: {
    skyStops: [
      [0, '#2a78c9'],
      [0.34, '#4e9fe0'],
      [0.68, '#7cc4ee'],
      [1, '#d8f1fa'],
    ],
    sunGlowOuter: 'rgba(255, 250, 200, 0.26)',
    sunGlowInner: 'rgba(255, 252, 224, 0.56)',
    sunCore: '#fffef2',
    sunRim: '#fff2a4',
    cloudShadow: '#b4d6ea',
    cloudMid: '#e8f6fc',
    cloudTop: '#ffffff',
    mountainFar: 'rgba(108, 155, 180, 0.55)',
    mountainNear: 'rgba(88, 132, 156, 0.65)',
    oceanHorizon: '#38a4bd',
    oceanMid: '#2487a6',
    oceanDeep: '#186687',
    oceanShallow: '#68cfd8',
    oceanFoam: '#f6ffff',
    waterReflect: '#fff8cc',
    sandLit: '#f9e3b2',
    sandMid: '#ecd096',
    sandShade: '#d8b779',
    sandWet: 'rgba(155, 118, 72, 0.40)',
    birdFill: '#ffffff',
    birdOutline: '#455966',
    lanternGlow: '#ffe294',
    starsAlpha: 0,
  },
  sunset: {
    skyStops: [
      [0, '#5a4e7c'],
      [0.28, '#9b6a88'],
      [0.58, '#d9887e'],
      [0.84, '#f4ae6f'],
      [1, '#fde19a'],
    ],
    sunGlowOuter: 'rgba(255, 206, 118, 0.32)',
    sunGlowInner: 'rgba(255, 238, 170, 0.60)',
    sunCore: '#fffbd8',
    sunRim: '#ffe084',
    cloudShadow: '#cf7d7b',
    cloudMid: '#f7ad7b',
    cloudTop: '#ffe5ad',
    mountainFar: 'rgba(148, 104, 128, 0.65)',
    mountainNear: 'rgba(116, 82, 104, 0.72)',
    oceanHorizon: '#4786a0',
    oceanMid: '#316f8a',
    oceanDeep: '#20526d',
    oceanShallow: '#71b9c2',
    oceanFoam: '#eefaf9',
    waterReflect: '#ffdc82',
    sandLit: '#f2ca8f',
    sandMid: '#e2b278',
    sandShade: '#c9955e',
    sandWet: 'rgba(136, 90, 52, 0.44)',
    birdFill: '#fff2e2',
    birdOutline: '#5d4239',
    lanternGlow: '#ffd460',
    starsAlpha: 0.28,
  },
  night: {
    skyStops: [
      [0, '#090e1c'],
      [0.36, '#0f1830'],
      [0.7, '#19294d'],
      [1, '#2d4676'],
    ],
    sunGlowOuter: 'rgba(182, 208, 255, 0.20)',
    sunGlowInner: 'rgba(222, 236, 255, 0.42)',
    sunCore: '#f6f9ff',
    sunRim: '#d7e6ff',
    cloudShadow: '#202d56',
    cloudMid: '#304072',
    cloudTop: '#475a94',
    mountainFar: 'rgba(32, 42, 78, 0.72)',
    mountainNear: 'rgba(22, 30, 58, 0.80)',
    oceanHorizon: '#163554',
    oceanMid: '#102944',
    oceanDeep: '#0a1c31',
    oceanShallow: '#295070',
    oceanFoam: '#9ec4da',
    waterReflect: '#d0e2ff',
    sandLit: '#a8927b',
    sandMid: '#8d7968',
    sandShade: '#746255',
    sandWet: 'rgba(54, 43, 36, 0.52)',
    birdFill: '#c8daee',
    birdOutline: '#2a384c',
    lanternGlow: '#ffcf5c',
    starsAlpha: 1,
  },
};

const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: 18 + ((i * 149 + 37) % (BW - 36)),
  y: 12 + ((i * 67 + 19) % Math.max(24, HORIZON_Y - 26)),
  phase: i * 1.15,
  size: i % 5 === 0 ? 2.2 : 1.4,
}));

const BIRDS = [
  { baseX: 112, baseY: 64, speed: 22, phase: 0.2, dir: 1, scale: 1.05 },
  { baseX: 256, baseY: 94, speed: 17, phase: 1.8, dir: 1, scale: 0.85 },
  { baseX: 344, baseY: 50, speed: 25, phase: 3.1, dir: -1, scale: 0.95 },
  { baseX: 180, baseY: 228, speed: 19, phase: 4.5, dir: -1, scale: 0.9 },
  { baseX: 310, baseY: 304, speed: 16, phase: 2.6, dir: 1, scale: 0.8 },
];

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

/** Smooth curved cove shoreline X inside [0..BW] for vertical canvas Y (`HORIZON_Y..BH`). */
export function shorelineBufferX(y: number, t: number): number {
  const p = Math.max(0, Math.min(1, (y - HORIZON_Y) / (BH - HORIZON_Y)));
  // Gentle multi-harmonic cove geometry matching public/house.png's curved shore
  const coveBase =
    194 +
    Math.sin(p * Math.PI * 1.45) * 44 +
    Math.sin(p * Math.PI * 3.1 + 0.6) * 14 +
    (p > 0.7 ? (p - 0.7) * 130 : 0);
  const tideSurge =
    Math.sin(t * 1.25 - p * 4.2) * 8.5 +
    Math.cos(t * 0.75 + p * 6.5) * 3.5;
  return coveBase + tideSurge;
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
        ? 774 // top-right frame above bathroom outer wall
        : y < 272
          ? 774 // bathroom outer east wall
          : y < 516
            ? 753 // wooden deck right balustrade & steps
            : 684; // bottom border under deck

    for (let x = maxHouseX + 1; x < w; x++) {
      d[(y * w + x) * 4 + 3] = 0;
    }

    // Feather out stray painted beige sand / ocean / sunset halo hugging the cut edge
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

function drawSmoothCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pal: BeachPalette,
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

  puff(0, 6, 40, 10, pal.cloudShadow);
  puff(-20, 5, 22, 9, pal.cloudShadow);
  puff(22, 5, 24, 9, pal.cloudShadow);

  puff(-18, 0, 22, 12, pal.cloudMid);
  puff(18, 1, 24, 12, pal.cloudMid);
  puff(0, -4, 28, 14, pal.cloudMid);

  puff(-14, -4, 14, 7, pal.cloudTop);
  puff(15, -3, 15, 7, pal.cloudTop);
  puff(0, -9, 18, 9, pal.cloudTop);
  ctx.restore();
}

function drawMossyRockCluster(
  ctx: CanvasRenderingContext2D,
  rocks: { x: number; y: number; rx: number; ry: number; rot?: number; moss?: boolean }[],
) {
  for (const r of rocks) {
    ctx.save();
    ctx.translate(r.x, r.y);
    if (r.rot) ctx.rotate(r.rot);

    // Warm shadow on sand
    ctx.fillStyle = 'rgba(54, 34, 20, 0.28)';
    ctx.beginPath();
    ctx.ellipse(2, r.ry * 0.45, r.rx * 1.08, r.ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone silhouette
    ctx.fillStyle = '#3b3330';
    ctx.beginPath();
    ctx.ellipse(0, 0, r.rx + 1.5, r.ry + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, -r.ry, 0, r.ry);
    grad.addColorStop(0, '#9e948a');
    grad.addColorStop(0.55, '#736c66');
    grad.addColorStop(1, '#524c48');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top highlight facet
    ctx.fillStyle = 'rgba(236, 226, 210, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-r.rx * 0.22, -r.ry * 0.32, r.rx * 0.5, r.ry * 0.36, -0.2, 0, Math.PI * 2);
    ctx.fill();

    if (r.moss) {
      ctx.fillStyle = '#5e7e38';
      ctx.beginPath();
      ctx.ellipse(-r.rx * 0.15, -r.ry * 0.45, r.rx * 0.52, r.ry * 0.32, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7ea349';
      ctx.beginPath();
      ctx.ellipse(-r.rx * 0.2, -r.ry * 0.52, r.rx * 0.32, r.ry * 0.18, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawScallopShell(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, tint: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(65, 42, 24, 0.22)';
  ctx.beginPath();
  ctx.ellipse(1, 3, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4c3226';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, Math.PI, 0);
  ctx.lineTo(2.5, 4.5);
  ctx.lineTo(-2.5, 4.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, Math.PI, 0);
  ctx.lineTo(2, 3.8);
  ctx.lineTo(-2, 3.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(130, 80, 66, 0.45)';
  ctx.lineWidth = 0.8;
  for (const dx of [-3, 0, 3]) {
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(dx, -4.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStarfish(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.28);
  ctx.fillStyle = '#5c2c24';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r + 1.2 : r * 0.46 + 0.8;
    const ang = (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e7816a';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const ang = (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGrassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number) {
  const sway = Math.sin(t * 1.9 + seed) * 2.5;
  ctx.save();
  ctx.translate(x, y);
  const blades = [
    [-4, -13, -8 + sway * 0.7],
    [-1, -16, -2 + sway],
    [2, -14, 4 + sway * 0.9],
    [5, -10, 9 + sway * 0.6],
  ];
  ctx.lineCap = 'round';
  for (const [bx, by, tipX] of blades) {
    ctx.strokeStyle = '#324d18';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(bx * 0.5, by * 0.55, tipX, by);
    ctx.stroke();

    ctx.strokeStyle = '#739b32';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(bx * 0.5, by * 0.55, tipX, by);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSailboat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  movingRight: boolean,
  t: number,
  pal: BeachPalette,
  phase: SkyPhase,
) {
  const bobY = Math.sin(t * 1.85) * 3.2;
  const roll = Math.sin(t * 1.35) * 0.038;
  const dir = movingRight ? 1 : -1;

  ctx.save();
  ctx.translate(x, y + bobY);

  // Expanding concentric gentle water ripples & wake behind stern
  for (let i = 0; i < 2; i++) {
    const rp = ((t * 0.45 + i * 0.5) % 1);
    ctx.strokeStyle = pal.oceanFoam;
    ctx.globalAlpha = (1 - rp) * 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 26 + rp * 18, 6 + rp * 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = pal.oceanFoam;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-dir * 24, 10);
  ctx.quadraticCurveTo(-dir * 42, 7, -dir * 60, 2);
  ctx.moveTo(-dir * 24, 12);
  ctx.quadraticCurveTo(-dir * 42, 16, -dir * 58, 22);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Waterline hull reflection / drop shadow
  ctx.fillStyle = pal.oceanDeep;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(0, 12, 27, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.rotate(roll);
  ctx.scale(dir, 1);

  // Rigging lines (forestay & backstay)
  ctx.strokeStyle = 'rgba(42, 24, 14, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1, -46);
  ctx.lineTo(25, 2);
  ctx.moveTo(-1, -46);
  ctx.lineTo(-22, 1);
  ctx.stroke();

  // Wooden mast & boom
  ctx.strokeStyle = '#3b1d0f';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, 5);
  ctx.lineTo(-1, -48);
  ctx.stroke();
  ctx.strokeStyle = '#8b4e29';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-1, 5);
  ctx.lineTo(-1, -48);
  ctx.stroke();

  // Rear cream jib / foresail
  const breeze = Math.sin(t * 2.2) * 2.2;
  ctx.fillStyle = '#3b2419';
  ctx.beginPath();
  ctx.moveTo(-3, -42);
  ctx.quadraticCurveTo(-18 - breeze * 0.6, -20, -21, -3);
  ctx.lineTo(-3, -5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f3e4c7';
  ctx.beginPath();
  ctx.moveTo(-3.5, -40);
  ctx.quadraticCurveTo(-16.5 - breeze * 0.6, -20, -19.5, -4);
  ctx.lineTo(-3.5, -5.5);
  ctx.closePath();
  ctx.fill();

  // Main billowing triangular sail with warm terracotta trim (matches public/house.png)
  ctx.fillStyle = '#3b2419';
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.quadraticCurveTo(24 + breeze, -22, 23, -1);
  ctx.quadraticCurveTo(10, -3, 0, -2);
  ctx.closePath();
  ctx.fill();

  const sailGrad = ctx.createLinearGradient(0, -42, 20, -2);
  sailGrad.addColorStop(0, '#fffdf5');
  sailGrad.addColorStop(0.75, '#f6ebd2');
  sailGrad.addColorStop(1, '#e4cea6');
  ctx.fillStyle = sailGrad;
  ctx.beginPath();
  ctx.moveTo(1.5, -42.5);
  ctx.quadraticCurveTo(21.5 + breeze, -22, 21, -2.5);
  ctx.quadraticCurveTo(10, -4, 1.5, -3.5);
  ctx.closePath();
  ctx.fill();

  // Terracotta accent stripe on sail matching house.png boat
  ctx.fillStyle = '#d4714a';
  ctx.beginPath();
  ctx.moveTo(1.5, -23);
  ctx.quadraticCurveTo(12 + breeze * 0.6, -21, 14.5, -18);
  ctx.lineTo(16.2, -13);
  ctx.quadraticCurveTo(10, -16, 1.5, -17);
  ctx.closePath();
  ctx.fill();

  // Fluttering crimson pennant ribbon at masthead
  const flap = Math.sin(t * 7.5) * 2.5;
  ctx.fillStyle = '#d94d3b';
  ctx.beginPath();
  ctx.moveTo(-1, -48);
  ctx.quadraticCurveTo(-7, -50 + flap, -13, -47 - flap * 0.7);
  ctx.quadraticCurveTo(-8, -44, -1, -45);
  ctx.closePath();
  ctx.fill();

  // Wooden boat hull (sheer curve + mahogany plank tone)
  ctx.fillStyle = '#33170b';
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.quadraticCurveTo(0, 4, 28, -2);
  ctx.quadraticCurveTo(25, 11, 14, 12.5);
  ctx.lineTo(-17, 12.5);
  ctx.quadraticCurveTo(-24, 9, -26, 0);
  ctx.closePath();
  ctx.fill();

  const hullGrad = ctx.createLinearGradient(0, -1, 0, 12);
  hullGrad.addColorStop(0, '#c2703d');
  hullGrad.addColorStop(0.45, '#964c24');
  hullGrad.addColorStop(1, '#5e2c14');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-24, 1);
  ctx.quadraticCurveTo(0, 4.5, 25.5, -0.5);
  ctx.quadraticCurveTo(22.5, 9.5, 13, 11);
  ctx.lineTo(-16, 11);
  ctx.quadraticCurveTo(-22, 8, -24, 1);
  ctx.closePath();
  ctx.fill();

  // Plank highlight rim along gunwale
  ctx.strokeStyle = '#df9a5b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-23, 1.5);
  ctx.quadraticCurveTo(0, 5, 24.5, 0);
  ctx.stroke();

  // Small deck cabin & twilight porthole lantern glow
  ctx.fillStyle = '#4f2713';
  ctx.beginPath();
  ctx.roundRect(-10, -2, 11, 4.5, 1.5);
  ctx.fill();
  if (phase === 'night' || phase === 'sunset') {
    ctx.fillStyle = pal.lanternGlow;
    ctx.beginPath();
    ctx.arc(-4.5, 0.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGull(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wingPhase: number,
  scale: number,
  pal: BeachPalette,
) {
  const lift = Math.sin(wingPhase) * 6 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dark outline stroke
  ctx.strokeStyle = pal.birdOutline;
  ctx.lineWidth = 3.2 * scale;
  ctx.beginPath();
  ctx.moveTo(-10 * scale, lift);
  ctx.quadraticCurveTo(-5 * scale, -4.5 * scale + lift * 0.3, 0, 0.5 * scale);
  ctx.quadraticCurveTo(5 * scale, -4.5 * scale + lift * 0.3, 10 * scale, lift);
  ctx.stroke();

  // Crisp feathered white wing fill
  ctx.strokeStyle = pal.birdFill;
  ctx.lineWidth = 1.8 * scale;
  ctx.beginPath();
  ctx.moveTo(-9.5 * scale, lift);
  ctx.quadraticCurveTo(-5 * scale, -4.5 * scale + lift * 0.3, 0, 0.5 * scale);
  ctx.quadraticCurveTo(5 * scale, -4.5 * scale + lift * 0.3, 9.5 * scale, lift);
  ctx.stroke();
  ctx.restore();
}

export function renderExteriorBeach(
  ctx: CanvasRenderingContext2D,
  t: number,
  phHour: number,
  isDaytime: boolean,
): void {
  const { phase, progress } = resolveExteriorPhase(phHour, isDaytime);
  const pal = PALETTES[phase];

  // 1. Atmospheric Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  for (const [stop, color] of pal.skyStops) skyGrad.addColorStop(stop, color);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, BW, HORIZON_Y);

  // 2. Soft twinkling stars during twilight & night
  if (pal.starsAlpha > 0) {
    for (const s of STARS) {
      const tw = 0.4 + 0.6 * Math.sin(t * 2.2 + s.phase);
      ctx.fillStyle = `rgba(255, 248, 224, ${(pal.starsAlpha * tw * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Connected Sun & Moon Cycle
  const arcX = 186 + progress * (BW - 230);
  const arcHeight = Math.sin(progress * Math.PI);
  const bodyX = Math.max(170, Math.min(BW - 44, arcX));
  const bodyY = HORIZON_Y - 20 - arcHeight * (HORIZON_Y - 62);
  const pulse = 1 + Math.sin(t * 1.3) * 0.05;

  const halo = ctx.createRadialGradient(bodyX, bodyY, 4, bodyX, bodyY, 64 * pulse);
  halo.addColorStop(0, pal.sunGlowInner);
  halo.addColorStop(0.5, pal.sunGlowOuter);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(bodyX, bodyY, 64 * pulse, 0, Math.PI * 2);
  ctx.fill();

  if (phase === 'night') {
    ctx.save();
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.skyStops[2]?.[1] ?? '#19294d';
    ctx.beginPath();
    ctx.arc(bodyX + 7, bodyY - 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = pal.sunRim;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Drifting Painterly Clouds
  const drawCloud = (cx: number, cy: number, s: number, speed: number) => {
    const x = ((cx + t * speed) % (BW + 120)) - 60;
    drawSmoothCloud(ctx, x, cy, s, pal);
  };
  drawCloud(180, 48, 0.85, 4.2);
  drawCloud(310, 76, 0.72, 3.1);
  drawCloud(420, 38, 0.8, 3.6);

  // 5. Misty Far Coastal Headland along right horizon
  ctx.fillStyle = pal.mountainFar;
  ctx.beginPath();
  ctx.moveTo(110, HORIZON_Y);
  ctx.quadraticCurveTo(185, HORIZON_Y - 22, 260, HORIZON_Y - 6);
  ctx.quadraticCurveTo(335, HORIZON_Y - 26, 420, HORIZON_Y - 8);
  ctx.quadraticCurveTo(465, HORIZON_Y - 16, BW, HORIZON_Y - 4);
  ctx.lineTo(BW, HORIZON_Y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.mountainNear;
  ctx.beginPath();
  ctx.moveTo(96, HORIZON_Y);
  ctx.quadraticCurveTo(155, HORIZON_Y - 14, 215, HORIZON_Y);
  ctx.closePath();
  ctx.fill();

  // 6. Smooth Sandy Cove Fill (underneath ocean layers)
  const sandGrad = ctx.createLinearGradient(0, HORIZON_Y, 340, BH);
  sandGrad.addColorStop(0, pal.sandShade);
  sandGrad.addColorStop(0.5, pal.sandMid);
  sandGrad.addColorStop(1, pal.sandLit);
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, HORIZON_Y, BW, BH - HORIZON_Y);

  // Subtle deterministic sand grain speckles
  ctx.fillStyle = 'rgba(130, 88, 46, 0.14)';
  for (let i = 0; i < 85; i++) {
    const sx = 80 + ((i * 83) % 210);
    const sy = HORIZON_Y + 24 + ((i * 47) % (BH - HORIZON_Y - 36));
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 2) + 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Rolling Smooth Ocean Cove (Wet Sand -> Trailing Surf -> Primary Foam Crest -> Deep Sea)
  const step = 12;

  // Wet sand damp zone pulsing softly along shore
  ctx.fillStyle = pal.sandWet;
  ctx.beginPath();
  ctx.moveTo(BW, HORIZON_Y);
  for (let y = HORIZON_Y; y <= BH + step; y += step) {
    const clampedY = Math.min(BH, y);
    ctx.lineTo(shorelineBufferX(clampedY, t) - 18 + Math.sin(clampedY * 0.03) * 4, clampedY);
  }
  ctx.lineTo(BW, BH);
  ctx.closePath();
  ctx.fill();

  // Main Deep-to-Shallow Ocean Body Gradient
  const waterGrad = ctx.createLinearGradient(180, HORIZON_Y, BW, BH * 0.7);
  waterGrad.addColorStop(0, pal.oceanHorizon);
  waterGrad.addColorStop(0.45, pal.oceanMid);
  waterGrad.addColorStop(1, pal.oceanDeep);
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(BW, HORIZON_Y);
  for (let y = HORIZON_Y; y <= BH + step; y += step) {
    const clampedY = Math.min(BH, y);
    ctx.lineTo(shorelineBufferX(clampedY, t), clampedY);
  }
  ctx.lineTo(BW, BH);
  ctx.closePath();
  ctx.fill();

  // Shallow translucent turquoise shelf inside shore curve
  ctx.fillStyle = pal.oceanShallow;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  for (let y = HORIZON_Y; y <= BH + step; y += step) {
    const clampedY = Math.min(BH, y);
    const sx = shorelineBufferX(clampedY, t);
    if (y === HORIZON_Y) ctx.moveTo(sx, clampedY);
    else ctx.lineTo(sx, clampedY);
  }
  for (let y = BH; y >= HORIZON_Y; y -= step) {
    ctx.lineTo(shorelineBufferX(y, t) + 46 + Math.sin(y * 0.02 + t * 0.9) * 10, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Secondary offshore wave crest ribbon
  ctx.strokeStyle = pal.oceanFoam;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = HORIZON_Y + 6; y <= BH; y += step) {
    const x = shorelineBufferX(y, t) + 34 + Math.sin(y * 0.045 - t * 1.9) * 8;
    if (y === HORIZON_Y + 6) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Primary scalloped frothy surf crest hugging the shore
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = pal.oceanFoam;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  for (let y = HORIZON_Y; y <= BH + step; y += step) {
    const clampedY = Math.min(BH, y);
    const sx = shorelineBufferX(clampedY, t) + 2;
    if (y === HORIZON_Y) ctx.moveTo(sx, clampedY);
    else ctx.lineTo(sx, clampedY);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 8. Smooth Golden / Moonlit Sun-Path Water Reflection Glints
  ctx.fillStyle = pal.waterReflect;
  for (let y = HORIZON_Y + 14; y < HORIZON_Y + 230; y += 11) {
    const p = (y - HORIZON_Y) / 230;
    const width = 10 + p * 36;
    const drift = Math.sin(t * 2.4 + y * 0.09) * 8;
    const rx = Math.max(shorelineBufferX(y, t) + 18, bodyX - width * 0.5 + drift);
    if (rx + width < BW) {
      ctx.globalAlpha = (1 - p) * (0.45 + 0.25 * Math.sin(t * 3 + y * 0.14));
      ctx.beginPath();
      ctx.ellipse(rx + width * 0.5, y, width * 0.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 9. Soft Curved Open-Ocean Caustic Swells (NOT flat horizontal lines)
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const wy = HORIZON_Y + 34 + ((i * 54) % (BH - HORIZON_Y - 64));
    const minX = shorelineBufferX(wy, t) + 42;
    const span = Math.max(40, BW - minX - 28);
    const drift = ((i * 67 + t * (10 + (i % 3) * 3)) % span);
    const wx = minX + drift;
    const phaseAlpha = Math.sin((drift / span) * Math.PI);
    ctx.strokeStyle = pal.oceanFoam;
    ctx.globalAlpha = 0.28 * phaseAlpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 12, wy + 2);
    ctx.quadraticCurveTo(wx, wy - 2.5, wx + 12, wy + 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 10. Animated Wooden Sailboat cruising & pitching smoothly on the swells
  const boatCycle = (t * 0.025) % 1;
  const bx = 370 + Math.sin(boatCycle * Math.PI * 2) * 44;
  const by = HORIZON_Y + 265 + Math.cos(boatCycle * Math.PI * 2) * 18;
  const movingRight = Math.cos(boatCycle * Math.PI * 2) >= 0;
  drawSailboat(ctx, bx, by, movingRight, t, pal, phase);

  // 11. Sand details, Mossy Coastal Boulders & Swaying Sea-Oats Tufts matching house.png
  drawScallopShell(ctx, 134, HORIZON_Y + 124, 1.05, '#f6ebd6');
  drawScallopShell(ctx, 152, HORIZON_Y + 468, 1.15, '#f4beb0');
  drawStarfish(ctx, 182, HORIZON_Y + 628, 7.5);

  // Driftwood & warm deck-edge pebbles
  ctx.fillStyle = '#4e2c1a';
  ctx.beginPath();
  ctx.roundRect(122, HORIZON_Y + 668, 36, 9, 4);
  ctx.fill();
  ctx.fillStyle = '#8b5431';
  ctx.beginPath();
  ctx.roundRect(124, HORIZON_Y + 669, 32, 6, 3);
  ctx.fill();

  drawMossyRockCluster(ctx, [
    { x: 146, y: HORIZON_Y + 236, rx: 14, ry: 9, moss: true },
    { x: 164, y: HORIZON_Y + 242, rx: 9, ry: 6 },
    { x: 244, y: HORIZON_Y + 516, rx: 12, ry: 8, moss: true },
    { x: 262, y: HORIZON_Y + 522, rx: 8, ry: 5 },
    { x: 204, y: HORIZON_Y + 694, rx: 15, ry: 10, moss: true },
  ]);

  drawGrassTuft(ctx, 118, BH - 36, t, 0.3);
  drawGrassTuft(ctx, 148, BH - 22, t, 1.9);

  // 12. Graceful Curved-Wing Seagulls soaring across sky & cove
  const activeBirds = phase === 'night' ? 2 : BIRDS.length;
  for (let i = 0; i < activeBirds; i++) {
    const b = BIRDS[i];
    const span = BW + 80;
    const raw = (t * b.speed + b.baseX) % span;
    const bxPos = b.dir > 0 ? raw - 40 : BW + 40 - raw;
    const byPos = b.baseY + Math.sin(t * 1.45 + b.phase) * 9;
    if (bxPos < 8 || bxPos > BW - 8) continue;
    drawGull(ctx, bxPos, byPos, t * 5.2 + b.phase, b.scale, pal);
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
    if (!force && nowMs - this.lastDrawAt < 33) return; // ~30 fps silky motion
    this.lastDrawAt = nowMs;
    const d = new Date();
    const phHour = (d.getUTCHours() + 8 + d.getUTCMinutes() / 60) % 24;
    this.ctx.clearRect(0, 0, BW, BH);
    renderExteriorBeach(this.ctx, nowMs / 1000, phHour, isDaytime);
    const dst = this.phaserTex.getContext();
    dst.imageSmoothingEnabled = true;
    dst.clearRect(0, 0, BW, BH);
    dst.drawImage(this.canvas, 0, 0);
    this.phaserTex.refresh();
  }

  public destroy() {
    this.image?.destroy();
    this.image = undefined;
  }
}
