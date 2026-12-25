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
export const DOORWAYS = [[4,10,5,12],[11,10,12,12],[24,10,25,12],[10,7,10,8],[19,7,19,8],[10,17,10,18],[27,5,27,6],[27,16,27,17],[28,14,32,20]];

/** Footprint in tiles [width, height] */
export const SIZES: Partial<Record<FurnitureItem['item_type'], [number, number]>> = {
  tv: [4, 2], sofa: [4, 2], coffee_table: [2, 1], rug: [3, 2], cat_tree: [1, 2], cat_bed: [2, 1],
  door: [2, 1], fridge: [1, 2], dining_table: [3, 2], cinema_screen: [7, 3], theater_seat: [2, 2],
  bookshelf_classics: [2, 2], fireplace: [3, 2], desk: [2, 1], bed: [3, 3], wardrobe: [1, 2],
  reading_chair: [2, 2], island: [2, 1], bathtub: [3, 2],
};

export const DEFAULT_FURNITURE: FurnitureItem[] = [
  { id: 'v6_theater_0_', room: 'theater', item_type: 'cinema_screen', grid_x: 2, grid_y: 1, rotation: 0, w: 7, h: 3 },
  { id: 'v6_theater_1_', room: 'theater', item_type: 'coffee_table', grid_x: 4, grid_y: 5, rotation: 0, w: 2, h: 1 },
  { id: 'v6_theater_2_back', room: 'theater', item_type: 'sofa', grid_x: 2, grid_y: 7, rotation: 0, w: 4, h: 1 },
  { id: 'v6_theater_3_', room: 'theater', item_type: 'side_table', grid_x: 7, grid_y: 6, rotation: 0, w: 1, h: 1 },
  { id: 'v6_theater_4_', room: 'theater', item_type: 'side_table', grid_x: 1, grid_y: 7, rotation: 0, w: 1, h: 1 },
  { id: 'v6_library_0_', room: 'library', item_type: 'bookshelf_classics', grid_x: 11, grid_y: 3, rotation: 0, w: 2, h: 1 },
  { id: 'v6_library_1_', room: 'library', item_type: 'fireplace', grid_x: 14, grid_y: 3, rotation: 0, w: 3, h: 1 },
  { id: 'v6_library_2_', room: 'library', item_type: 'bookshelf_classics', grid_x: 17, grid_y: 3, rotation: 0, w: 2, h: 1 },
  { id: 'v6_library_3_', room: 'library', item_type: 'reading_chair', grid_x: 12, grid_y: 5, rotation: 0, w: 2, h: 2 },
  { id: 'v6_library_4_', room: 'library', item_type: 'side_table', grid_x: 11, grid_y: 6, rotation: 0, w: 1, h: 1 },
  { id: 'v6_library_5_', room: 'library', item_type: 'rug', grid_x: 13, grid_y: 5, rotation: 0, w: 5, h: 3 },
  { id: 'v6_library_6_', room: 'library', item_type: 'coffee_table', grid_x: 14, grid_y: 6, rotation: 0, w: 2, h: 1 },
  { id: 'v6_library_7_', room: 'library', item_type: 'console', grid_x: 17, grid_y: 7, rotation: 0, w: 2, h: 1 },
  { id: 'v6_library_8_', room: 'library', item_type: 'lamp', grid_x: 18, grid_y: 6, rotation: 0, w: 1, h: 1 },
  { id: 'v6_library_9_mat', room: 'library', item_type: 'rug', grid_x: 11, grid_y: 9, rotation: 0, w: 2, h: 1, label: 'Door Mat' },
  { id: 'v6_bedroom_0_', room: 'bedroom', item_type: 'nightstand', grid_x: 21, grid_y: 3, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bedroom_1_', room: 'bedroom', item_type: 'bed', grid_x: 22, grid_y: 3, rotation: 0, w: 3, h: 3 },
  { id: 'v6_bedroom_2_', room: 'bedroom', item_type: 'nightstand', grid_x: 25, grid_y: 3, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bedroom_3_', room: 'bedroom', item_type: 'wardrobe', grid_x: 26, grid_y: 3, rotation: 0, w: 1, h: 2 },
  { id: 'v6_bedroom_4_', room: 'bedroom', item_type: 'shelf', grid_x: 22, grid_y: 8, rotation: 0, w: 2, h: 2, label: 'Dresser' },
  { id: 'v6_bedroom_5_', room: 'bedroom', item_type: 'desk', grid_x: 20, grid_y: 6, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bedroom_6_', room: 'bedroom', item_type: 'plant', grid_x: 26, grid_y: 9, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bedroom_7_rug', room: 'bedroom', item_type: 'rug', grid_x: 21, grid_y: 6, rotation: 0, w: 5, h: 2 },
  { id: 'v6_bedroom_8_plant_tl', room: 'bedroom', item_type: 'plant', grid_x: 20, grid_y: 3, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bedroom_9_plant_bl', room: 'bedroom', item_type: 'plant', grid_x: 20, grid_y: 9, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bedroom_10_art', room: 'bedroom', item_type: 'painting', grid_x: 21, grid_y: 1, rotation: 0, w: 2, h: 1 },
  { id: 'v6_bathroom_0_', room: 'bathroom', item_type: 'bathtub', grid_x: 28, grid_y: 3, rotation: 0, w: 3, h: 1 },
  { id: 'v6_bathroom_1_', room: 'bathroom', item_type: 'toilet', grid_x: 32, grid_y: 3, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bathroom_2_', room: 'bathroom', item_type: 'basin', grid_x: 33, grid_y: 5, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bathroom_3_', room: 'bathroom', item_type: 'plant', grid_x: 28, grid_y: 9, rotation: 0, w: 1, h: 1 },
  { id: 'v6_bathroom_4_mat', room: 'bathroom', item_type: 'rug', grid_x: 28, grid_y: 5, rotation: 0, w: 3, h: 1, label: 'Bath Mat' },
  { id: 'v6_bathroom_5_hamper', room: 'bathroom', item_type: 'basket', grid_x: 31, grid_y: 9, rotation: 0, w: 1, h: 1, label: 'Hamper' },
  { id: 'v6_kitchen_0_', room: 'kitchen', item_type: 'stove', grid_x: 1, grid_y: 13, rotation: 0, w: 2, h: 1 },
  { id: 'v6_kitchen_1_', room: 'kitchen', item_type: 'counter', grid_x: 3, grid_y: 13, rotation: 0, w: 1, h: 1 },
  { id: 'v6_kitchen_2_', room: 'kitchen', item_type: 'fridge', grid_x: 6, grid_y: 12, rotation: 0, w: 1, h: 2 },
  { id: 'v6_kitchen_3_', room: 'kitchen', item_type: 'sink', grid_x: 7, grid_y: 13, rotation: 0, w: 3, h: 1 },
  { id: 'v6_kitchen_4_', room: 'kitchen', item_type: 'counter', grid_x: 7, grid_y: 15, rotation: 0, w: 2, h: 1 },
  { id: 'v6_kitchen_5_', room: 'kitchen', item_type: 'dining_table', grid_x: 3, grid_y: 17, rotation: 0, w: 3, h: 3 },
  { id: 'v6_kitchen_6_', room: 'kitchen', item_type: 'chair', grid_x: 2, grid_y: 18, rotation: 0, w: 1, h: 1 },
  { id: 'v6_kitchen_7_', room: 'kitchen', item_type: 'chair', grid_x: 6, grid_y: 18, rotation: 0, w: 1, h: 1 },
  { id: 'v6_kitchen_8_', room: 'kitchen', item_type: 'chair', grid_x: 4, grid_y: 16, rotation: 0, w: 1, h: 1 },
  { id: 'v6_kitchen_9_', room: 'kitchen', item_type: 'chair', grid_x: 4, grid_y: 20, rotation: 0, w: 1, h: 1 },
  { id: 'v6_kitchen_10_', room: 'kitchen', item_type: 'rug', grid_x: 2, grid_y: 16, rotation: 0, w: 5, h: 5 },
  { id: 'v6_kitchen_11_corner', room: 'kitchen', item_type: 'counter', grid_x: 8, grid_y: 16, rotation: 0, w: 2, h: 1, label: 'Corner Counter' },
  { id: 'v6_kitchen_12_mat', room: 'kitchen', item_type: 'rug', grid_x: 2, grid_y: 21, rotation: 0, w: 3, h: 1, label: 'Kitchen Mat' },
  { id: 'v6_living_0_', room: 'living', item_type: 'sofa', grid_x: 15, grid_y: 14, rotation: 0, w: 4, h: 1 },
  { id: 'v6_living_1_', room: 'living', item_type: 'lamp', grid_x: 14, grid_y: 14, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_2_', room: 'living', item_type: 'lamp', grid_x: 19, grid_y: 14, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_3_', room: 'living', item_type: 'bookshelf_classics', grid_x: 20, grid_y: 13, rotation: 0, w: 2, h: 2 },
  { id: 'v6_living_4_', room: 'living', item_type: 'reading_chair', grid_x: 12, grid_y: 17, rotation: 0, w: 2, h: 2 },
  { id: 'v6_living_5_', room: 'living', item_type: 'rug', grid_x: 14, grid_y: 16, rotation: 0, w: 6, h: 4 },
  { id: 'v6_living_6_', room: 'living', item_type: 'coffee_table', grid_x: 16, grid_y: 18, rotation: 0, w: 3, h: 1 },
  { id: 'v6_living_7_back', room: 'living', item_type: 'sofa', grid_x: 15, grid_y: 21, rotation: 0, w: 4, h: 1 },
  { id: 'v6_living_8_', room: 'living', item_type: 'cat_bed', grid_x: 24, grid_y: 21, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_9_', room: 'living', item_type: 'bowls', grid_x: 21, grid_y: 21, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_10_deck1', room: 'living', item_type: 'chair', grid_x: 29, grid_y: 17, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_11_', room: 'living', item_type: 'coffee_table', grid_x: 30, grid_y: 17, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_12_deck2', room: 'living', item_type: 'chair', grid_x: 32, grid_y: 17, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_13_deck', room: 'living', item_type: 'bench', grid_x: 29, grid_y: 20, rotation: 0, w: 2, h: 1 },
  { id: 'v6_living_14_rail', room: 'living', item_type: 'painting', grid_x: 32, grid_y: 15, rotation: 0, w: 1, h: 3 },
  { id: 'v6_living_15_art', room: 'living', item_type: 'painting', grid_x: 21, grid_y: 11, rotation: 0, w: 2, h: 1, label: 'Autumn Bridge' },
  { id: 'v6_living_16_deck_swing', room: 'living', item_type: 'bench', grid_x: 29, grid_y: 14, rotation: 0, w: 3, h: 1, label: 'Deck Swing' },
  { id: 'v6_living_17_deck_plant_tl', room: 'living', item_type: 'plant', grid_x: 28, grid_y: 14, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_18_deck_plant_bl', room: 'living', item_type: 'plant', grid_x: 28, grid_y: 19, rotation: 0, w: 1, h: 1 },
  { id: 'v6_living_19_deck_plant_br', room: 'living', item_type: 'plant', grid_x: 32, grid_y: 19, rotation: 0, w: 1, h: 1 },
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
