/**
 * Configuration for the new empty house background (public/house.png)
 * and per-item custom furniture sprites added room by room under public/furniture/.
 */

/**
 * Maps public/house.png (989x545) onto the existing 35x24 (T=32) game tile grid
 * so all ROOM_ZONES, DOORWAYS, walls, deck, and beach align to the pixel.
 */
export const HOUSE_BG = {
  src: 'house.png',
  x: -151.5,
  y: -132.3,
  scaleX: 1.61255,
  scaleY: 1.70998,
} as const;

export interface CustomSpriteSpec {
  /** Path relative to public/, e.g. 'furniture/bedroom/bedroom_bed.png' */
  src: string;
  /** Phaser texture key (must be unique) */
  key: string;
  /** Pixel offset from the bottom-center of the item's tile footprint */
  offsetX?: number;
  offsetY?: number;
  /** Rendered max width & height in game px (with fit), or exact size (with stretch) */
  drawW: number;
  drawH: number;
  /** 'fit' preserves aspect ratio; 'stretch' fills drawW x drawH (good for rugs) */
  mode?: 'fit' | 'stretch';
  /** Explicit depth override (defaults to rug=3, otherwise 10 + grid_y + h) */
  depth?: number;
  /** Flip horizontally */
  flipX?: boolean;
}

/**
 * Keyed by FurnitureItem.id in DEFAULT_FURNITURE.
 * Add each room's zip sprites here as they arrive.
 */
export const CUSTOM_FURNITURE_SPRITES: Record<string, CustomSpriteSpec> = {
  // ─── Bedroom ─────────────────────────────────────────────────
  v6_bedroom_0_: {
    key: 'furn_bedroom_nightstand_left',
    src: 'furniture/bedroom/bedroom_nightstand_left.png',
    offsetX: 0,
    offsetY: 14,
    drawW: 38,
    drawH: 66,
    depth: 14.1,
  },
  v6_bedroom_1_: {
    key: 'furn_bedroom_bed',
    src: 'furniture/bedroom/bedroom_bed.png',
    offsetX: 0,
    offsetY: 14,
    drawW: 96,
    drawH: 126,
    depth: 16,
  },
  v6_bedroom_2_: {
    key: 'furn_bedroom_nightstand_right',
    src: 'furniture/bedroom/bedroom_nightstand_right.png',
    offsetX: 0,
    offsetY: 14,
    drawW: 38,
    drawH: 66,
    depth: 14.1,
  },
  v6_bedroom_3_: {
    key: 'furn_bedroom_wardrobe',
    src: 'furniture/bedroom/bedroom_wardrobe.png',
    offsetX: 2,
    offsetY: 12,
    drawW: 42,
    drawH: 82,
    depth: 15,
  },
  v6_bedroom_4_: {
    key: 'furn_bedroom_dresser',
    src: 'furniture/bedroom/bedroom_dresser.png',
    offsetX: 0,
    offsetY: 2,
    drawW: 68,
    drawH: 68,
    depth: 20,
  },
  v6_bedroom_5_: {
    key: 'furn_bedroom_desk_left',
    src: 'furniture/bedroom/bedroom_desk_left.png',
    offsetX: 2,
    offsetY: 6,
    drawW: 44,
    drawH: 48,
    depth: 17,
  },
  v6_bedroom_6_: {
    key: 'furn_bedroom_plant_br',
    src: 'furniture/bedroom/bedroom_plant_br.png',
    offsetX: 2,
    offsetY: 2,
    drawW: 44,
    drawH: 52,
    depth: 20,
  },
  v6_bedroom_7_rug: {
    key: 'furn_bedroom_rug_main',
    src: 'furniture/bedroom/bedroom_rug_main.png',
    offsetX: 0,
    offsetY: -10,
    drawW: 156,
    drawH: 70,
    mode: 'stretch',
    depth: 3,
  },
  v6_bedroom_8_plant_tl: {
    key: 'furn_bedroom_plant_tl',
    src: 'furniture/bedroom/bedroom_plant_tl.png',
    offsetX: 0,
    offsetY: 12,
    drawW: 36,
    drawH: 68,
    depth: 14,
  },
  v6_bedroom_9_plant_bl: {
    key: 'furn_bedroom_plant_bl',
    src: 'furniture/bedroom/bedroom_plant_bl.png',
    offsetX: 0,
    offsetY: 2,
    drawW: 36,
    drawH: 46,
    depth: 20,
  },
  v6_bedroom_10_art: {
    key: 'furn_bedroom_art_main',
    src: 'furniture/bedroom/bedroom_art_main.png',
    offsetX: 2,
    offsetY: 14,
    drawW: 58,
    drawH: 42,
    depth: 3.5,
  },
};
