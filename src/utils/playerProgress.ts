import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { AvatarConfig, PlayerProgress, PlayerStats } from '../types/game';

const LAST_CODE_KEY = 'cozy-last-player-code';
const PROGRESS_PREFIX = 'cozy-progress:';
let sessionPlayerCode: string | null = null;

export const DEFAULT_STATS: PlayerStats = {
  timesPetted: 0,
  timesFed: 0,
  actionsDone: 0,
  lastSavedAt: new Date().toISOString(),
};

export function normalizePlayerCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export function getSessionPlayerCode(): string {
  if (sessionPlayerCode) return sessionPlayerCode;
  sessionPlayerCode = `PLAYER-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  try {
    localStorage.removeItem(LAST_CODE_KEY);
  } catch {
    // The generated code still works when storage is unavailable.
  }
  return sessionPlayerCode;
}

export function setSessionPlayerCode(code: string): void {
  const norm = normalizePlayerCode(code);
  if (!norm) return;
  sessionPlayerCode = norm;
  try {
    localStorage.removeItem(LAST_CODE_KEY);
  } catch {
    // The active code remains available for this session.
  }
}

function readSnapshot(value: unknown, code: string): PlayerProgress | null {
  if (!value || typeof value !== 'object') return null;
  const { avatar: _avatar, ...snapshot } = value as PlayerProgress & { avatar?: AvatarConfig };
  if (typeof snapshot.lastRoom !== 'string') return null;
  return {
    ...snapshot,
    code,
    stats: { ...DEFAULT_STATS, ...(snapshot.stats ?? {}) },
  };
}

export function saveLocalProgress(progress: PlayerProgress): boolean {
  const code = normalizePlayerCode(progress.code);
  if (!code) return false;
  const payload: PlayerProgress = {
    ...progress,
    code,
    stats: {
      ...progress.stats,
      lastSavedAt: new Date().toISOString(),
    },
  };
  try {
    localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(payload));
    setSessionPlayerCode(code);
  } catch {
    return false;
  }
  if (isSupabaseConfigured) {
    void supabase
      .from('player_progress')
      .upsert({
        code,
        data: payload,
        updated_at: payload.stats.lastSavedAt,
      })
      .then(() => undefined, () => undefined);
  }
  return true;
}

export function loadLocalProgress(rawCode: string): PlayerProgress | null {
  const code = normalizePlayerCode(rawCode);
  if (!code) return null;
  try {
    const raw = localStorage.getItem(`${PROGRESS_PREFIX}${code}`);
    if (!raw) return null;
    return readSnapshot(JSON.parse(raw), code);
  } catch {
    return null;
  }
}

export async function loadProgress(rawCode: string): Promise<PlayerProgress | null> {
  const code = normalizePlayerCode(rawCode);
  if (!code) return null;
  const local = loadLocalProgress(code);
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('player_progress')
        .select('data')
        .eq('code', code)
        .maybeSingle();
      if (!error && data?.data) {
        const remote = readSnapshot(data.data, code);
        if (remote) {
          const remoteTime = new Date(remote.stats?.lastSavedAt ?? 0).getTime();
          const localTime = new Date(local?.stats?.lastSavedAt ?? 0).getTime();
          if (!local || remoteTime >= localTime) {
            try {
              localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(remote));
            } catch {
              /* ignore */
            }
            setSessionPlayerCode(code);
            return remote;
          }
        }
      }
    } catch {
      /* table may not exist yet — fall back to localStorage */
    }
  }
  if (local) setSessionPlayerCode(code);
  return local;
}
