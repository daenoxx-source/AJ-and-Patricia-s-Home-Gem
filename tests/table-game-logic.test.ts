import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  applyCheckerMove, applyChessMove, checkerBotMove, chessBotMove, connectBotColumn,
  connectWinner, dropConnect, newConnectBoard, nimBotTake,
} from '../src/game/tableGameLogic';
import type { CheckerPiece, ChessPiece } from '../src/game/tableGameLogic';

test('checkers bot captures and promotes without mutating the board', () => {
  const board: CheckerPiece[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
  board[5][2] = { c: 'b', k: false };
  board[6][3] = { c: 'r', k: false };
  const choice = checkerBotMove(board)!;
  assert.deepEqual(choice, { from: [5, 2], move: { r: 7, c: 4, cap: [6, 3] } });
  const next = applyCheckerMove(board, choice.from, choice.move);
  assert.deepEqual(next[7][4], { c: 'b', k: true });
  assert.equal(next[6][3], null);
  assert.ok(board[6][3]);
  assert.equal(checkerBotMove(Array.from({ length: 8 }, () => Array(8).fill(null))), undefined);
});

test('chess bot selects its highest-value capture and pawn promotion', () => {
  const board: ChessPiece[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
  board[5][3] = { c: 'b', t: 'p' };
  board[6][4] = { c: 'w', t: 'q' };
  board[6][2] = { c: 'w', t: 'p' };
  const choice = chessBotMove(board)!;
  assert.deepEqual(choice.from, [5, 3]);
  assert.deepEqual(choice.to, [6, 4]);
  const promotion: ChessPiece[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
  promotion[6][3] = { c: 'b', t: 'p' };
  const next = applyChessMove(promotion, [6, 3], [7, 3]);
  assert.deepEqual(next[7][3], { c: 'b', t: 'q' });
  assert.deepEqual(board[5][3], { c: 'b', t: 'p' });
});

test('four in a row enforces columns, finds wins and blocks a threat', () => {
  let board = newConnectBoard();
  for (const column of [0, 1, 2]) board = dropConnect(board, column, 0)!;
  assert.equal(connectWinner(board), null);
  assert.equal(connectBotColumn(board), 3);
  assert.equal(connectWinner(dropConnect(board, 3, 0)!), 0);
  assert.equal(dropConnect(board, -1, 0), undefined);
  let full = newConnectBoard();
  for (let i = 0; i < 6; i++) full = dropConnect(full, 0, (i % 2) as 0 | 1)!;
  assert.equal(dropConnect(full, 0, 0), undefined);
  let diagonal = newConnectBoard();
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < i; j++) diagonal = dropConnect(diagonal, i, 1)!;
    diagonal = dropConnect(diagonal, i, 0)!;
  }
  assert.equal(connectWinner(diagonal), 0);
});

test('stone bot takes the winning move or leaves a multiple of four', () => {
  for (let remaining = 1; remaining <= 15; remaining++) {
    const take = nimBotTake(remaining);
    assert.ok(take >= 1 && take <= 3 && take <= remaining);
    if (remaining % 4) assert.equal((remaining - take) % 4, 0);
  }
});
