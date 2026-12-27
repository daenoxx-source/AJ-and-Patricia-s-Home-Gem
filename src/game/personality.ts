import type { AvatarConfig, Emotion, EmotionState, Personality, PlayerAction } from '../types/game';

export const MOODS: readonly Emotion[] = [
  'happy', 'affectionate', 'sad', 'angry', 'sleepy', 'excited', 'relaxed', 'playful',
  'cool', 'shy', 'lonely', 'amused', 'confused', 'frustrated', 'bored',
  'grateful', 'celebrating', 'peaceful', 'emotional', 'curious', 'content',
];

export const MOOD_LABELS: Record<Emotion, { emoji: string; label: string }> = {
  content: { emoji: '😌', label: 'Content' },
  happy: { emoji: '😊', label: 'Happy' },
  affectionate: { emoji: '🥰', label: 'Affectionate' },
  playful: { emoji: '😜', label: 'Playful' },
  relaxed: { emoji: '😌', label: 'Relaxed' },
  sleepy: { emoji: '😴', label: 'Sleepy' },
  curious: { emoji: '🤔', label: 'Curious' },
  sad: { emoji: '😢', label: 'Sad' },
  angry: { emoji: '😠', label: 'Angry' },
  excited: { emoji: '🤩', label: 'Excited' },
  cool: { emoji: '😎', label: 'Cool' },
  shy: { emoji: '🥺', label: 'Shy' },
  lonely: { emoji: '😔', label: 'Lonely' },
  amused: { emoji: '😂', label: 'Amused' },
  confused: { emoji: '😕', label: 'Confused' },
  frustrated: { emoji: '😤', label: 'Frustrated' },
  bored: { emoji: '🥱', label: 'Bored' },
  grateful: { emoji: '🤗', label: 'Grateful' },
  celebrating: { emoji: '🥳', label: 'Celebrating' },
  peaceful: { emoji: '😇', label: 'Peaceful' },
  emotional: { emoji: '🥹', label: 'Emotional' },
};

export function isEmotion(value: string): value is Emotion {
  return MOODS.some((mood) => mood === value);
}

export function isPersonality(value: string): value is Personality {
  return ['playful', 'calm', 'affectionate', 'curious'].includes(value);
}

export function personalityFor(config: AvatarConfig): Personality {
  if (config.personality && isPersonality(config.personality)) {
    return config.personality;
  }
  return config.name.trim().toLowerCase().startsWith('p') ? 'calm' : 'playful';
}

export function emotionForAction(action: PlayerAction): Emotion | undefined {
  if (['hug', 'kiss', 'cuddle', 'hold', 'duet'].includes(action)) return 'affectionate';
  if (['pet', 'play', 'game', 'dance'].includes(action)) return 'playful';
  if (['read', 'relax', 'bathe', 'watch'].includes(action)) return 'relaxed';
  if (action === 'lie') return 'sleepy';
  if (['admire', 'stargaze'].includes(action)) return 'curious';
  if (action === 'eat') return 'happy';
  return undefined;
}

export function currentEmotion(state: EmotionState | undefined, now: number): Emotion {
  if (!state || !Number.isFinite(state.since) || !isEmotion(state.emotion)) return 'content';
  if (state.manual) return state.emotion;
  const age = Math.max(0, now - state.since);
  if (age >= 180000) return 'content';
  if (age >= 90000 && ['playful', 'affectionate', 'curious'].includes(state.emotion)) return 'happy';
  return state.emotion;
}

export function contextualEmotion(state: EmotionState | undefined, emotion: Emotion, now: number): EmotionState {
  return state?.manual ? state : { emotion, since: now };
}

export type IdleChoice = 'sit' | 'stretch' | 'point' | 'wave' | 'cheer' | 'love';

export function chooseIdle(personality: Personality, mood: Emotion, partnerMood: Emotion | undefined, roll: number): IdleChoice {
  if (mood === 'sleepy' || mood === 'relaxed') return roll < 0.7 ? 'sit' : 'stretch';
  if ((partnerMood === 'sleepy' || partnerMood === 'relaxed') && roll < 0.6) return 'stretch';
  if (partnerMood && roll < 0.6) {
    if (mood === 'affectionate' || (partnerMood === 'affectionate' && ['happy', 'playful', 'affectionate'].includes(mood))) return 'love';
    if (partnerMood === 'playful') return 'cheer';
    if (personality === 'affectionate') return 'wave';
  }
  if (mood === 'playful' || mood === 'happy') return roll < 0.6 ? 'cheer' : 'sit';
  if (mood === 'curious') return roll < 0.65 ? 'point' : 'sit';
  if (personality === 'calm') return roll < 0.7 ? 'sit' : 'stretch';
  if (personality === 'curious') return roll < 0.65 ? 'point' : 'sit';
  if (personality === 'playful') return roll < 0.6 ? 'cheer' : 'sit';
  return roll < 0.55 ? 'sit' : 'stretch';
}
