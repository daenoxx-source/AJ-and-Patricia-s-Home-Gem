import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

export function sleepMotion(t: number, face: string, together: boolean) {
  const side = face === 'left' ? -1 : face === 'right' ? 1 : 0;
  const cycle = t % 6500;
  const kissing = together && cycle >= 4300 && cycle < 5200;
  const sway = Math.sin(t / 1300) * (together ? 3 : 11);
  return {
    angle: together ? side * (kissing ? 10 : sway) : sway,
    x: together && kissing ? side * 3 : 0,
    kissing,
  };
}

export function sleepZSize(progress: number): number {
  return 3 + Math.round((1 - progress) * 6);
}

export function telescopePose(
  target: { x: number; y: number }, width: number, height: number, progress: number,
) {
  const direction = target.x < 0 ? -1 : 1;
  const angle = direction * 28;
  const radians = angle * Math.PI / 180;
  const eyeX = direction * width * 0.1;
  const eyeY = -height * 0.76;
  let dx = target.x - (eyeX * Math.cos(radians) - eyeY * Math.sin(radians));
  let dy = target.y - (eyeX * Math.sin(radians) + eyeY * Math.cos(radians)) - 10;
  const distance = Math.hypot(dx, dy);
  if (distance > 48) {
    dx *= 48 / distance;
    dy *= 48 / distance;
  }
  const settle = Math.max(0, Math.min(1, progress));
  return { x: dx * settle, y: 10 + dy * settle, angle: angle * settle };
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
  sleepingTogether = false,
  diningMealOnTable = false,
  seatedReading = false,
  bathingSkinColor = 0xe8b088,
  furnitureTarget?: { x: number; y: number },
) {
  const away = face === 'up';
  const towardViewer = face === 'down';
  const left = face === 'left';
  const right = face === 'right';
  const dirX = left ? -1 : right ? 1 : 0;
  const dirY = away ? -1 : towardViewer ? 1 : 0;
  const scaleX = body.displayWidth / 44;
  const scaleY = body.displayHeight / 66;
  const target = furnitureTarget && scaleX > 0 && scaleY > 0
    ? { x: furnitureTarget.x / scaleX, y: furnitureTarget.y / scaleY } : undefined;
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
  const hearts = (n = 3, xBase = 0, yBase = -40) => {
    for (let i = 0; i < n; i++) {
      const p = (t / 1200 + i / n) % 1;
      const x = xBase + Math.sin(i * 3 + p * 4) * 5;
      const y = yBase - p * 16;
      px(0xf0618f, x - 4, y, 4, 4, 1 - p);
      px(0xf0618f, x + 2, y, 4, 4, 1 - p);
      px(0xf0618f, x - 2, y + 2, 6, 6, 1 - p);
    }
  };
  const zzz = () => {
    for (let i = 0; i < 3; i++) {
      const p = (t / 1900 + i / 3) % 1;
      const size = sleepZSize(p);
      const x = 13 + i * 5 + p * 5;
      const y = -40 - p * 20;
      const thickness = Math.max(1, Math.round(size / 4));
      px(0xffffff, x, y, size, thickness, 1 - p);
      px(0xffffff, x + size - thickness, y + thickness, thickness, size - thickness * 2, 1 - p);
      px(0xffffff, x, y + size - thickness, size, thickness, 1 - p);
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
  const hand = (x: number, y: number) =>
    px(kind === 'bathe' || kind === 'shower' ? bathingSkinColor : 0xe8b088, x, y, 4, 4);

  const settle = Math.min(1, t / 350);
  body.setPosition(0, 10).setAngle(0);

  switch (kind) {
    case 'sit': {
      body.y = 10 + (-4 + 4 * settle) * scaleY;
      break;
    }
    case 'lie': {
      // Real supine lying-in-bed pose handles pillow & blanket; keep subtle breathing & hearts/Zzz!
      const motion = sleepMotion(t, face, sleepingTogether);
      const breath = Math.sin(t / 1300) * scaleY * 0.6;
      body.setOrigin(0.5, 0.5).setPosition(sleepingTogether && motion.kissing ? motion.x : 0, breath);
      body.setAngle(sleepingTogether && motion.kissing ? motion.angle * 0.55 : 0);
      if (sleepingTogether) {
        hearts(3, (face === 'left' ? -1 : 1) * 21, -40);
      } else if (Math.sin(t / 1800) > 0.65) {
        zzz();
      }
      break;
    }
    case 'eat': {
      // Real seated eating pose draws fork & arm; only draw table plate if no dining meal on table
      if (!away && !diningMealOnTable) {
        const ox = dirX * 10;
        const oy = dirY * 2;
        px(0x2e1a12, ox - 8, oy - 1, 16, 6);
        px(0xf4ead2, ox - 7, oy, 14, 4);
        px(0x5d824b, ox - 4, oy - 1, 4, 3);
        px(0xc26a32, ox + 1, oy - 1, 4, 3);
      }
      break;
    }
    case 'cook': {
      // Real stirring arm & spoon rendered in poseRenderer; emit cozy steam puffs!
      rise(0xffffff, 2, dirX * 10, away ? -22 : -12, 3, 14, 16);
      body.y = 10 - (step(260) ? scaleY * 0.6 : 0);
      break;
    }
    case 'open_fridge':
    case 'close_fridge': {
      rise(0xe0f2fe, 2, dirX * 10, -16, 2, 10, 12);
      break;
    }
    case 'read': {
      if (t % 2400 < 220 && !away) rise(0xfff8e7, 1, dirX * 6, -18, 2, 6, 8);
      break;
    }
    case 'watch':
    case 'pick_movie': {
      if (t % 6500 < 900) body.y = 10 - step(120) * 1.5 * scaleY;
      if (!away) rise(0xfff3c4, 2, 8, -10, 2, 8, 8);
      break;
    }
    case 'warm': {
      const a = 0.2 + 0.12 * step(260);
      const ox = dirX * 10;
      const oy = away ? -18 : -10;
      px(0xffa23a, ox - 12, oy - 8, 24, 16, a);
      rise(0xffc966, 2, ox, oy - 4, 2, 14, 12);
      break;
    }
    case 'log': {
      rise(0xffb52e, 5, dirX * 10, -16, 3, 18, 16);
      break;
    }
    case 'bathe': {
      // Real soaking-in-tub pose (bare shoulders, sponge, foam) rendered by poseRenderer; add cute bubbles & ducky!
      const s = t / 1000;
      rise(0xbfe6f2, 5, 0, -14, 3, 30, 24);
      if (s > 2.2) {
        const d = step(650) * 2;
        px(0xffd84a, 14, -4 + d, 8, 5);
        px(0xffd84a, 18, -8 + d, 5, 5);
        px(0xe8822c, 23, -6 + d, 2, 2);
      }
      break;
    }
    case 'shower':
    case 'condition_hair': {
      body.y = 10 + Math.sin(t / 450) * scaleY * 0.6;
      if (kind === 'condition_hair') rise(0xe0f2fe, 3, 0, -28, 2, 14, 12);
      break;
    }
    case 'relax': {
      body.y = 10 + Math.sin(t / 900) * scaleY * 0.6;
      for (let i = 0; i < 4; i++) {
        const p = (t / 1800 + i / 4) % 1;
        px(0xbfe6f2, -12 + i * 8, -12 - p * 14, 3, 3, 1 - p);
      }
      break;
    }
    case 'toilet':
    case 'poop':
    case 'pee': {
      body.y = 10 + Math.sin(t / 700) * scaleY * 0.3;
      break;
    }
    case 'flush': {
      rise(0x8cc7d8, 5, dirX * 6, -12, 3, 12, 16);
      break;
    }
    case 'wash':
    case 'wash_dishes': {
      const ox = dirX * 10;
      const oy = away ? -18 : -6;
      if (kind === 'wash') {
        px(0x8cc7d8, ox - 1, oy - 4, 2, 8, 0.85);
        rise(0xffffff, 3, ox, oy - 2, 2, 12, 12);
      } else {
        rise(0xffffff, 2, ox, oy - 2, 2, 12, 10);
      }
      body.y = 10 - (step(200) ? scaleY * 0.6 : 0);
      break;
    }
    case 'wash_face': {
      const ox = dirX * 6;
      rise(0xbfe6f2, 4, ox, -14, 3, 14, 14);
      body.y = 10 - (step(240) ? scaleY * 0.6 : 0);
      break;
    }
    case 'toothbrush': {
      const ox = dirX * 6;
      const brushY = away ? -31 : -18;
      rise(0xffffff, 3, ox, brushY, 2, 10, 10);
      body.y = 10 - (step(260) ? scaleY * 0.5 : 0);
      break;
    }
    case 'stargaze': {
      if (furnitureTarget) {
        const pose = telescopePose(furnitureTarget, body.displayWidth, body.displayHeight, settle);
        body.setPosition(pose.x, pose.y).setAngle(pose.angle);
      } else {
        body.setAngle((dirX || 1) * 28 * settle);
        body.x = (dirX || 1) * 4 * scaleX * settle;
        body.y = 10 + 3 * scaleY * settle;
      }
      break;
    }
    case 'mirror': {
      body.setAngle(Math.sin(t / 700) * 1.2);
      if (t % 2800 < 500) rise(0xffe7a3, 2, dirX * 4, -36, 2, 10, 8);
      break;
    }
    case 'face_mask': {
      rise(0xbbf7d0, 3, dirX * 4, -22, 2, 14, 12);
      break;
    }
    case 'sweep': {
      const ox = target?.x ?? dirX * 6;
      const oy = target?.y ?? 10;
      rise(0xcbb89a, 3, ox, oy, 2, 24, 8);
      break;
    }
    case 'water': {
      const to = left ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        if (target) {
          const progress = (t / 700 + i / 3) % 1;
          px(0x8cc7d8, to * 19 + (target.x - to * 19) * progress,
            -8 + (target.y + 8) * progress - Math.sin(progress * Math.PI) * 4, 2, 3);
        } else {
          px(0x8cc7d8, to * (19 + i * 2), -8 + ((t / 10 + i * 8) % 16), 2, 3);
        }
      }
      break;
    }
    case 'popcorn': {
      rise(0xfff3c4, 3, dirX * 6, -14, 2, 12, 12);
      break;
    }
    case 'write': {
      if (t % 1800 < 400) rise(0xfff8e7, 2, dirX * 8, -12, 2, 10, 8);
      break;
    }
    case 'admire': {
      rise(0xffd84a, 3, dirX * 6, -30, 2, 22, 16);
      break;
    }
    case 'time': {
      if (t % 2000 < 400) rise(0xfff8e7, 1, dirX * 6, -24, 2, 6, 8);
      break;
    }
    case 'play': {
      const x = Math.sin(t / 200) * 10;
      px(0xf0618f, x + dirX * 8, -10 + step(220) * 2, 3, 3, 0.85);
      rise(0xfbcfe8, 2, dirX * 6, -14, 2, 12, 12);
      break;
    }
    case 'dress': {
      rise(0xffffff, 5, 0, 2, 2, 26, 32);
      body.x = (step(320) ? 0.8 : -0.8) * scaleX;
      break;
    }
    case 'game': {
      body.y = 10 - (step(220) ? scaleY * 0.45 : 0);
      break;
    }
    case 'sip': {
      if (t >= 1900 && t < 4850) {
        const sipCycle = (t - 1900) % 1475;
        const lift = Math.max(0, Math.sin((sipCycle / 1475) * Math.PI));
        if (lift > 0.45) rise(0xbae6fd, 2, dirX * 7, -24, 2, 8, 12);
      }
      break;
    }
    case 'tidy': {
      const ox = target?.x ?? dirX * 10;
      const oy = target?.y ?? -9;
      rise(0xffe7a3, 2, ox, oy, 2, 16, 12);
      break;
    }
    case 'brew': {
      rise(0xf5f5f4, 3, dirX * 10, -18, 3, 12, 18);
      break;
    }
    case 'bake':
    case 'prep_lunch': {
      rise(0xfef3c7, 3, dirX * 10, -14, 3, 14, 16);
      body.y = 10 - (step(260) ? scaleY * 0.5 : 0);
      break;
    }
    case 'make_bed':
    case 'change_pillowcases': {
      rise(0xfff8e7, 3, dirX * 8, -10, 2, 18, 12);
      body.y = 10 + Math.sin(t / 300) * scaleY * 0.5;
      break;
    }
    case 'sketch': {
      if (t % 1600 < 500) rise(0xfde68a, 2, dirX * 8, -18, 2, 12, 10);
      break;
    }
    case 'stretch': {
      body.y = 10 - Math.abs(Math.sin(t / 550)) * scaleY * 2;
      rise(0x99f6e4, 2, 0, -24, 2, 18, 12);
      break;
    }
    case 'breathe': {
      const pulse = 0.2 + 0.18 * Math.sin(t / 1200);
      px(0xbae6fd, -16, -24, 32, 24, pulse * 0.35);
      rise(0xe0f2fe, 2, 0, -18, 2, 20, 16);
      break;
    }
    case 'fresh_air': {
      rise(0xdcfce7, 2, 0, -16, 2, 24, 14);
      break;
    }
    case 'clean_litter': {
      rise(0xfde68a, 2, dirX * 8, -4, 2, 14, 10);
      break;
    }
    case 'brush_lucy': {
      hearts(2);
      break;
    }
    case 'compliment':
    case 'gift': {
      hearts(3);
      rise(0xfde68a, 2, dirX * 8, -22, 2, 16, 14);
      break;
    }
    case 'laundry': {
      // Real folded towel & two-hand folding pose rendered by poseRenderer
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
    case 'pet': {
      // Real crouching stroking pose rendered by poseRenderer; emit cozy hearts!
      hearts(2);
      break;
    }
    case 'feed': {
      // Real crouching kibble-bag pose rendered by poseRenderer; emit falling kibble stream!
      const tx = target?.x ?? (dirX || 1) * 22;
      const ty = target?.y ?? (away ? -5 : 8);
      const bx = Math.max(-28, Math.min(28, tx * 0.65));
      const by = Math.min(-12, ty - 22);
      for (let i = 0; i < 4; i++) {
        const p = (t / 700 + i / 4) % 1;
        px(0x8a5530, bx + (tx - bx) * p - 1, by + 7 + (ty - by - 7) * p, 3, 3);
      }
      break;
    }
    case 'hold': {
      body.x = pairSide * 2 * settle * scaleX;
      if (t > 600) hearts(1);
      break;
    }
    case 'dance': {
      // Real articulated dance arms rendered by poseRenderer; add rhythmic groove & sparkles!
      const phase = t / 190;
      const groove = Math.sin(phase);
      const bounce = Math.abs(Math.sin(phase));
      body.x = groove * 4.5 * scaleX;
      body.y = 10 - bounce * 4.5 * scaleY;
      body.setAngle(groove * 6);
      body.setFlipX(false);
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
      body.y = 10 - stepBounce * 4 * scaleY;
      body.setAngle(Math.sin(phase) * 5 + pairSide * twirlTilt * 0.4);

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
