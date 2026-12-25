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

  // ─── Bathroom ────────────────────────────────────────────────
  v6_bathroom_0_: {
    key: 'furn_bathroom_bathtub',
    src: 'furniture/bathroom/bathroom_bathtub.png',
    offsetX: -2,
    offsetY: 20,
    drawW: 98,
    drawH: 72,
    depth: 14,
  },
  v6_bathroom_1_: {
    key: 'furn_bathroom_toilet',
    src: 'furniture/bathroom/bathroom_toilet.png',
    offsetX: 0,
    offsetY: 20,
    drawW: 38,
    drawH: 62,
    depth: 14,
  },
  v6_bathroom_2_: {
    key: 'furn_bathroom_sink_cabinet',
    src: 'furniture/bathroom/bathroom_sink_cabinet.png',
    offsetX: -2,
    offsetY: 24,
    drawW: 48,
    drawH: 60,
    depth: 16,
  },
  v6_bathroom_4_mat: {
    key: 'furn_bathroom_bath_mat',
    src: 'furniture/bathroom/bathroom_bath_mat.png',
    offsetX: 0,
    offsetY: 6,
    drawW: 72,
    drawH: 36,
    mode: 'stretch',
    depth: 3,
  },
  v6_bathroom_5_hamper: {
    key: 'furn_bathroom_hamper_bottom',
    src: 'furniture/bathroom/bathroom_hamper_bottom.png',
    offsetX: 0,
    offsetY: 4,
    drawW: 48,
    drawH: 48,
    depth: 20,
  },

  // ─── Theater ─────────────────────────────────────────────────
  v6_theater_0_: {
    key: 'furn_theater_screen_set',
    src: 'furniture/theater/theater_screen_set.png',
    offsetX: 0,
    offsetY: 28,
    drawW: 196,
    drawH: 120,
    depth: 13,
  },
  v6_theater_2_back: {
    key: 'furn_theater_sectional_sofa',
    src: 'furniture/theater/theater_sectional_sofa.png',
    offsetX: 0,
    offsetY: 36,
    drawW: 190,
    drawH: 128,
    depth: 18,
  },

  // ─── Living Room ─────────────────────────────────────────────
  v6_living_0_: {
    key: 'furn_living_sofa',
    src: 'furniture/living/living_sofa.png',
    offsetX: 0,
    offsetY: 12,
    drawW: 144,
    drawH: 88,
    depth: 15,
  },
  v6_living_4_: {
    key: 'furn_living_single_sofa',
    src: 'furniture/living/living_single_sofa.png',
    offsetX: 12,
    offsetY: 4,
    drawW: 86,
    drawH: 72,
    depth: 18,
  },
  v6_living_6_: {
    key: 'furn_living_coffee_table',
    src: 'furniture/living/living_coffee_table.png',
    offsetX: 0,
    offsetY: 10,
    drawW: 110,
    drawH: 74,
    depth: 19,
  },
  v6_living_15_art: {
    key: 'furn_living_art_frame',
    src: 'furniture/living/art_frame.png',
    offsetX: 14,
    offsetY: 14,
    drawW: 56,
    drawH: 42,
    depth: 3.5,
  },

  // ─── Kitchen ─────────────────────────────────────────────────
  v6_kitchen_0_: {
    key: 'furn_kitchen_stove_unit',
    src: 'furniture/kitchen/kitchen_stove_unit.png',
    offsetX: 0,
    offsetY: 8,
    drawW: 54,
    drawH: 68,
    depth: 14,
  },
  v6_kitchen_2_: {
    key: 'furn_kitchen_fridge',
    src: 'furniture/kitchen/kitchen_fridge.png',
    offsetX: 4,
    offsetY: 12,
    drawW: 48,
    drawH: 76,
    depth: 14,
  },
  v6_kitchen_3_: {
    key: 'furn_kitchen_sink',
    src: 'furniture/kitchen/kitchen_sink.png',
    offsetX: -2,
    offsetY: 10,
    drawW: 58,
    drawH: 66,
    depth: 14,
  },
  v6_kitchen_4_: {
    key: 'furn_kitchen_sideboard',
    src: 'furniture/kitchen/kitchen_sideboard.png',
    offsetX: -6,
    offsetY: 4,
    drawW: 72,
    drawH: 56,
    depth: 16,
  },
  v6_kitchen_5_: {
    key: 'furn_kitchen_dining_table',
    src: 'furniture/kitchen/kitchen_dining_table.png',
    offsetX: 0,
    offsetY: -2,
    drawW: 112,
    drawH: 88,
    depth: 19,
  },
  v6_kitchen_6_: {
    key: 'furn_kitchen_dining_chair_left',
    src: 'furniture/kitchen/dining_chair_left.png',
    offsetX: 8,
    offsetY: 10,
    drawW: 50,
    drawH: 62,
    depth: 18,
  },
  v6_kitchen_7_: {
    key: 'furn_kitchen_dining_chair_right',
    src: 'furniture/kitchen/dining_chair_right.png',
    offsetX: -8,
    offsetY: 10,
    drawW: 50,
    drawH: 62,
    depth: 18,
  },
  v6_kitchen_10_: {
    key: 'furn_kitchen_dining_rug',
    src: 'furniture/kitchen/kitchen_dining_rug.png',
    offsetX: 0,
    offsetY: -4,
    drawW: 152,
    drawH: 140,
    mode: 'stretch',
    depth: 3,
  },
  v6_kitchen_11_corner: {
    key: 'furn_kitchen_counter_right',
    src: 'furniture/kitchen/kitchen_counter_right.png',
    offsetX: -6,
    offsetY: 16,
    drawW: 62,
    drawH: 52,
    depth: 17,
  },
  v6_kitchen_12_mat: {
    key: 'furn_kitchen_mat_bottom',
    src: 'furniture/kitchen/kitchen_mat_bottom.png',
    offsetX: -4,
    offsetY: 4,
    drawW: 62,
    drawH: 34,
    mode: 'stretch',
    depth: 3,
  },

  // ─── Library ─────────────────────────────────────────────────
  v6_library_0_: {
    key: 'furn_library_bookshelf_left',
    src: 'furniture/library/fireplace_bookshelf_left.png',
    offsetX: -2,
    offsetY: 20,
    drawW: 60,
    drawH: 96,
    depth: 14,
  },
  v6_library_1_: {
    key: 'furn_library_fireplace',
    src: 'furniture/library/fireplace.png',
    offsetX: 0,
    offsetY: 24,
    drawW: 98,
    drawH: 118,
    depth: 14,
  },
  v6_library_2_: {
    key: 'furn_library_bookshelf_right',
    src: 'furniture/library/fireplace_bookshelf_right.png',
    offsetX: 2,
    offsetY: 20,
    drawW: 60,
    drawH: 96,
    depth: 14,
  },
  v6_library_3_: {
    key: 'furn_library_armchair',
    src: 'furniture/library/fireplace_armchair.png',
    offsetX: -6,
    offsetY: 4,
    drawW: 72,
    drawH: 82,
    depth: 17,
  },
  v6_library_4_: {
    key: 'furn_library_side_table',
    src: 'furniture/library/fireplace_side_table.png',
    offsetX: 2,
    offsetY: 8,
    drawW: 42,
    drawH: 46,
    depth: 17.5,
  },
  v6_library_5_: {
    key: 'furn_library_rug',
    src: 'furniture/library/fireplace_rug.png',
    offsetX: -4,
    offsetY: 4,
    drawW: 162,
    drawH: 102,
    mode: 'stretch',
    depth: 3,
  },
  v6_library_6_: {
    key: 'furn_library_coffee_table',
    src: 'furniture/library/fireplace_coffee_table.png',
    offsetX: 12,
    offsetY: 14,
    drawW: 76,
    drawH: 48,
    depth: 18,
  },
  v6_library_9_mat: {
    key: 'furn_library_mat_door',
    src: 'furniture/library/fireplace_mat_door.png',
    offsetX: 0,
    offsetY: 2,
    drawW: 60,
    drawH: 38,
    depth: 3,
  },

  // ─── Deck ────────────────────────────────────────────────────
  v6_living_11_: {
    key: 'furn_deck_table',
    src: 'furniture/deck/deck_table.png',
    offsetX: 0,
    offsetY: 6,
    drawW: 52,
    drawH: 52,
    depth: 18,
  },
  v6_living_13_deck: {
    key: 'furn_deck_bench',
    src: 'furniture/deck/deck_bench.png',
    offsetX: 16,
    offsetY: -8,
    drawW: 82,
    drawH: 50,
    depth: 21,
  },
  v6_living_16_deck_swing: {
    key: 'furn_deck_swing',
    src: 'furniture/deck/deck_swing.png',
    offsetX: 4,
    offsetY: 20,
    drawW: 106,
    drawH: 86,
    depth: 15,
  },
  v6_living_17_deck_plant_tl: {
    key: 'furn_deck_plant_tl',
    src: 'furniture/deck/deck_plant_tl.png',
    offsetX: -2,
    offsetY: 2,
    drawW: 44,
    drawH: 48,
    depth: 14.5,
  },
  v6_living_18_deck_plant_bl: {
    key: 'furn_deck_plant_bl',
    src: 'furniture/deck/deck_plant_bl.png',
    offsetX: 0,
    offsetY: 10,
    drawW: 42,
    drawH: 66,
    depth: 20,
  },
  v6_living_19_deck_plant_br: {
    key: 'furn_deck_plant_br',
    src: 'furniture/deck/deck_plant_br.png',
    offsetX: 4,
    offsetY: 8,
    drawW: 42,
    drawH: 48,
    depth: 20,
  },
};

import { STORAGE_FURNITURE_SPRITES } from './storageSprites';

/** Resolve custom sprite spec for an item or its duplicated/swapped source spriteKey */
export function getCustomSpriteSpec(item: { id: string; spriteKey?: string }): CustomSpriteSpec | undefined {
  if (item.spriteKey) {
    if (STORAGE_FURNITURE_SPRITES[item.spriteKey]) return STORAGE_FURNITURE_SPRITES[item.spriteKey];
    if (CUSTOM_FURNITURE_SPRITES[item.spriteKey]) return CUSTOM_FURNITURE_SPRITES[item.spriteKey];
  }
  return CUSTOM_FURNITURE_SPRITES[item.id] ?? STORAGE_FURNITURE_SPRITES[item.id];
}
