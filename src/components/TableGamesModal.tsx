import React, { useMemo, useState } from 'react';
import { Dices, RotateCcw, Trophy, X } from 'lucide-react';

type GameTab = 'ttt' | 'checkers' | 'snakes' | 'chess' | 'memory';

interface TableGamesModalProps {
  open: boolean;
  playerName: string;
  onClose: () => void;
}

const GAME_TABS: { id: GameTab; label: string; icon: string }[] = [
  { id: 'ttt', label: 'Tic-Tac-Toe', icon: '⭕' },
  { id: 'checkers', label: 'Checkers', icon: '🔴' },
  { id: 'snakes', label: 'Snakes & Ladders', icon: '🎲' },
  { id: 'chess', label: 'Chess', icon: '♟️' },
  { id: 'memory', label: 'Memory', icon: '🃏' },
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

function TicTacToe({ playerName }: { playerName: string }) {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [vsBot, setVsBot] = useState(true);
  const [score, setScore] = useState({ X: 0, O: 0, draw: 0 });

  const result = useMemo(() => calcTttWinner(board), [board]);
  const isDraw = !result && board.every(Boolean);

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
    if (board[idx] || result || isDraw) return;
    const next = board.slice();
    next[idx] = turn;
    const r = calcTttWinner(next);
    if (r) {
      setBoard(next);
      setScore((s) => ({ ...s, [r.winner as 'X' | 'O']: s[r.winner as 'X' | 'O'] + 1 }));
      return;
    }
    if (next.every(Boolean)) {
      setBoard(next);
      setScore((s) => ({ ...s, draw: s.draw + 1 }));
      return;
    }
    if (vsBot && turn === 'X') {
      const bi = botPick(next);
      if (bi >= 0) {
        next[bi] = 'O';
        const br = calcTttWinner(next);
        setBoard(next);
        if (br) setScore((s) => ({ ...s, O: s.O + 1 }));
        else if (next.every(Boolean)) setScore((s) => ({ ...s, draw: s.draw + 1 }));
        return;
      }
    }
    setBoard(next);
    setTurn(turn === 'X' ? 'O' : 'X');
  };

  const reset = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3 text-xs font-mono">
        <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-100">
          {playerName || 'X'} (X): {score.X}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-100">
          {vsBot ? 'Bot' : 'P2'} (O): {score.O}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-white/10 text-amber-100/70">Draw: {score.draw}</span>
      </div>

      <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-[#2a1c13] border border-amber-400/25 shadow-inner">
        {board.map((cell, i) => {
          const hit = result?.line.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => play(i)}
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
            ? `${result.winner === 'X' ? playerName || 'X' : vsBot ? 'Bot' : 'P2'} wins!`
            : isDraw
              ? "It's a draw!"
              : `Turn: ${turn === 'X' ? playerName || 'X' : vsBot ? 'Bot' : 'P2'} (${turn})`}
        </span>
        <button
          type="button"
          onClick={() => { setVsBot((v) => !v); reset(); }}
          className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30"
        >
          {vsBot ? 'vs Bot' : '2 Players'}
        </button>
        <button
          type="button"
          onClick={reset}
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

type CheckerPiece = { c: 'r' | 'b'; k: boolean } | null;

function initCheckers(): CheckerPiece[][] {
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

function checkersMoves(board: CheckerPiece[][], r: number, c: number) {
  const p = board[r][c];
  if (!p) return [];
  const dirs = p.k ? [-1, 1] : p.c === 'r' ? [-1] : [1];
  const out: { r: number; c: number; cap?: [number, number] }[] = [];
  for (const dr of dirs) {
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      if (!board[nr][nc]) out.push({ r: nr, c: nc });
      else if (board[nr][nc]!.c !== p.c) {
        const jr = nr + dr;
        const jc = nc + dc;
        if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
          out.push({ r: jr, c: jc, cap: [nr, nc] });
        }
      }
    }
  }
  return out;
}

function Checkers() {
  const [board, setBoard] = useState<CheckerPiece[][]>(initCheckers);
  const [turn, setTurn] = useState<'r' | 'b'>('r');
  const [sel, setSel] = useState<[number, number] | null>(null);

  const moves = useMemo(() => (sel ? checkersMoves(board, sel[0], sel[1]) : []), [board, sel]);
  const counts = useMemo(() => {
    let r = 0, b = 0;
    board.forEach((row) => row.forEach((p) => { if (p?.c === 'r') r++; if (p?.c === 'b') b++; }));
    return { r, b };
  }, [board]);

  const winner = counts.r === 0 ? 'Dark' : counts.b === 0 ? 'Warm Red' : null;

  const click = (r: number, c: number) => {
    if (winner) return;
    const mv = moves.find((m) => m.r === r && m.c === c);
    if (sel && mv) {
      const next = board.map((row) => row.slice());
      const piece = { ...next[sel[0]][sel[1]]! };
      next[sel[0]][sel[1]] = null;
      if (mv.cap) next[mv.cap[0]][mv.cap[1]] = null;
      if (piece.c === 'r' && r === 0) piece.k = true;
      if (piece.c === 'b' && r === 7) piece.k = true;
      next[r][c] = piece;
      setBoard(next);
      setSel(null);
      setTurn(turn === 'r' ? 'b' : 'r');
      return;
    }
    const p = board[r][c];
    if (p && p.c === turn) setSel([r, c]);
    else setSel(null);
  };

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-3 text-xs font-mono text-amber-100">
        <span>{winner ? `${winner} wins!` : `Turn: ${turn === 'r' ? 'Red' : 'Dark'}`}</span>
        <span className="text-rose-300">● {counts.r}</span>
        <span className="text-stone-300">● {counts.b}</span>
        <button
          type="button"
          onClick={() => { setBoard(initCheckers()); setTurn('r'); setSel(null); }}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 text-[#1e1b18] font-bold"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <div className="grid grid-cols-8 border-4 border-[#3a2214] rounded-xl overflow-hidden shadow-lg">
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

function SnakesAndLadders({ playerName }: { playerName: string }) {
  const [pos, setPos] = useState<[number, number]>([1, 1]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [die, setDie] = useState<number | null>(null);
  const [msg, setMsg] = useState('Roll the die to start!');
  const [vsBot, setVsBot] = useState(true);

  const winner = pos[0] === 100 ? 0 : pos[1] === 100 ? 1 : null;
  const pNames = [playerName || 'AJ', vsBot ? 'Lucy Bot' : 'Patricia'];

  const applyRoll = (who: 0 | 1, cur: [number, number]): [number, number] => {
    const roll = 1 + Math.floor(Math.random() * 6);
    setDie(roll);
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
    setPos(out);
    setMsg(next === 100 ? `🎉 ${pNames[who]} reached 100 and won!` : note);
    return out;
  };

  const roll = () => {
    if (winner !== null) return;
    const after = applyRoll(turn, pos);
    if (after[turn] === 100) return;
    if (vsBot && turn === 0) {
      setTurn(1);
      window.setTimeout(() => {
        const afterBot = applyRoll(1, after);
        if (afterBot[1] !== 100) setTurn(0);
      }, 450);
    } else {
      setTurn(turn === 0 ? 1 : 0);
    }
  };

  const reset = () => {
    setPos([1, 1]);
    setTurn(0);
    setDie(null);
    setMsg('Roll the die to start!');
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
        <button
          type="button"
          onClick={() => { setVsBot((v) => !v); reset(); }}
          className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-amber-400/25"
        >
          {vsBot ? 'vs Bot' : '2 Players'}
        </button>
      </div>

      <div className="grid grid-cols-10 border-4 border-[#3a2214] rounded-xl overflow-hidden shadow-lg bg-[#f3e3c2]">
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

      <div className="flex items-center gap-2.5 text-xs font-mono text-amber-100">
        <button
          type="button"
          onClick={roll}
          disabled={winner !== null || (vsBot && turn === 1)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1e1b18] font-bold disabled:opacity-45"
        >
          <Dices className="w-4 h-4" />
          {die ? `Rolled ${die} — Roll` : 'Roll Die'}
        </button>
        <span className="text-[11px] max-w-[190px] truncate">{msg}</span>
        <button
          type="button"
          onClick={reset}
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

type ChessPiece = { c: 'w' | 'b'; t: 'k' | 'q' | 'r' | 'b' | 'n' | 'p' } | null;

const PIECE_ICON: Record<string, string> = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
};

function initChess(): ChessPiece[][] {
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

function chessMoves(board: ChessPiece[][], r: number, c: number): [number, number][] {
  const p = board[r][c];
  if (!p) return [];
  const out: [number, number][] = [];
  const ok = (nr: number, nc: number) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8;
  const slide = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (ok(nr, nc)) {
        if (!board[nr][nc]) out.push([nr, nc]);
        else {
          if (board[nr][nc]!.c !== p.c) out.push([nr, nc]);
          break;
        }
        nr += dr; nc += dc;
      }
    }
  };
  if (p.t === 'p') {
    const dir = p.c === 'w' ? -1 : 1;
    const start = p.c === 'w' ? 6 : 1;
    if (ok(r + dir, c) && !board[r + dir][c]) {
      out.push([r + dir, c]);
      if (r === start && !board[r + dir * 2][c]) out.push([r + dir * 2, c]);
    }
    for (const dc of [-1, 1]) {
      if (ok(r + dir, c + dc) && board[r + dir][c + dc]?.c === (p.c === 'w' ? 'b' : 'w')) {
        out.push([r + dir, c + dc]);
      }
    }
  } else if (p.t === 'r') slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  else if (p.t === 'b') slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
  else if (p.t === 'q') slide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
  else if (p.t === 'n') {
    for (const [dr, dc] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]) {
      const nr = r + dr, nc = c + dc;
      if (ok(nr, nc) && board[nr][nc]?.c !== p.c) out.push([nr, nc]);
    }
  } else if (p.t === 'k') {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (ok(nr, nc) && board[nr][nc]?.c !== p.c) out.push([nr, nc]);
    }
  }
  return out;
}

function Chess() {
  const [board, setBoard] = useState<ChessPiece[][]>(initChess);
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [winner, setWinner] = useState<string | null>(null);

  const moves = useMemo(() => (sel ? chessMoves(board, sel[0], sel[1]) : []), [board, sel]);

  const click = (r: number, c: number) => {
    if (winner) return;
    if (sel && moves.some(([mr, mc]) => mr === r && mc === c)) {
      const next = board.map((row) => row.slice());
      const piece = { ...next[sel[0]][sel[1]]! };
      const captured = next[r][c];
      next[sel[0]][sel[1]] = null;
      if (piece.t === 'p' && (r === 0 || r === 7)) piece.t = 'q';
      next[r][c] = piece;
      setBoard(next);
      setSel(null);
      if (captured?.t === 'k') {
        setWinner(turn === 'w' ? 'White' : 'Black');
      } else {
        setTurn(turn === 'w' ? 'b' : 'w');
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
        <span>{winner ? `👑 ${winner} wins!` : `Turn: ${turn === 'w' ? 'White' : 'Black'}`}</span>
        <button
          type="button"
          onClick={() => { setBoard(initChess()); setTurn('w'); setSel(null); setWinner(null); }}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500 text-[#1e1b18] font-bold"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <div className="grid grid-cols-8 border-4 border-[#3a2214] rounded-xl overflow-hidden shadow-lg">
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

const MEMORY_ICONS = ['🐱', '☕', '🔥', '📖', '💖', '🎵', '🌙', '🌊'];

function shuffleDeck() {
  const arr = [...MEMORY_ICONS, ...MEMORY_ICONS].map((icon, id) => ({ id, icon, matched: false }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function MemoryMatch() {
  const [deck, setDeck] = useState(shuffleDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const won = deck.every((c) => c.matched);

  const flip = (idx: number) => {
    if (flipped.length === 2 || flipped.includes(idx) || deck[idx].matched) return;
    const next = [...flipped, idx];
    setFlipped(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = next;
      if (deck[a].icon === deck[b].icon) {
        setDeck((d) => d.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c)));
        setFlipped([]);
      } else {
        window.setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3 text-xs font-mono text-amber-100">
        <span>{won ? `🎉 Matched all in ${moves} moves!` : `Moves: ${moves}`}</span>
        <button
          type="button"
          onClick={() => { setDeck(shuffleDeck()); setFlipped([]); setMoves(0); }}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500 text-[#1e1b18] font-bold"
        >
          <RotateCcw className="w-3 h-3" /> Shuffle
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 p-2.5 rounded-2xl bg-[#2a1c13] border border-amber-400/25">
        {deck.map((card, i) => {
          const open = card.matched || flipped.includes(i);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flip(i)}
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

// ────────────────────────────────────────────────────────────────
// MAIN MODAL
// ────────────────────────────────────────────────────────────────

export const TableGamesModal: React.FC<TableGamesModalProps> = ({ open, playerName, onClose }) => {
  const [tab, setTab] = useState<GameTab>('ttt');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/55 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Living Room Table Games"
        className="w-full max-w-[460px] rounded-2xl border-2 border-amber-400/50 bg-[#1e1b18]/96 shadow-2xl overflow-hidden text-amber-100"
      >
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#2d2118] border-b border-amber-400/25">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold tracking-wide text-amber-100">Living Room Table Games</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-200"
            aria-label="Close games"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1 px-3 py-2 bg-[#241b15] border-b border-amber-400/15">
          {GAME_TABS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setTab(g.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-mono transition ${
                tab === g.id
                  ? 'bg-amber-500 text-[#1e1b18] font-bold shadow'
                  : 'bg-amber-500/10 text-amber-200/85 hover:bg-amber-500/20'
              }`}
            >
              {g.icon} {g.label}
            </button>
          ))}
        </div>

        <div className="p-4 flex justify-center items-center min-h-[360px]">
          {tab === 'ttt' && <TicTacToe playerName={playerName} />}
          {tab === 'checkers' && <Checkers />}
          {tab === 'snakes' && <SnakesAndLadders playerName={playerName} />}
          {tab === 'chess' && <Chess />}
          {tab === 'memory' && <MemoryMatch />}
        </div>
      </div>
    </div>
  );
};
