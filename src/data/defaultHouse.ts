import type { FurnitureItem, RoomId } from '../types/game';

export const GRID_COLS = 22;
export const GRID_ROWS = 20;

export const ROOM_ZONES: Record<
  RoomId,
  {
    name: string;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    accent: string;
  }
> = {
  living: {
    name: 'Living Room',
    minX: 7,
    maxX: 14,
    minY: 4,
    maxY: 11,
    accent: '#f4a261',
  },
  kitchen: {
    name: 'Kitchen',
    minX: 15,
    maxX: 20,
    minY: 4,
    maxY: 11,
    accent: '#e76f51',
  },
  bedroom: {
    name: 'Bedroom',
    minX: 15,
    maxX: 20,
    minY: 12,
    maxY: 18,
    accent: '#e9c46a',
  },
  library: {
    name: 'Library',
    minX: 1,
    maxX: 6,
    minY: 4,
    maxY: 11,
    accent: '#8d5b4c',
  },
  theater: {
    name: 'Theater Room',
    minX: 1,
    maxX: 14,
    minY: 12,
    maxY: 18,
    accent: '#6d597a',
  },
};

// Helper for creating furniture objects.
// Uses your existing FurnitureItem interface.
const f = (
  id: string,
  room: RoomId,
  item_type: string,
  label: string,
  grid_x: number,
  grid_y: number,
  actions: FurnitureItem['actions'] = [],
  rotation = 0
): FurnitureItem => ({
  id,
  room,
  item_type,
  label,
  grid_x,
  grid_y,
  rotation,
  actions,
});

export const DEFAULT_FURNITURE: FurnitureItem[] = [
  // ==========================================
  // LIVING ROOM
  // ==========================================
  f('living_couch', 'living', 'cozy_couch', 'Cozy Three-Seater Sofa', 10, 6, [
    'sitting',
    'lying',
    'sleeping',
  ]),
  f('living_tv', 'living', 'flatscreen_tv', 'Wall-Mounted Flatscreen TV', 10, 10, ['watching'], 2),
  f('living_coffee_table', 'living', 'coffee_table', 'Decorated Coffee Table', 10, 8),
  f('living_plant', 'living', 'potted_plant', 'Monstera Plant', 8, 6),
  f('clock_sydney', 'living', 'wall_clock_sydney', 'Sydney Clock', 9, 5),
  f('clock_dumaguete', 'living', 'wall_clock_dumaguete', 'Dumaguete Clock', 12, 5),
  f('living_side_lamp', 'living', 'nightstand_lamp', 'Sofa Side Table and Lamp', 12, 6),
  f('living_plant_tall', 'living', 'potted_plant', 'Tall Indoor Plant', 13, 7),
  f('living_armchair', 'living', 'armchair', 'Comfortable Reading Armchair', 8, 9, ['sitting']),
  f('living_console', 'living', 'tv_console', 'Wooden Television Console', 12, 10),
  f('living_painting', 'living', 'painting', 'Seaside Landscape Painting', 13, 5),
  f('living_shelf', 'living', 'wall_shelf', 'Decorated Floating Shelf', 7, 5),
  f('living_basket', 'living', 'basket', 'Blanket Basket', 13, 9),
  f('living_candle', 'living', 'candle', 'Cozy Decorative Candle', 11, 8),
  f('lucy_cat_bed', 'living', 'cat_bed', "Lucy's Cozy Cat Bed", 8, 10),
  f('lucy_food_bowl', 'living', 'pet_bowl', "Lucy's Food Bowl", 8, 11),
  f('living_welcome', 'living', 'welcome_mat', 'Welcome Mat', 11, 11),

  // ==========================================
  // KITCHEN
  // ==========================================
  f('kitchen_fridge', 'kitchen', 'classic_fridge', 'Retro Refrigerator', 16, 5),
  f('kitchen_sink', 'kitchen', 'kitchen_sink', 'Kitchen Sink', 18, 5),
  f('kitchen_table', 'kitchen', 'table_for_two_vase', 'Dining Table with Flowers', 17, 9, [
    'sitting',
  ]),
  f('kitchen_stove', 'kitchen', 'stove', 'Stove and Oven', 19, 5),
  f('kitchen_counter', 'kitchen', 'counter', 'Sage-Green Kitchen Cabinets', 17, 5),
  f('kitchen_pantry', 'kitchen', 'pantry', 'Wooden Pantry Cabinet', 20, 7),
  f('kitchen_coffee', 'kitchen', 'coffee_machine', 'Coffee Machine', 20, 5),
  f('kitchen_toaster', 'kitchen', 'toaster', 'Kitchen Toaster', 20, 6),
  f('kitchen_shelf', 'kitchen', 'wall_shelf', 'Spice and Coffee Cup Shelf', 17, 4),
  f('kitchen_herbs', 'kitchen', 'potted_plant', 'Kitchen Herb Plant', 15, 6),
  f('kitchen_chair_1', 'kitchen', 'dining_chair', 'Dining Chair One', 16, 9, ['sitting']),
  f('kitchen_chair_2', 'kitchen', 'dining_chair', 'Dining Chair Two', 18, 9, ['sitting']),
  f('kitchen_chair_3', 'kitchen', 'dining_chair', 'Dining Chair Three', 17, 10, ['sitting']),
  f('kitchen_basket', 'kitchen', 'fruit_bowl', 'Fresh Fruit Bowl', 19, 8),
  f('kitchen_clock', 'kitchen', 'wall_clock_dumaguete', 'Kitchen Wall Clock', 19, 4),
  f('kitchen_rug', 'kitchen', 'floor_mat', 'Kitchen Floor Mat', 19, 10),

  // ==========================================
  // LIBRARY
  // ==========================================
  f('library_shelf_1', 'library', 'bookshelf_classics', 'Classics Bookshelf', 3, 5, ['reading']),
  f('library_ladder', 'library', 'moving_ladder', 'Library Sliding Ladder', 5, 5, ['climbing']),
  f('library_fireplace', 'library', 'fireplace', 'Cozy Brick Fireplace', 2, 7),
  f('library_loveseat', 'library', 'loveseat', 'Two-Person Reading Loveseat', 4, 8, [
    'sitting',
    'reading',
  ]),
  f('library_table', 'library', 'coffee_table', 'Tea and Reading Table', 4, 9),
  f('library_shelf_2', 'library', 'bookshelf_classics', 'Novel Collection', 2, 5, ['reading']),
  f('library_shelf_3', 'library', 'bookshelf_classics', 'Poetry Collection', 4, 5, ['reading']),
  f('library_floor_lamp', 'library', 'floor_lamp', 'Vintage Reading Lamp', 6, 8),
  f('library_plant', 'library', 'potted_plant', 'Library Fern', 6, 10),
  f('library_armchair', 'library', 'armchair', 'Comfortable Reading Chair', 2, 10, [
    'sitting',
    'reading',
  ]),
  f('library_painting', 'library', 'painting', 'Vintage Landscape Painting', 1, 6),
  f('library_globe', 'library', 'globe', 'Antique Globe', 6, 6),
  f('library_candle', 'library', 'candle', 'Fireplace Mantel Candle', 3, 7),

  // ==========================================
  // BEDROOM
  // ==========================================
  f('bedroom_bed', 'bedroom', 'double_bed', 'Cozy Double Bed', 17, 14, ['lying', 'sleeping']),
  f('bedroom_nightstand', 'bedroom', 'nightstand_lamp', 'Left Bedside Lamp', 15, 14),
  f('bedroom_nightstand_2', 'bedroom', 'nightstand_lamp', 'Right Bedside Lamp', 19, 14),
  f('bedroom_wardrobe', 'bedroom', 'wardrobe', 'Wooden Wardrobe', 20, 16),
  f('bedroom_vanity', 'bedroom', 'vanity', 'Dressing Table and Mirror', 16, 17, ['sitting']),
  f('bedroom_chair', 'bedroom', 'armchair', 'Cozy Bedroom Chair', 19, 17, ['sitting']),
  f('bedroom_plant', 'bedroom', 'potted_plant', 'Bedroom Indoor Plant', 20, 18),
  f('bedroom_painting', 'bedroom', 'painting', 'Romantic Wall Artwork', 17, 12),
  f('bedroom_shelf', 'bedroom', 'wall_shelf', 'Personal Keepsakes Shelf', 19, 12),
  f('bedroom_basket', 'bedroom', 'basket', 'Laundry Basket', 15, 18),
  f('bedroom_candle', 'bedroom', 'candle', 'Vanilla Scented Candle', 18, 17),

  // ==========================================
  // HOME THEATER
  // ==========================================
  f('theater_screen', 'theater', 'cinema_screen', 'Large Cinema Screen', 7, 13, ['watching']),
  f(
    'theater_couch',
    'theater',
    'cinema_couch',
    'Front Cinema Sofa',
    7,
    16,
    ['sitting', 'lying', 'sleeping'],
    2
  ),
  f('theater_seat_left', 'theater', 'cinema_couch', 'Left Cinema Loveseat', 4, 16, [
    'sitting',
    'watching',
  ]),
  f('theater_seat_right', 'theater', 'cinema_couch', 'Right Cinema Loveseat', 10, 16, [
    'sitting',
    'watching',
  ]),
  f('theater_speaker_left', 'theater', 'speaker', 'Left Cinema Speaker', 3, 13),
  f('theater_speaker_right', 'theater', 'speaker', 'Right Cinema Speaker', 11, 13),
  f('theater_popcorn', 'theater', 'popcorn', 'Popcorn Machine', 2, 15),
  f('theater_drinks', 'theater', 'mini_fridge', 'Cinema Drinks Refrigerator', 13, 15),
  f('theater_poster_left', 'theater', 'movie_poster', 'Left Movie Poster', 2, 13),
  f('theater_poster_right', 'theater', 'movie_poster', 'Right Movie Poster', 13, 13),
  f('theater_lamp_left', 'theater', 'wall_sconce', 'Left Cinema Wall Light', 2, 17),
  f('theater_lamp_right', 'theater', 'wall_sconce', 'Right Cinema Wall Light', 13, 17),
  f('theater_snack_table', 'theater', 'coffee_table', 'Cinema Snacks and Drinks Table', 7, 17),
];

// Preserve the existing library quotes.
export const CLASSIC_BOOK_QUOTES: {
  title: string;
  author: string;
  quote: string;
}[] = [
  {
    title: 'The Chronicles of Narnia',
    author: 'C.S. Lewis',
    quote: '“Someday you will be old enough to start reading fairy tales again.”',
  },
  {
    title: 'White Nights',
    author: 'Fyodor Dostoevsky',
    quote:
      '“My God, a whole minute of happiness! Is that so little for the whole of a man’s life?”',
  },
  {
    title: 'Anna Karenina',
    author: 'Leo Tolstoy',
    quote: '“All happy families are alike; each unhappy family is unhappy in its own way.”',
  },
  {
    title: 'Beyond Good and Evil',
    author: 'Friedrich Nietzsche',
    quote: '“He who has a why to live can bear almost any how.”',
  },
];
