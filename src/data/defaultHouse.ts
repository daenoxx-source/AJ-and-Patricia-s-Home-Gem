import { FurnitureItem, RoomId } from '../types/game';

export const GRID_COLS = 22;
export const GRID_ROWS = 20;

export const ROOM_ZONES: Record<RoomId, { name: string; minX: number; maxX: number; minY: number; maxY: number; accent: string }> = {
  living: { name: 'Living Room', minX: 7, maxX: 14, minY: 4, maxY: 11, accent: '#f4a261' },
  kitchen: { name: 'Kitchen', minX: 15, maxX: 20, minY: 4, maxY: 11, accent: '#e76f51' },
  bedroom: { name: 'Bedroom', minX: 15, maxX: 20, minY: 12, maxY: 18, accent: '#e9c46a' },
  library: { name: 'Library', minX: 1, maxX: 6, minY: 4, maxY: 11, accent: '#8d5b4c' },
  theater: { name: 'Theater Room', minX: 1, maxX: 14, minY: 12, maxY: 18, accent: '#6d597a' },
};

export const DEFAULT_FURNITURE: FurnitureItem[] = [
  { id: 'living_couch', room: 'living', item_type: 'cozy_couch', label: 'Cozy Couch', grid_x: 10, grid_y: 6, rotation: 0, actions: ['sitting', 'lying', 'sleeping'] },
  { id: 'living_tv', room: 'living', item_type: 'flatscreen_tv', label: 'Flatscreen TV', grid_x: 10, grid_y: 10, rotation: 2, actions: ['watching'] },
  { id: 'living_coffee_table', room: 'living', item_type: 'coffee_table', label: 'Coffee Table', grid_x: 10, grid_y: 8, rotation: 0, actions: ['sitting'] },
  { id: 'living_plant', room: 'living', item_type: 'potted_plant', label: 'Potted Plant', grid_x: 8, grid_y: 6, rotation: 0, actions: [] },
  { id: 'clock_sydney', room: 'living', item_type: 'wall_clock_sydney', label: 'Sydney Clock', grid_x: 9, grid_y: 5, rotation: 0, actions: [] },
  { id: 'clock_dumaguete', room: 'living', item_type: 'wall_clock_dumaguete', label: 'Dumaguete Clock', grid_x: 12, grid_y: 5, rotation: 0, actions: [] },
  { id: 'kitchen_fridge', room: 'kitchen', item_type: 'classic_fridge', label: 'Retro Fridge', grid_x: 16, grid_y: 5, rotation: 0, actions: [] },
  { id: 'kitchen_sink', room: 'kitchen', item_type: 'kitchen_sink', label: 'Kitchen Sink', grid_x: 18, grid_y: 5, rotation: 0, actions: [] },
  { id: 'kitchen_table', room: 'kitchen', item_type: 'table_for_two_vase', label: 'Dining Table & Vase', grid_x: 17, grid_y: 9, rotation: 0, actions: ['sitting'] },
  { id: 'bedroom_bed', room: 'bedroom', item_type: 'double_bed', label: 'Cozy Double Bed', grid_x: 17, grid_y: 14, rotation: 0, actions: ['lying', 'sleeping'] },
  { id: 'bedroom_nightstand', room: 'bedroom', item_type: 'nightstand_lamp', label: 'Lamp Nightstand', grid_x: 15, grid_y: 14, rotation: 0, actions: [] },
  { id: 'library_shelf_1', room: 'library', item_type: 'bookshelf_classics', label: 'Classics Bookshelf', grid_x: 3, grid_y: 5, rotation: 0, actions: ['reading'] },
  { id: 'library_ladder', room: 'library', item_type: 'moving_ladder', label: 'Sliding Ladder', grid_x: 5, grid_y: 5, rotation: 0, actions: ['climbing'] },
  { id: 'theater_screen', room: 'theater', item_type: 'cinema_screen', label: 'Cinema Screen', grid_x: 7, grid_y: 13, rotation: 0, actions: ['watching'] },
  { id: 'theater_couch', room: 'theater', item_type: 'cinema_couch', label: 'Cinema Couch', grid_x: 7, grid_y: 16, rotation: 2, actions: ['sitting', 'lying', 'sleeping'] },
];

export const CLASSIC_BOOK_QUOTES: { title: string; author: string; quote: string }[] = [
  {
    title: 'The Chronicles of Narnia',
    author: 'C.S. Lewis',
    quote: '“Someday you will be old enough to start reading fairy tales again.”',
  },
  {
    title: 'White Nights',
    author: 'Fyodor Dostoevsky',
    quote: '“My God, a whole minute of happiness! Is that so little for the whole of a man’s life?”',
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
