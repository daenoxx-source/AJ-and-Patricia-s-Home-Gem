/**
 * Procedural Canvas 2D renderer reproducing the exact layout, palette, walls,
 * floorboards, checkerboard/sandstone tiles, staircases, wall decor, deck, and
 * coastal boulders of public/house.png (989x545) — with full transparency past
 * the right coastline so ExteriorBeachLayer renders seamlessly behind it.
 */

export const HOUSE_CANVAS_W = 989;
export const HOUSE_CANVAS_H = 545;

// Deterministic hash for subtle plank/tile/rock variation (zero flicker)
function hash2(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function r(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawWallCapRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  r(ctx, x, y, w, h, '#2c0a00');
  r(ctx, x + 2, y + 2, w - 4, h - 4, '#b46b4b');
  r(ctx, x + 2, y + 2, w - 4, Math.min(2, h - 4), '#d38864');
  r(ctx, x + 2, y + h - 4, w - 4, 2, '#6c280c');
}

function drawWoodFloor(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, warmBoost = 0) {
  const plankH = 12;
  const plankW = 34;
  const palette = warmBoost > 0
    ? ['#98592c', '#9c5c2e', '#925326', '#9a5a2c']
    : ['#935427', '#965728', '#8d5024', '#9a5a2a'];

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  for (let row = 0; row * plankH < h; row++) {
    const py = y + row * plankH;
    const offset = (row % 2) * (plankW / 2) + Math.floor(hash2(row, 11) * 6);
    for (let px = x - plankW; px < x + w + plankW; px += plankW) {
      const sx = px + offset;
      const n = hash2(Math.floor(sx / plankW), row);
      const col = palette[Math.floor(n * palette.length)];
      r(ctx, sx, py, plankW, plankH, col);
      // Subtle grain highlight along top of plank
      r(ctx, sx + 1, py + 1, plankW - 2, 1, 'rgba(244,186,120,0.14)');
      // Horizontal wood grain streak
      if (n > 0.45) {
        r(ctx, sx + 5 + Math.floor(n * 12), py + 5, 10, 1, 'rgba(92,42,14,0.22)');
      }
      if (n < 0.35) {
        r(ctx, sx + 4, py + 8, 12, 1, 'rgba(220,152,92,0.12)');
      }
      // Dark seam lines
      r(ctx, sx, py + plankH - 1, plankW, 1, '#5a2b0d');
      r(ctx, sx + plankW - 1, py, 1, plankH, '#612f10');
    }
  }
  // Soft ambient shadow right below wainscot rail
  r(ctx, x, y, w, 3, 'rgba(38,14,4,0.34)');
  r(ctx, x, y + 3, w, 2, 'rgba(38,14,4,0.15)');
  ctx.restore();
}

function drawCheckerFloor(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const tile = 10;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let row = 0; row * tile < h; row++) {
    for (let col = 0; col * tile < w; col++) {
      const light = (row + col) % 2 === 0;
      const n = hash2(col, row);
      const base = light
        ? (n > 0.5 ? '#d4916a' : '#cf8b63')
        : (n > 0.5 ? '#a45838' : '#9d5132');
      const tx = x + col * tile;
      const ty = y + row * tile;
      r(ctx, tx, ty, tile, tile, base);
      r(ctx, tx, ty, tile - 1, 1, light ? 'rgba(255,224,196,0.28)' : 'rgba(220,145,112,0.15)');
      r(ctx, tx, ty + tile - 1, tile, 1, 'rgba(62,24,14,0.28)');
      r(ctx, tx + tile - 1, ty, 1, tile, 'rgba(62,24,14,0.22)');
    }
  }
  r(ctx, x, y, w, 3, 'rgba(38,14,4,0.3)');
  ctx.restore();
}

function drawBathroomFloor(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const tile = 15;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let row = 0; row * tile < h; row++) {
    for (let col = 0; col * tile < w; col++) {
      const n = hash2(col + 31, row + 17);
      const base = n > 0.65 ? '#d4a373' : n > 0.3 ? '#cb9765' : '#c38f5e';
      const tx = x + col * tile;
      const ty = y + row * tile;
      r(ctx, tx, ty, tile, tile, base);
      r(ctx, tx + 1, ty + 1, tile - 3, 2, 'rgba(255,232,202,0.22)');
      r(ctx, tx + 2, ty + tile - 2, tile - 3, 1, 'rgba(130,82,42,0.16)');
      // Grout lines
      r(ctx, tx, ty + tile - 1, tile, 1, '#9f6d3f');
      r(ctx, tx + tile - 1, ty, 1, tile, '#a67445');
    }
  }
  r(ctx, x, y, w, 3, 'rgba(38,14,4,0.26)');
  ctx.restore();
}

function drawPanelWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string,
  seam: string,
  wainscot = '#5e290f',
) {
  r(ctx, x, y, w, h, bg);
  for (let px = x + 6; px < x + w; px += 8) {
    r(ctx, px, y, 1, h - 7, seam);
    r(ctx, px + 1, y, 1, h - 7, 'rgba(255,205,150,0.08)');
  }
  // Top shadow
  r(ctx, x, y, w, 3, 'rgba(36,12,2,0.34)');
  // Baseboard wainscot rail
  r(ctx, x, y + h - 8, w, 8, wainscot);
  r(ctx, x, y + h - 9, w, 1, '#3b1506');
  r(ctx, x, y + h - 7, w, 1, 'rgba(235,168,118,0.28)');
  // Subtle wood vertical marks on wainscot
  for (let px = x + 5; px < x + w; px += 9) {
    r(ctx, px, y + h - 6, 1, 5, 'rgba(38,14,4,0.35)');
  }
}

function drawPlasterWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topCol: string,
  botCol: string,
  wainscotH = 12,
  wainscotCol = '#8a522a',
) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h - wainscotH);
  grad.addColorStop(0, topCol);
  grad.addColorStop(1, botCol);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h - wainscotH);
  // Subtle top moulding shadow
  r(ctx, x, y, w, 2, 'rgba(54,28,12,0.26)');
  // Wood wainscot paneling along bottom of wall
  const wy = y + h - wainscotH;
  r(ctx, x, wy, w, wainscotH, wainscotCol);
  r(ctx, x, wy, w, 2, '#5c3012');
  r(ctx, x, wy + 2, w, 1, 'rgba(246,196,142,0.32)');
  for (let px = x + 5; px < x + w; px += 8) {
    r(ctx, px, wy + 3, 1, wainscotH - 4, '#6b3a19');
  }
  r(ctx, x, y + h - 1, w, 1, '#3c1b09');
}

function drawStairs(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, vertical: boolean) {
  r(ctx, x, y, w, h, '#3a1808');
  if (vertical) {
    const step = 6;
    for (let sy = y + 2; sy < y + h - 2; sy += step) {
      r(ctx, x + 2, sy, w - 4, step - 1, '#9c5f30');
      r(ctx, x + 2, sy, w - 4, 2, '#cc8d52');
      r(ctx, x + 2, sy + step - 2, w - 4, 1, '#4f240c');
    }
    r(ctx, x, y, 2, h, '#2c0a00');
    r(ctx, x + w - 2, y, 2, h, '#2c0a00');
  } else {
    const step = 6;
    for (let sx = x + 2; sx < x + w - 2; sx += step) {
      r(ctx, sx, y + 2, step - 1, h - 4, '#9c5f30');
      r(ctx, sx, y + 2, 2, h - 4, '#cc8d52');
      r(ctx, sx + step - 2, y + 2, 1, h - 4, '#4f240c');
    }
    r(ctx, x, y, w, 2, '#2c0a00');
    r(ctx, x, y + h - 2, w, 2, '#2c0a00');
  }
}

function drawStringLights(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, sag = 7, bulbs = 8) {
  ctx.save();
  ctx.strokeStyle = 'rgba(72,42,20,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const sx = x1 + (x2 - x1) * t;
    const sy = y + Math.sin(t * Math.PI) * sag;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  for (let i = 0; i < bulbs; i++) {
    const t = (i + 0.5) / bulbs;
    const bx = Math.round(x1 + (x2 - x1) * t);
    const by = Math.round(y + Math.sin(t * Math.PI) * sag);
    // Warm soft halo
    const g = ctx.createRadialGradient(bx, by + 1, 0.5, bx, by + 1, 6);
    g.addColorStop(0, 'rgba(255,244,186,0.75)');
    g.addColorStop(1, 'rgba(255,212,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - 6, by - 5, 12, 12);
    // Crisp bulb pixel
    r(ctx, bx - 1, by, 3, 3, '#fff6cc');
    r(ctx, bx, by + 1, 1, 1, '#ffffff');
  }
  ctx.restore();
}

function drawFramedArt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skyCol: string,
  hillCol: string,
  accentCol = '#f2d388',
) {
  r(ctx, x, y, w, h, '#422010');
  r(ctx, x + 1, y + 1, w - 2, h - 2, '#9a6234');
  r(ctx, x + 2, y + 2, w - 4, h - 4, skyCol);
  r(ctx, x + 2, y + Math.floor(h * 0.58), w - 4, Math.ceil(h * 0.42) - 2, hillCol);
  r(ctx, x + Math.floor(w * 0.62), y + 4, 3, 3, accentCol);
}

function drawHangingVine(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, spread = 4) {
  for (let i = 0; i < len; i += 3) {
    const ox = Math.round(Math.sin(i * 0.5 + x) * (spread * 0.45));
    const dark = i % 6 === 0;
    r(ctx, x + ox, y + i, 3, 3, dark ? '#2d5724' : '#4d7f37');
    r(ctx, x + ox + 1, y + i, 1, 1, '#84b85e');
    if (i > 2 && i % 6 === 0) {
      r(ctx, x + ox - 2, y + i + 1, 3, 2, '#3a6c2b');
    } else if (i % 6 === 3) {
      r(ctx, x + ox + 2, y + i + 1, 3, 2, '#5a8f3f');
    }
  }
}

function drawPottedPlant(ctx: CanvasRenderingContext2D, cx: number, by: number, scale = 1) {
  const pw = Math.round(9 * scale);
  const ph = Math.round(8 * scale);
  // Terracotta pot
  r(ctx, cx - Math.floor(pw / 2), by - ph, pw, ph, '#b86842');
  r(ctx, cx - Math.floor(pw / 2) - 1, by - ph, pw + 2, 2, '#d4845a');
  r(ctx, cx - Math.floor(pw / 2), by - 2, pw, 2, '#7d4024');
  // Leafy foliage
  for (const [dx, dy, col] of [
    [-4, -ph - 4, '#2d5724'],
    [1, -ph - 6, '#3f732e'],
    [-2, -ph - 8, '#5a9142'],
    [3, -ph - 3, '#315d26'],
    [-5, -ph - 1, '#4f8539'],
    [0, -ph - 2, '#6ca34f'],
  ] as [number, number, string][]) {
    r(ctx, cx + dx * scale, by + dy * scale, 4 * scale, 4 * scale, col);
  }
}

function drawShelfWithItems(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, jars = true) {
  r(ctx, x, y + 1, w, 3, '#4e2610');
  r(ctx, x, y, w, 2, '#9e6234');
  if (jars) {
    const colors = ['#d9b88a', '#c96f53', '#84a59d', '#f4ead2', '#b07b4f'];
    for (let sx = x + 3; sx < x + w - 5; sx += 7) {
      const idx = Math.floor(hash2(sx, y) * colors.length);
      const jh = 5 + Math.floor(hash2(sx + 5, y) * 3);
      r(ctx, sx, y - jh, 5, jh, '#3d1e0d');
      r(ctx, sx + 1, y - jh + 1, 3, jh - 2, colors[idx]);
      r(ctx, sx + 1, y - jh - 1, 3, 2, '#6e472c');
    }
  }
}

function drawBoulder(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, moss = true) {
  ctx.save();
  // Dark base outline
  ctx.fillStyle = '#383126';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Mid granite rock body
  ctx.fillStyle = '#736a5b';
  ctx.beginPath();
  ctx.ellipse(cx - 1, cy - 1, Math.max(1, rx - 1.5), Math.max(1, ry - 1.5), 0, 0, Math.PI * 2);
  ctx.fill();
  // Warm top sunlight highlight
  ctx.fillStyle = '#9c9281';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.2, cy - ry * 0.28, rx * 0.52, ry * 0.35, -0.2, 0, Math.PI * 2);
  ctx.fill();
  if (moss) {
    ctx.fillStyle = '#5a7338';
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.15, cy - ry * 0.38, rx * 0.38, ry * 0.26, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Generates the procedural 989×545 house canvas matching public/house.png identically,
 * with transparent alpha outside the right coastal edge so the animated beach shows behind it.
 */
export function buildProceduralHouseCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = HOUSE_CANVAS_W;
  canvas.height = HOUSE_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;

  // 1. Warm charcoal exterior frame (left/top/bottom of house, transparent past right coastline)
  r(ctx, 0, 0, 775, 272, '#161410');
  r(ctx, 0, 272, 754, 244, '#161410');
  r(ctx, 0, 516, 685, 29, '#161410');

  // Subtle ambient warm dark texture in charcoal backdrop
  for (let i = 0; i < 40; i++) {
    const bx = Math.floor(hash2(i, 7) * 680);
    const by = Math.floor(hash2(i, 23) * 84);
    r(ctx, bx, by, 18, 2, 'rgba(58,44,30,0.08)');
  }

  // Soft outer drop shadow under house footprint
  r(ctx, 108, 495, 526, 10, 'rgba(0,0,0,0.45)');

  // 2. Top row walls & floors (y=98..268)
  // Theater (x=114..294)
  drawPanelWall(ctx, 114, 98, 180, 47, '#7d3d1a', '#59270e', '#551c08');
  drawWoodFloor(ctx, 114, 145, 180, 121, 0);
  drawHangingVine(ctx, 120, 104, 38, 6);
  drawHangingVine(ctx, 125, 109, 26, 5);
  drawHangingVine(ctx, 279, 104, 36, 6);
  drawHangingVine(ctx, 285, 107, 28, 5);
  drawFramedArt(ctx, 138, 110, 16, 18, '#d4e2cb', '#688c58', '#f2e8bd');
  drawFramedArt(ctx, 157, 110, 10, 12, '#e3d0b5', '#875736', '#d8a16b');
  drawFramedArt(ctx, 156, 125, 11, 13, '#d7b89c', '#7a4526', '#f4d998');
  drawFramedArt(ctx, 249, 112, 18, 14, '#c2c8b8', '#6b5134', '#efd18a');

  // Library (x=311..471)
  drawPanelWall(ctx, 311, 98, 160, 47, '#8d4f25', '#683415', '#5a230b');
  drawWoodFloor(ctx, 311, 145, 160, 121, 0);
  drawStringLights(ctx, 318, 462, 104, 9, 10);
  drawFramedArt(ctx, 336, 109, 16, 12, '#f2e0bd', '#927149', '#fff4cc');
  drawFramedArt(ctx, 357, 107, 15, 12, '#dbe2ce', '#63804e', '#f5dca0');
  drawFramedArt(ctx, 359, 123, 12, 10, '#ecd5b5', '#7c5334', '#f7e5b7');
  drawShelfWithItems(ctx, 318, 134, 48, true);
  drawShelfWithItems(ctx, 418, 134, 44, true);
  drawPottedPlant(ctx, 460, 127, 1);

  // Bedroom (x=488..629)
  drawPlasterWall(ctx, 488, 98, 141, 47, '#e2be8b', '#cfab78', 11, '#824d27');
  drawWoodFloor(ctx, 488, 145, 141, 121, 1);
  drawPottedPlant(ctx, 497, 138, 1.1);
  drawHangingVine(ctx, 494, 118, 18, 5);
  drawFramedArt(ctx, 554, 108, 14, 16, '#ebe0cc', '#6d7858', '#f2cf88');
  drawFramedArt(ctx, 574, 103, 17, 14, '#c7d6bf', '#597a45', '#f5deb0');
  drawFramedArt(ctx, 597, 108, 12, 14, '#ead4bc', '#85583a', '#ffd996');
  // Macrame hanging basket on right
  r(ctx, 616, 99, 1, 12, '#7d5738');
  r(ctx, 621, 99, 1, 12, '#7d5738');
  drawPottedPlant(ctx, 618, 124, 1.15);

  // Bathroom (x=647..768)
  drawPlasterWall(ctx, 647, 98, 121, 47, '#e0d9ce', '#c9c2b6', 10, '#8e5e3b');
  drawBathroomFloor(ctx, 647, 145, 121, 121);
  drawStringLights(ctx, 650, 704, 102, 6, 4);
  drawHangingVine(ctx, 655, 104, 24, 6);
  drawHangingVine(ctx, 692, 100, 32, 4);
  // Bathroom shelf / tiny bottles
  drawShelfWithItems(ctx, 668, 132, 22, true);
  // Oval mirror
  r(ctx, 705, 101, 18, 25, '#594235');
  r(ctx, 707, 103, 14, 21, '#e8eef0');
  r(ctx, 709, 105, 4, 12, '#ffffff');
  r(ctx, 703, 126, 22, 5, '#b8b2a9');
  // Right wall mirror/cabinet + towel
  r(ctx, 728, 102, 16, 18, '#6e472c');
  r(ctx, 730, 104, 12, 14, '#efe9df');
  r(ctx, 748, 102, 16, 18, '#6e472c');
  r(ctx, 750, 104, 12, 14, '#ead4bc');
  // Hanging white bath towel
  r(ctx, 753, 130, 12, 14, '#6b6560');
  r(ctx, 754, 131, 10, 12, '#f2f0ec');
  r(ctx, 754, 140, 10, 1, '#d1ccc4');
  // Small potted plant left
  drawPottedPlant(ctx, 658, 137, 0.9);

  // 3. Bottom row walls & floors (y=285..488)
  // Kitchen (x=114..294)
  drawPlasterWall(ctx, 114, 285, 180, 45, '#eadbc2', '#d7c3a4', 12, '#864f2a');
  drawCheckerFloor(ctx, 114, 330, 180, 158);
  // Left kitchen shelves, spice jars & hanging utensils + apron
  drawShelfWithItems(ctx, 120, 300, 38, true);
  r(ctx, 124, 304, 2, 7, '#4c3e36');
  r(ctx, 131, 304, 5, 8, '#362d2a'); // hanging skillet
  r(ctx, 142, 304, 2, 7, '#4c3e36');
  // Apron on peg
  r(ctx, 162, 290, 12, 24, '#695240');
  r(ctx, 164, 292, 8, 20, '#f0ebe1');
  r(ctx, 165, 290, 6, 4, '#594235');
  // Right kitchen shelves, utensils & hanging herbs
  drawShelfWithItems(ctx, 236, 300, 40, true);
  r(ctx, 224, 292, 10, 14, '#473628');
  r(ctx, 225, 293, 8, 12, '#d8d0c0'); // cutting board
  drawHangingVine(ctx, 279, 292, 26, 4);
  drawHangingVine(ctx, 286, 292, 22, 4);

  // Living Room hallway wall (x=351..571) & full floor (x=311..629)
  drawWoodFloor(ctx, 311, 330, 318, 158, 0);
  // Hallway dividing wall island
  drawPlasterWall(ctx, 351, 285, 220, 45, '#ead8b8', '#d3b58c', 12, '#824d27');
  drawHangingVine(ctx, 359, 287, 34, 8);
  drawHangingVine(ctx, 369, 287, 26, 6);
  drawHangingVine(ctx, 378, 287, 18, 5);
  drawStringLights(ctx, 378, 566, 290, 8, 12);
  drawShelfWithItems(ctx, 408, 316, 42, true);
  // Decorative glass bottles
  r(ctx, 456, 306, 5, 11, '#584130');
  r(ctx, 457, 307, 3, 9, '#d9b58d');
  r(ctx, 464, 302, 6, 15, '#473222');
  r(ctx, 465, 304, 4, 12, '#e2d8cb');
  // Framed landscape painting
  drawFramedArt(ctx, 476, 301, 16, 14, '#f0d8b0', '#705842', '#ffd68a');
  // Right wall shelf with spice jars/books
  drawShelfWithItems(ctx, 498, 311, 36, true);
  // Tiny alcove wall right of stairs
  drawPlasterWall(ctx, 612, 285, 17, 45, '#e8d5b6', '#cfb38c', 12, '#824d27');
  drawHangingVine(ctx, 620, 290, 24, 4);

  // 4. Exterior Deck (x=631..752, y=321..457)
  // Shadow underneath deck
  r(ctx, 636, 457, 112, 16, 'rgba(28,16,8,0.42)');
  // Wooden support legs below deck
  r(ctx, 638, 457, 8, 54, '#542a12');
  r(ctx, 640, 457, 3, 52, '#7d4420');
  r(ctx, 738, 457, 8, 54, '#542a12');
  r(ctx, 740, 457, 3, 52, '#7d4420');
  // Diagonal cross-braces
  ctx.strokeStyle = '#6e3b1b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(646, 492); ctx.lineTo(668, 466);
  ctx.moveTo(738, 492); ctx.lineTo(716, 466);
  ctx.stroke();

  // Vertical deck floorboards
  const dw = 119;
  for (let dx = 631; dx < 631 + dw; dx += 6) {
    const n = hash2(dx, 370);
    const col = n > 0.6 ? '#b0723b' : n > 0.3 ? '#a6662f' : '#9c5f29';
    r(ctx, dx, 336, 6, 118, col);
    r(ctx, dx, 336, 1, 118, 'rgba(248,200,142,0.18)');
    r(ctx, dx + 5, 336, 1, 118, '#6e3c16');
  }

  // Deck top railing
  r(ctx, 631, 320, 121, 5, '#421e0a');
  r(ctx, 632, 321, 119, 3, '#c88c58');
  r(ctx, 632, 321, 119, 1, '#f2cfa0');
  for (let rx = 635; rx <= 748; rx += 7) {
    r(ctx, rx, 325, 3, 12, '#693513');
    r(ctx, rx + 1, 325, 1, 11, '#a96b38');
  }
  r(ctx, 631, 336, 121, 4, '#592b0e');
  r(ctx, 632, 337, 119, 1, '#b87b47');

  // Deck bottom railing
  r(ctx, 631, 444, 121, 5, '#421e0a');
  r(ctx, 632, 445, 119, 3, '#c88c58');
  r(ctx, 632, 445, 119, 1, '#f2cfa0');
  for (let rx = 635; rx <= 748; rx += 7) {
    r(ctx, rx, 449, 3, 14, '#693513');
    r(ctx, rx + 1, 449, 1, 13, '#a96b38');
  }
  r(ctx, 631, 461, 121, 5, '#4a220c');
  r(ctx, 632, 462, 119, 2, '#9c6030');
  // Right railing outer side post
  r(ctx, 747, 318, 5, 148, '#3b1907');
  r(ctx, 748, 320, 3, 144, '#9a5e2f');

  // 5. All Beveled Structural Walls (drawn cleanly over floor edges)
  // Top outer wall border
  drawWallCapRect(ctx, 108, 91, 194, 7); // Theater top
  drawWallCapRect(ctx, 302, 91, 177, 7); // Library top
  drawWallCapRect(ctx, 479, 91, 159, 7); // Bedroom top
  drawWallCapRect(ctx, 638, 91, 135, 7); // Bathroom top

  // Outer left walls
  drawWallCapRect(ctx, 108, 91, 7, 182); // Theater left
  drawWallCapRect(ctx, 108, 278, 7, 217); // Kitchen left
  // Outer right bathroom wall
  drawWallCapRect(ctx, 767, 91, 7, 182);
  // Outer right living wall (gap for deck)
  drawWallCapRect(ctx, 628, 278, 7, 45);
  drawWallCapRect(ctx, 628, 456, 7, 39);

  // Interior vertical dividers (leaving stair doorway gaps)
  drawWallCapRect(ctx, 294, 91, 17, 123); // Theater/Library upper
  drawWallCapRect(ctx, 294, 245, 17, 28); // Theater/Library lower
  drawWallCapRect(ctx, 471, 91, 17, 123); // Library/Bedroom upper
  drawWallCapRect(ctx, 471, 249, 17, 24); // Library/Bedroom lower
  drawWallCapRect(ctx, 629, 91, 18, 86);  // Bedroom/Bathroom upper
  drawWallCapRect(ctx, 629, 207, 18, 66); // Bedroom/Bathroom lower
  drawWallCapRect(ctx, 294, 278, 17, 123); // Kitchen/Living upper
  drawWallCapRect(ctx, 294, 431, 17, 64); // Kitchen/Living lower

  // Horizontal divider caps (leaving staircase gaps)
  drawWallCapRect(ctx, 108, 266, 70, 12); // Theater bottom left
  drawWallCapRect(ctx, 214, 266, 97, 12); // Theater bottom right
  drawWallCapRect(ctx, 350, 266, 138, 12); // Library bottom
  drawWallCapRect(ctx, 479, 266, 92, 12); // Bedroom bottom left
  drawWallCapRect(ctx, 612, 266, 26, 12); // Bedroom bottom right
  drawWallCapRect(ctx, 638, 266, 136, 12); // Bathroom bottom

  drawWallCapRect(ctx, 108, 278, 70, 7); // Kitchen top left
  drawWallCapRect(ctx, 214, 278, 97, 7); // Kitchen top right
  drawWallCapRect(ctx, 350, 278, 221, 7); // Living hallway island top
  drawWallCapRect(ctx, 612, 278, 23, 7); // Living hallway right cap

  // Bottom outer walls
  drawWallCapRect(ctx, 108, 488, 203, 7); // Kitchen bottom
  drawWallCapRect(ctx, 307, 488, 328, 7); // Living bottom

  // 6. Wooden Doorway Staircases
  drawStairs(ctx, 294, 214, 17, 31, false); // Theater <-> Library
  drawStairs(ctx, 471, 214, 17, 35, false); // Library <-> Bedroom
  drawStairs(ctx, 629, 177, 18, 30, false); // Bedroom <-> Bathroom
  drawStairs(ctx, 294, 401, 17, 30, false); // Kitchen <-> Living

  drawStairs(ctx, 178, 266, 36, 48, true);  // Theater <-> Kitchen
  drawStairs(ctx, 311, 266, 40, 64, true);  // Library <-> Living
  drawStairs(ctx, 571, 266, 41, 64, true);  // Bedroom <-> Living

  // 7. Mossy Coastal Boulders (top-right next to bathroom/deck & bottom-right under living room)
  drawBoulder(ctx, 650, 292, 16, 11, true);
  drawBoulder(ctx, 672, 298, 14, 10, true);
  drawBoulder(ctx, 688, 290, 12, 9, true);
  drawBoulder(ctx, 642, 308, 13, 9, true);
  drawBoulder(ctx, 662, 310, 11, 8, false);
  drawBoulder(ctx, 706, 286, 9, 7, true);
  drawBoulder(ctx, 684, 312, 8, 6, false);

  drawBoulder(ctx, 572, 502, 16, 10, true);
  drawBoulder(ctx, 594, 512, 18, 11, true);
  drawBoulder(ctx, 616, 522, 17, 11, true);
  drawBoulder(ctx, 638, 530, 19, 12, true);
  drawBoulder(ctx, 660, 526, 14, 10, false);
  drawBoulder(ctx, 558, 516, 12, 8, false);
  drawBoulder(ctx, 582, 528, 15, 9, true);
  drawBoulder(ctx, 608, 538, 16, 8, false);

  // Subtle ambient warm rim light glow near fairy lights on bedroom/bathroom wall
  ctx.restore();
  return canvas;
}
