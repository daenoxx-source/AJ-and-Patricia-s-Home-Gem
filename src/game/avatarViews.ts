import { normalizeAngle } from '../data/directionalSprites';
import type { Dir } from '../types/game';

export const EIGHT_VIEW_WIDTH = 72;
export const EIGHT_VIEW_HEIGHT = 164;
export const EIGHT_VIEW_SEATED_HIP_Y = 94;

export function diningSeatCropHeight(
  height: number,
  sprite: 'eight' | 'front' | 'atlas' | 'fallback',
): number {
  if (sprite === 'eight') return EIGHT_VIEW_SEATED_HIP_Y + 4;
  if (sprite === 'front') return Math.round((height - 18) * 0.69) + 4;
  return Math.round(height * (sprite === 'fallback' ? 0.875 : 0.72));
}

/** The sheets proceed clockwise from front in 45-degree increments. */
export function eightViewIndex(angle: number): number {
  return Math.round(normalizeAngle(angle) / 45) % 8;
}

/** Two steps per row: front first, then back. Side views use the original art. */
export function walkingFrameIndex(dir: Dir, step: number): number | undefined {
  if ((dir !== 'down' && dir !== 'up') || (step !== 1 && step !== 2)) return undefined;
  return (dir === 'up' ? 2 : 0) + step - 1;
}
