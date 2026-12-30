import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, RotateCcw, Trophy, X } from 'lucide-react';
import { applyCheckerMove, applyChessMove, checkerBotMove, checkersMoves, chessBotMove, chessMoves, connectBotColumn, connectWinner, dropConnect, newConnectBoard, nimBotTake } from '../game/tableGameLogic';
import type { CheckerPiece, ChessPiece, ConnectBoard } from '../game/tableGameLogic';
import { initCheckers, initChess, shuffleDeck } from '../game/tableGamesSession';
import type { GameTab, TableGamePlayer, TableGamesSession } from '../game/tableGamesSession';

export { createTableGamesSession } from '../game/tableGamesSession';
export type { GameTab, TableGamePlayer, TableGamesSession } from '../game/tableGamesSession';

function roundSeats(participants: TableGamePlayer[], round: number): [TableGamePlayer, TableGamePlayer] {
  const players = participants.length ? participants : [{ id: '', name: 'Player' }];
  const first = round % players.length;
  const second = (first + 1) % players.length;
  return [players[first], players[second]];
}

interface TableGamesModalProps {
  open: boolean;
  playerName: string;
  playerId: string;
  session: TableGamesSession;
  onSessionChange: (session: TableGamesSession) => void;
  onGameComplete?: (game: GameTab, outcome: 'win' | 'loss' | 'draw', together: boolean) => void;
  onClose: () => void;
}

const GAME_TABS: { id: GameTab; label: string; icon: string }[] = [
  { id: 'ttt', label: 'Tic-Tac-Toe', icon: '⭕' },
  { id: 'checkers', label: 'Checkers', icon: '🔴' },
  { id: 'snakes', label: 'Snakes & Ladders', icon: '🎲' },
  { id: 'chess', label: 'Chess', icon: '♟️' },
  { id: 'memory', label: 'Memory', icon: '🃏' },
  { id: 'connect', label: 'Four in a Row', icon: '🟡' },
  { id: 'nim', label: 'Take Stones', icon: '🪨' },
];

// ────────────────────────────────────────────────────────────────
// 1. TIC-TAC-TOE
// ────────────────────────────────────────────────────────────────

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function calcTttWinner(b: (string | null)[]) {
  for (const [a, c, d] of WIN_LINES) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line: [a, c, d] };
  }
  return null;
}

function TicTacToe({
  playerName,
  playerId,
  session,
  onChange,
}: {
  playerName: string;
  playerId: string;
  session: TableGamesSession;
  onChange: (game: TableGamesSession['games']['ttt']) => void;
}) {
  const game = session.games.ttt;
  const { board, turn, vsBot, score } = game;
  const seats = roundSeats(session.participants, game.round);
  const names = [seats[0].name || playerName || 'X', vsBot ? 'Lucy Bot' : seats[1].name || 'O'];
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const isMyTurn = vsBot ? turn === 'X' : session.participants.length < 2 || mySeat === (turn === 'X' ? 0 : 1);
  const result = useMemo(() => calcTttWinner(board), [board]);
  const isDraw = !result && board.every(Boolean);
  const canStartNextRound = session.participants.length < 3 || mySeat >= 0 || !!result || isDraw;

  const botPick = (b: (string | null)[]): number => {
    const empties = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (!empties.length) return -1;
    // Try win, then block, then center, then corner
    for (const mark of ['O', 'X']) {
      for (const i of empties) {
        const copy = b.slice();
        copy[i] = mark;
        if (calcTttWinner(copy)) return i;
      }
    }
    if (empties.includes(4)) return 4;
    const corners = [0, 2, 6, 8].filter((i) => empties.includes(i));
    return corners.length ? corners[Math.floor(Math.random() * corners.length)] : empties[0];
  };

  const play = (idx: number) => {
    if (!isMyTurn || board[idx] || result || isDraw) return;
    const next = board.slice();
    next[idx] = turn;
    const r = calcTttWinner(next);
    if (r) {
      const winner = r.winner === 'X' ? 'X' : 'O';
      onChange({ ...game, board: next, score: { ...score, [winner]: score[winner] + 1 } });
      return;
    }
    if (next.every(Boolean)) {
      onChange({ ...game, board: next, score: { ...score, draw: score.draw + 1 } });
      return;
    }
    if (vsBot && turn === 'X') {
      const bi = botPick(next);
      if (bi >= 0) {
        next[bi] = 'O';
        const br = calcTttWinner(next);
        if (br) onChange({ ...game, board: next, score: { ...score, O: score.O + 1 } });
        else if (next.every(Boolean)) onChange({ ...game, board: next, score: { ...score, draw: score.draw + 1 } });
        else onChange({ ...game, board: next });
        return;
      }
    }
    onChange({ ...game, board: next, turn: turn === 'X' ? 'O' : 'X' });
  };

  const reset = () => {
    onChange({
      ...game,
      board: Array(9).fill(null),
      turn: 'X',
      score: { X: 0, O: 0, draw: 0 },
      round: game.round + 1,
    });
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3 text-xs font-mono">
        <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-100">
          {names[0]} (X): {score.X}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-100">
          {names[1]} (O): {score.O}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-white/10 text-amber-100/70">Draw: {score.draw}</span>
      </div>

      <div className="table-board-ttt grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-[#2a1c13] border border-amber-400/25 shadow-inner">
        {board.map((cell, i) => {
          const hit = result?.line.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => play(i)}
              disabled={!isMyTurn || !!result || isDraw}
              className={`w-20 h-20 rounded-xl text-3xl font-bold flex items-center justify-center transition ${
                hit
                  ? 'bg-amber-400/35 border-2 border-amber-300 scale-105'
                  : 'bg-[#3d291c] hover:bg-[#4d3424] border border-amber-300/20'
              } ${cell === 'X' ? 'text-amber-300' : 'text-rose-300'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-xs font-mono text-amber-100">
        <span>
          {result
            ? `${names[result.winner === 'X' ? 0 : 1]} wins!`
            : isDraw
              ? "It's a draw!"
              : !isMyTurn
                ? `Waiting for ${names[turn === 'X' ? 0 : 1]} (${turn})`
                : `Your turn (${turn})`}
        </span>
        {session.participants.length < 2 && (
          <button
            type="button"
            onClick={() =>
              onChange({
                ...game,
                vsBot: !vsBot,
                board: Array(9).fill(null),
                turn: 'X',
                score: { X: 0, O: 0, draw: 0 },
                round: game.round + 1,
              })
            }
            className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30"
          >
            {vsBot ? 'vs Bot' : '2 Players'}
          </button>
        )}
        <button
          type="button"
          onClick={reset}
          disabled={!canStartNextRound}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-[#1e1b18] font-bold hover:bg-amber-400"
        >
          <RotateCcw className="w-3 h-3" /> New
        </button>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// 2. CHECKERS (8x8)
// ────────────────────────────────────────────────────────────────

function Checkers({
  playerId,
  session,
  onChange,
}: {
  playerId: string;
  session: TableGamesSession;
  onChange: (game: TableGamesSession['games']['checkers']) => void;
}) {
  const game = session.games.checkers;
  const { board, turn } = game;
  const seats = roundSeats(session.participants, game.round);
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const solo = session.participants.length === 1;
  const isMyTurn = solo ? mySeat === 0 && turn === 'r' : mySeat === (turn === 'r' ? 0 : 1);
  const [sel, setSel] = useState<[number, number] | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => setSel(null), [board, turn]);
  const moves = useMemo(() => (sel ? checkersMoves(board, sel[0], sel[1]) : []), [board, sel]);
  const counts = useMemo(() => {
    let r = 0, b = 0;
    board.forEach((row) => row.forEach((p) => { if (p?.c === 'r') r++; if (p?.c === 'b') b++; }));
    return { r, b };
  }, [board]);

  const canMove = board.some((row, r) => row.some((piece, c) =>
    piece?.c === turn && checkersMoves(board, r, c).length > 0));
  const winner = counts.r === 0 ? 'Dark' : counts.b === 0 ? 'Warm Red'
    : !canMove ? (turn === 'r' ? 'Dark' : 'Warm Red') : null;
  const canStartNextRound = session.participants.length < 3 || mySeat >= 0 || !!winner;

  useEffect(() => {
    if (!solo || mySeat !== 0 || turn !== 'b' || winner) return;
    const timer = window.setTimeout(() => {
      const choice = checkerBotMove(board);
      if (choice) onChangeRef.current({ ...game, board: applyCheckerMove(board, choice.from, choice.move), turn: 'r' });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [solo, mySeat, turn, winner, board, game]);

  const click = (r: number, c: number) => {
    if (winner || !isMyTurn) return;
    const mv = moves.find((m) => m.r === r && m.c === c);
    if (sel && mv) {
      const next = applyCheckerMove(board, sel, mv);
      onChange({ ...game, board: next, turn: turn === 'r' ? 'b' : 'r' });
      setSel(null);
      return;
    }
    const p = board[r][c];
    if (p && p.c === turn) setSel([r, c]);
    else setSel(null);
  };

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-3 text-xs font-mono text-amber-100">
        <span>
          {winner
            ? `${winner} wins!`
            : isMyTurn
              ? 'Your turn'
              : solo ? 'Lucy Bot is thinking' : `Waiting for ${seats[turn === 'r' ? 0 : 1].name}`}
        </span>
        <span className="text-rose-300">● {counts.r}</span>
        <span className="text-stone-300">● {counts.b}</span>
        <button
          type="button"
          onClick={() => { onChange({ ...game, board: initCheckers(), turn: 'r', round: game.round + 1 }); setSel(null); }}
          disabled={!canStartNextRound}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 text-[#1e1b18] font-bold"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <div className="table-board-eight table-board-checkers grid grid-cols-8 border-4 border-[#3a2214] rounded-xl overflow-hidden shadow-lg">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = sel?.[0] === r && sel?.[1] === c;
            const isDest = moves.some((m) => m.r === r && m.c === c);
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => click(r, c)}
                disabled={!isMyTurn || !!winner}
                className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center relative ${
                  dark ? 'bg-[#6b4423]' : 'bg-[#ebd9b8]'
                } ${isSel ? 'ring-2 ring-inset ring-amber-300' : ''}`}
              >
                {isDest && <span className="w-3.5 h-3.5 rounded-full bg-emerald-400/75 border border-emerald-100" />}
                {cell && (
                  <span
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-md border-2 ${
                      cell.c === 'r'
                        ? 'bg-rose-600 border-rose-300 text-amber-200'
                        : 'bg-[#2a2320] border-stone-500 text-amber-200'
                    }`}
                  >
                    {cell.k ? '♛' : ''}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// 3. SNAKES & LADDERS (10x10)
// ────────────────────────────────────────────────────────────────

const LADDERS: Record<number, number> = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 };
const SNAKES: Record<number, number> = { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 };

function SnakesAndLadders({
  playerName,
  playerId,
  session,
  onChange,
}: {
  playerName: string;
  playerId: string;
  session: TableGamesSession;
  onChange: (game: TableGamesSession['games']['snakes']) => void;
}) {
  const game = session.games.snakes;
  const { pos, turn, die, msg, vsBot } = game;
  const seats = roundSeats(session.participants, game.round);
  const pNames = [seats[0].name || playerName || 'AJ', vsBot ? 'Lucy Bot' : seats[1].name || 'Player 2'];
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const winner = pos[0] === 100 ? 0 : pos[1] === 100 ? 1 : null;
  const canRoll = winner === null &&
    (vsBot ? turn === 0 : session.participants.length < 2 || mySeat === turn);
  const canStartNextRound = session.participants.length < 3 || mySeat >= 0 || winner !== null;
  const botTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    if (botTimerRef.current !== undefined) window.clearTimeout(botTimerRef.current);
  }, []);

  const applyRoll = (who: 0 | 1, cur: [number, number], roll: number) => {
    let next = cur[who] + roll;
    let note = `${pNames[who]} rolled ${roll}`;
    if (next > 100) {
      next = cur[who];
      note += ' (need exact roll)';
    } else if (LADDERS[next]) {
      note += ` → Ladder to ${LADDERS[next]}!`;
      next = LADDERS[next];
    } else if (SNAKES[next]) {
      note += ` → Snake to ${SNAKES[next]}!`;
      next = SNAKES[next];
    }
    const out: [number, number] = [cur[0], cur[1]];
    out[who] = next;
    return {
      pos: out,
      die: roll,
      msg: next === 100 ? `🎉 ${pNames[who]} reached 100 and won!` : note,
    };
  };

  const roll = () => {
    if (!canRoll) return;
    const after = applyRoll(turn, pos, 1 + Math.floor(Math.random() * 6));
    const firstTurn: 0 | 1 = turn === 0 ? 1 : 0;
    const afterPlayer = { ...game, ...after, turn: firstTurn };
    if (after.pos[turn] === 100) {
      onChange({ ...afterPlayer, turn });
      return;
    }
    if (vsBot && turn === 0) {
      onChange(afterPlayer);
      botTimerRef.current = window.setTimeout(() => {
        const afterBot = applyRoll(1, after.pos, 1 + Math.floor(Math.random() * 6));
        onChange({ ...afterPlayer, ...afterBot, turn: afterBot.pos[1] === 100 ? 1 : 0 });
      }, 450);
    } else {
      onChange(afterPlayer);
    }
  };

  const reset = () => {
    if (botTimerRef.current !== undefined) window.clearTimeout(botTimerRef.current);
    onChange({ ...game, pos: [1, 1], turn: 0, die: null, msg: 'Roll the die to start!', round: game.round + 1 });
  };

  // Build rows from 100 down to 1 in serpentine order
  const cells: number[] = [];
  for (let row = 9; row >= 0; row--) {
    const start = row * 10 + 1;
    const nums = Array.from({ length: 10 }, (_, i) => start + i);
    if (row % 2 === 1) nums.reverse();
    cells.push(...nums);
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono text-amber-100">
        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">
          ● {pNames[0]}: {pos[0]}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200">
          ● {pNames[1]}: {pos[1]}
        </span>
        {session.participants.length < 2 && (
          <button
            type="button"
            onClick={() => {
              if (botTimerRef.current !== undefined) window.clearTimeout(botTimerRef.current);
              onChange({ ...game, vsBot: !vsBot, pos: [1, 1], turn: 0, die: null, msg: 'Roll the die to start!', round: game.round + 1 });
            }}
            className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-amber-400/25"
          >
            {vsBot ? 'vs Bot' : '2 Players'}
          </button>
        )}
      </div>

      <div className="table-board-snakes grid grid-cols-10 border-4 border-[#3a2214] rounded-xl overflow-hidden shadow-lg bg-[#f3e3c2]">
        {cells.map((n) => {
          const isLad = !!LADDERS[n];
          const isSnk = !!SNAKES[n];
          const has0 = pos[0] === n;
          const has1 = pos[1] === n;
          return (
            <div
              key={n}
              className={`w-7 h-7 sm:w-8 sm:h-8 border border-[#c8b288]/60 flex flex-col items-center justify-center relative text-[8px] font-mono ${
                n === 100
                  ? 'bg-amber-300 text-[#2a1810] font-bold'
                  : isLad
                    ? 'bg-emerald-200/90 text-emerald-950'
                    : isSnk
                      ? 'bg-rose-200/90 text-rose-950'
                      : n % 2 === 0
                        ? 'bg-[#efe0be] text-[#5c3d24]'
                        : 'bg-[#faf1dc] text-[#5c3d24]'
              }`}
              title={isLad ? `Ladder → ${LADDERS[n]}` : isSnk ? `Snake → ${SNAKES[n]}` : `${n}`}
            >
              <span className="leading-none">{isLad ? `↑${LADDERS[n]}` : isSnk ? `↓${SNAKES[n]}` : n}</span>
              {(has0 || has1) && (
                <div className="flex gap-0.5 absolute bottom-0.5">
                  {has0 && <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-[#2a1810]" />}
                  {has1 && <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-[#2a1810]" />}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex w-full items-center gap-2.5 text-xs font-mono text-amber-100">
        {winner === null && (
          <span className="text-[11px]">{canRoll ? 'Your turn' : `Waiting for ${pNames[turn]}`}</span>
        )}
        <button
          type="button"
          onClick={roll}
          disabled={!canRoll || winner !== null}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1e1b18] font-bold disabled:opacity-45"
        >
          <Dices className="w-4 h-4" />
          {die ? `Rolled ${die} — Roll` : 'Roll Die'}
        </button>
        <span className="min-w-0 flex-1 text-[11px] max-w-[190px] truncate">{msg}</span>
        <button
          type="button"
          onClick={reset}
          disabled={!canStartNextRound}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
          title="Reset"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// 4. CHESS (8x8 playable with legal moves & promotion)
// ────────────────────────────────────────────────────────────────

const PIECE_ICON: Record<string, string> = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
};

function Chess({
  playerId,
  session,
  onChange,
}: {
  playerId: string;
  session: TableGamesSession;
  onChange: (game: TableGamesSession['games']['chess']) => void;
}) {
  const game = session.games.chess;
  const { board, turn, winner } = game;
  const seats = roundSeats(session.participants, game.round);
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const solo = session.participants.length === 1;
  const isMyTurn = solo ? mySeat === 0 && turn === 'w' : mySeat === (turn === 'w' ? 0 : 1);
  const canStartNextRound = session.participants.length < 3 || mySeat >= 0 || !!winner;
  const [sel, setSel] = useState<[number, number] | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => setSel(null), [board, turn]);
  const moves = useMemo(() => (sel ? chessMoves(board, sel[0], sel[1]) : []), [board, sel]);
  const canMove = board.some((row, r) => row.some((piece, c) =>
    piece?.c === turn && chessMoves(board, r, c).length > 0));

  useEffect(() => {
    if (!solo || mySeat !== 0 || turn !== 'b' || winner || !canMove) return;
    const timer = window.setTimeout(() => {
      const choice = chessBotMove(board);
      if (!choice) return;
      const captured = board[choice.to[0]][choice.to[1]];
      onChangeRef.current({
        ...game, board: applyChessMove(board, choice.from, choice.to),
        turn: captured?.t === 'k' ? 'b' : 'w', winner: captured?.t === 'k' ? 'Lucy Bot' : null,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [solo, mySeat, turn, winner, board, game, canMove]);

  const click = (r: number, c: number) => {
    if (winner || !canMove || !isMyTurn) return;
    if (sel && moves.some(([mr, mc]) => mr === r && mc === c)) {
      const captured = board[r][c];
      const next = applyChessMove(board, sel, [r, c]);
      setSel(null);
      if (captured?.t === 'k') {
        onChange({ ...game, board: next, winner: turn === 'w' ? seats[0].name : seats[1].name });
      } else {
        onChange({ ...game, board: next, turn: turn === 'w' ? 'b' : 'w' });
      }
      return;
    }
    const p = board[r][c];
    if (p && p.c === turn) setSel([r, c]);
    else setSel(null);
  };

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-3 text-xs font-mono text-amber-100">
        <span>
          {winner
            ? `👑 ${winner} wins!`
            : !canMove ? 'No moves available — draw'
            : isMyTurn
              ? `Your turn (${turn === 'w' ? 'White' : 'Black'})`
              : solo ? 'Lucy Bot is thinking' : `Waiting for ${seats[turn === 'w' ? 0 : 1].name}`}
        </span>
        <button
          type="button"
          onClick={() => { onChange({ ...game, board: initChess(), turn: 'w', winner: null, round: game.round + 1 }); setSel(null); }}
          disabled={!canStartNextRound}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500 text-[#1e1b18] font-bold"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <div className="table-board-eight table-board-chess grid grid-cols-8 border-4 border-[#3a2214] rounded-xl overflow-hidden shadow-lg">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = sel?.[0] === r && sel?.[1] === c;
            const isDest = moves.some(([mr, mc]) => mr === r && mc === c);
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => click(r, c)}
                disabled={!isMyTurn || !!winner}
                className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center relative text-2xl leading-none ${
                  dark ? 'bg-[#8d613c]' : 'bg-[#f1dfc0]'
                } ${isSel ? 'ring-2 ring-inset ring-amber-300 bg-amber-300/40' : ''}`}
              >
                {isDest && !cell && <span className="w-3 h-3 rounded-full bg-emerald-600/60" />}
                {isDest && cell && <span className="absolute inset-0.5 rounded border-2 border-rose-500/80" />}
                {cell && (
                  <span className={cell.c === 'w' ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]' : 'text-[#1c1410]'}>
                    {PIECE_ICON[`${cell.c}${cell.t}`]}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// 5. MEMORY MATCH
// ────────────────────────────────────────────────────────────────

function MemoryMatch({
  playerId,
  session,
  onChange,
}: {
  playerId: string;
  session: TableGamesSession;
  onChange: (game: TableGamesSession['games']['memory']) => void;
}) {
  const game = session.games.memory;
  const { deck, flipped, moves, scores, turn } = game;
  const seats = roundSeats(session.participants, game.round);
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const isMyTurn = session.participants.length < 2 || mySeat === turn;
  const won = deck.every((c) => c.matched);
  const canStartNextRound = session.participants.length < 3 || mySeat >= 0 || won;
  const onChangeRef = useRef(onChange);
  const gameRef = useRef(game);
  onChangeRef.current = onChange;
  gameRef.current = game;

  useEffect(() => {
    if (flipped.length !== 2 || deck[flipped[0]].icon === deck[flipped[1]].icon) return;
    const playerCount = session.participants.length;
    const resolvingTurn = turn;
    const timer = window.setTimeout(() => {
      onChangeRef.current({
        ...gameRef.current,
        flipped: [],
        turn: playerCount < 2 ? resolvingTurn : resolvingTurn === 0 ? 1 : 0,
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [deck, flipped, session.participants.length, turn]);

  const flip = (idx: number) => {
    if (!isMyTurn || won || flipped.length === 2 || flipped.includes(idx) || deck[idx].matched) return;
    const next = [...flipped, idx];
    if (next.length === 2) {
      const [a, b] = next;
      if (deck[a].icon === deck[b].icon) {
        onChange({
          ...game,
          deck: deck.map((card, i) => (i === a || i === b ? { ...card, matched: true } : card)),
          flipped: [],
          moves: moves + 1,
          scores: [scores[0] + (turn === 0 ? 1 : 0), scores[1] + (turn === 1 ? 1 : 0)],
        });
      } else {
        onChange({ ...game, flipped: next, moves: moves + 1 });
      }
    } else {
      onChange({ ...game, flipped: next });
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3 text-xs font-mono text-amber-100">
        <span>
          {won
            ? session.participants.length < 2
              ? `🎉 Matched all in ${moves} moves!`
              : scores[0] === scores[1]
                ? `🎉 Draw! ${scores[0]} pairs each`
                : `🎉 ${scores[0] > scores[1] ? seats[0].name : seats[1].name} wins!`
            : session.participants.length < 2
              ? `Moves: ${moves}`
              : isMyTurn
                ? `Your turn (${scores[turn]} pairs)`
                : `Waiting for ${seats[turn].name}`}
        </span>
        <button
          type="button"
          onClick={() => onChange({ deck: shuffleDeck(), flipped: [], moves: 0, scores: [0, 0], turn: 0, round: game.round + 1 })}
          disabled={!canStartNextRound}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500 text-[#1e1b18] font-bold"
        >
          <RotateCcw className="w-3 h-3" /> Shuffle
        </button>
      </div>
      <div className="table-board-memory grid grid-cols-4 gap-2 p-2.5 rounded-2xl bg-[#2a1c13] border border-amber-400/25">
        {deck.map((card, i) => {
          const open = card.matched || flipped.includes(i);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flip(i)}
              disabled={!isMyTurn || won || (flipped.length === 2 && deck[flipped[0]].icon !== deck[flipped[1]].icon)}
              className={`w-16 h-16 rounded-xl text-2xl flex items-center justify-center transition transform ${
                open
                  ? 'bg-[#f4e5c3] border-2 border-amber-400 scale-100'
                  : 'bg-[#5d3b24] hover:bg-[#6f482c] border border-amber-300/25 text-amber-200/60'
              }`}
            >
              {open ? card.icon : '✦'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const EMPTY_CONNECT: NonNullable<TableGamesSession['games']['connect']> = { board: newConnectBoard(), turn: 0, round: 0 };
const EMPTY_NIM: NonNullable<TableGamesSession['games']['nim']> = { remaining: 15, turn: 0, winner: null, round: 0 };

function FourInARow({ session, playerId, onChange }: {
  session: TableGamesSession;
  playerId: string;
  onChange: (game: NonNullable<TableGamesSession['games']['connect']>) => void;
}) {
  const game = session.games.connect ?? EMPTY_CONNECT;
  const { board, turn } = game;
  const seats = roundSeats(session.participants, game.round);
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const solo = session.participants.length === 1;
  const winner = connectWinner(board);
  const draw = winner === null && board[0].every((cell) => cell !== null);
  const isMyTurn = solo ? mySeat === 0 && turn === 0 : mySeat === turn;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!solo || mySeat !== 0 || turn !== 1 || winner !== null || draw) return;
    const timer = window.setTimeout(() => {
      const column = connectBotColumn(board);
      if (column !== undefined) onChangeRef.current({ ...game, board: dropConnect(board, column, 1)!, turn: 0 });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [solo, mySeat, turn, winner, draw, board, game]);

  const play = (column: number) => {
    if (!isMyTurn || winner !== null || draw) return;
    const next = dropConnect(board, column, turn);
    if (next) onChange({ ...game, board: next, turn: turn === 0 ? 1 : 0 });
  };
  const winnerName = winner === 1 && solo ? 'Lucy Bot' : winner !== null ? seats[winner].name : '';
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-xs font-mono text-amber-100">
        {winner !== null ? `${winnerName} wins!` : draw ? 'Draw!' : isMyTurn ? 'Your turn' : solo ? 'Lucy Bot is thinking' : `Waiting for ${seats[turn].name}`}
      </div>
      <div className="table-board-connect grid grid-cols-7 gap-1 p-2 rounded-xl bg-[#5d3b24]">
        {Array.from({ length: 7 }, (_, c) => (
          <button key={c} type="button" onClick={() => play(c)} disabled={!isMyTurn || winner !== null || draw || board[0][c] !== null}
            aria-label={`Drop in column ${c + 1}`} className="rounded bg-amber-500 text-[#1e1b18] disabled:opacity-40">↓</button>
        ))}
        {board.flatMap((row, r) => row.map((cell, c) => (
          <span key={`${r}-${c}`} className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 border-[#3a2214] ${cell === 0 ? 'bg-rose-500' : cell === 1 ? 'bg-amber-300' : 'bg-[#241b15]'}`} />
        )))}
      </div>
      <button type="button" disabled={session.participants.length >= 3 && mySeat < 0 && winner === null && !draw}
        onClick={() => onChange({ board: newConnectBoard(), turn: 0, round: game.round + 1 })}
        className="px-3 py-1 rounded-lg bg-amber-500 text-[#1e1b18] font-bold text-xs">New round</button>
    </div>
  );
}

function TakeStones({ session, playerId, onChange }: {
  session: TableGamesSession;
  playerId: string;
  onChange: (game: NonNullable<TableGamesSession['games']['nim']>) => void;
}) {
  const game = session.games.nim ?? EMPTY_NIM;
  const { remaining, turn, winner } = game;
  const seats = roundSeats(session.participants, game.round);
  const mySeat = seats.findIndex((player) => player.id === playerId);
  const solo = session.participants.length === 1;
  const isMyTurn = solo ? mySeat === 0 && turn === 0 : mySeat === turn;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    if (!solo || mySeat !== 0 || turn !== 1 || winner !== null) return;
    const timer = window.setTimeout(() => {
      const left = remaining - nimBotTake(remaining);
      onChangeRef.current({ ...game, remaining: left, turn: left ? 0 : 1, winner: left ? null : 1 });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [solo, mySeat, turn, winner, remaining, game]);
  const take = (count: number) => {
    if (!isMyTurn || winner !== null || count > remaining) return;
    const left = remaining - count;
    onChange({ ...game, remaining: left, turn: left ? (turn === 0 ? 1 : 0) : turn, winner: left ? null : turn });
  };
  const winnerName = winner === 1 && solo ? 'Lucy Bot' : winner !== null ? seats[winner].name : '';
  return (
    <div className="flex flex-col items-center gap-4 text-amber-100">
      <p className="text-xs font-mono text-center">Take 1–3 stones. Whoever takes the last one wins.</p>
      <div className="text-3xl text-center max-w-[280px] leading-relaxed" aria-label={`${remaining} stones remaining`}>
        {'🪨 '.repeat(remaining)}
      </div>
      <p className="text-xs font-mono">{winner !== null ? `${winnerName} wins!` : isMyTurn ? 'Your turn' : solo ? 'Lucy Bot is thinking' : `Waiting for ${seats[turn].name}`}</p>
      <div className="flex gap-2">
        {[1, 2, 3].map((n) => <button key={n} type="button" onClick={() => take(n)} disabled={!isMyTurn || winner !== null || remaining < n}
          className="px-3 py-2 rounded-lg bg-amber-500 text-[#1e1b18] font-bold text-xs disabled:opacity-40">Take {n}</button>)}
      </div>
      <button type="button" disabled={session.participants.length >= 3 && mySeat < 0 && winner === null}
        onClick={() => onChange({ remaining: 15, turn: 0, winner: null, round: game.round + 1 })}
        className="px-3 py-1 rounded-lg bg-amber-500 text-[#1e1b18] font-bold text-xs">New round</button>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// MAIN MODAL
// ────────────────────────────────────────────────────────────────

export const TableGamesModal: React.FC<TableGamesModalProps> = ({
  open,
  playerName,
  playerId,
  session,
  onSessionChange,
  onGameComplete,
  onClose,
}) => {
  const lastReportedRef = useRef<string>('');
  const onGameCompleteRef = useRef(onGameComplete);
  onGameCompleteRef.current = onGameComplete;

  useEffect(() => {
    if (!open) return;
    const tab = session.tab;
    const together = session.participants.length >= 2;
    const seats = roundSeats(session.participants, session.games[tab]?.round ?? 0);
    const mySeat = seats.findIndex((p) => p.id === playerId);
    let round = 0;
    let outcome: 'win' | 'loss' | 'draw' | null = null;

    if (tab === 'ttt') {
      const g = session.games.ttt;
      round = g.round;
      const r = calcTttWinner(g.board);
      if (r) {
        const winSeat = r.winner === 'X' ? 0 : 1;
        outcome = g.vsBot ? (winSeat === 0 ? 'win' : 'loss') : mySeat === winSeat ? 'win' : 'loss';
      } else if (g.board.every(Boolean)) {
        outcome = 'draw';
      }
    } else if (tab === 'checkers') {
      const g = session.games.checkers;
      round = g.round;
      let r = 0;
      let b = 0;
      g.board.forEach((row) => row.forEach((p) => { if (p?.c === 'r') r++; if (p?.c === 'b') b++; }));
      const canMove = g.board.some((row, ri) => row.some((piece, ci) =>
        piece?.c === g.turn && checkersMoves(g.board, ri, ci).length > 0));
      const winColor = r === 0 ? 'b' : b === 0 ? 'r' : !canMove ? (g.turn === 'r' ? 'b' : 'r') : null;
      if (winColor) {
        const winSeat = winColor === 'r' ? 0 : 1;
        outcome = mySeat === winSeat ? 'win' : 'loss';
      }
    } else if (tab === 'snakes') {
      const g = session.games.snakes;
      round = g.round;
      const winSeat = g.pos[0] === 100 ? 0 : g.pos[1] === 100 ? 1 : null;
      if (winSeat !== null) {
        outcome = g.vsBot ? (winSeat === 0 ? 'win' : 'loss') : mySeat === winSeat ? 'win' : 'loss';
      }
    } else if (tab === 'chess') {
      const g = session.games.chess;
      round = g.round;
      const canMove = g.board.some((row, ri) => row.some((piece, ci) =>
        piece?.c === g.turn && chessMoves(g.board, ri, ci).length > 0));
      if (g.winner) {
        const iWon = g.winner !== 'Lucy Bot' && (g.winner === playerName || g.winner === seats[mySeat]?.name);
        outcome = iWon ? 'win' : 'loss';
      } else if (!canMove) {
        outcome = 'draw';
      }
    } else if (tab === 'memory') {
      const g = session.games.memory;
      round = g.round;
      if (g.deck.length > 0 && g.deck.every((c) => c.matched)) {
        if (!together) outcome = 'win';
        else if (g.scores[0] === g.scores[1]) outcome = 'draw';
        else outcome = (g.scores[0] > g.scores[1] ? 0 : 1) === mySeat ? 'win' : 'loss';
      }
    } else if (tab === 'connect') {
      const g = session.games.connect ?? EMPTY_CONNECT;
      round = g.round;
      const winSeat = connectWinner(g.board);
      if (winSeat !== null) outcome = mySeat === winSeat ? 'win' : 'loss';
      else if (g.board[0].every((cell) => cell !== null)) outcome = 'draw';
    } else if (tab === 'nim') {
      const g = session.games.nim ?? EMPTY_NIM;
      round = g.round;
      if (g.winner !== null) outcome = mySeat === g.winner ? 'win' : 'loss';
    }

    if (outcome) {
      const key = `${tab}:${round}:${outcome}:${together ? '2p' : '1p'}`;
      if (lastReportedRef.current !== key) {
        lastReportedRef.current = key;
        onGameCompleteRef.current?.(tab, outcome, together);
      }
    }
  }, [open, session, playerId, playerName]);

  if (!open) return null;
  const [firstSeat, secondSeat] = roundSeats(session.participants, session.games[session.tab]?.round ?? 0);
  const waitingPlayers = session.participants.filter((player) => player.id !== firstSeat.id && player.id !== secondSeat.id);
  const secondSeatName =
    (session.tab === 'ttt' && session.games.ttt.vsBot) || (session.tab === 'snakes' && session.games.snakes.vsBot)
      || (session.participants.length === 1 && ['checkers', 'chess', 'connect', 'nim'].includes(session.tab))
      ? 'Lucy Bot'
      : secondSeat.name;

  return (
    <div className="table-games-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Living Room Table Games"
        className="table-games-dialog w-full max-w-[460px] rounded-2xl border-2 border-amber-400/50 bg-[#1e1b18] shadow-2xl overflow-hidden text-amber-100"
      >
        <div className="table-games-header flex items-center justify-between px-3 bg-[#2d2118] border-b border-amber-400/25">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold tracking-wide text-amber-100">Living Room Table Games</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-amber-500/20 text-amber-200"
            aria-label="Close games"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="table-games-tabs flex flex-wrap gap-1 px-3 py-2 bg-[#241b15] border-b border-amber-400/15">
          {GAME_TABS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSessionChange({ ...session, tab: g.id })}
              className={`px-2 py-1 rounded-lg text-[11px] font-mono transition ${
                session.tab === g.id
                  ? 'bg-amber-500 text-[#1e1b18] font-bold shadow'
                  : 'bg-amber-500/10 text-amber-200/85 hover:bg-amber-500/20'
              }`}
            >
              {g.icon} {g.label}
            </button>
          ))}
        </div>

        <div className="table-games-players px-3 py-1.5 border-b border-amber-400/15 text-center text-[10px] font-mono text-amber-200/75">
          Playing: {firstSeat.name} &amp; {secondSeatName}
          {waitingPlayers.length > 0 && ` · Waiting: ${waitingPlayers.map((player) => player.name).join(', ')}`}
          {waitingPlayers.length > 0 && ' (start a new round to rotate seats)'}
        </div>

        <div className="table-games-content p-4">
          {session.tab === 'ttt' && (
            <TicTacToe
              playerName={playerName}
              playerId={playerId}
              session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, ttt: game } })}
            />
          )}
          {session.tab === 'checkers' && (
            <Checkers
              playerId={playerId}
              session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, checkers: game } })}
            />
          )}
          {session.tab === 'snakes' && (
            <SnakesAndLadders
              playerName={playerName}
              playerId={playerId}
              session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, snakes: game } })}
            />
          )}
          {session.tab === 'chess' && (
            <Chess
              playerId={playerId}
              session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, chess: game } })}
            />
          )}
          {session.tab === 'memory' && (
            <MemoryMatch
              playerId={playerId}
              session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, memory: game } })}
            />
          )}
          {session.tab === 'connect' && (
            <FourInARow playerId={playerId} session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, connect: game } })} />
          )}
          {session.tab === 'nim' && (
            <TakeStones playerId={playerId} session={session}
              onChange={(game) => onSessionChange({ ...session, games: { ...session.games, nim: game } })} />
          )}
        </div>
      </div>
    </div>
  );
};
