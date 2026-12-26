export type CheckerPiece = { c: 'r' | 'b'; k: boolean } | null;
export type ChessPiece = { c: 'w' | 'b'; t: 'k' | 'q' | 'r' | 'b' | 'n' | 'p' } | null;
export type CheckerMove = { r: number; c: number; cap?: [number, number] };

export function checkersMoves(board: CheckerPiece[][], r: number, c: number): CheckerMove[] {
  const piece = board[r][c];
  if (!piece) return [];
  const directions = piece.k ? [-1, 1] : piece.c === 'r' ? [-1] : [1];
  const moves: CheckerMove[] = [];
  for (const dr of directions) for (const dc of [-1, 1]) {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
    if (!board[nr][nc]) moves.push({ r: nr, c: nc });
    else if (board[nr][nc]?.c !== piece.c) {
      const jr = nr + dr, jc = nc + dc;
      if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
        moves.push({ r: jr, c: jc, cap: [nr, nc] });
      }
    }
  }
  return moves;
}

export function applyCheckerMove(board: CheckerPiece[][], from: [number, number], move: CheckerMove): CheckerPiece[][] {
  const next = board.map((row) => row.slice());
  const piece = { ...next[from[0]][from[1]]! };
  next[from[0]][from[1]] = null;
  if (move.cap) next[move.cap[0]][move.cap[1]] = null;
  if ((piece.c === 'r' && move.r === 0) || (piece.c === 'b' && move.r === 7)) piece.k = true;
  next[move.r][move.c] = piece;
  return next;
}

export function checkerBotMove(board: CheckerPiece[][]): { from: [number, number]; move: CheckerMove } | undefined {
  const choices: { from: [number, number]; move: CheckerMove }[] = [];
  board.forEach((row, r) => row.forEach((piece, c) => {
    if (piece?.c === 'b') for (const move of checkersMoves(board, r, c)) choices.push({ from: [r, c], move });
  }));
  return choices.find(({ move }) => move.cap) ?? choices[0];
}

export function chessMoves(board: ChessPiece[][], r: number, c: number): [number, number][] {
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
      if (ok(r + dir, c + dc) && board[r + dir][c + dc]?.c === (p.c === 'w' ? 'b' : 'w')) out.push([r + dir, c + dc]);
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

export function applyChessMove(board: ChessPiece[][], from: [number, number], to: [number, number]): ChessPiece[][] {
  const next = board.map((row) => row.slice());
  const piece = { ...next[from[0]][from[1]]! };
  next[from[0]][from[1]] = null;
  if (piece.t === 'p' && (to[0] === 0 || to[0] === 7)) piece.t = 'q';
  next[to[0]][to[1]] = piece;
  return next;
}

export function chessBotMove(board: ChessPiece[][]): { from: [number, number]; to: [number, number] } | undefined {
  const value = { k: 1000, q: 9, r: 5, b: 3, n: 3, p: 1 };
  let best: { from: [number, number]; to: [number, number]; score: number } | undefined;
  board.forEach((row, r) => row.forEach((piece, c) => {
    if (piece?.c !== 'b') return;
    for (const to of chessMoves(board, r, c)) {
      const target = board[to[0]][to[1]];
      const score = target ? value[target.t] : 0;
      if (!best || score > best.score) best = { from: [r, c], to, score };
    }
  }));
  return best;
}

export type ConnectCell = 0 | 1 | null;
export type ConnectBoard = ConnectCell[][];
export const newConnectBoard = (): ConnectBoard => Array.from({ length: 6 }, () => Array<ConnectCell>(7).fill(null));

export function dropConnect(board: ConnectBoard, column: number, player: 0 | 1): ConnectBoard | undefined {
  if (!Number.isInteger(column) || column < 0 || column >= 7) return;
  let row = board.length - 1;
  while (row >= 0 && board[row][column] !== null) row--;
  if (row < 0) return;
  const next = board.map((line) => line.slice());
  next[row][column] = player;
  return next;
}

export function connectWinner(board: ConnectBoard): 0 | 1 | null {
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    const value = board[r][c];
    if (value === null) continue;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      if ([1, 2, 3].every((i) => board[r + dr * i]?.[c + dc * i] === value)) return value;
    }
  }
  return null;
}

export function connectBotColumn(board: ConnectBoard): number | undefined {
  const columns = [3, 2, 4, 1, 5, 0, 6].filter((c) => board[0][c] === null);
  for (const player of [1, 0] as const) {
    const winning = columns.find((c) => connectWinner(dropConnect(board, c, player)!) === player);
    if (winning !== undefined) return winning;
  }
  return columns[0];
}

export function nimBotTake(remaining: number): number {
  return Math.min(3, remaining, remaining % 4 || 1);
}
