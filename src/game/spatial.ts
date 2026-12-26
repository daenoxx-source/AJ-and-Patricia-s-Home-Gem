import { getCustomSpriteSpec } from '../data/customFurnitureSprites';
import { SIZES } from '../data/defaultHouse';
import { SPRITE_ATLAS } from './spriteAtlas';
import { Dir, FurnitureItem, FurnitureType, PlayerAction } from '../types/game';

export const WORLD_TILE_SIZE = 32;
export const KITCHEN_DINING_SEAT_RISE = 0.3;

export function diningSeatDepth(seatDepth: number, tableDepth: number, behindTable: boolean): number {
  return Math.max(seatDepth + 0.3, tableDepth + (behindTable ? -0.5 : 0.5));
}

export interface CharacterDimensions {
  originalWidth: number;
  originalHeight: number;
  renderedWidth: number;
  renderedHeight: number;
  scale: number;
  collisionWidth: number;
  collisionHeight: number;
  origin: 'bottom-center';
}

export interface GridRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FurnitureGeometry {
  footprint: GridRect;
  renderedWidth: number;
  renderedHeight: number;
  collision: GridRect;
  origin: 'bottom-center';
  rotation: number;
}

export interface InteractionAnchor {
  id: string;
  slot: number;
  x: number;
  y: number;
  face: Dir;
  rank: number;
}

export interface SeatArtwork {
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  flipX: boolean;
  directional: boolean;
}

/** Cushion position in world pixels, measured against the actual furniture artwork. */
export function seatSurfacePosition(
  f: FurnitureItem,
  art: SeatArtwork,
  slot: number,
  count: number,
  face: Dir,
): { x: number; y: number } {
  const key = getCustomSpriteSpec(f)?.key;
  const seatY = art.directional ? 0.62
    : key === 'furn_theater_sectional_sofa' ? 0.4
      : key === 'furn_deck_swing' ? 0.72
        : f.item_type === 'toilet' ? 0.6 : 0.65;
  const fraction = count > 1 ? Math.max(0, Math.min(1, slot / (count - 1))) : 0.5;
  const sideView = art.directional && (face === 'left' || face === 'right');
  let nx = count === 1 || sideView ? 0.5
    : key === 'furn_deck_swing' ? 0.39 + fraction * 0.22
    : key === 'furn_theater_sectional_sofa' && !art.directional ? 0.38 + fraction * 0.4
      : 0.28 + fraction * 0.44;
  const ny = sideView && count > 1 ? 0.45 + fraction * 0.25 : seatY;
  if (art.flipX) nx = 1 - nx;
  const dx = (nx - 0.5) * art.width;
  const dy = (ny - 0.5) * art.height;
  const radians = art.angle * Math.PI / 180;
  return {
    x: art.x + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: art.y + dx * Math.sin(radians) + dy * Math.cos(radians),
  };
}

export function characterDimensions(who: 'aj' | 'pat'): CharacterDimensions {
  const frame = who === 'aj' ? 'aj_down' : 'pat_down';
  const [, , originalWidth, originalHeight] = SPRITE_ATLAS[frame];
  const scale = 0.43;
  return {
    originalWidth,
    originalHeight,
    renderedWidth: originalWidth * scale,
    renderedHeight: originalHeight * scale,
    scale,
    collisionWidth: 18,
    collisionHeight: 10,
    origin: 'bottom-center',
  };
}

export function sizeOf(f: FurnitureItem): [number, number] {
  const [baseWidth, baseHeight] = SIZES[f.item_type] ?? [1, 1];
  const width = f.w ?? baseWidth;
  const height = f.h ?? baseHeight;
  const scale = f.scale ?? 1;
  const rotation = (((f.rotation ?? 0) % 180) + 180) % 180;
  const swapped = rotation >= 45 && rotation < 135;
  return swapped ? [height * scale, width * scale] : [width * scale, height * scale];
}

export function furnitureGeometry(f: FurnitureItem): FurnitureGeometry {
  const [width, height] = sizeOf(f);
  const spec = getCustomSpriteSpec(f);
  const scale = f.scale ?? 1;
  let renderedWidth = width * WORLD_TILE_SIZE;
  let renderedHeight = height * WORLD_TILE_SIZE;
  if (spec) {
    renderedWidth = spec.drawW * scale;
    renderedHeight = spec.drawH * scale;
  }
  return {
    footprint: { x: f.grid_x, y: f.grid_y, w: width, h: height },
    renderedWidth,
    renderedHeight,
    collision: { x: f.grid_x, y: f.grid_y, w: width, h: height },
    origin: 'bottom-center',
    rotation: f.rotation ?? 0,
  };
}

export function gridToWorld(gridX: number, gridY: number): { x: number; y: number } {
  return { x: (gridX + 0.5) * WORLD_TILE_SIZE, y: (gridY + 0.5) * WORLD_TILE_SIZE };
}

export function worldToGrid(worldX: number, worldY: number): { x: number; y: number } {
  return { x: Math.floor(worldX / WORLD_TILE_SIZE), y: Math.floor(worldY / WORLD_TILE_SIZE) };
}

export function furnitureContains(
  geometry: FurnitureGeometry,
  gridX: number,
  gridY: number,
  margin = 0.15,
): boolean {
  const c = geometry.collision;
  return (
    gridX >= c.x + margin &&
    gridX < c.x + c.w - margin &&
    gridY >= c.y + margin &&
    gridY < c.y + c.h - margin
  );
}

export function facingToward(fromX: number, fromY: number, toX: number, toY: number): Dir {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

function addAnchor(
  f: FurnitureItem,
  slot: number,
  x: number,
  y: number,
  face: Dir,
  rank = 0,
): InteractionAnchor {
  return { id: `${f.id}#${slot}`, slot, x, y, face, rank };
}

export function bedAnchors(f: FurnitureItem): InteractionAnchor[] {
  const g = furnitureGeometry(f);
  const { x, y, w, h } = g.footprint;
  if (w >= h) {
    return [
      addAnchor(f, 0, x + Math.min(0.45, w * 0.2), y + Math.min(1.1, h * 0.4), 'down'),
      addAnchor(f, 1, x + Math.max(w - 1.45, w * 0.55), y + Math.min(1.1, h * 0.4), 'down'),
    ];
  }
  return [
    addAnchor(f, 0, x + (w - 1) / 2, y + Math.min(0.6, h * 0.25), 'down'),
    addAnchor(f, 1, x + (w - 1) / 2, y + Math.max(h - 1.4, h * 0.55), 'down'),
  ];
}

export function sofaAnchors(f: FurnitureItem, face: Dir = 'down'): InteractionAnchor[] {
  const g = furnitureGeometry(f);
  const { x, y, w, h } = g.footprint;
  if (w >= h) {
    const anchorY = y + (h - 1) / 2 + 0.15;
    return [
      addAnchor(f, 0, x + 0.35, anchorY, face),
      addAnchor(f, 1, x + (w - 1) / 2, anchorY, face),
      addAnchor(f, 2, x + Math.max(w - 1.35, 1.35), anchorY, face),
    ];
  }
  return [
    addAnchor(f, 0, x + (w - 1) / 2, y + Math.min(0.5, h * 0.2), face),
    addAnchor(f, 1, x + (w - 1) / 2, y + (h - 1) / 2, face),
    addAnchor(f, 2, x + (w - 1) / 2, y + Math.max(h - 1.4, h * 0.55), face),
  ];
}

export function chairAnchors(
  f: FurnitureItem,
  face: Dir,
  tableType: FurnitureType | null = null,
): InteractionAnchor[] {
  const g = furnitureGeometry(f);
  const { x, y, w, h } = g.footprint;
  const diningRise = f.room === 'kitchen' && f.item_type === 'chair' && tableType === 'dining_table'
    ? KITCHEN_DINING_SEAT_RISE : 0;
  const anchorY = y + (h - 1) / 2 + 0.1 - diningRise;
  const length = Math.max(w, h);
  const seatCount = getCustomSpriteSpec(f)?.key === 'furn_deck_swing' ? 2
    : f.item_type === 'bench' && length >= 2 ? Math.min(3, Math.max(2, Math.floor(length))) : 1;
  if (seatCount === 1) {
    return [addAnchor(f, 0, x + (w - 1) / 2, anchorY, face)];
  }
  const offsets = seatCount === 2
    ? [0.25, length - 1.25]
    : [0.25, (length - 1) / 2, length - 1.25];
  return offsets.map((offset, slot) => addAnchor(f, slot,
    w >= h ? x + offset : x + (w - 1) / 2,
    w >= h ? anchorY : y + offset + 0.1,
    face, tableType === 'dining_table' ? 0 : 1));
}
