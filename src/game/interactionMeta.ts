import type { FurnitureItem, PlayerAction } from '../types/game';

export const SEATS = ['sofa', 'chair', 'reading_chair', 'bench', 'stool', 'ottoman', 'theater_seat'];
export const COUPLE: PlayerAction[] = ['hug', 'kiss', 'cuddle', 'hold', 'duet'];

export function isMusicPlayer(item: FurnitureItem): boolean {
  const key = `${item.id} ${item.spriteKey ?? ''} ${item.label ?? ''}`.toLowerCase();
  return (
    key.includes('record_player') ||
    key.includes('gramophone') ||
    key.includes('radio') ||
    key.includes('music player') ||
    key.includes('music_player')
  );
}

/** kind, label, furniture it needs */
export const ACTIVITIES: [PlayerAction, string, string[]][] = [
  ['watch', 'Watch movie', ['sofa']],
  ['sit', 'Sit', SEATS],
  ['lie', 'Sleep', ['bed']],
  ['cook', 'Cook', ['stove']],
  ['wash_dishes', 'Wash dishes', ['sink']],
  ['open_fridge', 'Open fridge', ['fridge']],
  ['eat', 'Eat', ['chair']],
  ['sip', 'Drink', ['fridge']],
  ['read', 'Read a book', ['sofa', 'reading_chair', 'bookshelf_classics']],
  ['warm', 'Warm hands', ['fireplace']],
  ['log', 'Add log', ['fireplace', 'basket']],
  ['shower', 'Take a shower', ['bathtub']],
  ['bathe', 'Take a bath', ['bathtub']],
  ['relax', 'Relax in bath', ['bathtub']],
  ['toilet', 'Use toilet', ['toilet']],
  ['flush', 'Flush toilet', ['toilet']],
  ['laundry', 'Sort laundry', ['basket']],
  ['toothbrush', 'Brush teeth', ['basin']],
  ['wash', 'Wash hands', ['basin']],
  ['wash_face', 'Wash face', ['basin']],
  ['mirror', 'Check appearance', ['basin']],
  ['stargaze', 'Stargaze', ['telescope']],
  ['sweep', 'Sweep', ['rug']],
  ['water', 'Water plant', ['plant', 'tall_plant', 'herbs']],
  ['popcorn', 'Get popcorn', ['popcorn_stand']],
  ['write', 'Write', ['desk']],
  ['admire', 'Admire art', ['painting', 'lamp', 'sconce']],
  ['time', 'Check time', ['clock']],
  ['play', 'Play with Lucy', ['cat_tree', 'cat_bed', 'basket']],
  ['dress', 'Change clothes', ['wardrobe', 'coat_rack', 'shoe_rack']],
  ['listen', 'Play Music', ['console']],
  ['game', 'Play games', ['coffee_table', 'console', 'tv']],
  ['tidy', 'Tidy up', ['shelf', 'nightstand', 'rack', 'side_table', 'counter', 'console', 'basket', 'sofa', 'coffee_table', 'bookshelf_classics', 'cat_bed', 'cat_tree']],
];
