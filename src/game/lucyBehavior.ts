import { FurnitureItem } from '../types/game';
import { furnitureApproachBounds } from './spatial';
import { findPathAStar, GridPoint } from './pathfinding';

export type LucyPose =
  | 'idle' | 'walking' | 'running' | 'sitting' | 'sleeping' | 'stretching'
  | 'grooming' | 'playing' | 'rubbing' | 'purring' | 'eating';

export type LucyActivity =
  | 'wander' | 'explore' | 'run' | 'sit' | 'sleep' | 'stretch'
  | 'groom' | 'play' | 'rest' | 'approach' | 'rub';

export const LUCY_FRAME_WIDTH = 160;
export const LUCY_FRAME_HEIGHT = 140;

export function normalizeLucyPose(pose: string): LucyPose {
  if (pose === 'following') return 'walking';
  switch (pose) {
    case 'idle': case 'walking': case 'running': case 'sitting': case 'sleeping':
    case 'stretching': case 'grooming': case 'playing': case 'rubbing':
    case 'purring': case 'eating': return pose;
    default: return 'sitting';
  }
}

/** Wandering and exploring are more likely than seeking out a person. */
export function chooseLucyActivity(roll: number): LucyActivity {
  if (roll < 0.21) return 'wander';
  if (roll < 0.32) return 'explore';
  if (roll < 0.38) return 'run';
  if (roll < 0.48) return 'sit';
  if (roll < 0.56) return 'sleep';
  if (roll < 0.64) return 'stretch';
  if (roll < 0.72) return 'groom';
  if (roll < 0.8) return 'play';
  if (roll < 0.9) return 'rest';
  if (roll < 0.96) return 'approach';
  return 'rub';
}

export function lucyFrame(pose: LucyPose, elapsedMs: number): number {
  const pair = (first: number, period: number) => first + (Math.floor(elapsedMs / period) % 2);
  switch (pose) {
    case 'walking': return pair(0, 180);
    case 'running': return pair(2, 105);
    case 'idle':
    case 'sitting': return pair(4, 850);
    case 'sleeping': return pair(6, 1100);
    case 'stretching': return pair(8, 700);
    case 'grooming': return pair(10, 360);
    case 'playing': return pair(12, 340);
    case 'purring': return 14;
    case 'rubbing': return 15;
    case 'eating': return 12;
  }
}

/** Walkable tiles around a furniture footprint, including every side. */
export function lucyFurnitureApproaches(furniture: FurnitureItem): GridPoint[] {
  const rect = furnitureApproachBounds(furniture);
  const left = Math.floor(rect.x);
  const top = Math.floor(rect.y);
  const right = Math.ceil(rect.x + rect.w) - 1;
  const bottom = Math.ceil(rect.y + rect.h) - 1;
  const points: GridPoint[] = [];
  for (let x = left; x <= right; x++) points.push({ x, y: top - 1 }, { x, y: bottom + 1 });
  for (let y = top; y <= bottom; y++) points.push({ x: left - 1, y }, { x: right + 1, y });
  return points;
}

/** An empty route means already at a destination; undefined means unreachable. */
export function lucyRoute(
  from: GridPoint,
  candidates: GridPoint[],
  walkable: (x: number, y: number) => boolean,
  occupied: GridPoint[] = [],
): GridPoint[] | undefined {
  const blocked = new Set(occupied.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`));
  const free = (x: number, y: number) => walkable(x, y) && !blocked.has(`${x},${y}`);
  let best: GridPoint[] | undefined;
  for (const candidate of candidates) {
    if (!free(candidate.x, candidate.y)) continue;
    const here = from.x === candidate.x && from.y === candidate.y;
    const path = here ? [] : findPathAStar(from, candidate, free, 2000);
    if (!here && !path.length) continue;
    if (!best || path.length < best.length) best = path;
  }
  return best;
}
