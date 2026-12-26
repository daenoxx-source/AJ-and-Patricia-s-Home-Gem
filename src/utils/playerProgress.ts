import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { DEFAULT_FURNITURE } from '../data/defaultHouse';
import { AvatarConfig, PlayerProgress, PlayerStats } from '../types/game';

const LAST_CODE_KEY = 'cozy-last-player-code';
const PROGRESS_PREFIX = 'cozy-progress:';
const REMOTE_LOAD_TIMEOUT_MS = 8000;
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

export function homeChannelName(roomCode: string, playerCode: string): string {
  return `room:${encodeURIComponent(roomCode.trim())}:home:${normalizePlayerCode(playerCode)}`;
}

export function createDefaultProgress(
  code: string,
  spotifyUrl: string,
): PlayerProgress & Required<Pick<PlayerProgress, 'gait' | 'petState' | 'furniture' | 'spotifyUrl' | 'bookProgress'>> {
  const now = new Date().toISOString();
  return {
    code: normalizePlayerCode(code),
    lastRoom: 'living',
    gait: 'walk',
    petState: { id: 'lucy', grid_x: 23, grid_y: 18, mood: 'happy', last_petted_at: now },
    furniture: DEFAULT_FURNITURE.map((item) => ({ ...item })),
    spotifyUrl,
    bookProgress: { bookId: 'white-nights', chapterIndex: 0, pageIndex: 0, fontSize: 'md', updatedAt: now },
    stats: { ...DEFAULT_STATS, lastSavedAt: now },
  };
}

export function getSessionPlayerCode(): string {
  if (sessionPlayerCode) return sessionPlayerCode;
  const randomBytes = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    randomBytes.forEach((_, index) => { randomBytes[index] = Math.floor(Math.random() * 256); });
  }
  const suffix = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  sessionPlayerCode = `PLAYER-${suffix}`;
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

export function saveLocalProgress(
  progress: PlayerProgress,
  options?: { syncRemote?: boolean; onRemoteError?: (error: unknown) => void },
): boolean {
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
  if (isSupabaseConfigured && options?.syncRemote !== false) {
    const reportError = (error: unknown) => {
      if (options?.onRemoteError) options.onRemoteError(error);
      else console.warn('Cloud progress save failed; progress was saved locally.', error);
    };
    void supabase
      .from('player_progress')
      .upsert({
        code,
        data: payload,
        updated_at: payload.stats.lastSavedAt,
      })
      .then(({ error }) => { if (error) reportError(error); }, reportError);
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

export async function loadProgress(
  rawCode: string,
  onRemoteUnavailable?: (error: unknown) => void,
): Promise<PlayerProgress | null> {
  const code = normalizePlayerCode(rawCode);
  if (!code) return null;
  const local = loadLocalProgress(code);
  if (isSupabaseConfigured) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const request = supabase
        .from('player_progress')
        .select('data')
        .eq('code', code)
        .abortSignal(controller.signal)
        .maybeSingle();
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Loading cloud progress timed out'));
        }, REMOTE_LOAD_TIMEOUT_MS);
      });
      const { data, error } = await Promise.race([request, timeout]);
      if (error) throw error;
      if (data?.data) {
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
    } catch (error) {
      if (!local) throw error;
      if (onRemoteUnavailable) onRemoteUnavailable(error);
      else console.warn('Cloud progress unavailable; using local progress.', error);
    } finally {
      clearTimeout(timer);
    }
  }
  if (local) setSessionPlayerCode(code);
  return local;
}
