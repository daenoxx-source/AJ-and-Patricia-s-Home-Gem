import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/**
 * Draws one frame of an action. Container space: head y -34..-16, torso -16..0, legs 0..10.
 * t = ms since the action began; left = this character is on the left of the pair.
 */
export function animate(g: G, body: Phaser.GameObjects.Image, kind: string, t: number, face: string) {
  const left = face === 'right'; // in a pair, the one on the left looks right
  const away = face === 'up';
  g.setPosition(face === 'left' ? -6 : face === 'right' ? 6 : 0, 0);
  const px = (c: number, x: number, y: number, w: number, h: number, a = 1) => g.fillStyle(c, a).fillRect(Math.round(x), Math.round(y), w, h);
  const step = (ms: number, n = 2) => Math.floor(t / ms) % n;
  const rise = (c: number, n: number, y: number, size: number, spread = 24, height = 24) => {
    for (let i = 0; i < n; i++) {
      const p = (t / 1100 + i / n) % 1;
      px(c, ((i * 13) % spread) - spread / 2, y - p * height, size, size, 1 - p);
    }
  };
  const hearts = (n = 3) => {
    for (let i = 0; i < n; i++) {
      const p = (t / 1200 + i / n) % 1;
      const x = Math.sin(i * 3 + p * 4) * 9, y = -38 - p * 22;
      px(0xf0618f, x - 4, y, 4, 4, 1 - p); px(0xf0618f, x + 2, y, 4, 4, 1 - p); px(0xf0618f, x - 2, y + 2, 6, 6, 1 - p);
    }
  };
  const zzz = () => {
    for (let i = 0; i < 2; i++) {
      const p = (t / 1600 + i / 2) % 1;
      const x = 10 + p * 8, y = -34 - p * 20;
      px(0xffffff, x, y, 8, 2, 1 - p); px(0xffffff, x + 3, y + 3, 2, 2, 1 - p); px(0xffffff, x, y + 6, 8, 2, 1 - p);
    }
  };
  const hand = (x: number, y: number) => px(0xe8b088, x, y, 5, 5);
  const settle = Math.min(1, t / 400);
  const side = left ? 1 : -1;

  body.setPosition(0, 10).setAngle(0);
  // seen from behind, things held in front are hidden: only the arms show
  if (away && ['sit', 'watch', 'eat', 'read', 'sip'].includes(kind)) {
    if (kind === 'sit') body.y = 4 + 6 * settle;
    if (kind === 'watch' && t % 6000 < 900) body.y = 10 - step(110) * 2;
    if (kind === 'eat' || kind === 'sip') hand(8, step(600) ? -18 : -8);
    if (kind === 'read') { hand(-13, -8); hand(8, -8); }
    return;
  }
  if (kind === 'hug' || kind === 'kiss' || kind === 'cuddle' || kind === 'hold' || kind === 'duet') g.setPosition(0, 0);
  switch (kind) {
    case 'sit': body.y = 4 + 6 * settle; if (face === 'down') px(0xb06a75, -11, 3, 22, 9); break;
    case 'lie':
      body.setAngle((1 - settle) * 30);
      px(0xc9818a, -18, -14 + step(900), 36, 44); px(0xf4ead2, -18, -16 + step(900), 36, 6);
      if (t > 1200) zzz();
      break;
    case 'nap': body.setAngle(12 * settle); px(0x9caf88, -13, -4, 26, 16); zzz(); break;
    case 'eat': {
      px(0xf4ead2, -10, 0, 20, 6); px(0x57794a, -5, -1, 5, 3); px(0xc0662b, 1, -1, 5, 3);
      const up = step(500);
      hand(6, up ? -20 : -4); px(0xb8bcc0, 7, up ? -25 : -10, 2, 7);
      break;
    }
    case 'cook': {
      const s = t % 8000;
      if (s < 2500) {
        px(0xb9804a, -12, -2, 24, 6); hand(4, step(180) ? -12 : -6); px(0xd9d2c4, 8, step(180) ? -10 : -4, 3, 8);
        for (let i = 0; i < 4; i++) px(0x57794a, -10 + i * 4, -4, 3, 3);
      } else if (s < 6000) {
        px(0x3a3038, -10, -6, 20, 12); hand(Math.sin(t / 120) * 7 - 2, -13); px(0x8a5530, Math.sin(t / 120) * 7, -12, 2, 8);
        rise(0xffffff, 6, -10, 4);
      } else {
        px(0xf4ead2, -11, -4, 22, 7); px(0xd1a13a, -5, -8, 10, 5); rise(0xffd84a, 4, -10, 2);
      }
      break;
    }
    case 'read': {
      px(0x3f6b8a, -11, -12, 22, 13); px(0xf4ead2, -9, -10, 8, 9); px(0xf4ead2, 1, -10, 8, 9);
      if (t % 2000 < 220) px(0xffffff, -2, -15, 4, 14);
      for (let y = -8; y < -2; y += 3) { px(0x8a8f94, -7, y, 5, 1); px(0x8a8f94, 2, y, 5, 1); }
      hand(-13, -4); hand(8, -4);
      break;
    }
    case 'watch':
      px(0xc0392b, -7, -6, 14, 12); rise(0xfff3c4, 3, -6, 4, 12, 8); hand(7, step(700) ? -20 : -6);
      if (t % 6000 < 900) body.y = 10 - step(110) * 2;
      break;
    case 'warm': {
      const a = 0.25 + 0.15 * step(250);
      px(0xffa23a, -16, -22, 32, 20, a); hand(-13, -16 - step(400) * 2); hand(8, -16 - step(400) * 2);
      break;
    }
    case 'log': {
      const s = t % 2600;
      const y = s < 800 ? -6 : -6 - ((s - 800) / 800) * 18;
      if (s < 1600) { px(0x7a4a2a, -12, y, 24, 7); px(0xd9a56a, 8, y + 1, 4, 5); hand(-12, y + 2); hand(7, y + 2); }
      else rise(0xffb52e, 8, -22, 3);
      break;
    }
    case 'bathe': {
      const s = t / 1000;
      px(0x8cc7d8, -26, -10 + step(600), 52, 24, 0.95);
      for (let i = 0; i < 9; i++) px(0xffffff, -26 + i * 6, -13 + ((i + step(500)) % 2) * 3, 7, 6);
      if (s < 1) rise(0xbfe6f2, 8, -8, 4, 48);
      else if (s < 4) { hand(Math.sin(t / 130) * 9 - 2, -16); px(0xffffff, -9, -18, 6, 4); px(0xffffff, 4, -15, 6, 4); }
      else if (s < 7) { for (let i = 0; i < 5; i++) px(0xffffff, -9 + i * 4, -36 + ((i + step(200)) % 2) * 3, 5, 5); hand(-10, -32); hand(5, -32); }
      else { const d = step(700) * 2; px(0xffd84a, 14, -13 + d, 10, 7); px(0xffd84a, 19, -18 + d, 6, 6); px(0xe8822c, 25, -15 + d, 3, 2); rise(0xffffff, 4, -14, 3, 40); }
      break;
    }
    case 'shower': {
      px(0xb8bcc0, -6, -52, 12, 5);
      for (let i = 0; i < 9; i++) px(0x8cc7d8, -16 + i * 4, -46 + ((t / 8 + i * 17) % 34), 2, 6);
      if (t < 3500) for (let i = 0; i < 4; i++) px(0xffffff, -8 + i * 4, -36 + step(200) * 2, 5, 5);
      px(0xcfe3df, -20, -15, 40, 29, 0.97);
      for (let x = -16; x < 20; x += 8) px(0x9fc4c0, x, -15, 3, 29);
      rise(0xffffff, 7, -14, 5, 40, 34);
      break;
    }
    case 'toilet':
      px(0x8a5530, -16, -16, 32, 30); px(0x6b4128, -1, -16, 2, 30);
      if (t % 5000 > 4000) rise(0x8cc7d8, 6, 2, 3);
      break;
    case 'wash':
      if (t % 5000 < 3200) { px(0x8cc7d8, -1, -16, 3, 12); hand(-6 + step(150) * 2, -8); hand(1 - step(150) * 2, -8); rise(0xffffff, 5, -6, 4, 16, 14); }
      else { px(0xf3d9d6, -9, -24 + step(200) * 6, 18, 10); }
      break;
    case 'sweep': {
      const x = Math.sin(t / 220) * 12;
      body.x = x / 6;
      px(0x8a5530, x / 2, -12, 3, 20); px(0xd1a13a, x - 5, 6, 14, 6);
      rise(0xcbb89a, 4, 12, 3, 30, 8);
      break;
    }
    case 'water': px(0x3f6b8a, 6, -10, 12, 9); px(0x3f6b8a, 17, -12, 6, 3); for (let i = 0; i < 3; i++) px(0x8cc7d8, 22 + i * 2, -9 + ((t / 10 + i * 8) % 18), 2, 4); break;
    case 'popcorn': px(0xc0392b, -7, -8, 14, 12); px(0xfff3c4, -8, -12, 16, 5); hand(7, step(450) ? -20 : -6); break;
    case 'write': px(0xf4ead2, -11, -4, 22, 10); for (let i = 0; i < 3; i++) px(0x8a8f94, -8, -2 + i * 3, 4 + ((t / 90 + i * 5) % 12), 1); hand(Math.sin(t / 90) * 5, -5); break;
    case 'admire': rise(0xffd84a, 4, -30, 3, 30, 16); hand(-12, -8); hand(7, -8); break;
    case 'time': px(0xf4ead2, -7, -52, 14, 14); px(0x2a1810, -1, -50, 2, 6); px(0x2a1810, 0, -46, 5, 2); hand(8, -14); break;
    case 'play': { const x = Math.sin(t / 200) * 14; px(0x8a5530, x / 2, -8, 2, 10); px(0xf0618f, x, 2 + step(200) * 3, 6, 6); hand(x / 2 - 2, -10); break; }
    case 'dress': rise(0xffffff, 10, 6, 3, 34, 40); body.x = step(300) ? 1 : -1; break;
    case 'game': px(0x2a1810, -9, -6, 18, 8); px(0xc0392b, -6, -4, 3, 3); px(0x8cc7d8, 3, -4, 3, 3); hand(-12, -5 - step(140)); hand(8, -5 - step(170)); break;
    case 'sip': { const up = step(1200); const y = up ? -18 : -5; px(0xf4ead2, 2, y, 8, 8); hand(8, y + 2); rise(0xffffff, 3, y - 2, 2, 8, 12); break; }
    case 'tidy': px(0x3f6b8a, -12 + step(400) * 14, -12, 10, 7); hand(-12 + step(400) * 14, -8); break;
    case 'pet': case 'feed': {
      // crouched down, one hand stroking back and forth
      const to = face === 'left' ? -1 : 1;
      const stroke = Math.sin(t / 160);
      body.y = 10 + Math.max(0, stroke);
      g.setPosition(0, 0);
      hand(to * (15 + stroke * 5) - 2, 1 - Math.abs(stroke) * 2);
      if (kind === 'pet') hearts(2);
      else for (let i = 0; i < 4; i++) px(0x8a5530, to * (18 + i), -2 + ((t / 9 + i * 6) % 12), 3, 3);
      break;
    }
    case 'hold':
      body.x = side * 2 * settle;
      hand(left ? 8 : -13, -8);
      if (t > 600) hearts(1);
      break;
    case 'duet': {
      const beat = Math.floor(t / 420) % 4;
      body.x = beat === 1 ? -3 : beat === 3 ? 3 : 0;
      body.y = 10 - (beat % 2) * 3;
      hand(left ? 9 + body.x : -14 + body.x, -12);
      for (let i = 0; i < 2; i++) { const p = (t / 1400 + i / 2) % 1; px(0xffd84a, side * 6 + i * 6, -40 - p * 18, 3, 8, 1 - p); px(0xffd84a, side * 6 + i * 6 - 3, -34 - p * 18, 5, 4, 1 - p); }
      break;
    }
    case 'hug':
      body.x = side * 3 * settle;
      px(0x2e1a12, left ? 2 : -18, -11, 16, 5); px(0xe8b088, left ? 14 : -18, -11, 4, 5);
      if (t > 500) hearts();
      break;
    case 'kiss':
      body.setAngle(side * 16 * Math.min(1, t / 700)); body.x = side * 2 * settle;
      if (t > 700) hearts(4);
      break;
    case 'cuddle': body.setAngle(side * 10 * settle); px(0x9caf88, -14, -2 + step(900), 28, 15); if (t > 800) hearts(2); break;
  }
}
