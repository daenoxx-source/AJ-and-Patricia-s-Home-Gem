import { FurnitureItem, RoomId, RoomZone } from '../types/game';

/** Whole house grid (isometric) */
export const GRID_COLS = 28;
export const GRID_ROWS = 24;

/**
 * Room bands — keep these non-overlapping on the grid.
 * Theater is upper-left; library upper-right; living center;
 * kitchen lower-left; bedroom lower-right.
 */
export const ROOM_ZONES: Record<RoomId, RoomZone> = {
  theater: { name: 'Theater', minX: 2, maxX: 10, minY: 4, maxY: 9 },
  library: { name: 'Library', minX: 12, maxX: 24, minY: 4, maxY: 9 },
  living: { name: 'Living Room', minX: 6, maxX: 20, minY: 10, maxY: 15 },
  kitchen: { name: 'Kitchen', minX: 2, maxX: 11, minY: 16, maxY: 21 },
  bedroom: { name: 'Bedroom', minX: 13, maxX: 24, minY: 16, maxY: 21 },
};

/**
 * Every (grid_x, grid_y) is UNIQUE — no two pieces share a cell.
 * Keep walkable corridors open (especially y=14–15 living path, doorways).
 */
export const DEFAULT_FURNITURE: FurnitureItem[] = [
  // ── Theater (screen on back wall, seats facing it) ──
  {
    id: 'cinema_screen_1',
    room: 'theater',
    item_type: 'cinema_screen',
    grid_x: 6,
    grid_y: 4,
    rotation: 0,
    label: 'Cinema Screen',
  },
  {
    id: 'theater_seat_1',
    room: 'theater',
    item_type: 'theater_seat',
    grid_x: 4,
    grid_y: 7,
    rotation: 0,
  },
  {
    id: 'theater_seat_2',
    room: 'theater',
    item_type: 'theater_seat',
    grid_x: 6,
    grid_y: 7,
    rotation: 0,
  },
  {
    id: 'theater_seat_3',
    room: 'theater',
    item_type: 'theater_seat',
    grid_x: 8,
    grid_y: 7,
    rotation: 0,
  },
  {
    id: 'popcorn_1',
    room: 'theater',
    item_type: 'popcorn_stand',
    grid_x: 9,
    grid_y: 5,
    rotation: 0,
  },
  {
    id: 'theater_lamp',
    room: 'theater',
    item_type: 'lamp',
    grid_x: 3,
    grid_y: 5,
    rotation: 0,
  },

  // ── Library ──
  {
    id: 'bookshelf_1',
    room: 'library',
    item_type: 'bookshelf_classics',
    grid_x: 14,
    grid_y: 4,
    rotation: 0,
    label: 'Classics',
  },
  {
    id: 'bookshelf_2',
    room: 'library',
    item_type: 'bookshelf_classics',
    grid_x: 17,
    grid_y: 4,
    rotation: 0,
  },
  {
    id: 'desk_1',
    room: 'library',
    item_type: 'desk',
    grid_x: 20,
    grid_y: 6,
    rotation: 0,
  },
  {
    id: 'reading_chair_1',
    room: 'library',
    item_type: 'reading_chair',
    grid_x: 15,
    grid_y: 7,
    rotation: 0,
  },
  {
    id: 'library_lamp',
    room: 'library',
    item_type: 'lamp',
    grid_x: 22,
    grid_y: 5,
    rotation: 0,
  },
  {
    id: 'library_plant',
    room: 'library',
    item_type: 'plant',
    grid_x: 23,
    grid_y: 8,
    rotation: 0,
  },

  // ── Living ──
  {
    id: 'sofa_1',
    room: 'living',
    item_type: 'sofa',
    grid_x: 10,
    grid_y: 12,
    rotation: 0,
  },
  {
    id: 'coffee_table_1',
    room: 'living',
    item_type: 'coffee_table',
    grid_x: 12,
    grid_y: 13,
    rotation: 0,
  },
  {
    id: 'tv_stand_1',
    room: 'living',
    item_type: 'tv_stand',
    grid_x: 16,
    grid_y: 11,
    rotation: 0,
  },
  {
    id: 'living_plant',
    room: 'living',
    item_type: 'plant',
    grid_x: 8,
    grid_y: 11,
    rotation: 0,
  },
  {
    id: 'living_rug',
    room: 'living',
    item_type: 'rug',
    grid_x: 13,
    grid_y: 14,
    rotation: 0,
  },
  {
    id: 'living_lamp',
    room: 'living',
    item_type: 'lamp',
    grid_x: 18,
    grid_y: 12,
    rotation: 0,
  },

  // ── Kitchen ──
  {
    id: 'stove_1',
    room: 'kitchen',
    item_type: 'stove',
    grid_x: 3,
    grid_y: 17,
    rotation: 0,
  },
  {
    id: 'fridge_1',
    room: 'kitchen',
    item_type: 'fridge',
    grid_x: 5,
    grid_y: 17,
    rotation: 0,
  },
  {
    id: 'dining_table_1',
    room: 'kitchen',
    item_type: 'dining_table',
    grid_x: 7,
    grid_y: 19,
    rotation: 0,
  },
  {
    id: 'chair_k1',
    room: 'kitchen',
    item_type: 'chair',
    grid_x: 6,
    grid_y: 19,
    rotation: 0,
  },
  {
    id: 'chair_k2',
    room: 'kitchen',
    item_type: 'chair',
    grid_x: 8,
    grid_y: 19,
    rotation: 0,
  },
  {
    id: 'kitchen_plant',
    room: 'kitchen',
    item_type: 'plant',
    grid_x: 10,
    grid_y: 17,
    rotation: 0,
  },

  // ── Bedroom ──
  {
    id: 'bed_1',
    room: 'bedroom',
    item_type: 'bed',
    grid_x: 16,
    grid_y: 18,
    rotation: 0,
  },
  {
    id: 'nightstand_1',
    room: 'bedroom',
    item_type: 'nightstand',
    grid_x: 14,
    grid_y: 18,
    rotation: 0,
  },
  {
    id: 'wardrobe_1',
    room: 'bedroom',
    item_type: 'wardrobe',
    grid_x: 20,
    grid_y: 17,
    rotation: 0,
  },
  {
    id: 'bedroom_lamp',
    room: 'bedroom',
    item_type: 'lamp',
    grid_x: 18,
    grid_y: 17,
    rotation: 0,
  },
  {
    id: 'bedroom_plant',
    room: 'bedroom',
    item_type: 'plant',
    grid_x: 22,
    grid_y: 20,
    rotation: 0,
  },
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
