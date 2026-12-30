import type { DailyState } from '../utils/daily';

export type RoomId = 'living' | 'kitchen' | 'bedroom' | 'library' | 'theater' | 'bathroom';

export type PlayerAction = 'idle' | 'walk' | 'sit' | 'wave' | 'dance' | 'lie' | 'cook' | 'hug' | 'cuddle' | 'kiss'
  | 'eat' | 'read' | 'wash' | 'wash_dishes' | 'wash_face' | 'toothbrush' | 'mirror' | 'bathe' | 'relax' | 'shower' | 'toilet' | 'flush' | 'pee' | 'poop' | 'laundry' | 'water' | 'feed' | 'watch' | 'warm' | 'log' | 'sweep' | 'pet' | 'floor'
  | 'popcorn' | 'write' | 'admire' | 'time' | 'play' | 'dress' | 'game' | 'sip' | 'open_fridge' | 'close_fridge' | 'tidy' | 'hold' | 'duet' | 'listen' | 'stargaze'
  | 'make_bed' | 'change_pillowcases' | 'brew' | 'bake' | 'prep_lunch' | 'face_mask' | 'condition_hair' | 'pick_movie' | 'fresh_air' | 'sketch' | 'stretch' | 'breathe' | 'brush_lucy' | 'clean_litter' | 'compliment' | 'gift';

export type Dir = 'up' | 'down' | 'left' | 'right';

export type Personality = 'playful' | 'calm' | 'affectionate' | 'curious';
export type Emotion =
  | 'content' | 'happy' | 'affectionate' | 'playful' | 'relaxed' | 'sleepy' | 'curious'
  | 'sad' | 'angry' | 'excited' | 'cool' | 'shy' | 'lonely' | 'amused'
  | 'confused' | 'frustrated' | 'bored' | 'grateful' | 'celebrating'
  | 'peaceful' | 'emotional';
export interface EmotionState {
  emotion: Emotion;
  since: number;
  manual?: boolean;
}

export type FurnitureType =
  | 'sofa'
  | 'coffee_table'
  | 'tv_stand'
  | 'plant'
  | 'dining_table'
  | 'chair'
  | 'stove'
  | 'fridge'
  | 'bed'
  | 'nightstand'
  | 'wardrobe'
  | 'bookshelf_classics'
  | 'desk'
  | 'reading_chair'
  | 'cinema_screen'
  | 'theater_seat'
  | 'popcorn_stand'
  | 'rug'
  | 'lamp'
  | 'ottoman' | 'basket' | 'bench' | 'stool' | 'tall_plant' | 'island' | 'rack' | 'herbs' | 'bathtub' | 'basin' | 'toilet'
  | 'tv' | 'side_table' | 'painting' | 'clock' | 'sconce' | 'cat_tree' | 'cat_bed' | 'bowls'
  | 'door' | 'console' | 'shoe_rack' | 'coat_rack' | 'sink' | 'counter' | 'shelf' | 'fireplace' | 'telescope'
  | 'litter_box' | 'coffee_maker' | 'yoga_mat' | 'easel';

export interface AvatarWardrobe {
  top: string;
  bottom: string;
  fullOutfit?: string;
  hat?: string;
  accessory?: string;
}

export interface AvatarConfig {
  name: string;
  personality?: Personality;
  autonomous?: boolean;
  skinTone: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  jacketColor?: string;
  shoeColor?: string;
  outfitStyle?: 'default' | 'casual' | 'cozy' | 'dress' | 'hoodie';
  hairStyle?: 'short' | 'long' | 'ponytail' | 'bun' | 'curly' | 'spiky';
  eyeColor?: string;
  glasses?: boolean;
  beard?: boolean;
  dress?: boolean;
  wardrobe?: AvatarWardrobe;
  faceDataUrl?: string;
  facePublicUrl?: string;
}

export interface BookProgress {
  bookId: string;
  chapterIndex: number;
  pageIndex: number;
  fontSize?: 'sm' | 'md' | 'lg';
  updatedAt: string;
}

export interface FurnitureItem {
  id: string;
  room: RoomId;
  item_type: FurnitureType;
  grid_x: number;
  grid_y: number;
  rotation: number;
  scale?: number;
  flipX?: boolean;
  spriteKey?: string;
  label?: string;
  w?: number;
  h?: number;
}

export interface PetState {
  id: string;
  grid_x: number;
  grid_y: number;
  mood: 'happy' | 'sleepy' | 'playful' | 'purring' | 'hungry';
  last_petted_at: string;
}

export interface PlayerPresenceState {
  gait?: string;
  carry?: string;
  peerId: string;
  config: AvatarConfig;
  room: RoomId;
  grid_x: number;
  grid_y: number;
  action: PlayerAction;
  emotion?: EmotionState;
  face?: Dir;
  /** furniture slot in use */
  spot?: string;
  /** synchronized destination for interactions and tile movement */
  destination_x?: number;
  destination_y?: number;
  interaction_phase?: 'moving' | 'arriving' | 'active' | 'cancelled';
}

export interface RoomZone {
  name: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PlayerStats {
  timesPetted: number;
  timesFed: number;
  actionsDone: number;
  lastSavedAt: string;
}

export interface PlayerProgress {
  code: string;
  lastRoom: RoomId;
  position?: { x: number; y: number; face: Dir };
  gait?: string;
  petState?: PetState;
  furniture?: FurnitureItem[];
  spotifyUrl?: string;
  bookProgress?: BookProgress;
  daily?: DailyState;
  stats: PlayerStats;
}
