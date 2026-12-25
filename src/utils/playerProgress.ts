import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { PlayerProgress, PlayerStats } from '../types/game';

const LAST_CODE_KEY = 'cozy-last-player-code';
const PROGRESS_PREFIX = 'cozy-progress:';

export const DEFAULT_STATS: PlayerStats = {
  timesPetted: 0,
  timesFed: 0,
  actionsDone: 0,
  lastSavedAt: new Date().toISOString(),
};

export function normalizePlayerCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export function getLastPlayerCode(): string {
  try {
    const saved = localStorage.getItem(LAST_CODE_KEY);
    if (saved) {
      const norm = normalizePlayerCode(saved);
      if (norm) return norm;
    }
  } catch {
    /* ignore */
  }
  const generated = `HOME-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  setLastPlayerCode(generated);
  return generated;
}

export function setLastPlayerCode(code: string): void {
  const norm = normalizePlayerCode(code);
  if (!norm) return;
  try {
    localStorage.setItem(LAST_CODE_KEY, norm);
  } catch {
    /* ignore */
  }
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
    setLastPlayerCode(code);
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
    const parsed = JSON.parse(raw) as PlayerProgress;
    if (!parsed || typeof parsed !== 'object' || !parsed.avatar) return null;
    return {
      ...parsed,
      code,
      stats: { ...DEFAULT_STATS, ...(parsed.stats ?? {}) },
    };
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
        const remote = data.data as PlayerProgress;
        if (remote?.avatar) {
          const remoteTime = new Date(remote.stats?.lastSavedAt ?? 0).getTime();
          const localTime = new Date(local?.stats?.lastSavedAt ?? 0).getTime();
          if (!local || remoteTime >= localTime) {
            try {
              localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify({ ...remote, code }));
            } catch {
              /* ignore */
            }
            setLastPlayerCode(code);
            return {
              ...remote,
              code,
              stats: { ...DEFAULT_STATS, ...(remote.stats ?? {}) },
            };
          }
        }
      }
    } catch {
      /* table may not exist yet — fall back to localStorage */
    }
  }
  if (local) setLastPlayerCode(code);
  return local;
}
