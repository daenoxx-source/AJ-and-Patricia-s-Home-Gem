import { FurnitureItem, RoomId, RoomZone } from '../types/game';

/** Whole house grid (isometric) */
export const GRID_COLS = 35;
export const GRID_ROWS = 24;

/**
 * Room bands — keep these non-overlapping on the grid.
 * Theater is upper-left; library upper-right; living center;
 * kitchen lower-left; bedroom lower-right.
 */
export const ROOM_ZONES: Record<RoomId, RoomZone> = {
  theater: { name: 'Theater', minX: 1, maxX: 9, minY: 3, maxY: 9 },
  library: { name: 'Library', minX: 11, maxX: 18, minY: 3, maxY: 9 },
  bedroom: { name: 'Bedroom', minX: 20, maxX: 26, minY: 3, maxY: 9 },
  kitchen: { name: 'Kitchen', minX: 1, maxX: 9, minY: 13, maxY: 21 },
  bathroom: { name: 'Bathroom', minX: 28, maxX: 33, minY: 3, maxY: 9 },
  living: { name: 'Living Room', minX: 11, maxX: 26, minY: 13, maxY: 21 },
};

/** Walkable doorways: [x1, y1, x2, y2] */
export const DOORWAYS = [[4,10,5,12],[11,10,12,12],[24,10,25,12],[10,7,10,8],[19,7,19,8],[10,17,10,18],[27,5,27,6]];

/** Footprint in tiles [width, height] */
export const SIZES: Partial<Record<FurnitureItem['item_type'], [number, number]>> = {
  tv: [4, 2], sofa: [4, 2], coffee_table: [2, 1], rug: [3, 2], cat_tree: [1, 2], cat_bed: [2, 1],
  door: [2, 1], fridge: [1, 2], dining_table: [3, 2], cinema_screen: [7, 3], theater_seat: [2, 2],
  bookshelf_classics: [2, 2], fireplace: [3, 2], desk: [2, 1], bed: [3, 3], wardrobe: [1, 2],
  reading_chair: [2, 2], island: [2, 1], bathtub: [3, 2],
};

export const DEFAULT_FURNITURE: FurnitureItem[] = [
  { id: 'v2_living_0', room: 'living', item_type: 'tv', grid_x: 15, grid_y: 11, rotation: 0 },
  { id: 'v2_living_1', room: 'living', item_type: 'sofa', grid_x: 15, grid_y: 20, rotation: 0 },
  { id: 'v2_living_2', room: 'living', item_type: 'coffee_table', grid_x: 16, grid_y: 17, rotation: 0 },
  { id: 'v2_living_3', room: 'living', item_type: 'rug', grid_x: 14, grid_y: 16, rotation: 0, w: 6, h: 4 },
  { id: 'v2_living_4', room: 'living', item_type: 'side_table', grid_x: 14, grid_y: 21, rotation: 0 },
  { id: 'v2_living_5', room: 'living', item_type: 'plant', grid_x: 13, grid_y: 21, rotation: 0 },
  { id: 'v2_living_6', room: 'living', item_type: 'plant', grid_x: 19, grid_y: 21, rotation: 0 },
  { id: 'v2_living_7', room: 'living', item_type: 'reading_chair', grid_x: 12, grid_y: 17, rotation: 0 },
  { id: 'v2_living_8', room: 'living', item_type: 'bookshelf_classics', grid_x: 20, grid_y: 12, rotation: 0 },
  { id: 'v2_living_9', room: 'living', item_type: 'painting', grid_x: 22, grid_y: 11, rotation: 0 },
  { id: 'v2_living_11', room: 'living', item_type: 'sconce', grid_x: 14, grid_y: 11, rotation: 0 },
  { id: 'v2_living_12', room: 'living', item_type: 'sconce', grid_x: 19, grid_y: 12, rotation: 0 },
  { id: 'v2_living_13', room: 'living', item_type: 'cat_tree', grid_x: 26, grid_y: 15, rotation: 0 },
  { id: 'v2_living_14', room: 'living', item_type: 'cat_bed', grid_x: 24, grid_y: 19, rotation: 0 },
  { id: 'v2_living_15', room: 'living', item_type: 'bowls', grid_x: 26, grid_y: 19, rotation: 0 },
  { id: 'v2_living_16', room: 'living', item_type: 'door', grid_x: 22, grid_y: 22, rotation: 0 },
  { id: 'v2_living_17', room: 'living', item_type: 'rug', grid_x: 22, grid_y: 21, rotation: 0, w: 2, h: 1 },
  { id: 'v2_living_18', room: 'living', item_type: 'console', grid_x: 21, grid_y: 21, rotation: 0 },
  { id: 'v2_living_19', room: 'living', item_type: 'shoe_rack', grid_x: 24, grid_y: 21, rotation: 0 },
  { id: 'v2_living_20', room: 'living', item_type: 'coat_rack', grid_x: 26, grid_y: 21, rotation: 0 },
  { id: 'v2_living_21', room: 'living', item_type: 'plant', grid_x: 26, grid_y: 13, rotation: 0 },
  { id: 'v2_kitchen_0', room: 'kitchen', item_type: 'stove', grid_x: 1, grid_y: 13, rotation: 0 },
  { id: 'v2_kitchen_1', room: 'kitchen', item_type: 'sink', grid_x: 2, grid_y: 13, rotation: 0 },
  { id: 'v2_kitchen_2', room: 'kitchen', item_type: 'counter', grid_x: 3, grid_y: 13, rotation: 0 },
  { id: 'v2_kitchen_3', room: 'kitchen', item_type: 'fridge', grid_x: 6, grid_y: 12, rotation: 0 },
  { id: 'v2_kitchen_4', room: 'kitchen', item_type: 'counter', grid_x: 7, grid_y: 13, rotation: 0, w: 3, h: 1 },
  { id: 'v2_kitchen_5', room: 'kitchen', item_type: 'shelf', grid_x: 1, grid_y: 11, rotation: 0 },
  { id: 'v2_kitchen_6', room: 'kitchen', item_type: 'shelf', grid_x: 7, grid_y: 11, rotation: 0 },
  { id: 'v2_kitchen_7', room: 'kitchen', item_type: 'clock', grid_x: 3, grid_y: 11, rotation: 0 },
  { id: 'v2_kitchen_8', room: 'kitchen', item_type: 'dining_table', grid_x: 3, grid_y: 17, rotation: 0 },
  { id: 'v2_kitchen_9', room: 'kitchen', item_type: 'chair', grid_x: 2, grid_y: 18, rotation: 0 },
  { id: 'v2_kitchen_10', room: 'kitchen', item_type: 'chair', grid_x: 6, grid_y: 18, rotation: 0 },
  { id: 'v2_kitchen_11', room: 'kitchen', item_type: 'chair', grid_x: 4, grid_y: 16, rotation: 0 },
  { id: 'v2_kitchen_12', room: 'kitchen', item_type: 'chair', grid_x: 4, grid_y: 19, rotation: 0 },
  { id: 'v2_kitchen_13', room: 'kitchen', item_type: 'rug', grid_x: 2, grid_y: 16, rotation: 0, w: 5, h: 5 },
  { id: 'v2_kitchen_14', room: 'kitchen', item_type: 'plant', grid_x: 1, grid_y: 21, rotation: 0 },
  { id: 'v2_kitchen_15', room: 'kitchen', item_type: 'plant', grid_x: 9, grid_y: 21, rotation: 0 },
  { id: 'v2_theater_0', room: 'theater', item_type: 'cinema_screen', grid_x: 2, grid_y: 1, rotation: 0 },
  { id: 'v2_theater_sofa', room: 'theater', item_type: 'sofa', grid_x: 3, grid_y: 6, rotation: 0 },
  { id: 'v2_theater_3', room: 'theater', item_type: 'side_table', grid_x: 7, grid_y: 6, rotation: 0 },
  { id: 'v2_theater_4', room: 'theater', item_type: 'popcorn_stand', grid_x: 9, grid_y: 4, rotation: 0 },
  { id: 'v2_theater_5', room: 'theater', item_type: 'fridge', grid_x: 1, grid_y: 3, rotation: 0 },
  { id: 'v2_theater_6', room: 'theater', item_type: 'lamp', grid_x: 1, grid_y: 7, rotation: 0 },
  { id: 'v2_theater_7', room: 'theater', item_type: 'sconce', grid_x: 1, grid_y: 1, rotation: 0 },
  { id: 'v2_theater_8', room: 'theater', item_type: 'sconce', grid_x: 9, grid_y: 1, rotation: 0 },
  { id: 'v2_theater_9', room: 'theater', item_type: 'plant', grid_x: 9, grid_y: 9, rotation: 0 },
  { id: 'v2_library_0', room: 'library', item_type: 'bookshelf_classics', grid_x: 11, grid_y: 2, rotation: 0 },
  { id: 'v2_library_1', room: 'library', item_type: 'bookshelf_classics', grid_x: 17, grid_y: 2, rotation: 0 },
  { id: 'v2_library_2', room: 'library', item_type: 'fireplace', grid_x: 14, grid_y: 2, rotation: 0 },
  { id: 'v2_library_3', room: 'library', item_type: 'rug', grid_x: 13, grid_y: 4, rotation: 0, w: 5, h: 4 },
  { id: 'v2_library_4', room: 'library', item_type: 'coffee_table', grid_x: 14, grid_y: 6, rotation: 0 },
  { id: 'v4_library_5', room: 'library', item_type: 'sofa', grid_x: 11, grid_y: 4, rotation: 0, w: 2, h: 3 },
  { id: 'v4_library_6', room: 'library', item_type: 'reading_chair', grid_x: 17, grid_y: 4, rotation: 0 },
  { id: 'v2_library_7', room: 'library', item_type: 'desk', grid_x: 17, grid_y: 7, rotation: 0 },
  { id: 'v2_library_8', room: 'library', item_type: 'chair', grid_x: 17, grid_y: 8, rotation: 0 },
  { id: 'v4_library_9', room: 'library', item_type: 'lamp', grid_x: 18, grid_y: 6, rotation: 0 },
  { id: 'v2_library_10', room: 'library', item_type: 'painting', grid_x: 13, grid_y: 1, rotation: 0 },
  { id: 'v2_library_11', room: 'library', item_type: 'plant', grid_x: 18, grid_y: 9, rotation: 0 },
  { id: 'v2_bedroom_0', room: 'bedroom', item_type: 'bed', grid_x: 22, grid_y: 3, rotation: 0 },
  { id: 'v2_bedroom_1', room: 'bedroom', item_type: 'nightstand', grid_x: 21, grid_y: 3, rotation: 0 },
  { id: 'v2_bedroom_2', room: 'bedroom', item_type: 'nightstand', grid_x: 25, grid_y: 3, rotation: 0 },
  { id: 'v2_bedroom_3', room: 'bedroom', item_type: 'wardrobe', grid_x: 26, grid_y: 3, rotation: 0 },
  { id: 'v2_bedroom_4', room: 'bedroom', item_type: 'desk', grid_x: 20, grid_y: 6, rotation: 0, w: 1, h: 1 },
  { id: 'v2_bedroom_5', room: 'bedroom', item_type: 'chair', grid_x: 20, grid_y: 7, rotation: 0 },
  { id: 'v2_bedroom_6', room: 'bedroom', item_type: 'rug', grid_x: 21, grid_y: 6, rotation: 0, w: 5, h: 2 },
  { id: 'v2_bedroom_7', room: 'bedroom', item_type: 'wardrobe', grid_x: 26, grid_y: 7, rotation: 0 },
  { id: 'v2_bedroom_8', room: 'bedroom', item_type: 'counter', grid_x: 22, grid_y: 8, rotation: 0, w: 2, h: 1 },
  { id: 'v2_bedroom_9', room: 'bedroom', item_type: 'painting', grid_x: 24, grid_y: 1, rotation: 0 },
  { id: 'v2_bedroom_10', room: 'bedroom', item_type: 'plant', grid_x: 20, grid_y: 9, rotation: 0 },
  { id: 'v3_0', room: 'library', item_type: 'side_table', grid_x: 14, grid_y: 4, rotation: 0 },
  { id: 'v3_1', room: 'library', item_type: 'basket', grid_x: 13, grid_y: 3, rotation: 0 },
  { id: 'v4_2', room: 'library', item_type: 'ottoman', grid_x: 16, grid_y: 4, rotation: 0 },
  { id: 'v3_3', room: 'library', item_type: 'painting', grid_x: 11, grid_y: 1, rotation: 0 },
  { id: 'v3_4', room: 'bedroom', item_type: 'bench', grid_x: 22, grid_y: 6, rotation: 0, w: 3, h: 1 },
  { id: 'v3_5', room: 'bedroom', item_type: 'tall_plant', grid_x: 26, grid_y: 9, rotation: 0 },
  { id: 'v3_6', room: 'kitchen', item_type: 'island', grid_x: 7, grid_y: 15, rotation: 0 },
  { id: 'v3_7', room: 'kitchen', item_type: 'stool', grid_x: 7, grid_y: 16, rotation: 0 },
  { id: 'v3_8', room: 'kitchen', item_type: 'herbs', grid_x: 9, grid_y: 11, rotation: 0 },
  { id: 'v3_9', room: 'kitchen', item_type: 'cat_bed', grid_x: 2, grid_y: 21, rotation: 0 },
  { id: 'v3_10', room: 'living', item_type: 'side_table', grid_x: 19, grid_y: 20, rotation: 0 },
  { id: 'v3_11', room: 'living', item_type: 'rack', grid_x: 20, grid_y: 14, rotation: 0 },
  { id: 'v3_12', room: 'living', item_type: 'tall_plant', grid_x: 14, grid_y: 13, rotation: 0 },
  { id: 'v3_13', room: 'living', item_type: 'bench', grid_x: 25, grid_y: 21, rotation: 0 },
  { id: 'v3_14', room: 'living', item_type: 'plant', grid_x: 26, grid_y: 20, rotation: 0 },
  { id: 'bath_bathtub', room: 'bathroom', item_type: 'bathtub', grid_x: 28, grid_y: 3, rotation: 0 },
  { id: 'bath_basin', room: 'bathroom', item_type: 'basin', grid_x: 32, grid_y: 3, rotation: 0 },
  { id: 'bath_toilet', room: 'bathroom', item_type: 'toilet', grid_x: 33, grid_y: 3, rotation: 0 },
  { id: 'bath_plant', room: 'bathroom', item_type: 'plant', grid_x: 33, grid_y: 9, rotation: 0 },
  { id: 'bath_rug', room: 'bathroom', item_type: 'rug', grid_x: 29, grid_y: 6, rotation: 0 },
];

/** Runtime guard — throws in dev if two items share a cell */
export function assertNoFurnitureOverlaps(items: FurnitureItem[] = DEFAULT_FURNITURE): void {
  const seen = new Set<string>();
  for (const f of items) {
    const key = `${f.grid_x},${f.grid_y}`;
    if (seen.has(key)) {
      console.error(`[defaultHouse] Overlap at ${key}: ${f.id}`);
      throw new Error(`Furniture overlap at ${key}`);
    }
    seen.add(key);
  }
}

export const CLASSIC_BOOK_QUOTES: { title: string; quote: string; author: string }[] = [
  {
    title: 'Pride and Prejudice',
    quote: 'It is a truth universally acknowledged…',
    author: 'Jane Austen',
  },
  {
    title: 'The Great Gatsby',
    quote: 'So we beat on, boats against the current…',
    author: 'F. Scott Fitzgerald',
  },
  {
    title: 'Jane Eyre',
    quote: 'I am no bird; and no net ensnares me.',
    author: 'Charlotte Brontë',
  },
  {
    title: 'Little Women',
    quote: 'I am not afraid of storms, for I am learning how to sail my ship.',
    author: 'Louisa May Alcott',
  },
  {
    title: 'Wuthering Heights',
    quote: 'Whatever our souls are made of, his and mine are the same.',
    author: 'Emily Brontë',
  },
];
