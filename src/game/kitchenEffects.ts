import type Phaser from 'phaser';

export const FRIDGE_DURATION = 4400;
export const SIP_FRIDGE_DURATION = 5600;

export function fridgeOpenAmount(elapsed: number): number {
  return Math.max(0, Math.min(1, elapsed / 700, (FRIDGE_DURATION - elapsed) / 900));
}

/** Doors open 0..700ms, hold 700..2100ms while grabbing chilled drink, then shut 2100..2800ms. */
export function fridgeSipOpenAmount(elapsed: number): number {
  if (elapsed <= 0 || elapsed >= 2800) return 0;
  if (elapsed < 700) return elapsed / 700;
  if (elapsed <= 2100) return 1;
  return (2800 - elapsed) / 700;
}

export function fridgeDrinkGrabbed(elapsed: number): boolean {
  return elapsed >= 1250;
}

type Bounds = { x: number; y: number; width: number; height: number };

export function kitchenEffectPosition(kind: 'cook' | 'wash_dishes', bounds: Bounds, surface?: Bounds) {
  if (surface) return {
    x: surface.x + surface.width * (kind === 'cook' ? 0.64 : 0.5),
    y: surface.y + surface.height * 0.5,
  };
  return {
    x: bounds.x + bounds.width * (kind === 'cook' ? 0.64 : 0.52),
    y: bounds.y + bounds.height * (kind === 'cook' ? 0.43 : 0.42),
  };
}

export function drawDiningMeal(
  g: { fillStyle(color: number): { fillEllipse(x: number, y: number, width: number, height: number): unknown } },
  bounds: { x: number; y: number; width: number; height: number },
  seat: { x: number; y: number },
) {
  const { x, y, width, height } = bounds;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const cx = clamp(seat.x, x + width * 0.15, x + width * 0.85);
  const cy = clamp(seat.y, y + height * 0.2, y + height * 0.45);
  const w = Math.min(18, width * 0.25);
  const h = Math.min(10, height * 0.15);
  g.fillStyle(0x503329).fillEllipse(cx, cy + 1, w + 2, h + 2);
  g.fillStyle(0xf4ead2).fillEllipse(cx, cy, w, h);
  g.fillStyle(0xb35b2d).fillEllipse(cx + w * 0.13, cy, w * 0.38, h * 0.55);
  g.fillStyle(0x6a913f).fillEllipse(cx - w * 0.2, cy, w * 0.28, h * 0.45);
}

export function drawKitchenEffect(
  g: Phaser.GameObjects.Graphics,
  kind: 'open_fridge' | 'sip' | 'cook' | 'wash_dishes',
  bounds: { x: number; y: number; width: number; height: number },
  elapsed: number,
  surface?: Bounds,
  doorRise?: number,
) {
  const { x, y, width: w, height: h } = bounds;
  if (kind === 'open_fridge' || kind === 'sip') {
    const open = kind === 'sip' ? fridgeSipOpenAmount(elapsed) : fridgeOpenAmount(elapsed);
    if (!open) return;
    const left = surface?.x ?? x + w * 0.39;
    const top = surface?.y ?? y + h * 0.28;
    const width = surface?.width ?? w * 0.57;
    const height = surface?.height ?? h * 0.67;
    const rise = doorRise ?? h * 0.14;
    const panel = (px: number, inset: number) => [
      { x: px + inset, y: top + inset },
      { x: px + width - inset, y: top - rise + inset },
      { x: px + width - inset, y: top + height - rise - inset },
      { x: px + inset, y: top + height - inset },
    ];
    g.fillStyle(0x263e39, open).fillPoints(panel(left, 0), true);
    g.fillStyle(0xcbe5d7, open).fillPoints(panel(left, 2), true);
    g.lineStyle(2, 0x75988b, open);
    g.lineBetween(left + 2, top + height * 0.5, left + width - 2, top + height * 0.5 - rise);
    g.fillStyle(0xe4ab69, open).fillRect(left + width * 0.22, top + height * 0.29, 4, 6);
    if (kind !== 'sip' || !fridgeDrinkGrabbed(elapsed)) {
      g.fillStyle(0x38bdf8, open).fillRect(left + width * 0.56, top + height * 0.58, 5, 8);
      g.fillStyle(0xe0f2fe, open).fillRect(left + width * 0.58, top + height * 0.56, 2, 3);
    }
    const doorX = left - open * width;
    g.fillStyle(0x48665b).fillPoints(panel(doorX, 0), true);
    g.fillStyle(0xa9ccbd).fillPoints(panel(doorX, 2), true);
    g.fillStyle(0x5d7a70).fillRect(doorX + width * 0.12, top + height * 0.25, 2, height * 0.22);
    return;
  }
  if (kind === 'cook') {
    const { x: cx, y: cy } = kitchenEffectPosition(kind, bounds, surface);
    const flicker = Math.sin(elapsed / 120) * 2;
    g.fillStyle(0xb72d19).fillTriangle(cx - 6, cy + 2, cx + 6, cy + 2, cx, cy - 9 - flicker);
    g.fillStyle(0xff9d24).fillTriangle(cx - 4, cy + 2, cx + 4, cy + 2, cx + 1, cy - 6 + flicker);
    g.fillStyle(0xffed87).fillTriangle(cx - 2, cy + 2, cx + 2, cy + 2, cx, cy - 3);
    for (let i = 0; i < 4; i++) {
      const phase = (elapsed / 1600 + i / 4) % 1;
      g.fillStyle(0xddddda, 0.65 * (1 - phase));
      g.fillCircle(cx + Math.sin(phase * 5 + i) * 4, cy - 10 - phase * 25, 2 + phase * 3);
    }
    return;
  }
  const { x: cx, y: cy } = kitchenEffectPosition(kind, bounds, surface);
  g.fillStyle(0xdffaff, 0.8);
  for (let i = 0; i < 7; i++) {
    const phase = (elapsed / 1300 + i / 7) % 1;
    g.fillCircle(cx + ((i * 7) % 19) - 9, cy - phase * 13, 1.5 + (i % 3) * 0.6);
  }
}
