import type { FurnitureType } from '../types/game';
import type { CustomSpriteSpec } from './customFurnitureSprites';

export interface StorageSpriteEntry {
  id: string;
  name: string;
  label: string;
  src: string;
  item_type: FurnitureType;
  w: number;
  h: number;
  drawW: number;
  drawH: number;
  sprite?: CustomSpriteSpec;
}

export const DECK_SWING_SPRITE: CustomSpriteSpec = {
  key: 'furn_deck_swing',
  src: 'furniture/deck/deck_swing.png',
  offsetX: 4,
  offsetY: 20,
  drawW: 106,
  drawH: 86,
  depth: 15,
};

export const STORAGE_CATALOG: StorageSpriteEntry[] = [
  { id: 'storage_armchair', name: 'armchair', label: 'Armchair', src: 'furniture/storage/armchair.png', item_type: 'reading_chair', w: 2, h: 1, drawW: 70, drawH: 78 },
  { id: 'storage_armchair_leather', name: 'armchair_leather', label: 'Armchair Leather', src: 'furniture/storage/armchair_leather.png', item_type: 'reading_chair', w: 2, h: 1, drawW: 74, drawH: 78 },
  { id: 'storage_basin', name: 'basin', label: 'Basin', src: 'furniture/storage/basin.png', item_type: 'basin', w: 1, h: 1, drawW: 28, drawH: 58 },
  { id: 'storage_basket', name: 'basket', label: 'Basket', src: 'furniture/storage/basket.png', item_type: 'basket', w: 1, h: 1, drawW: 58, drawH: 58 },
  { id: 'storage_bathmat', name: 'bathmat', label: 'Bathmat', src: 'furniture/storage/bathmat.png', item_type: 'rug', w: 2, h: 1, drawW: 128, drawH: 75 },
  { id: 'storage_bathtub', name: 'bathtub', label: 'Bathtub', src: 'furniture/storage/bathtub.png', item_type: 'bathtub', w: 3, h: 1, drawW: 96, drawH: 70 },
  { id: 'storage_bed', name: 'bed', label: 'Bed', src: 'furniture/storage/bed.png', item_type: 'bed', w: 3, h: 3, drawW: 88, drawH: 96 },
  { id: 'storage_bookshelf', name: 'bookshelf', label: 'Bookshelf', src: 'furniture/storage/bookshelf.png', item_type: 'bookshelf_classics', w: 2, h: 1, drawW: 52, drawH: 78 },
  { id: 'storage_bowls', name: 'bowls', label: 'Bowls', src: 'furniture/storage/bowls.png', item_type: 'bowls', w: 1, h: 1, drawW: 58, drawH: 24 },
  { id: 'storage_braided_rug', name: 'braided_rug', label: 'Braided Rug', src: 'furniture/storage/braided_rug.png', item_type: 'rug', w: 4, h: 2, drawW: 128, drawH: 57 },
  { id: 'storage_cat_bed', name: 'cat_bed', label: 'Cat Bed', src: 'furniture/storage/cat_bed.png', item_type: 'cat_bed', w: 2, h: 1, drawW: 78, drawH: 54 },
  { id: 'storage_cat_bowl', name: 'cat_bowl', label: 'Cat Bowl', src: 'furniture/storage/cat_bowl.png', item_type: 'bowls', w: 1, h: 1, drawW: 29, drawH: 24 },
  { id: 'storage_cat_tree', name: 'cat_tree', label: 'Cat Tree', src: 'furniture/storage/cat_tree.png', item_type: 'cat_tree', w: 1, h: 2, drawW: 73, drawH: 78 },
  { id: 'storage_chair', name: 'chair', label: 'Chair', src: 'furniture/storage/chair.png', item_type: 'chair', w: 1, h: 1, drawW: 30, drawH: 58 },
  { id: 'storage_coffee_table', name: 'coffee_table', label: 'Coffee Table', src: 'furniture/storage/coffee_table.png', item_type: 'coffee_table', w: 2, h: 1, drawW: 78, drawH: 55 },
  { id: 'storage_counter', name: 'counter', label: 'Counter', src: 'furniture/storage/counter.png', item_type: 'counter', w: 2, h: 1, drawW: 78, drawH: 64 },
  { id: 'storage_deck_swing', name: 'deck_swing', label: 'Deck Swing', src: DECK_SWING_SPRITE.src, item_type: 'bench', w: 3, h: 1, drawW: DECK_SWING_SPRITE.drawW, drawH: DECK_SWING_SPRITE.drawH, sprite: { ...DECK_SWING_SPRITE, depth: undefined } },
  { id: 'storage_dining_table', name: 'dining_table', label: 'Dining Table', src: 'furniture/storage/dining_table.png', item_type: 'dining_table', w: 3, h: 2, drawW: 96, drawH: 74 },
  { id: 'storage_fireplace', name: 'fireplace', label: 'Fireplace', src: 'furniture/storage/fireplace.png', item_type: 'fireplace', w: 3, h: 1, drawW: 79, drawH: 96 },
  { id: 'storage_fridge', name: 'fridge', label: 'Fridge', src: 'furniture/storage/fridge.png', item_type: 'fridge', w: 1, h: 2, drawW: 37, drawH: 78 },
  { id: 'storage_gramophone', name: 'gramophone', label: 'Gramophone', src: 'furniture/storage/gramophone.png', item_type: 'console', w: 1, h: 2, drawW: 50, drawH: 78 },
  { id: 'storage_hanging_plant', name: 'hanging_plant', label: 'Hanging Plant', src: 'furniture/storage/hanging_plant.png', item_type: 'plant', w: 1, h: 1, drawW: 29, drawH: 58 },
  { id: 'storage_herbs', name: 'herbs', label: 'Herbs', src: 'furniture/storage/herbs.png', item_type: 'herbs', w: 2, h: 1, drawW: 78, drawH: 52 },
  { id: 'storage_lamp', name: 'lamp', label: 'Lamp', src: 'furniture/storage/lamp.png', item_type: 'lamp', w: 1, h: 1, drawW: 26, drawH: 58 },
  { id: 'storage_lamp_table', name: 'lamp_table', label: 'Lamp Table', src: 'furniture/storage/lamp_table.png', item_type: 'side_table', w: 1, h: 1, drawW: 33, drawH: 58 },
  { id: 'storage_leafy_shelf', name: 'leafy_shelf', label: 'Leafy Shelf', src: 'furniture/storage/leafy_shelf.png', item_type: 'bookshelf_classics', w: 2, h: 1, drawW: 56, drawH: 78 },
  { id: 'storage_logs', name: 'logs', label: 'Logs', src: 'furniture/storage/logs.png', item_type: 'basket', w: 1, h: 1, drawW: 58, drawH: 49 },
  { id: 'storage_night_painting', name: 'night_painting', label: 'Night Painting', src: 'furniture/storage/night_painting.png', item_type: 'painting', w: 2, h: 1, drawW: 78, drawH: 62 },
  { id: 'storage_nightstand', name: 'nightstand', label: 'Nightstand', src: 'furniture/storage/nightstand.png', item_type: 'nightstand', w: 1, h: 1, drawW: 32, drawH: 58 },
  { id: 'storage_ottoman', name: 'ottoman', label: 'Ottoman', src: 'furniture/storage/ottoman.png', item_type: 'ottoman', w: 1, h: 1, drawW: 58, drawH: 45 },
  { id: 'storage_painting', name: 'painting', label: 'Painting', src: 'furniture/storage/painting.png', item_type: 'painting', w: 2, h: 1, drawW: 78, drawH: 53 },
  { id: 'storage_plant', name: 'plant', label: 'Plant', src: 'furniture/storage/plant.png', item_type: 'plant', w: 1, h: 1, drawW: 46, drawH: 58 },
  { id: 'storage_plant_small', name: 'plant_small', label: 'Plant Small', src: 'furniture/storage/plant_small.png', item_type: 'plant', w: 1, h: 1, drawW: 47, drawH: 58 },
  { id: 'storage_radio', name: 'radio', label: 'Radio', src: 'furniture/storage/radio.png', item_type: 'console', w: 1, h: 1, drawW: 44, drawH: 58 },
  { id: 'storage_record_crate', name: 'record_crate', label: 'Record Crate', src: 'furniture/storage/record_crate.png', item_type: 'basket', w: 1, h: 1, drawW: 58, drawH: 54 },
  { id: 'storage_record_player', name: 'record_player', label: 'Record Player', src: 'furniture/storage/record_player.png', item_type: 'console', w: 2, h: 1, drawW: 78, drawH: 52 },
  { id: 'storage_rug', name: 'rug', label: 'Rug', src: 'furniture/storage/rug.png', item_type: 'rug', w: 4, h: 2, drawW: 128, drawH: 79 },
  { id: 'storage_sconce', name: 'sconce', label: 'Sconce', src: 'furniture/storage/sconce.png', item_type: 'sconce', w: 1, h: 1, drawW: 44, drawH: 58 },
  { id: 'storage_shelf', name: 'shelf', label: 'Shelf', src: 'furniture/storage/shelf.png', item_type: 'shelf', w: 2, h: 1, drawW: 54, drawH: 78 },
  { id: 'storage_sink', name: 'sink', label: 'Sink', src: 'furniture/storage/sink.png', item_type: 'sink', w: 2, h: 1, drawW: 70, drawH: 78 },
  { id: 'storage_sofa_pink', name: 'sofa_pink', label: 'Sofa Pink', src: 'furniture/storage/sofa_pink.png', item_type: 'sofa', w: 3, h: 1, drawW: 96, drawH: 60 },
  { id: 'storage_sofa_pink_back', name: 'sofa_pink_back', label: 'Sofa Pink Back', src: 'furniture/storage/sofa_pink_back.png', item_type: 'sofa', w: 3, h: 1, drawW: 96, drawH: 55 },
  { id: 'storage_sofa_red', name: 'sofa_red', label: 'Sofa Red', src: 'furniture/storage/sofa_red.png', item_type: 'sofa', w: 3, h: 1, drawW: 96, drawH: 60 },
  { id: 'storage_sofa_red_back', name: 'sofa_red_back', label: 'Sofa Red Back', src: 'furniture/storage/sofa_red_back.png', item_type: 'sofa', w: 3, h: 1, drawW: 96, drawH: 56 },
  { id: 'storage_stove', name: 'stove', label: 'Stove', src: 'furniture/storage/stove.png', item_type: 'stove', w: 2, h: 1, drawW: 78, drawH: 64 },
  { id: 'storage_string_lights', name: 'string_lights', label: 'String Lights', src: 'furniture/storage/string_lights.png', item_type: 'painting', w: 3, h: 1, drawW: 96, drawH: 32 },
  { id: 'storage_tall_plant', name: 'tall_plant', label: 'Tall Plant', src: 'furniture/storage/tall_plant.png', item_type: 'tall_plant', w: 1, h: 1, drawW: 27, drawH: 58 },
  { id: 'storage_tea_cart', name: 'tea_cart', label: 'Tea Cart', src: 'furniture/storage/tea_cart.png', item_type: 'side_table', w: 2, h: 1, drawW: 74, drawH: 78 },
  { id: 'storage_tea_table', name: 'tea_table', label: 'Tea Table', src: 'furniture/storage/tea_table.png', item_type: 'coffee_table', w: 2, h: 1, drawW: 68, drawH: 78 },
  { id: 'storage_telescope', name: 'telescope', label: 'Telescope', src: 'furniture/storage/telescope.png', item_type: 'telescope', w: 1, h: 1, drawW: 52, drawH: 58 },
  { id: 'storage_toilet', name: 'toilet', label: 'Toilet', src: 'furniture/storage/toilet.png', item_type: 'toilet', w: 1, h: 1, drawW: 30, drawH: 58 },
  { id: 'storage_walnut_console', name: 'walnut_console', label: 'Walnut Console', src: 'furniture/storage/walnut_console.png', item_type: 'console', w: 2, h: 1, drawW: 59, drawH: 78 },
  { id: 'storage_wardrobe', name: 'wardrobe', label: 'Wardrobe', src: 'furniture/storage/wardrobe.png', item_type: 'wardrobe', w: 1, h: 2, drawW: 56, drawH: 78 },
  { id: 'storage_clock', name: 'clock', label: 'Wall Clock', src: 'furniture/storage/clock.png', item_type: 'clock', w: 1, h: 1, drawW: 34, drawH: 62, sprite: { key: 'storage_clock', src: 'furniture/storage/clock.png', offsetX: 0, offsetY: 14, drawW: 34, drawH: 62, mode: 'fit', depth: 3.5 } },
  { id: 'storage_coat_rack', name: 'coat_rack', label: 'Coat Rack', src: 'furniture/storage/coat_rack.png', item_type: 'coat_rack', w: 1, h: 1, drawW: 34, drawH: 78 },
  { id: 'storage_coffee_maker', name: 'coffee_maker', label: 'Coffee & Tea Station', src: 'furniture/storage/coffee_maker.png', item_type: 'coffee_maker', w: 2, h: 1, drawW: 62, drawH: 74 },
  { id: 'storage_easel', name: 'easel', label: 'Sketch Easel', src: 'furniture/storage/easel.png', item_type: 'easel', w: 1, h: 1, drawW: 48, drawH: 82 },
  { id: 'storage_litter_box', name: 'litter_box', label: 'Litter Box', src: 'furniture/storage/litter_box.png', item_type: 'litter_box', w: 1, h: 1, drawW: 48, drawH: 48 },
  { id: 'storage_popcorn_stand', name: 'popcorn_stand', label: 'Popcorn Machine', src: 'furniture/storage/popcorn_stand.png', item_type: 'popcorn_stand', w: 1, h: 2, drawW: 52, drawH: 86 },
  { id: 'storage_rack', name: 'rack', label: 'Towel Rack', src: 'furniture/storage/rack.png', item_type: 'rack', w: 1, h: 1, drawW: 38, drawH: 68 },
  { id: 'storage_shoe_rack', name: 'shoe_rack', label: 'Shoe Rack', src: 'furniture/storage/shoe_rack.png', item_type: 'shoe_rack', w: 1, h: 1, drawW: 52, drawH: 44 },
  { id: 'storage_stool', name: 'stool', label: 'Wooden Stool', src: 'furniture/storage/stool.png', item_type: 'stool', w: 1, h: 1, drawW: 38, drawH: 48 },
  { id: 'storage_yoga_mat', name: 'yoga_mat', label: 'Yoga Mat', src: 'furniture/storage/yoga_mat.png', item_type: 'yoga_mat', w: 2, h: 1, drawW: 84, drawH: 36 },
  { id: 'storage_yarn', name: 'yarn', label: 'Yarn', src: 'furniture/storage/yarn.png', item_type: 'basket', w: 1, h: 1, drawW: 58, drawH: 45 },
];

export const STORAGE_FURNITURE_SPRITES: Record<string, CustomSpriteSpec> = Object.fromEntries(
  STORAGE_CATALOG.map((entry) => [
    entry.id,
    entry.sprite ?? {
      key: entry.id,
      src: entry.src,
      offsetX: 0,
      offsetY: 0,
      drawW: entry.drawW,
      drawH: entry.drawH,
      mode: entry.item_type === 'rug' ? 'stretch' : 'fit',
      depth: entry.item_type === 'rug' ? 3 : entry.item_type === 'yoga_mat' ? 4 : undefined,
    },
  ])
);
