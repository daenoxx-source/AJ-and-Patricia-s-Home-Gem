import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { chooseIdle, contextualEmotion, currentEmotion, emotionForAction, isEmotion, personalityFor } from '../src/game/personality';
import type { AvatarConfig } from '../src/types/game';

const avatar = (name: string): AvatarConfig => ({
  name, skinTone: '#000000', hairColor: '#000000', shirtColor: '#000000', pantsColor: '#000000',
});

test('default personalities are distinct and can be overridden', () => {
  assert.equal(personalityFor(avatar('AJ')), 'playful');
  assert.equal(personalityFor(avatar('Patricia')), 'calm');
  assert.equal(personalityFor({ ...avatar('AJ'), personality: 'curious' }), 'curious');
  assert.equal(chooseIdle('playful', 'content', undefined, 0.3), 'cheer');
  assert.equal(chooseIdle('calm', 'content', undefined, 0.3), 'sit');
  assert.equal(chooseIdle('curious', 'content', undefined, 0.3), 'point');
  assert.equal(chooseIdle('affectionate', 'content', 'content', 0.3), 'wave');
  assert.notEqual(chooseIdle('affectionate', 'content', undefined, 0.3), 'wave');
  assert.equal(chooseIdle('playful', 'sleepy', undefined, 0.3), 'sit');
});

test('a selected mood persists until changed and is not overridden by activities', () => {
  const manual = { emotion: 'curious', since: 1000, manual: true } as const;
  assert.equal(currentEmotion(manual, 999999), 'curious');
  assert.equal(contextualEmotion(manual, 'relaxed', 2000), manual);
  assert.deepEqual(contextualEmotion(undefined, 'relaxed', 2000), { emotion: 'relaxed', since: 2000 });
  assert.equal(isEmotion('curious'), true);
  assert.equal(isEmotion('invalid'), false);
});

test('both nearby moods shape idle reactions without making tired avatars act energetic', () => {
  assert.equal(chooseIdle('calm', 'happy', 'playful', 0.3), 'cheer');
  assert.equal(chooseIdle('calm', 'affectionate', 'happy', 0.3), 'love');
  assert.equal(chooseIdle('playful', 'happy', 'sleepy', 0.3), 'stretch');
  assert.equal(chooseIdle('playful', 'sleepy', 'playful', 0.3), 'sit');
  assert.equal(chooseIdle('calm', 'happy', undefined, 0.3), 'cheer');
});

test('emotions arise from meaningful actions and decay without offline penalties', () => {
  assert.equal(emotionForAction('hug'), 'affectionate');
  assert.equal(emotionForAction('pet'), 'playful');
  assert.equal(emotionForAction('read'), 'relaxed');
  assert.equal(emotionForAction('lie'), 'sleepy');
  assert.equal(emotionForAction('walk'), undefined);
  const state = { emotion: 'affectionate', since: 1000 } as const;
  assert.equal(currentEmotion(state, 2000), 'affectionate');
  assert.equal(currentEmotion(state, 91000), 'happy');
  assert.equal(currentEmotion(state, 181000), 'content');
  assert.equal(currentEmotion(undefined, 181000), 'content');
});
