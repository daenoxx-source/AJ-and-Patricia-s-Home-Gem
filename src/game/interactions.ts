/**
 * Interaction points: where a character goes, which way they face and what they use.
 * Everything is derived from the furniture list, so moved or new furniture works too.
 * No Phaser here, so it can be tested on its own.
 */
import { DOORWAYS, ROOM_ZONES } from '../data/defaultHouse';
import { getCustomSpriteSpec } from '../data/customFurnitureSprites';
import { getDirectionalOverride, normalizeAngle, rotationToFacing } from '../data/directionalSprites';
import { Dir, FurnitureItem, PlayerAction, RoomId } from '../types/game';
import { findPathAStar, GridPoint } from './pathfinding';
import {
  bedAnchors,
  chairAnchors,
  furnitureApproachBounds,
  furnitureCollisionCells,
  furnitureSurfacePosition,
  sofaAnchors,
  sizeOf,
} from './spatial';

export const SEATS = ['sofa', 'chair', 'reading_chair', 'bench', 'stool', 'ottoman', 'theater_seat'];
export const COUPLE: PlayerAction[] = ['hug', 'kiss', 'cuddle', 'hold', 'duet'];

export function isDeckSeat(item: FurnitureItem): boolean {
  const key = getCustomSpriteSpec(item)?.key;
  return SEATS.includes(item.item_type) && (key === 'furn_deck_swing' || key === 'furn_deck_bench');
}

export function isAvailableForItem(kind: PlayerAction, item: FurnitureItem): boolean {
  if (item.room === 'bathroom') {
    if (item.item_type === 'bathtub') return kind === 'bathe' || kind === 'shower';
    if (item.item_type === 'toilet') return kind === 'toilet';
    if (item.item_type === 'basin') return kind === 'toothbrush' || kind === 'wash_face';
    return false;
  }
  if (item.room === 'kitchen' && kind === 'sip') return item.item_type === 'chair';
  if (kind === 'laundry') return false;
  if (kind === 'listen') return isMusicPlayer(item);
  if (kind === 'game') return !isMusicPlayer(item);
  return true;
}

export function isMusicPlayer(item: FurnitureItem): boolean {
  const key = `${item.id} ${item.spriteKey ?? ''} ${item.label ?? ''}`.toLowerCase();
  return (
    key.includes('record_player') ||
    key.includes('gramophone') ||
    key.includes('radio') ||
    key.includes('music player') ||
    key.includes('music_player')
  );
}

/** kind, label, furniture it needs */
export const ACTIVITIES: [PlayerAction, string, string[]][] = [
  ['watch', 'Watch movie', ['sofa']],
  ['sit', 'Sit', SEATS],
  ['lie', 'Sleep', ['bed']],
  ['cook', 'Cook', ['stove']],
  ['wash_dishes', 'Wash dishes', ['sink']],
  ['open_fridge', 'Open fridge', ['fridge']],
  ['eat', 'Eat', ['chair']],
  ['sip', 'Drink', ['chair', 'coffee_table', 'side_table', 'island', 'fridge']],
  ['read', 'Read a book', ['sofa', 'reading_chair', 'bookshelf_classics']],
  ['warm', 'Warm hands', ['fireplace']],
  ['log', 'Add log', ['fireplace']],
  ['shower', 'Take a shower', ['bathtub']],
  ['bathe', 'Take a bath', ['bathtub']],
  ['relax', 'Relax in bath', ['bathtub']],
  ['toilet', 'Use toilet', ['toilet']],
  ['flush', 'Flush toilet', ['toilet']],
  ['laundry', 'Sort laundry', ['basket']],
  ['toothbrush', 'Brush teeth', ['basin']],
  ['wash', 'Wash hands', ['basin']],
  ['wash_face', 'Wash face', ['basin']],
  ['mirror', 'Check appearance', ['basin']],
  ['stargaze', 'Look through telescope', ['telescope']],
  ['sweep', 'Sweep', ['rug']],
  ['water', 'Water plant', ['plant', 'tall_plant', 'herbs']],
  ['popcorn', 'Get popcorn', ['popcorn_stand']],
  ['write', 'Write', ['desk']],
  ['admire', 'Admire art', ['painting']],
  ['time', 'Check time', ['clock']],
  ['play', 'Play with Lucy', ['cat_tree', 'cat_bed']],
  ['dress', 'Change clothes', ['wardrobe', 'coat_rack', 'shoe_rack']],
  ['listen', 'Play Spotify', ['console']],
  ['game', 'Play games', ['coffee_table', 'console', 'tv']],
  ['tidy', 'Tidy up', ['shelf', 'nightstand', 'rack']],
];

export interface Spot {
  /** furniture id + slot: only one player at a time */
  id: string;
  item: FurnitureItem;
  /** where the character is drawn (may be on the furniture) */
  x: number;
  y: number;
  face: Dir;
  /** walkable tiles to walk to before using it */
  approach: GridPoint[];
  /** lower is preferred */
  rank: number;
  /** Distance from a standing interaction point to the furniture. */
  approachDistance?: number;
}

export { sizeOf } from './spatial';

export const roomAt = (x: number, y: number): RoomId | undefined =>
  (x >= 28 && x <= 32 && y >= 14 && y <= 20) ? 'living'
    : (Object.keys(ROOM_ZONES) as RoomId[]).find((id) => {
      const z = ROOM_ZONES[id];
      return x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY;
    });

export function makeWalkable(
  furniture: FurnitureItem[],
  extraOccupied: GridPoint[] = [],
) {
  const solid = new Set<string>();
  for (const f of furniture) {
    if (f.item_type === 'rug') continue;
    for (const c of furnitureCollisionCells(f)) {
      for (let x = c.x; x < c.x + c.w; x++) for (let y = c.y; y < c.y + c.h; y++) solid.add(`${x},${y}`);
    }
  }
  for (const point of extraOccupied) solid.add(`${Math.round(point.x)},${Math.round(point.y)}`);
  return (x: number, y: number) =>
    !solid.has(`${x},${y}`) &&
    (!!roomAt(x, y) || DOORWAYS.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d));
}

/** tiles between a point and a footprint */
export const reach = (f: FurnitureItem, p: GridPoint) => {
  const [w, h] = sizeOf(f);
  return (
    Math.max(f.grid_x - p.x, 0, p.x - (f.grid_x + w - 1)) + Math.max(f.grid_y - p.y, 0, p.y - (f.grid_y + h - 1))
  );
};

export function isNearFurniture(f: FurnitureItem, p: GridPoint): boolean {
  const bounds = furnitureApproachBounds(f);
  const distance = Math.max(bounds.x - p.x, 0, p.x - (bounds.x + bounds.w - 1))
    + Math.max(bounds.y - p.y, 0, p.y - (bounds.y + bounds.h - 1));
  return reach(f, p) <= 1 || distance <= 1;
}

/** direction from one point to another */
export const toward = (from: GridPoint, to: GridPoint): Dir => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down';
};

const centre = (f: FurnitureItem): GridPoint => {
  const [w, h] = sizeOf(f);
  return { x: f.grid_x + (w - 1) / 2, y: f.grid_y + (h - 1) / 2 };
};

/** Heading in degrees: down = 0, right = 90, up = 180, left = 270. */
export function seatFacingAngle(f: FurnitureItem): number {
  const spec = getCustomSpriteSpec(f);
  const directional = spec && getDirectionalOverride(spec.key, f.rotation);
  if (directional) {
    const base = { front: 0, right: 90, back: 180, left: 270 }[directional.facing];
    return normalizeAngle(Boolean(spec?.flipX) !== Boolean(f.flipX) ? -base : base);
  }
  const base = spec?.key.endsWith('_back') ? 180 : 0;
  return normalizeAngle(base - f.rotation);
}

/** Cardinal direction for walking and action props. */
export function seatFacing(f: FurnitureItem): Dir {
  const facing = rotationToFacing(seatFacingAngle(f));
  return facing === 'front' ? 'down' : facing === 'back' ? 'up' : facing;
}

/** a TV or cinema screen further up the same room */
export const screenFor = (seat: FurnitureItem, furniture: FurnitureItem[]) =>
  furniture.find(
    (f) =>
      (f.item_type === 'tv' || f.item_type === 'cinema_screen') &&
      f.room === seat.room &&
      f.grid_y < seat.grid_y
  );

/** Free approach tiles around an item, inside the same room. */
function around(f: FurnitureItem, walkable: (x: number, y: number) => boolean): GridPoint[] {
  const bounds = furnitureApproachBounds(f);
  const fx0 = bounds.x;
  const fy0 = bounds.y;
  const fx1 = bounds.x + bounds.w - 1;
  const fy1 = bounds.y + bounds.h - 1;
  const out: GridPoint[] = [];
  const maxRing = furnitureCollisionCells(f).length ? 3 : 5;
  for (let ring = 1; ring <= maxRing; ring++) {
    for (let x = fx0 - ring; x <= fx1 + ring; x++)
      for (let y = fy0 - ring; y <= fy1 + ring; y++) {
        const dist = Math.max(fx0 - x, 0, x - fx1) + Math.max(fy0 - y, 0, y - fy1);
        if (dist === ring && roomAt(x, y) === f.room && walkable(x, y)) out.push({ x, y });
      }
  }
  return out;
}

export function spotsFor(kind: PlayerAction, furniture: FurnitureItem[]): Spot[] {
  const types = ACTIVITIES.find((a) => a[0] === kind)?.[2];
  if (!types) return [];
  const walkable = makeWalkable(furniture);
  const tables = furniture.filter((f) => ['dining_table', 'desk', 'island', 'coffee_table'].includes(f.item_type));
  const out: Spot[] = [];

  for (const f of furniture) {
    if (!types.includes(f.item_type)) continue;
    if (!isAvailableForItem(kind, f)) continue;
    const [w, h] = sizeOf(f);
    const approach = around(f, walkable);
    const bounds = furnitureApproachBounds(f);
    const addStanding = (id: string, p: GridPoint, face: Dir, rank = 0) => {
      const approachDistance = Math.max(bounds.x - p.x, 0, p.x - (bounds.x + bounds.w - 1))
        + Math.max(bounds.y - p.y, 0, p.y - (bounds.y + bounds.h - 1));
      out.push({ id, item: f, x: p.x, y: p.y, face, approach: [p], rank, approachDistance });
    };
    const seatUse = kind === 'sit' || kind === 'watch' || kind === 'read' || kind === 'eat'
      || (kind === 'sip' && f.item_type === 'chair');
    const add = (slot: number, x: number, y: number, face: Dir, rank = 0, ap = approach) => {
      const available = seatUse
        ? ap.filter((p) => p.x !== Math.round(x) || p.y !== Math.round(y))
        : ap;
      if (available.length) out.push({ id: `${f.id}#${slot}`, item: f, x, y, face, approach: available, rank });
    };
    const rotFacing = rotationToFacing(f.rotation ?? 0);
    const rotDir: Dir = rotFacing === 'back' ? 'up' : rotFacing === 'front' ? 'down' : rotFacing;
    if (f.item_type === 'bed') {
      for (const anchor of bedAnchors(f)) add(anchor.slot, anchor.x, anchor.y, rotDir, anchor.rank);
    } else if (seatUse && f.item_type === 'sofa') {
      const screen = screenFor(f, furniture);
      if (kind === 'watch' && !screen) continue;
      const face = seatFacing(f);
      for (const anchor of sofaAnchors(f, face)) add(anchor.slot, anchor.x, anchor.y, anchor.face, anchor.rank);
    } else if (seatUse && SEATS.includes(f.item_type)) {
      const table = tables
        .filter((t) => t.room === f.room && reach(t, { x: f.grid_x, y: f.grid_y }) <= 1)
        .sort((a, b) => Number(b.item_type === 'dining_table') - Number(a.item_type === 'dining_table'))[0];
      if ((kind === 'eat' || kind === 'sip') && table?.item_type !== 'dining_table') continue;
      const face = seatFacing(f);
      for (const anchor of chairAnchors(f, face, table?.item_type ?? null)) {
        add(anchor.slot, anchor.x, anchor.y, anchor.face, anchor.rank);
      }
    } else if (kind === 'bathe' || kind === 'shower' || kind === 'relax') {
      const surface = furnitureSurfacePosition(f, 'interior');
      add(0, surface?.x ?? f.grid_x + (w - 1) / 2, surface?.y ?? f.grid_y + (h - 1) / 2 + 0.2, 'down');
    } else if (f.room === 'kitchen' && (kind === 'cook' || kind === 'wash_dishes' || kind === 'open_fridge')) {
      const front = approach.filter((p) => p.y >= f.grid_y + h && toward(p, centre(f)) === 'up');
      for (const p of front.length ? front : approach) {
        addStanding(`${f.id}#0`, p, toward(p, centre(f)));
      }
    } else if (kind === 'toilet') {
      const face = seatFacing(f);
      const dx = face === 'right' ? 1 : face === 'left' ? -1 : 0;
      const dy = face === 'down' ? 1 : face === 'up' ? -1 : 0;
      const frontApproach = approach.filter((p) =>
        dx > 0 ? p.x >= f.grid_x + w : dx < 0 ? p.x < f.grid_x
          : dy > 0 ? p.y >= f.grid_y + h : p.y < f.grid_y);
      add(0, f.grid_x + (w - 1) / 2 + dx * 0.35, f.grid_y + (h - 1) / 2 + dy * 0.35, face, 0,
        frontApproach.length ? frontApproach : approach);
    } else if (kind === 'pee') {
      const frontApproach = approach.filter((p) => p.y >= f.grid_y + h);
      for (const p of frontApproach.length ? frontApproach : approach) {
        addStanding(`${f.id}#0`, p, 'up');
      }
    } else if (f.item_type === 'basin' && (kind === 'toothbrush' || kind === 'wash_face')) {
      for (const p of approach) {
        addStanding(`${f.id}#0`, p, toward(p, centre(f)));
      }
    } else if (kind === 'stargaze') {
      const direction = rotationToFacing(f.rotation);
      const eyepieceOnLeft = (direction === 'front' || direction === 'left') !== !!f.flipX;
      for (const p of approach) {
        const besideEyepiece = eyepieceOnLeft ? p.x < f.grid_x : p.x >= f.grid_x + w;
        addStanding(`${f.id}#0`, p, toward(p, centre(f)), besideEyepiece ? 0 : 1);
      }
    } else {
      // standing beside it, one spot per free tile, facing straight toward the item center
      const front = kind === 'warm' || kind === 'log' ? approach.filter((p) => p.y >= f.grid_y + h) : [];
      const list = front.length ? front : approach;
      const rank = kind === 'read' ? 1 : 0;
      for (const p of list) {
        addStanding(`${f.id}@${p.x},${p.y}`, p, toward(p, centre(f)), rank);
      }
    }
  }
  return out;
}

export interface Choice {
  spot: Spot;
  stand: GridPoint;
  path: GridPoint[];
}

export interface Occupant {
  spot?: string;
}

/** two ids clash when they are the same slot of the same item */
export const isTaken = (spot: Spot, others: Occupant[]) => others.some((o) => o.spot === spot.id);

export function selectionOptionsForAction(kind: PlayerAction) {
  if (kind === 'read' || kind === 'game') return { nearestAcrossRooms: true, ignoreRank: true };
  if (kind === 'sit') return { ignoreRank: true };
  return undefined;
}

/** best free, reachable spot: same room first, then preference, then walking distance */
export function pickSpot(
  spots: Spot[],
  from: GridPoint,
  room: RoomId,
  furniture: FurnitureItem[],
  others: Array<Occupant & Partial<GridPoint> & { grid_x?: number; grid_y?: number }>,
  options?: { nearestAcrossRooms?: boolean; ignoreRank?: boolean },
): Choice | 'none' | 'taken' | 'unreachable' {
  if (!spots.length) return 'none';
  const free = spots.filter((s) => !isTaken(s, others));
  if (!free.length) return 'taken';
  const here = free.filter((s) => s.item.room === room);
  const pool = !options?.nearestAcrossRooms && here.length ? here : free;
  const walkable = makeWalkable(
    furniture,
    others
      .map((p) => {
        const x = p.grid_x ?? p.x;
        const y = p.grid_y ?? p.y;
        return typeof x === 'number' && typeof y === 'number' ? { x, y } : null;
      })
      .filter((p): p is GridPoint => p !== null),
  );
  let best: (Choice & { score: number }) | undefined;
  // nearest first, so most candidates never need a path search
  const candidates = pool
    .flatMap((spot) => {
      return spot.approach.map((stand) => {
        const gap = Math.max(spot.approachDistance ?? 0, Math.abs(spot.x - stand.x) + Math.abs(spot.y - stand.y));
        return {
          spot,
          stand,
          gap,
          guess: (options?.ignoreRank ? 0 : spot.rank * 1000)
            + Math.abs(stand.x - from.x) + Math.abs(stand.y - from.y) + gap,
        };
      });
    })
    .sort((a, b) => a.guess - b.guess);
  for (const { spot, stand, guess, gap } of candidates) {
    if (best && guess >= best.score) break;
    const at = stand.x === from.x && stand.y === from.y;
    const path = at ? [] : findPathAStar(from, stand, walkable, 2000);
    if (!at && !path.length) continue;
    const score = (options?.ignoreRank ? 0 : spot.rank * 1000) + path.length + gap * 1.01;
    if (!best || score < best.score) best = { spot, stand, path, score };
  }
  return best ?? 'unreachable';
}
