import assert from 'node:assert/strict';
import test from 'node:test';
import { createDaily, hasQotdAnswer, isQotdComplete, mark, mergeDaily } from '../src/utils/daily';
import { matchTasksForEvent, verifyTaskEvent } from '../src/utils/taskVerification';
import { AVATAR_BASE_SCALE, AVATAR_FALLBACK_SCALE, SEATED_POSE_HEIGHT } from '../src/game/spatial';
import { actionToPose, poseAnimFrames, poseCanvasHeight } from '../src/game/poseRenderer';

test('QOTD locks per player once answered and cannot be overwritten or cleared', () => {
  const base = createDaily('2026-04-02');
  const afterAj = mark(base, 1, 'qotd', 'aj', 'Rainy mornings with coffee');
  assert.equal(hasQotdAnswer(afterAj, 1, 'aj'), true);
  assert.equal(hasQotdAnswer(afterAj, 1, 'pat'), false);
  assert.equal(isQotdComplete(afterAj, 1), false);

  // AJ tries to overwrite or clear their answer before Patricia answers
  const overwriteAttempt = mark(afterAj, 1, 'qotd', 'aj', 'Something completely different');
  assert.equal(overwriteAttempt.done['1|qotd|aj']?.v, 'Rainy mornings with coffee');
  const clearAttempt = mark(afterAj, 1, 'qotd', 'aj', null);
  assert.equal(clearAttempt.done['1|qotd|aj']?.v, 'Rainy mornings with coffee');

  // Patricia can still submit her first answer
  const afterBoth = mark(afterAj, 1, 'qotd', 'pat', 'Movie night under a blanket');
  assert.equal(hasQotdAnswer(afterBoth, 1, 'pat'), true);
  assert.equal(isQotdComplete(afterBoth, 1), true);

  // Neither can overwrite after both answered
  const patOverwrite = mark(afterBoth, 1, 'qotd', 'pat', 'Changed mind');
  assert.equal(patOverwrite.done['1|qotd|pat']?.v, 'Movie night under a blanket');
});

test('mergeDaily preserves the earliest non-empty QOTD answer per player', () => {
  const mine = createDaily('2026-04-02');
  mine.done['1|qotd|aj'] = { v: 'Original answer', at: 1000 };
  const newerOverwrite = createDaily('2026-04-02');
  newerOverwrite.done['1|qotd|aj'] = { v: 'Later overwrite', at: 5000 };

  const mergedA = mergeDaily(mine, newerOverwrite);
  assert.equal(mergedA.done['1|qotd|aj']?.v, 'Original answer');
  assert.equal(mergedA.done['1|qotd|aj']?.at, 1000);

  // Earlier incoming non-empty answer wins over a later local answer
  const earlierIncoming = createDaily('2026-04-02');
  earlierIncoming.done['1|qotd|aj'] = { v: 'First submitted', at: 500 };
  const mergedB = mergeDaily(mine, earlierIncoming);
  assert.equal(mergedB.done['1|qotd|aj']?.v, 'First submitted');
  assert.equal(mergedB.done['1|qotd|aj']?.at, 500);

  // Empty/cleared incoming entry cannot erase an existing answer
  const clearedIncoming = createDaily('2026-04-02');
  clearedIncoming.done['1|qotd|aj'] = { v: null, at: 200 };
  const mergedC = mergeDaily(mine, clearedIncoming);
  assert.equal(mergedC.done['1|qotd|aj']?.v, 'Original answer');
});

test('verifyTaskEvent matches solo chores, games, books, couple, and Lucy tasks', () => {
  // Solo chores
  assert.equal(verifyTaskEvent('SC01', { type: 'action', action: 'make_bed' }), 'done');
  assert.equal(verifyTaskEvent('SC01', { type: 'action', action: 'sit' }), null);
  assert.equal(verifyTaskEvent('SC02', { type: 'outfit_change' }), 'done');
  assert.equal(verifyTaskEvent('SC06', { type: 'action', action: 'brew' }), 'done');
  assert.equal(verifyTaskEvent('SC08', { type: 'action', action: 'water', itemType: 'herbs' }), 'done');
  assert.equal(verifyTaskEvent('SC08', { type: 'action', action: 'water', itemType: 'plant' }), null);
  assert.equal(verifyTaskEvent('SC13', { type: 'action', action: 'face_mask' }), 'done');
  assert.equal(verifyTaskEvent('SC20', { type: 'music_change' }), 'done');
  assert.equal(verifyTaskEvent('SC21', { type: 'furniture_move', itemType: 'coffee_table' }), 'done');
  assert.equal(verifyTaskEvent('SC24', { type: 'action', action: 'popcorn' }), 'done');
  assert.equal(verifyTaskEvent('SC27', { type: 'weather_check' }), 'done');
  assert.equal(verifyTaskEvent('SC28', { type: 'action', action: 'sketch' }), 'done');
  assert.equal(verifyTaskEvent('SC29', { type: 'action', action: 'stretch' }), 'done');
  assert.equal(verifyTaskEvent('SC30', { type: 'action', action: 'breathe' }), 'done');

  // Solo & Couple mini-games
  assert.equal(verifyTaskEvent('SM01', { type: 'game', game: 'ttt', outcome: 'win', together: false }), 'done');
  assert.equal(verifyTaskEvent('SM01', { type: 'game', game: 'ttt', outcome: 'loss', together: false }), 'loss');
  assert.equal(verifyTaskEvent('SM01', { type: 'game', game: 'ttt', outcome: 'win', together: true }), null);
  assert.equal(verifyTaskEvent('CM03', { type: 'game', game: 'chess', outcome: 'loss', together: true }), 'done');

  // Books
  assert.equal(verifyTaskEvent('SB01', { type: 'book_chapter', chapterIndex: 0, together: false }), 'done');
  assert.equal(verifyTaskEvent('CB01', { type: 'book_chapter', chapterIndex: 0, together: true }), 'done');
  assert.equal(verifyTaskEvent('CB01', { type: 'book_chapter', chapterIndex: 0, together: false }), null);

  // Couple activities
  assert.equal(verifyTaskEvent('CA01', { type: 'action', action: 'eat', withPartner: false }), null);
  assert.equal(verifyTaskEvent('CA01', { type: 'action', action: 'eat', withPartner: true }), 'done');
  assert.equal(verifyTaskEvent('CA06', { type: 'couple_chat' }), 'done');
  assert.equal(verifyTaskEvent('CA08', { type: 'action', action: 'stargaze', deck: true }), 'done');
  assert.equal(verifyTaskEvent('CA09', { type: 'action', action: 'compliment', withPartner: true }), 'done');
  assert.equal(verifyTaskEvent('CA10', { type: 'action', action: 'gift', withPartner: true }), 'done');

  // Lucy care
  assert.equal(verifyTaskEvent('K01', { type: 'lucy_feed' }), 'done');
  assert.equal(verifyTaskEvent('K03', { type: 'lucy_pet' }), 'done');
  assert.equal(verifyTaskEvent('K04', { type: 'lucy_play' }), 'done');
  assert.equal(verifyTaskEvent('K05', { type: 'action', action: 'clean_litter' }), 'done');
  assert.equal(verifyTaskEvent('K06', { type: 'action', action: 'sit', deck: true, withLucy: true }), 'done');
  assert.equal(verifyTaskEvent('K07', { type: 'action', action: 'lie', withLucy: true }), 'done');
});

test('matchTasksForEvent skips already-done tasks and matches all applicable slots', () => {
  const matches = matchTasksForEvent(
    [
      { slot: 'solo', taskId: 'SC06', done: false },
      { slot: 'c1', taskId: 'CA01', done: false },
      { slot: 'c2', taskId: 'CA02', done: true },
      { slot: 'lucy', taskId: 'K05', done: false },
    ],
    { type: 'action', action: 'clean_litter' },
  );
  assert.deepEqual(matches, [{ slot: 'lucy', value: 'done' }]);
});

test('avatar scales are enlarged and seated/action poses use grounded heights and 2-frame animation', () => {
  assert.ok(AVATAR_BASE_SCALE > 0.43, 'AVATAR_BASE_SCALE should exceed legacy 0.43');
  assert.ok(AVATAR_FALLBACK_SCALE > 0.5, 'AVATAR_FALLBACK_SCALE should exceed legacy 0.5');
  assert.equal(SEATED_POSE_HEIGHT, 140);
  for (const pose of ['sit', 'toilet', 'read_sit', 'eat_sit', 'game_sit', 'watch_sit'] as const) {
    assert.equal(poseCanvasHeight(pose), 140, `Expected 140px tall grounded canvas for ${pose}`);
    assert.equal(poseAnimFrames(pose), 2, `Expected 2 animation frames for ${pose}`);
  }
  assert.equal(poseAnimFrames('stand'), 1);
  assert.equal(actionToPose('brew'), 'brew');
  assert.equal(actionToPose('breathe'), 'breathe');
  assert.equal(actionToPose('clean_litter'), 'clean_litter');
  assert.equal(actionToPose('sketch'), 'sketch');
  assert.equal(actionToPose('stretch'), 'stretch');
});
