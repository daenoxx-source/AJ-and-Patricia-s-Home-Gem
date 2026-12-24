export type RoomId = 'living' | 'kitchen' | 'bedroom' | 'library' | 'theater';

export type PlayerAction = 'idle' | 'walking' | 'sitting' | 'lying' | 'sleeping' | 'watching' | 'reading' | 'climbing';

export interface AvatarConfig {
  name: string;
  skinTone: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  faceDataUrl?: string;
  facePublicUrl?: string;
}

export interface FurnitureItem {
  id: string;
  room: RoomId;
  item_type: string;
  label: string;
  grid_x: number;
  grid_y: number;
  rotation: number;
  actions: PlayerAction[];
}

export interface PetState {
  id: string;
  grid_x: number;
  grid_y: number;
  mood: 'happy' | 'sleeping' | 'wandering' | 'purring';
  last_petted_at: string;
}

export interface PlayerPresenceState {
  peerId: string;
  config: AvatarConfig;
  room: RoomId;
  grid_x: number;
  grid_y: number;
  action: PlayerAction;
  bubbleText?: string;
  bubbleAt?: number;
  emote?: string;
  emoteAt?: number;
}
