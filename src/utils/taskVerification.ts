import type { PlayerAction, RoomId } from '../types/game';
import type { GameTab } from '../game/tableGamesSession';
import type { Slot } from './daily';

export type TaskEvent =
  | {
      type: 'action';
      action: PlayerAction;
      itemType?: string;
      room?: RoomId;
      withPartner?: boolean;
      withLucy?: boolean;
      deck?: boolean;
    }
  | {
      type: 'game';
      game: GameTab;
      outcome: 'win' | 'loss' | 'draw';
      together: boolean;
    }
  | { type: 'book_chapter'; chapterIndex: number; together: boolean }
  | { type: 'outfit_change' }
  | { type: 'music_change' }
  | { type: 'furniture_move'; itemType?: string }
  | { type: 'weather_check' }
  | { type: 'lucy_feed' }
  | { type: 'lucy_pet' }
  | { type: 'lucy_play' }
  | { type: 'journal_saved' }
  | { type: 'couple_chat' };

const GAME_TASK_IDS: Record<GameTab, { solo: string; couple: string }> = {
  ttt: { solo: 'SM01', couple: 'CM01' },
  memory: { solo: 'SM02', couple: 'CM02' },
  chess: { solo: 'SM03', couple: 'CM03' },
  checkers: { solo: 'SM04', couple: 'CM04' },
  snakes: { solo: 'SM05', couple: 'CM05' },
  connect: { solo: 'SM06', couple: 'CM06' },
  nim: { solo: 'SM07', couple: 'CM07' },
};

export interface VerifiedTaskMatch {
  slot: Slot;
  value: 'done' | 'loss';
}

export interface TodayTaskRef {
  slot: Slot;
  taskId: string;
  done: boolean;
}

/**
 * Checks whether a verified in-game event legitimately satisfies a given daily task ID.
 * Returns 'done', 'loss' (for solo bot-game losses), or null if the event does not verify the task.
 */
export function verifyTaskEvent(taskId: string, event: TaskEvent): 'done' | 'loss' | null {
  // Solo & Couple mini-games (SM01..SM07, CM01..CM07)
  if (event.type === 'game') {
    const pair = GAME_TASK_IDS[event.game];
    if (!pair) return null;
    if (taskId === pair.solo && !event.together) {
      return event.outcome === 'loss' ? 'loss' : 'done';
    }
    if (taskId === pair.couple && event.together) {
      return 'done';
    }
    return null;
  }

  // Solo & Couple books (SB01..SB10, CB01..CB10)
  if (event.type === 'book_chapter') {
    if (taskId.startsWith('SB') && !event.together) return 'done';
    if (taskId.startsWith('CB') && event.together) return 'done';
    return null;
  }

  // Direct UI/meta verified events
  if (event.type === 'outfit_change') return taskId === 'SC02' ? 'done' : null;
  if (event.type === 'music_change') return taskId === 'SC20' ? 'done' : null;
  if (event.type === 'weather_check') return taskId === 'SC27' ? 'done' : null;
  if (event.type === 'journal_saved') return taskId === 'SC04' ? 'done' : null;
  if (event.type === 'couple_chat') return taskId === 'CA06' ? 'done' : null;
  if (event.type === 'furniture_move') {
    if (taskId === 'SC21' && event.itemType === 'coffee_table') return 'done';
    return null;
  }

  // Dedicated Lucy interactions
  if (event.type === 'lucy_feed') return taskId === 'K01' || taskId === 'K02' ? 'done' : null;
  if (event.type === 'lucy_pet') return taskId === 'K03' ? 'done' : null;
  if (event.type === 'lucy_play') return taskId === 'K04' ? 'done' : null;

  if (event.type !== 'action') return null;

  const { action, itemType, room, withPartner, withLucy, deck } = event;

  switch (taskId) {
    // ── Solo chores & self-care (SC01..SC30) ──
    case 'SC01': return action === 'make_bed' ? 'done' : null;
    case 'SC02': return action === 'dress' ? 'done' : null;
    case 'SC03': return action === 'lie' ? 'done' : null;
    case 'SC04': return null; // Verified strictly by saving a dated entry in JournalModal (journal_saved)
    case 'SC05': return action === 'change_pillowcases' || action === 'make_bed' ? 'done' : null;
    case 'SC06': return action === 'brew' || (action === 'sip' && itemType === 'coffee_maker') ? 'done' : null;
    case 'SC07': return action === 'cook' ? 'done' : null;
    case 'SC08': return action === 'water' && itemType === 'herbs' ? 'done' : null;
    case 'SC09': return action === 'bake' ? 'done' : null;
    case 'SC10': return action === 'prep_lunch' ? 'done' : null;
    case 'SC11': return action === 'shower' ? 'done' : null;
    case 'SC12': return action === 'wash_face' || action === 'mirror' ? 'done' : null;
    case 'SC13': return action === 'face_mask' ? 'done' : null;
    case 'SC14': return action === 'condition_hair' || action === 'shower' ? 'done' : null;
    case 'SC15': return action === 'bathe' || action === 'relax' ? 'done' : null;
    case 'SC16': return action === 'log' || action === 'warm' ? 'done' : null;
    case 'SC17': return action === 'tidy' && itemType === 'bookshelf_classics' ? 'done' : null;
    case 'SC18': return action === 'tidy' && (itemType === 'shelf' || itemType === 'bookshelf_classics') ? 'done' : null;
    case 'SC19': return action === 'tidy' && itemType === 'sofa' ? 'done' : null;
    case 'SC20': return action === 'listen' ? 'done' : null;
    case 'SC21': return action === 'tidy' && itemType === 'coffee_table' ? 'done' : null;
    case 'SC22': return action === 'watch' ? 'done' : null;
    case 'SC23': return action === 'pick_movie' || action === 'watch' ? 'done' : null;
    case 'SC24': return action === 'popcorn' ? 'done' : null;
    case 'SC25': return action === 'fresh_air' || (deck && (action === 'sit' || action === 'stargaze')) ? 'done' : null;
    case 'SC26': return action === 'water' && (itemType === 'plant' || itemType === 'tall_plant' || deck) ? 'done' : null;
    case 'SC27': return action === 'time' ? 'done' : null;
    case 'SC28': return action === 'sketch' ? 'done' : null;
    case 'SC29': return action === 'stretch' ? 'done' : null;
    case 'SC30': return action === 'breathe' ? 'done' : null;

    // ── Couple activities (CA01..CA10) ──
    case 'CA01': return action === 'eat' && withPartner ? 'done' : null;
    case 'CA02': return action === 'cook' && withPartner ? 'done' : null;
    case 'CA03': return (action === 'watch' || action === 'pick_movie') && withPartner ? 'done' : null;
    case 'CA04': return (action === 'sit' || action === 'warm') && room === 'library' && withPartner ? 'done' : null;
    case 'CA05': return (action === 'dance' || action === 'duet') && withPartner ? 'done' : null;
    case 'CA06': return (action === 'wave' || action === 'hug' || action === 'hold') && withPartner ? 'done' : null;
    case 'CA07': return (action === 'lie' || action === 'cuddle') && withPartner ? 'done' : null;
    case 'CA08': return action === 'stargaze' ? 'done' : null;
    case 'CA09': return action === 'compliment' && withPartner ? 'done' : null;
    case 'CA10': return action === 'gift' && withPartner ? 'done' : null;

    // ── Lucy tasks (K01..K07) ──
    case 'K01': return action === 'feed' ? 'done' : null;
    case 'K02': return action === 'feed' ? 'done' : null;
    case 'K03': return action === 'brush_lucy' || action === 'pet' ? 'done' : null;
    case 'K04': return action === 'play' ? 'done' : null;
    case 'K05': return action === 'clean_litter' ? 'done' : null;
    case 'K06': return deck && withLucy ? 'done' : null;
    case 'K07': return (action === 'lie' || action === 'sit' || action === 'cuddle') && withLucy ? 'done' : null;

    default:
      return null;
  }
}

/**
 * Returns every incomplete task from today's list that is verified by the given event.
 */
export function matchTasksForEvent(tasks: TodayTaskRef[], event: TaskEvent): VerifiedTaskMatch[] {
  const matches: VerifiedTaskMatch[] = [];
  for (const task of tasks) {
    if (task.done) continue;
    const verdict = verifyTaskEvent(task.taskId, event);
    if (verdict) {
      matches.push({ slot: task.slot, value: verdict });
    }
  }
  return matches;
}
