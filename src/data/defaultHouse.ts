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
