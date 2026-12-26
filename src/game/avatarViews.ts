import { normalizeAngle } from '../data/directionalSprites';

export const EIGHT_VIEW_WIDTH = 72;
export const EIGHT_VIEW_HEIGHT = 164;
export const EIGHT_VIEW_SEATED_HIP_Y = 94;

/** The sheets proceed clockwise from front in 45-degree increments. */
export function eightViewIndex(angle: number): number {
  return Math.round(normalizeAngle(angle) / 45) % 8;
}
