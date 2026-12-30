import { getCustomSpriteSpec } from '../data/customFurnitureSprites';
import { SIZES } from '../data/defaultHouse';
import measurements from '../data/furnitureMeasurements.json';
import { getDirectionalOverride, rotationToFacing } from '../data/directionalSprites';
import { Dir, FurnitureItem, FurnitureType, PlayerAction } from '../types/game';

export const WORLD_TILE_SIZE = 32;
export const KITCHEN_DINING_SEAT_RISE = 0.3;

export function diningSeatDepth(seatDepth: number, tableDepth: number, behindTable: boolean): number {
  return Math.max(seatDepth + 0.3, tableDepth + (behindTable ? -0.5 : 0.5));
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
  collisions: GridRect[];
  origin: 'bottom-center';
  rotation: number;
}

interface ArtworkRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FurnitureMeasurement {
  src: string;
  sourceWidth: number;
  sourceHeight: number;
  surfaces: { kind: string; bounds: ArtworkRect; rise?: number; inferred?: boolean }[];
  projectedCollision: ArtworkRect[];
}

const furnitureMeasurements: Record<string, FurnitureMeasurement> = measurements;

function measurementFor(f: FurnitureItem, directional = false): FurnitureMeasurement | undefined {
  const spec = getCustomSpriteSpec(f);
  if (!spec) return undefined;
  const override = directional ? getDirectionalOverride(spec.key, f.rotation) : undefined;
  if (override) return furnitureMeasurements[override.texKey];
  const measurement = furnitureMeasurements[f.spriteKey ?? f.id] ?? furnitureMeasurements[f.id];
  return measurement?.src === spec.src ? measurement : undefined;
}

function measuredArtwork(f: FurnitureItem) {
  const spec = getCustomSpriteSpec(f);
  if (!spec) return undefined;
  const directional = getDirectionalOverride(spec.key, f.rotation);
  const measurement = measurementFor(f, !!directional);
  if (!measurement) return undefined;
  const scale = f.scale ?? 1;
  const boxWidth = directional ? Math.max(spec.drawW, spec.drawH) : spec.drawW;
  const factor = Math.min(boxWidth / measurement.sourceWidth, spec.drawH / measurement.sourceHeight);
  const width = (spec.mode === 'stretch' ? spec.drawW : measurement.sourceWidth * factor) * scale;
  const height = (spec.mode === 'stretch' ? spec.drawH : measurement.sourceHeight * factor) * scale;
  const [baseWidth, baseHeight] = sizeOf({ ...f, rotation: 0, scale: 1 });
  return {
    measurement,
    art: {
      x: f.grid_x * WORLD_TILE_SIZE + baseWidth * WORLD_TILE_SIZE / 2 + (spec.offsetX ?? 0),
      y: f.grid_y * WORLD_TILE_SIZE + baseHeight * WORLD_TILE_SIZE + (spec.offsetY ?? 0) - height / 2,
      width,
      height,
      angle: directional ? 0 : f.rotation ?? 0,
      flipX: Boolean(spec.flipX) !== Boolean(f.flipX),
      directional: !!directional,
    },
  };
}

function artworkPoint(art: SeatArtwork, x: number, y: number) {
  const dx = (art.flipX ? 0.5 - x : x - 0.5) * art.width;
  const dy = (y - 0.5) * art.height;
  const radians = art.angle * Math.PI / 180;
  return {
    x: art.x + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: art.y + dx * Math.sin(radians) + dy * Math.cos(radians),
  };
}

function artworkRect(art: SeatArtwork, measurement: FurnitureMeasurement, rect: ArtworkRect): GridRect {
  const points = [
    artworkPoint(art, rect.x / measurement.sourceWidth, rect.y / measurement.sourceHeight),
    artworkPoint(art, (rect.x + rect.width) / measurement.sourceWidth, rect.y / measurement.sourceHeight),
    artworkPoint(art, rect.x / measurement.sourceWidth, (rect.y + rect.height) / measurement.sourceHeight),
    artworkPoint(art, (rect.x + rect.width) / measurement.sourceWidth, (rect.y + rect.height) / measurement.sourceHeight),
  ];
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));
  return { x: minX / WORLD_TILE_SIZE, y: minY / WORLD_TILE_SIZE,
    w: (maxX - minX) / WORLD_TILE_SIZE, h: (maxY - minY) / WORLD_TILE_SIZE };
}

export function artworkSurfaceBounds(f: FurnitureItem, art: SeatArtwork, kind: string): ArtworkRect | undefined {
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces.find((entry) => entry.kind === kind);
  if (!measurement || !surface) return undefined;
  const rect = artworkRect(art, measurement, surface.bounds);
  return { x: rect.x * WORLD_TILE_SIZE, y: rect.y * WORLD_TILE_SIZE,
    width: rect.w * WORLD_TILE_SIZE, height: rect.h * WORLD_TILE_SIZE };
}

export function artworkSurfacePoint(
  f: FurnitureItem, art: SeatArtwork, kind: string, xFraction = 0.5, yFraction = 0.5,
): { x: number; y: number } | undefined {
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces.find((entry) => entry.kind === kind);
  if (!measurement || !surface) return undefined;
  const { x, y, width, height } = surface.bounds;
  return artworkPoint(art, (x + width * xFraction) / measurement.sourceWidth,
    (y + height * yFraction) / measurement.sourceHeight);
}

export function artworkSurfaceRise(f: FurnitureItem, art: SeatArtwork, kind: string): number | undefined {
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces.find((entry) => entry.kind === kind);
  if (!measurement || !surface) return undefined;
  return (surface.rise ?? 0) * art.height / measurement.sourceHeight;
}

export function artworkSurfaceClosestPoint(
  f: FurnitureItem, art: SeatArtwork, kind: string, point: { x: number; y: number },
): { x: number; y: number } | undefined {
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces.find((entry) => entry.kind === kind);
  if (!measurement || !surface || art.width <= 0 || art.height <= 0) return undefined;
  const radians = art.angle * Math.PI / 180;
  const dx = point.x - art.x;
  const dy = point.y - art.y;
  const localX = (dx * Math.cos(radians) + dy * Math.sin(radians)) / art.width;
  const localY = (-dx * Math.sin(radians) + dy * Math.cos(radians)) / art.height;
  const sourceX = (art.flipX ? 0.5 - localX : 0.5 + localX) * measurement.sourceWidth;
  const sourceY = (0.5 + localY) * measurement.sourceHeight;
  const { x, y, width, height } = surface.bounds;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  return artworkPoint(art,
    clamp(sourceX, x + width * 0.15, x + width * 0.85) / measurement.sourceWidth,
    clamp(sourceY, y + height * 0.15, y + height * 0.85) / measurement.sourceHeight);
}

export function furnitureSurfaceBottom(f: FurnitureItem, kind: string): number | undefined {
  const spec = getCustomSpriteSpec(f);
  const measurement = measurementFor(f, !!spec && !!getDirectionalOverride(spec.key, f.rotation));
  const surface = measurement?.surfaces.find((entry) => entry.kind === kind);
  if (!measurement || !surface) return undefined;
  return (surface.bounds.y + surface.bounds.height) / measurement.sourceHeight;
}

export function furnitureSurfacePosition(f: FurnitureItem, kind: string): { x: number; y: number } | undefined {
  const measured = measuredArtwork(f);
  const surface = measured?.measurement.surfaces.find((entry) => entry.kind === kind);
  if (!measured || !surface) return undefined;
  const bounds = surface.bounds;
  const point = artworkPoint(measured.art, (bounds.x + bounds.width / 2) / measured.measurement.sourceWidth,
    (bounds.y + bounds.height / 2) / measured.measurement.sourceHeight);
  return { x: point.x / WORLD_TILE_SIZE - 0.5, y: point.y / WORLD_TILE_SIZE - 0.5 };
}

export function furnitureSurfaceInferred(f: FurnitureItem, kinds: string[]): boolean {
  const measured = measuredArtwork(f);
  return measured?.measurement.surfaces.some((surface) => kinds.includes(surface.kind) && surface.inferred) ?? false;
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
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces
    .filter((entry) => entry.kind === 'cushion' || entry.kind === 'seat')
    .sort((a, b) => b.bounds.width - a.bounds.width)[0]?.bounds;
  if (measurement && surface) {
    const fraction = count > 1 ? Math.max(0, Math.min(1, slot / (count - 1))) : 0.5;
    const side = art.directional && (face === 'left' || face === 'right');
    const x = surface.x + surface.width * (side || count === 1 ? 0.5 : 0.3 + fraction * 0.4);
    const y = surface.y + surface.height * (side && count > 1 ? 0.3 + fraction * 0.4 : 0.5);
    return artworkPoint(art, x / measurement.sourceWidth, y / measurement.sourceHeight);
  }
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
  return artworkPoint({ ...art, flipX: false }, nx, ny);
}

const BED_CUFF_FRACTION = 0.345;

/** Source-image vertical crop fraction where an upright bed's folded blanket cuff begins. */
export function bedBlanketCropFraction(f: FurnitureItem, directional = false): number | undefined {
  const measurement = measurementFor(f, directional);
  const mattress = measurement?.surfaces.find((surface) => surface.kind === 'mattress');
  if (!measurement || !mattress || mattress.inferred) return undefined;
  const rot = (((f.rotation ?? 0) % 360) + 360) % 360;
  if (!directional && rot >= 45 && rot < 315) return undefined;
  if (directional && rotationToFacing(rot) !== 'front') return undefined;
  return (mattress.bounds.y + mattress.bounds.height * BED_CUFF_FRACTION) / measurement.sourceHeight;
}

export const AVATAR_BASE_SCALE = 0.56;
export const AVATAR_FALLBACK_SCALE = 0.62;
export const SEATED_POSE_HEIGHT = 140;
export const SEATED_HIP_TEX_Y = 98;

/** Dimension-aware sleep placement aligning head onto bed pillows and torso under the blanket cuff. */
export function bedSleepPlacement(
  f: FurnitureItem,
  art: SeatArtwork,
  slot: number,
  poseH = 136,
  cuffTexY = 75,
  defaultScale = AVATAR_BASE_SCALE,
): { x: number; y: number; scale: number } {
  const measurement = measurementFor(f, art.directional);
  const mattress = measurement?.surfaces.find((surface) => surface.kind === 'mattress');
  if (!measurement || !mattress || art.width <= 0 || art.height <= 0) {
    return { x: art.x, y: art.y, scale: defaultScale };
  }
  const side = art.directional && (rotationToFacing(f.rotation) === 'left' || rotationToFacing(f.rotation) === 'right');
  const mW = mattress.bounds.width * art.width / measurement.sourceWidth;
  const mH = mattress.bounds.height * art.height / measurement.sourceHeight;
  const scale = Math.max(0.32, Math.min(defaultScale, mH / 116, (side ? mH : mW) / 88));
  const x = mattress.bounds.x + mattress.bounds.width * (side ? 0.5 : slot === 0 ? 0.3 : 0.7);
  const uprightFront = !mattress.inferred && !side && bedBlanketCropFraction(f, art.directional) !== undefined;
  const yFrac = uprightFront ? BED_CUFF_FRACTION : (side && slot === 1 ? 0.65 : 0.35);
  const y = mattress.bounds.y + mattress.bounds.height * yFrac;
  const anchor = artworkPoint(art, x / measurement.sourceWidth, y / measurement.sourceHeight);
  const centerY = uprightFront
    ? anchor.y - (cuffTexY - poseH / 2) * scale
    : anchor.y + poseH * 0.1 * scale;
  return { x: anchor.x, y: centerY, scale };
}

/**
 * Dimension-aware seating anchor for chairs, sofas, benches, swings, and toilets.
 * Accounts for rendered furniture dimensions, cushion depth/width, scale, and facing direction.
 */
export function seatPlacementForFurniture(
  f: FurnitureItem,
  art: SeatArtwork,
  slot: number,
  count: number,
  face: Dir,
  poseH = SEATED_POSE_HEIGHT,
  hipContactTexY = SEATED_HIP_TEX_Y,
  defaultScale = AVATAR_BASE_SCALE,
): { x: number; y: number; bodyOffsetY: number; scale: number } {
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces
    .filter((entry) => entry.kind === 'cushion' || entry.kind === 'seat')
    .sort((a, b) => b.bounds.width - a.bounds.width)[0]?.bounds;
  if (!measurement || !surface || art.width <= 0 || art.height <= 0) {
    const surfacePt = seatSurfacePosition(f, art, slot, count, face);
    const scale = Math.max(0.32, Math.min(defaultScale, defaultScale * (0.35 + 0.65 * (f.scale ?? 1))));
    return {
      x: surfacePt.x,
      y: surfacePt.y,
      bodyOffsetY: (poseH - hipContactTexY) * scale,
      scale,
    };
  }

  const cw = surface.width * art.width / measurement.sourceWidth;
  const ch = surface.height * art.height / measurement.sourceHeight;
  const furnScale = f.scale ?? 1;
  let scale = furnScale < 0.9
    ? Math.max(0.32, defaultScale * (0.35 + 0.65 * furnScale))
    : Math.min(0.74, defaultScale * (furnScale > 1.2 ? 0.75 + 0.25 * furnScale : 1));
  const side = art.directional && (face === 'left' || face === 'right');
  const seatSpan = side ? ch : cw;
  if (seatSpan > 0 && seatSpan < 24) {
    scale = Math.max(0.32, Math.min(scale, (seatSpan / 24) * defaultScale));
  }

  const fraction = count > 1 ? Math.max(0, Math.min(1, slot / (count - 1))) : 0.5;
  const spreadSpan = Math.min(0.46, Math.max(0.22, (seatSpan - 18 * (scale / defaultScale)) / Math.max(1, seatSpan)));
  const spanMin = 0.5 - spreadSpan / 2;
  const depthFrac = face === 'down' ? 0.44 : face === 'up' ? 0.54 : 0.5;

  const sx = surface.x + surface.width * (side || count === 1 ? 0.5 : spanMin + fraction * spreadSpan);
  const sy = surface.y + surface.height * (side && count > 1 ? spanMin + fraction * spreadSpan : depthFrac);
  const point = artworkPoint(art, sx / measurement.sourceWidth, sy / measurement.sourceHeight);

  // Pull slightly back toward seat backrest along cardinal facing so spine touches cushion back
  const tuck = side ? Math.min(4, cw * 0.1) : 0;
  const backDx = face === 'right' ? -tuck : face === 'left' ? tuck : 0;

  return {
    x: point.x + backDx,
    y: point.y,
    bodyOffsetY: (poseH - hipContactTexY) * scale,
    scale,
  };
}

/** Dimension-aware bathtub / shower placement relative to measured tub interior rim & width. */
export function bathPlacementForFurniture(
  f: FurnitureItem,
  art: SeatArtwork,
  action: 'bathe' | 'relax' | 'shower',
  defaultScale = AVATAR_BASE_SCALE,
): { x: number; y: number; bodyOffsetY: number; scale: number } {
  const measurement = measurementFor(f, art.directional);
  const surface = measurement?.surfaces.find((entry) => entry.kind === 'interior')?.bounds;
  if (!measurement || !surface || art.width <= 0 || art.height <= 0) {
    const scale = Math.max(0.32, Math.min(defaultScale, defaultScale * (f.scale ?? 1)));
    const poseH = action === 'shower' ? 151 : 112;
    const contactY = action === 'shower' ? 147 : 92;
    return { x: art.x, y: art.y, bodyOffsetY: (poseH - contactY) * scale, scale };
  }
  const iw = surface.width * art.width / measurement.sourceWidth;
  const furnScale = f.scale ?? 1;
  let scale = furnScale < 0.9
    ? Math.max(0.32, defaultScale * (0.35 + 0.65 * furnScale))
    : Math.min(0.74, defaultScale * (furnScale > 1.2 ? 0.75 + 0.25 * furnScale : 1));
  if (iw < 64) {
    scale = Math.max(0.32, Math.min(scale, (iw / 64) * defaultScale));
  }
  const centerX = surface.x + surface.width * 0.5;
  if (action === 'shower') {
    const bottomFrac = 1.0 + Math.min(0.32, (art.height * 0.08) / Math.max(1, surface.height * art.height / measurement.sourceHeight));
    const floorPt = artworkPoint(art, centerX / measurement.sourceWidth, (surface.y + surface.height * bottomFrac) / measurement.sourceHeight);
    return {
      x: floorPt.x,
      y: floorPt.y + 4 * (scale / defaultScale),
      bodyOffsetY: (151 - 147) * scale,
      scale,
    };
  }
  const rimPt = artworkPoint(art, centerX / measurement.sourceWidth, (surface.y + surface.height) / measurement.sourceHeight);
  return {
    x: rimPt.x,
    y: rimPt.y + 2 * (scale / defaultScale),
    bodyOffsetY: (112 - 92) * scale,
    scale,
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
  const measured = measuredArtwork(f);
  if (measured) {
    renderedWidth = measured.art.width;
    renderedHeight = measured.art.height;
  } else if (spec) {
    renderedWidth = spec.drawW * scale;
    renderedHeight = spec.drawH * scale;
  }
  const collisions = measured
    ? measured.measurement.projectedCollision.map((rect) => artworkRect(measured.art, measured.measurement, rect))
    : [{ x: f.grid_x, y: f.grid_y, w: width, h: height }];
  return {
    footprint: { x: f.grid_x, y: f.grid_y, w: width, h: height },
    renderedWidth,
    renderedHeight,
    collisions,
    origin: 'bottom-center',
    rotation: f.rotation ?? 0,
  };
}

export function furnitureCollisionCells(f: FurnitureItem): GridRect[] {
  return furnitureGeometry(f).collisions.map((rect) => {
    const minX = Math.ceil(rect.x - 0.5);
    const minY = Math.ceil(rect.y - 0.5);
    const maxX = Math.ceil(rect.x + rect.w - 0.5);
    const maxY = Math.ceil(rect.y + rect.h - 0.5);
    return {
      x: minX < maxX ? minX : Math.floor(rect.x + rect.w / 2),
      y: minY < maxY ? minY : Math.floor(rect.y + rect.h / 2),
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY),
    };
  });
}

export function furnitureApproachBounds(f: FurnitureItem): GridRect {
  const cells = furnitureCollisionCells(f);
  if (!cells.length) {
    const [w, h] = sizeOf(f);
    return { x: Math.floor(f.grid_x), y: Math.floor(f.grid_y),
      w: Math.ceil(f.grid_x + w) - Math.floor(f.grid_x), h: Math.ceil(f.grid_y + h) - Math.floor(f.grid_y) };
  }
  const x = Math.min(...cells.map((rect) => rect.x));
  const y = Math.min(...cells.map((rect) => rect.y));
  return { x, y, w: Math.max(...cells.map((rect) => rect.x + rect.w)) - x,
    h: Math.max(...cells.map((rect) => rect.y + rect.h)) - y };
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
  return geometry.collisions.some((c) => (
    gridX >= c.x + margin &&
    gridX < c.x + c.w - margin &&
    gridY >= c.y + margin &&
    gridY < c.y + c.h - margin
  ));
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
  const measured = measuredArtwork(f);
  const mattress = measured?.measurement.surfaces.find((surface) => surface.kind === 'mattress')?.bounds;
  if (measured && mattress) {
    const side = measured.art.directional && (rotationToFacing(f.rotation) === 'left' || rotationToFacing(f.rotation) === 'right');
    return [0, 1].map((slot) => {
      const x = mattress.x + mattress.width * (side ? 0.5 : slot === 0 ? 0.3 : 0.7);
      const y = mattress.y + mattress.height * (side ? slot === 0 ? 0.35 : 0.65 : 0.35);
      const point = artworkPoint(measured.art, x / measured.measurement.sourceWidth, y / measured.measurement.sourceHeight);
      return addAnchor(f, slot, point.x / WORLD_TILE_SIZE - 0.5, point.y / WORLD_TILE_SIZE - 0.5, 'down');
    });
  }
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
