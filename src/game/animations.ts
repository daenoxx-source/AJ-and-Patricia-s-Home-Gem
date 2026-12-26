import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

export interface SleepCover {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Draws pixel props and particles in units relative to the current avatar size.
 */
export function animate(
  g: G,
  body: Phaser.GameObjects.Image,
  kind: string,
  t: number,
  face: string,
  sleepCover?: SleepCover,
) {
  const away = face === 'up';
  const towardViewer = face === 'down';
  const left = face === 'left';
  const right = face === 'right';
  const dirX = left ? -1 : right ? 1 : 0;
  const dirY = away ? -1 : towardViewer ? 1 : 0;
  const scaleX = body.displayWidth / 44;
  const scaleY = body.displayHeight / 66;
  // For couple actions, the partner on the left faces right
  const pairSide = right ? 1 : -1;

  g.setPosition(0, 0);
  const px = (c: number, x: number, y: number, w: number, h: number, a = 1) =>
    g.fillStyle(c, a).fillRect(
      Math.round(x * scaleX),
      Math.round(y * scaleY),
      Math.max(1, Math.round(w * scaleX)),
      Math.max(1, Math.round(h * scaleY)),
    );
  const step = (ms: number, n = 2) => Math.floor(t / ms) % n;
  const rise = (c: number, n: number, xBase: number, y: number, size: number, spread = 20, height = 22) => {
    for (let i = 0; i < n; i++) {
      const p = (t / 1100 + i / n) % 1;
      px(c, xBase + ((i * 13) % spread) - spread / 2, y - p * height, size, size, 1 - p);
    }
  };
  const hearts = (n = 3) => {
    for (let i = 0; i < n; i++) {
      const p = (t / 1200 + i / n) % 1;
      const x = Math.sin(i * 3 + p * 4) * 9;
      const y = -40 - p * 22;
      px(0xf0618f, x - 4, y, 4, 4, 1 - p);
      px(0xf0618f, x + 2, y, 4, 4, 1 - p);
      px(0xf0618f, x - 2, y + 2, 6, 6, 1 - p);
    }
  };
  const zzz = () => {
    for (let i = 0; i < 2; i++) {
      const p = (t / 1600 + i / 2) % 1;
      const x = 10 + p * 8;
      const y = -38 - p * 18;
      px(0xffffff, x, y, 8, 2, 1 - p);
      px(0xffffff, x + 3, y + 3, 2, 2, 1 - p);
      px(0xffffff, x, y + 6, 8, 2, 1 - p);
    }
  };
  const notes = (n = 2) => {
    for (let i = 0; i < n; i++) {
      const p = (t / 1400 + i / n) % 1;
      const x = Math.sin(p * 6 + i * 2) * 8 + (i - 0.5) * 8;
      const y = -42 - p * 20;
      const col = i % 2 === 0 ? 0xffd84a : 0x5eead4;
      px(col, x, y, 2, 8, 1 - p);
      px(col, x - 2, y + 6, 4, 3, 1 - p);
      px(col, x, y, 5, 2, 1 - p);
    }
  };
  const hand = (x: number, y: number) => px(0xe8b088, x, y, 4, 4);

  const settle = Math.min(1, t / 350);
  body.setPosition(0, 10).setAngle(0);

  switch (kind) {
    case 'sit': {
      body.y = 10 + (-4 + 4 * settle) * scaleY;
      break;
    }
    case 'lie': {
      // Keep the sleeper visible above a quilt sized to the bed they are using.
      const b = step(950);
      body.y = 10 + b * scaleY;
      const width = (sleepCover?.width ?? body.displayWidth * 1.5) / scaleX;
      const height = (sleepCover?.height ?? body.displayHeight * 0.4) / scaleY;
      const x = (sleepCover?.x ?? 0) / scaleX;
      const y = (sleepCover?.y ?? body.y - body.displayHeight * 0.14) / scaleY;
      const quilt = (color: number, insetX: number, insetY: number, w: number, h: number) =>
        g.fillStyle(color).fillRect(
          Math.round(x - width / 2 + insetX),
          Math.round(y - height / 2 + insetY),
          Math.max(1, Math.round(w)),
          Math.max(1, Math.round(h)),
        );
      quilt(0x3a2016, 0, 2, width, height);
      quilt(0x82382b, 1, 1, width - 2, height - 2);
      quilt(0x9e4b3c, 2, 2, width - 4, height - 5);
      quilt(0xeadbc2, 2, 3, width - 4, height * 0.15);
      quilt(0xd6c2a5, 2, height * 0.15 + 3, width - 4, Math.max(1, height * 0.06));
      quilt(0xb8664e, width * 0.24, height * 0.53, width * 0.12, Math.max(1, height * 0.06));
      quilt(0xb8664e, width * 0.64, height * 0.53, width * 0.12, Math.max(1, height * 0.06));
      if (t > 900) zzz();
      break;
    }
    case 'nap': {
      // Resting cleanly on the sofa/armchair with closed eyes — no floating blanket box!
      body.y = 10 + step(1050) * scaleY;
      body.setAngle((left ? -6 : right ? 6 : 4) * settle);
      zzz();
      break;
    }
    case 'eat': {
      if (away) {
        hand(6, step(600) ? -18 : -8);
        break;
      }
      const ox = dirX * 10;
      const oy = dirY * 2;
      // Outlined ceramic plate with cozy meal
      px(0x2e1a12, ox - 8, oy - 1, 16, 6);
      px(0xf4ead2, ox - 7, oy, 14, 4);
      px(0x5d824b, ox - 4, oy - 1, 4, 3);
      px(0xc26a32, ox + 1, oy - 1, 4, 3);
      const up = step(520);
      hand(ox + 4, up ? -17 : -3 + oy);
      px(0xc4c8cc, ox + 5, up ? -21 : -7 + oy, 2, 5);
      break;
    }
    case 'cook': {
      // Subtle steam & stirring motion in front of the stove (in the facing direction)
      const ox = dirX * 12;
      const oy = away ? -20 : towardViewer ? 0 : -10;
      const stir = Math.sin(t / 140) * 5;
      rise(0xffffff, 5, ox, oy - 4, 3, 16, 20);
      if (!away) {
        hand(ox + stir - 2, oy + 2);
        px(0x8a5530, ox + stir, oy - 4, 2, 7);
      }
      body.y = 10 - (step(260) ? scaleY : 0);
      break;
    }
    case 'read': {
      if (away) {
        // Holding open book edges visible from behind
        hand(-12, -10);
        hand(8, -10);
        break;
      }
      if (towardViewer) break;
      const ox = dirX * 8;
      px(0x3f6b8a, ox - 9, -11, 18, 10);
      px(0xf4ead2, ox - 7, -9, 6, 7);
      px(0xf4ead2, ox + 1, -9, 6, 7);
      if (t % 2200 < 220) px(0xffffff, ox - 1, -13, 3, 11);
      hand(ox - 11, -5);
      hand(ox + 8, -5);
      break;
    }
    case 'watch': {
      // Occasional excited hop while watching the screen
      if (t % 6500 < 900) body.y = 10 - step(120) * 2 * scaleY;
      if (!away) {
        px(0xc0392b, 5, -6, 10, 9);
        rise(0xfff3c4, 2, 10, -8, 3, 8, 8);
      }
      break;
    }
    case 'warm': {
      const a = 0.2 + 0.12 * step(260);
      const ox = dirX * 10;
      const oy = away ? -18 : -10;
      px(0xffa23a, ox - 12, oy - 8, 24, 16, a);
      hand(-10 + ox * 0.4, oy + 2 - step(380) * 2);
      hand(6 + ox * 0.4, oy + 2 - step(380) * 2);
      break;
    }
    case 'log': {
      const s = t % 2400;
      const ox = dirX * 12;
      if (s < 1400) {
        const y = -4 - (s / 1400) * 10;
        px(0x7a4a2a, ox - 10, y, 20, 6);
        px(0xd9a56a, ox + 6, y + 1, 3, 4);
      } else {
        rise(0xffb52e, 6, ox, -18, 3, 18, 18);
      }
      break;
    }
    case 'bathe': {
      // Bubble effects accompany the seated bath pose without obscuring it.
      const s = t / 1000;
      const scrub = Math.sin(t / 260) * 2;
      hand(-10 + scrub, -9);
      hand(6 - scrub, -9);
      for (let i = 0; i < 6; i++) {
        px(0xffffff, -18 + i * 7, -4 + ((i + step(500)) % 2) * 2, 5, 4, 0.85);
      }
      rise(0xbfe6f2, 5, 0, -14, 3, 30, 24);
      if (s > 3) {
        const d = step(650) * 2;
        px(0xffd84a, 14, -8 + d, 8, 5);
        px(0xffd84a, 18, -12 + d, 5, 5);
        px(0xe8822c, 23, -10 + d, 2, 2);
      }
      break;
    }
    case 'shower': {
      body.y = 10 + Math.sin(t / 450) * scaleY;
      const scrub = Math.sin(t / 200) * 3;
      hand(-11 + scrub, -23);
      hand(7 - scrub, -26);
      break;
    }
    case 'relax': {
      body.y = 10 + Math.sin(t / 900) * scaleY;
      for (let i = 0; i < 4; i++) {
        const p = (t / 1800 + i / 4) % 1;
        px(0xbfe6f2, -12 + i * 8, -12 - p * 14, 3, 3, 1 - p);
      }
      break;
    }
    case 'toilet':
    case 'poop':
    case 'pee': {
      body.y = 10 + Math.sin(t / 700) * scaleY * 0.35;
      break;
    }
    case 'flush': {
      const p = (t % 1500) / 1500;
      rise(0x8cc7d8, 5, dirX * 6, -12, 3, 12, 16);
      if (p < 0.35) hand(dirX * 7 + 6, -8);
      break;
    }
    case 'wash':
    case 'wash_dishes': {
      const ox = dirX * 10;
      const oy = away ? -18 : -6;
      if (kind === 'wash') {
        const scrub = Math.sin(t / 125) * 4;
        hand(ox - 5 + scrub, oy);
        hand(ox + 3 - scrub, oy);
        px(0x8cc7d8, ox - 1, oy - 4, 2, 8, 0.85);
        rise(0xffffff, 3, ox, oy - 2, 2, 12, 12);
      } else {
        px(0x8cc7d8, ox - 1, oy - 6, 2, 10, 0.85);
        rise(0xffffff, 5, ox, oy - 2, 3, 16, 16);
        // Soapy plate & sponge scrubbing motion
        const scrub = Math.sin(t / 130) * 4;
        px(0xf4ead2, ox - 6, oy + 1, 12, 4);
        px(0xfacc15, ox + scrub - 2, oy - 1, 5, 4);
      }
      body.y = 10 - (step(200) ? scaleY : 0);
      break;
    }
    case 'wash_face': {
      const ox = dirX * 6;
      const scrub = Math.sin(t / 140) * 3;
      rise(0xbfe6f2, 4, ox, -14, 3, 14, 14);
      hand(ox - 5 + scrub, away ? -33 : -20);
      hand(ox + 3 - scrub, away ? -33 : -20);
      body.y = 10 - (step(240) ? scaleY : 0);
      break;
    }
    case 'toothbrush': {
      const scrub = Math.sin(t / 95) * 4;
      const ox = dirX * 6;
      const brushY = away ? -31 : -18;
      hand(ox + scrub + 1, brushY);
      px(0x38bdf8, ox + scrub - 5, brushY, 8, 2);
      px(0xffffff, ox + scrub - 6, brushY - 1, 3, 2);
      rise(0xffffff, 3, ox, brushY, 2, 10, 10);
      body.y = 10 - (step(260) ? scaleY : 0);
      break;
    }
    case 'stargaze': {
      // Leaning gently into the telescope while twinkling stars & shooting star rise overhead
      body.setAngle(dirX * 6 * settle);
      for (let i = 0; i < 4; i++) {
        const p = (t / 1200 + i / 4) % 1;
        const sx = 12 + ((i * 11) % 24) - 8;
        const sy = -36 - p * 22;
        px(i % 2 === 0 ? 0xfff3c4 : 0xbae6fd, sx, sy, 3, 3, Math.sin(p * Math.PI));
      }
      if (t % 3600 < 700) {
        const st = (t % 3600) / 700;
        px(0xfffbeb, 28 - st * 22, -56 + st * 14, 4, 2, 1 - st);
        px(0xfde68a, 32 - st * 22, -58 + st * 14, 2, 2, 0.7 - st * 0.7);
      }
      break;
    }
    case 'mirror': {
      const adjust = step(1800);
      hand(dirX * 4 + 8, adjust ? -39 : -33);
      body.setAngle(Math.sin(t / 700) * 1.5);
      if (t % 3200 < 400) rise(0xffe7a3, 2, dirX * 4, -36, 2, 8, 7);
      break;
    }
    case 'sweep': {
      const swing = Math.sin(t / 220) * 10;
      body.x = (swing / 8) * scaleX;
      px(0x8a5530, swing / 2 + dirX * 6, -12, 2, 20);
      px(0xd1a13a, swing - 4 + dirX * 6, 6, 10, 4);
      rise(0xcbb89a, 3, dirX * 6, 10, 2, 24, 8);
      break;
    }
    case 'water': {
      const to = left ? -1 : 1;
      px(0x3f6b8a, to * 8, -10, 10, 7);
      px(0x3f6b8a, to * (left ? 13 : 17), -12, 5, 2);
      for (let i = 0; i < 3; i++) {
        px(0x8cc7d8, to * (19 + i * 2), -8 + ((t / 10 + i * 8) % 16), 2, 3);
      }
      break;
    }
    case 'popcorn': {
      px(0xc0392b, dirX * 6 - 5, -7, 10, 9);
      px(0xfff3c4, dirX * 6 - 6, -10, 12, 4);
      hand(dirX * 6 + 4, step(450) ? -18 : -6);
      break;
    }
    case 'write': {
      const ox = dirX * 10;
      px(0xf4ead2, ox - 8, -6, 16, 8);
      hand(ox + Math.sin(t / 90) * 4, -5);
      break;
    }
    case 'admire': {
      rise(0xffd84a, 3, dirX * 6, -30, 3, 24, 16);
      break;
    }
    case 'time': {
      px(0xf4ead2, -6, -50, 12, 12);
      px(0x2a1810, -1, -48, 2, 5);
      px(0x2a1810, 0, -44, 4, 2);
      break;
    }
    case 'play': {
      const x = Math.sin(t / 200) * 12;
      px(0x8a5530, x / 2 + dirX * 6, -8, 2, 10);
      px(0xf0618f, x + dirX * 6, 1 + step(200) * 2, 5, 5);
      break;
    }
    case 'dress': {
      rise(0xffffff, 7, 0, 2, 3, 28, 36);
      body.x = (step(280) ? 1 : -1) * scaleX;
      break;
    }
    case 'game': {
      const ox = dirX * 8;
      px(0x2a1810, ox - 7, -6, 14, 6);
      px(0xc0392b, ox - 4, -4, 2, 2);
      px(0x8cc7d8, ox + 2, -4, 2, 2);
      body.y = 10 - (step(180) ? scaleY : 0);
      break;
    }
    case 'sip': {
      if (away) {
        hand(6, step(1000) ? -18 : -8);
        break;
      }
      if (towardViewer) break;
      const up = step(1100);
      const y = up ? -18 : -6;
      const ox = dirX * 6 + 3;
      px(0xf4ead2, ox, y, 7, 7);
      hand(ox + 4, y + 2);
      rise(0xffffff, 2, ox + 3, y - 2, 2, 6, 12);
      break;
    }
    case 'tidy': {
      const ox = dirX * 10;
      px(0x3f6b8a, ox - 6 + step(380) * 8, -12, 8, 6);
      hand(ox - 4 + step(380) * 8, -8);
      break;
    }
    case 'laundry': {
      const fold = step(900);
      const ox = dirX * 8;
      hand(ox - 6, fold ? -12 : -5);
      hand(ox + 3, fold ? -12 : -5);
      px(fold ? 0x87a9bc : 0xd8c6a8, ox - 7, -8, 13, 5);
      break;
    }
    case 'listen': {
      // Vibing to Spotify music player
      const beat = Math.floor(t / 380) % 2;
      body.y = 10 - beat * 2 * scaleY;
      body.setAngle(beat ? 3 : -3);
      notes(3);
      break;
    }
    case 'pet':
    case 'feed': {
      // Crouch & reach directly toward Lucy / the bowl in the facing direction
      const stroke = Math.sin(t / 160);
      body.y = 10 + Math.max(0, stroke) * scaleY;
      if (left || right) {
        const to = left ? -1 : 1;
        hand(to * (14 + stroke * 5) - 2, 1 - Math.abs(stroke) * 2);
        if (kind === 'pet') hearts(2);
        else {
          for (let i = 0; i < 4; i++) {
            px(0x8a5530, to * (17 + i), -2 + ((t / 9 + i * 6) % 12), 3, 3);
          }
        }
      } else {
        // Reaching up or down when standing below/above Lucy or the bowl
        const toY = away ? -1 : 1;
        hand(stroke * 4 - 2, toY > 0 ? 4 + stroke * 3 : -14 + stroke * 3);
        if (kind === 'pet') hearts(2);
        else {
          for (let i = 0; i < 4; i++) {
            px(0x8a5530, -3 + i * 2, (toY > 0 ? 6 : -14) + ((t / 9 + i * 5) % 10), 2, 2);
          }
        }
      }
      break;
    }
    case 'hold': {
      body.x = pairSide * 2 * settle * scaleX;
      hand(pairSide > 0 ? 8 : -12, -8);
      if (t > 600) hearts(1);
      break;
    }
    case 'dance': {
      // Lively multi-beat solo dance: rhythmic bounce, side-step, sway, arm pumps, notes & sparkles
      const phase = t / 190;
      const groove = Math.sin(phase);
      const bounce = Math.abs(Math.sin(phase));
      const beat = Math.floor(t / 380) % 4;
      body.x = groove * 5.5 * scaleX;
      body.y = 10 - bounce * 5.5 * scaleY;
      body.setAngle(groove * 9);
      body.setFlipX(beat === 2);
      if (!away) {
        const leftArmUp = beat % 2 === 0;
        hand(-12 + groove * 2, leftArmUp ? -24 - bounce * 4 : -8);
        hand(9 + groove * 2, leftArmUp ? -8 : -24 - bounce * 4);
      }
      // Subtle floor groove shadow ring & celebratory sparkles + music notes
      px(0xffd84a, -10 + groove * 4, 15, 4, 2, 0.35 + bounce * 0.35);
      px(0x5eead4, 6 + groove * 4, 15, 4, 2, 0.35 + bounce * 0.35);
      for (let i = 0; i < 3; i++) {
        const sp = (t / 700 + i / 3) % 1;
        const sx = Math.sin(sp * Math.PI * 2 + i * 2.1) * 18;
        const sy = -18 - sp * 28;
        px(i % 2 === 0 ? 0xffd84a : 0xf472b6, sx, sy, 3, 3, 1 - sp);
      }
      notes(3);
      break;
    }
    case 'duet': {
      // Synchronized couple dance: smooth waltz/swing sway, gentle dip, joined hands, twirl accent & hearts + notes
      const phase = t / 300;
      const sway = Math.sin(phase) * 5;
      const stepBounce = Math.abs(Math.sin(phase * 2));
      const twirl = (t % 3800) > 3150;
      const twirlTilt = twirl ? Math.sin(((t % 3800) - 3150) / 650 * Math.PI) * 18 : 0;

      body.x = (pairSide * 2 * settle + sway) * scaleX;
      body.y = 10 - stepBounce * 4.5 * scaleY;
      body.setAngle(Math.sin(phase) * 7 + pairSide * twirlTilt * 0.6);

      // Joined hand reaching toward partner + graceful raised outer arm
      const innerX = pairSide > 0 ? 10 : -14;
      const outerX = pairSide > 0 ? -13 : 9;
      hand(innerX + sway, -12 - stepBounce * 2);
      hand(outerX + sway, twirl ? -26 - stepBounce * 3 : -18 + Math.cos(phase) * 4);

      // Warm golden floor glow & floating notes + hearts
      px(0xffd84a, body.x - 9, 15, 18, 2, 0.25 + stepBounce * 0.2);
      for (let i = 0; i < 3; i++) {
        const sp = (t / 900 + i / 3) % 1;
        const sx = pairSide * 4 + Math.sin(sp * Math.PI * 2 + i * 2) * 16;
        const sy = -16 - sp * 30;
        px(i === 0 ? 0xffd84a : i === 1 ? 0x5eead4 : 0xf472b6, sx, sy, 3, 3, 1 - sp);
      }
      notes(2);
      if (t > 400) hearts(2);
      break;
    }
    case 'hug': {
      body.x = pairSide * 3 * settle * scaleX;
      if (t > 450) hearts(3);
      break;
    }
    case 'kiss': {
      body.setAngle(pairSide * 14 * Math.min(1, t / 700));
      body.x = pairSide * 2 * settle * scaleX;
      if (t > 650) hearts(4);
      break;
    }
    case 'cuddle': {
      body.setAngle(pairSide * 8 * settle);
      body.y = 10 + step(900) * scaleY;
      if (t > 700) hearts(2);
      break;
    }
  }
}
