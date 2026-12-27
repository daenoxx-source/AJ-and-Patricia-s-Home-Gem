import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { DEFAULT_FURNITURE } from '../data/defaultHouse';
import { DailyState, mergeDaily } from './daily';
import { AvatarConfig, PlayerProgress, PlayerStats } from '../types/game';

const LAST_CODE_KEY = 'cozy-last-player-code';
const PROGRESS_PREFIX = 'cozy-progress:';
const PENDING_PREFIX = 'cozy-progress-pending:';
const REMOTE_LOAD_TIMEOUT_MS = 8000;
let sessionPlayerCode: string | null = null;
const pendingSyncs = new Map<string, Promise<ProgressSyncResult>>();

export type ProgressSyncResult =
  | { status: 'synced'; daily?: DailyState }
  | { status: 'cloud-newer'; progress: PlayerProgress; localVersion: string };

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
  options?: {
    syncRemote?: boolean;
    onRemoteError?: (error: unknown) => void;
    onRemoteSynced?: (result: ProgressSyncResult) => void;
  },
): boolean {
  const code = normalizePlayerCode(progress.code);
  if (!code) return false;
  const previousSave = Date.parse(loadLocalProgress(code)?.stats.lastSavedAt ?? '');
  const payload: PlayerProgress = {
    ...progress,
    code,
    stats: {
      ...progress.stats,
      lastSavedAt: new Date(Math.max(Date.now(), Number.isFinite(previousSave) ? previousSave + 1 : 0)).toISOString(),
    },
  };
  try {
    localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(payload));
    localStorage.setItem(`${PENDING_PREFIX}${code}`, '1');
    setSessionPlayerCode(code);
  } catch {
    return false;
  }
  if (isSupabaseConfigured && options?.syncRemote !== false) {
    const reportError = (error: unknown) => {
      if (options?.onRemoteError) options.onRemoteError(error);
      else console.warn('Cloud progress save failed; progress was saved locally.', error);
    };
    void syncPendingProgress(code).then((result) => options?.onRemoteSynced?.(result), reportError);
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

export function hasPendingProgress(rawCode: string): boolean {
  const code = normalizePlayerCode(rawCode);
  if (!code) return false;
  try {
    return localStorage.getItem(`${PENDING_PREFIX}${code}`) === '1';
  } catch {
    return false;
  }
}

async function cloudRequest<T>(request: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Cloud progress request timed out'));
      }, REMOTE_LOAD_TIMEOUT_MS);
    });
    return await Promise.race([request(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Reconcile the latest local snapshot with the cloud using conditional writes. */
export function syncPendingProgress(rawCode: string): Promise<ProgressSyncResult> {
  const code = normalizePlayerCode(rawCode);
  if (!code || !isSupabaseConfigured) return Promise.reject(new Error('Cloud progress is not configured'));
  const existing = pendingSyncs.get(code);
  if (existing) return existing;

  const sync = async (): Promise<ProgressSyncResult> => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const local = loadLocalProgress(code);
      if (!local) throw new Error('No local progress to synchronize');
      const localVersion = JSON.stringify(local);
      const localTime = Date.parse(local.stats.lastSavedAt);
      if (!Number.isFinite(localTime)) throw new Error('Local progress has no valid save time');

      const { data: row, error: readError } = await cloudRequest((signal) => supabase
        .from('player_progress')
        .select('data,updated_at')
        .eq('code', code)
        .abortSignal(signal)
        .maybeSingle());
      if (readError) throw readError;
      if (JSON.stringify(loadLocalProgress(code)) !== localVersion) continue;

      const remote = row ? readSnapshot(row.data, code) : null;
      if (row && !remote) throw new Error('Cloud progress is invalid');
      if (remote) {
        const remoteTime = Date.parse(remote.stats.lastSavedAt);
        if (!Number.isFinite(remoteTime)) throw new Error('Cloud progress has no valid save time');
        if (remoteTime >= localTime) {
          if (JSON.stringify(remote) === localVersion) {
            localStorage.removeItem(`${PENDING_PREFIX}${code}`);
            return { status: 'synced' };
          }
          return { status: 'cloud-newer', progress: remote, localVersion };
        }
      }

      const previousRevision = row?.updated_at ? Date.parse(row.updated_at) : NaN;
      const revision = new Date(Math.max(Date.now(), Number.isFinite(previousRevision) ? previousRevision + 1 : 0));
      // keep the partner's completed tasks when this device's snapshot is newer
      const data = remote?.daily ? { ...local, daily: mergeDaily(local.daily, remote.daily) } : local;
      const payload = { code, data, updated_at: revision.toISOString() };
      const { data: written, error: writeError } = await cloudRequest((signal) => {
        const table = supabase.from('player_progress');
        if (!row) return table.insert(payload).select('code').abortSignal(signal);
        let update = table.update(payload).eq('code', code);
        update = row.updated_at == null ? update.is('updated_at', null) : update.eq('updated_at', row.updated_at);
        return update.select('code').abortSignal(signal);
      });
      if (writeError) {
        if (writeError.code === '23505') continue;
        throw writeError;
      }
      if (!written?.length) continue;
      if (JSON.stringify(loadLocalProgress(code)) !== localVersion) continue;
      if (JSON.stringify(data) !== localVersion) {
        localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(data));
      }
      localStorage.removeItem(`${PENDING_PREFIX}${code}`);
      return JSON.stringify(data) === localVersion ? { status: 'synced' } : { status: 'synced', daily: data.daily };
    }
    throw new Error('Cloud progress changed repeatedly; retry synchronization');
  };

  const result = sync().finally(() => { pendingSyncs.delete(code); });
  pendingSyncs.set(code, result);
  return result;
}

export function acceptCloudProgress(progress: PlayerProgress, localVersion: string): boolean {
  const code = normalizePlayerCode(progress.code);
  if (!code || JSON.stringify(loadLocalProgress(code)) !== localVersion) return false;
  try {
    localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(progress));
    localStorage.removeItem(`${PENDING_PREFIX}${code}`);
    return true;
  } catch {
    return false;
  }
}

export async function loadProgress(
  rawCode: string,
  onRemoteUnavailable?: (error: unknown) => void,
): Promise<PlayerProgress | null> {
  const code = normalizePlayerCode(rawCode);
  if (!code) return null;
  let local = loadLocalProgress(code);
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await cloudRequest((signal) => supabase
        .from('player_progress')
        .select('data,updated_at')
        .eq('code', code)
        .abortSignal(signal)
        .maybeSingle());
      if (error) throw error;
      local = loadLocalProgress(code) ?? local;
      if (data?.data) {
        const remote = readSnapshot(data.data, code);
        if (remote) {
          const remoteTime = new Date(remote.stats?.lastSavedAt ?? 0).getTime();
          const localTime = new Date(local?.stats?.lastSavedAt ?? 0).getTime();
          if (!local || remoteTime >= localTime) {
            const remoteDaily = JSON.stringify(remote.daily);
            if (local?.daily) remote.daily = mergeDaily(local.daily, remote.daily);
            const needsDailySync = JSON.stringify(remote.daily) !== remoteDaily;
            if (needsDailySync) {
              remote.stats.lastSavedAt = new Date(Math.max(Date.now(), Number.isFinite(remoteTime) ? remoteTime + 1 : 0)).toISOString();
            }
            try {
              localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(remote));
              if (needsDailySync) localStorage.setItem(`${PENDING_PREFIX}${code}`, '1');
              else localStorage.removeItem(`${PENDING_PREFIX}${code}`);
            } catch {
              /* ignore */
            }
            setSessionPlayerCode(code);
            return remote;
          }
          if (remote.daily) {
            const merged = mergeDaily(local.daily, remote.daily);
            if (JSON.stringify(merged) !== JSON.stringify(local.daily)) {
              local = { ...local, daily: merged };
              localStorage.setItem(`${PROGRESS_PREFIX}${code}`, JSON.stringify(local));
              localStorage.setItem(`${PENDING_PREFIX}${code}`, '1');
            }
          }
        }
      }
    } catch (error) {
      local = loadLocalProgress(code) ?? local;
      if (!local) throw error;
      if (onRemoteUnavailable) onRemoteUnavailable(error);
      else console.warn('Cloud progress unavailable; using local progress.', error);
    }
  }
  if (local) setSessionPlayerCode(code);
  return local;
}
