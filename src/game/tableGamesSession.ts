import { newConnectBoard } from './tableGameLogic';
import type { CheckerPiece, ChessPiece, ConnectBoard } from './tableGameLogic';

export type GameTab = 'ttt' | 'checkers' | 'snakes' | 'chess' | 'memory' | 'connect' | 'nim';

export interface TableGamePlayer {
  id: string;
  name: string;
}

export type MemoryCard = { id: number; icon: string; matched: boolean };

export interface TableGamesSession {
  tab: GameTab;
  participants: TableGamePlayer[];
  games: {
    ttt: {
      board: (string | null)[];
      turn: 'X' | 'O';
      score: { X: number; O: number; draw: number };
      vsBot: boolean;
      round: number;
    };
    checkers: { board: CheckerPiece[][]; turn: 'r' | 'b'; round: number };
    snakes: {
      pos: [number, number];
      turn: 0 | 1;
      die: number | null;
      msg: string;
      vsBot: boolean;
      round: number;
    };
    chess: { board: ChessPiece[][]; turn: 'w' | 'b'; winner: string | null; round: number };
    memory: {
      deck: MemoryCard[];
      flipped: number[];
      moves: number;
      scores: [number, number];
      turn: 0 | 1;
      round: number;
    };
    connect?: { board: ConnectBoard; turn: 0 | 1; round: number };
    nim?: { remaining: number; turn: 0 | 1; winner: 0 | 1 | null; round: number };
  };
}

export function initCheckers(): CheckerPiece[][] {
  const g: CheckerPiece[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) g[r][c] = { c: 'b', k: false };
        else if (r > 4) g[r][c] = { c: 'r', k: false };
      }
    }
  }
  return g;
}

export function initChess(): ChessPiece[][] {
  const back: ('r' | 'n' | 'b' | 'q' | 'k' | 'b' | 'n' | 'r')[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  return [
    back.map((t) => ({ c: 'b', t })),
    Array.from({ length: 8 }, () => ({ c: 'b' as const, t: 'p' as const })),
    Array(8).fill(null),
    Array(8).fill(null),
    Array(8).fill(null),
    Array(8).fill(null),
    Array.from({ length: 8 }, () => ({ c: 'w' as const, t: 'p' as const })),
    back.map((t) => ({ c: 'w', t })),
  ];
}

export const MEMORY_ICONS = ['🐱', '☕', '🔥', '📖', '💖', '🎵', '🌙', '🌊'];

export function shuffleDeck(): MemoryCard[] {
  const arr = [...MEMORY_ICONS, ...MEMORY_ICONS].map((icon, id) => ({ id, icon, matched: false }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createTableGamesSession(participants: TableGamePlayer[]): TableGamesSession {
  return {
    tab: 'ttt',
    participants: participants.slice(0, 3),
    games: {
      ttt: { board: Array(9).fill(null), turn: 'X', score: { X: 0, O: 0, draw: 0 }, vsBot: participants.length < 2, round: 0 },
      checkers: { board: initCheckers(), turn: 'r', round: 0 },
      snakes: { pos: [1, 1], turn: 0, die: null, msg: 'Roll the die to start!', vsBot: participants.length < 2, round: 0 },
      chess: { board: initChess(), turn: 'w', winner: null, round: 0 },
      memory: { deck: shuffleDeck(), flipped: [], moves: 0, scores: [0, 0], turn: 0, round: 0 },
      connect: { board: newConnectBoard(), turn: 0, round: 0 },
      nim: { remaining: 15, turn: 0, winner: null, round: 0 },
    },
  };
}
