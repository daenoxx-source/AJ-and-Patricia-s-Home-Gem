import { strict as assert } from 'node:assert';
import { mock, test } from 'node:test';
import { supabase } from '../src/lib/supabaseClient';
import { PlayerProgress } from '../src/types/game';
import { createDaily, mark, valueOf } from '../src/utils/daily';
import {
  acceptCloudProgress,
  createDefaultProgress,
  hasPendingProgress,
  homeChannelName,
  loadLocalProgress,
  loadProgress,
  saveLocalProgress,
  syncPendingProgress,
} from '../src/utils/playerProgress';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

type Row = { code: string; data: PlayerProgress; updated_at: string };
class FakeCloud {
  rows = new Map<string, Row>();
  error: Error | null = null;
  beforeRead?: () => Promise<void>;
  beforeWrite?: () => void;
  writes = 0;

  table() {
    return {
      select: () => ({ eq: (_field: string, code: string) => ({
        abortSignal: () => ({ maybeSingle: async () => {
          await this.beforeRead?.();
          return { data: structuredClone(this.rows.get(code) ?? null), error: this.error };
        } }),
      }) }),
      insert: (row: Row) => ({ select: () => ({ abortSignal: async () => {
        this.beforeWrite?.();
        if (this.error) return { data: null, error: this.error };
        if (this.rows.has(row.code)) return { data: null, error: { code: '23505' } };
        this.rows.set(row.code, structuredClone(row));
        this.writes++;
        return { data: [{ code: row.code }], error: null };
      } }) }),
      update: (row: Row) => {
        let code = '';
        let revision: string | null = null;
        const builder = {
          eq: (field: string, value: string) => {
            if (field === 'code') code = value;
            else revision = value;
            return builder;
          },
          is: (_field: string, value: null) => { revision = value; return builder; },
          select: () => ({ abortSignal: async () => {
            this.beforeWrite?.();
            if (this.error) return { data: null, error: this.error };
            if (this.rows.get(code)?.updated_at !== revision) return { data: [], error: null };
            this.rows.set(code, structuredClone(row));
            this.writes++;
            return { data: [{ code }], error: null };
          } }),
        };
        return builder;
      },
    };
  }
}

const snapshot = (room: PlayerProgress['lastRoom'], savedAt = '2024-01-01T00:00:00.000Z'): PlayerProgress => ({
  code: 'SHARED',
  lastRoom: room,
  furniture: [],
  spotifyUrl: '',
  stats: { timesPetted: 2, timesFed: 1, actionsDone: 3, lastSavedAt: savedAt },
});

function useStorage() {
  const storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  return storage;
}

function useCloud(cloud: FakeCloud) {
  return mock.method(supabase, 'from', () => cloud.table() as never);
}

test('shared progress syncs between devices without sharing avatars', async () => {
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    const first = useStorage();
    first.setItem('cozy-avatar', '{"name":"First"}');
    assert.equal(saveLocalProgress(snapshot('kitchen'), { syncRemote: false }), true);
    assert.deepEqual(await syncPendingProgress('shared'), { status: 'synced' });
    assert.equal(hasPendingProgress('shared'), false);

    const second = useStorage();
    second.setItem('cozy-avatar', '{"name":"Second"}');
    assert.equal((await loadProgress('shared'))?.lastRoom, 'kitchen');
    assert.equal(second.getItem('cozy-avatar'), '{"name":"Second"}');
    assert.equal('avatar' in cloud.rows.get('SHARED')!.data, false);
    assert.equal(first.getItem('cozy-avatar'), '{"name":"First"}');
  } finally { from.mock.restore(); }
});

test('sync merges the other device’s daily answers into the cloud and local snapshot', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    const remote = { ...snapshot('living', '2020-01-01T00:00:00.000Z'), daily: mark(createDaily(), 1, 'qotd', 'pat', 'Patricia answer') };
    cloud.rows.set('SHARED', { code: 'SHARED', data: remote, updated_at: remote.stats.lastSavedAt });
    const local = { ...snapshot('kitchen'), daily: mark(createDaily(), 1, 'qotd', 'aj', 'AJ answer') };
    saveLocalProgress(local, { syncRemote: false });
    const result = await syncPendingProgress('shared');
    assert.equal(result.status, 'synced');
    if (result.status !== 'synced' || !result.daily) throw new Error('Expected merged daily state');
    for (const daily of [result.daily, loadLocalProgress('shared')!.daily!, cloud.rows.get('SHARED')!.data.daily!]) {
      assert.equal(valueOf(daily, 1, 'qotd', 'aj'), 'AJ answer');
      assert.equal(valueOf(daily, 1, 'qotd', 'pat'), 'Patricia answer');
    }
  } finally { from.mock.restore(); }
});

test('loading a newer cloud snapshot preserves and queues local daily answers', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    const local = { ...snapshot('kitchen'), daily: mark(createDaily(), 1, 'qotd', 'aj', 'AJ answer') };
    saveLocalProgress(local, { syncRemote: false });
    const remote = { ...snapshot('living', '2099-01-01T00:00:00.000Z'), daily: mark(createDaily(), 1, 'qotd', 'pat', 'Patricia answer') };
    cloud.rows.set('SHARED', { code: 'SHARED', data: remote, updated_at: remote.stats.lastSavedAt });
    const loaded = (await loadProgress('shared'))!;
    assert.equal(valueOf(loaded.daily!, 1, 'qotd', 'aj'), 'AJ answer');
    assert.equal(valueOf(loaded.daily!, 1, 'qotd', 'pat'), 'Patricia answer');
    assert.equal(hasPendingProgress('shared'), true);
    assert.equal((await syncPendingProgress('shared')).status, 'synced');
    assert.equal(valueOf(cloud.rows.get('SHARED')!.data.daily!, 1, 'qotd', 'aj'), 'AJ answer');
    assert.equal(hasPendingProgress('shared'), false);
  } finally { from.mock.restore(); }
});

test('loading an older cloud snapshot preserves its daily answers alongside newer local progress', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    const local = { ...snapshot('kitchen'), daily: mark(createDaily(), 1, 'qotd', 'aj', 'AJ answer') };
    saveLocalProgress(local, { syncRemote: false });
    const remote = { ...snapshot('living', '2020-01-01T00:00:00.000Z'), daily: mark(createDaily(), 1, 'qotd', 'pat', 'Patricia answer') };
    cloud.rows.set('SHARED', { code: 'SHARED', data: remote, updated_at: remote.stats.lastSavedAt });
    const loaded = (await loadProgress('shared'))!;
    assert.equal(loaded.lastRoom, 'kitchen');
    assert.equal(valueOf(loaded.daily!, 1, 'qotd', 'aj'), 'AJ answer');
    assert.equal(valueOf(loaded.daily!, 1, 'qotd', 'pat'), 'Patricia answer');
    assert.equal(hasPendingProgress('shared'), true);
  } finally { from.mock.restore(); }
});

test('offline saves remain pending and synchronize after connectivity returns', async () => {
  useStorage();
  const cloud = new FakeCloud();
  cloud.error = new Error('offline');
  const from = useCloud(cloud);
  try {
    assert.equal(saveLocalProgress(snapshot('library'), { syncRemote: false }), true);
    await assert.rejects(syncPendingProgress('shared'), /offline/);
    assert.equal(hasPendingProgress('shared'), true);
    cloud.error = null;
    assert.deepEqual(await syncPendingProgress('shared'), { status: 'synced' });
    assert.equal(cloud.rows.get('SHARED')?.data.lastRoom, 'library');
    assert.equal(hasPendingProgress('shared'), false);
  } finally { from.mock.restore(); }
});

test('newer cloud progress wins, but cannot replace a local save made after the conflict', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    saveLocalProgress(snapshot('kitchen'), { syncRemote: false });
    const newer = snapshot('bedroom', '2099-01-01T00:00:00.000Z');
    cloud.rows.set('SHARED', { code: 'SHARED', data: newer, updated_at: newer.stats.lastSavedAt });
    const conflict = await syncPendingProgress('shared');
    assert.equal(conflict.status, 'cloud-newer');
    if (conflict.status !== 'cloud-newer') return;
    saveLocalProgress(snapshot('library'), { syncRemote: false });
    assert.equal(acceptCloudProgress(conflict.progress, conflict.localVersion), false);
    assert.equal(loadLocalProgress('shared')?.lastRoom, 'library');
    const latest = await syncPendingProgress('shared');
    assert.equal(latest.status, 'cloud-newer');
    if (latest.status !== 'cloud-newer') return;
    assert.equal(acceptCloudProgress(latest.progress, latest.localVersion), true);
    assert.equal(loadLocalProgress('shared')?.lastRoom, 'bedroom');
    assert.equal(hasPendingProgress('shared'), false);
  } finally { from.mock.restore(); }
});

test('overlapping local saves synchronize the latest snapshot', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  let release!: () => void;
  cloud.beforeRead = () => new Promise<void>((resolve) => { release = resolve; });
  try {
    saveLocalProgress(snapshot('kitchen'), { syncRemote: false });
    const first = syncPendingProgress('shared');
    assert.equal(syncPendingProgress('shared'), first);
    saveLocalProgress(snapshot('bedroom'), { syncRemote: false });
    cloud.beforeRead = undefined;
    release();
    assert.deepEqual(await first, { status: 'synced' });
    assert.equal(cloud.rows.get('SHARED')?.data.lastRoom, 'bedroom');
    assert.equal(hasPendingProgress('shared'), false);
  } finally { from.mock.restore(); }
});

test('conditional writes retry if another device changes the cloud row', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    const old = snapshot('living', '2020-01-01T00:00:00.000Z');
    cloud.rows.set('SHARED', { code: 'SHARED', data: old, updated_at: old.stats.lastSavedAt });
    saveLocalProgress(snapshot('kitchen'), { syncRemote: false });
    cloud.beforeWrite = () => {
      cloud.beforeWrite = undefined;
      const newer = snapshot('bedroom', '2099-01-01T00:00:00.000Z');
      cloud.rows.set('SHARED', { code: 'SHARED', data: newer, updated_at: newer.stats.lastSavedAt });
    };
    const result = await syncPendingProgress('shared');
    assert.equal(result.status, 'cloud-newer');
    assert.equal(cloud.rows.get('SHARED')?.data.lastRoom, 'bedroom');
    assert.equal(hasPendingProgress('shared'), true);
  } finally { from.mock.restore(); }
});

test('a concurrent insert is retried rather than replacing newer cloud progress', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    saveLocalProgress(snapshot('kitchen'), { syncRemote: false });
    cloud.beforeWrite = () => {
      cloud.beforeWrite = undefined;
      const newer = snapshot('bedroom', '2099-01-01T00:00:00.000Z');
      cloud.rows.set('SHARED', { code: 'SHARED', data: newer, updated_at: newer.stats.lastSavedAt });
    };
    assert.equal((await syncPendingProgress('shared')).status, 'cloud-newer');
    assert.equal(cloud.rows.get('SHARED')?.data.lastRoom, 'bedroom');
    assert.equal(hasPendingProgress('shared'), true);
  } finally { from.mock.restore(); }
});

test('saves on the same device have increasing timestamps', () => {
  useStorage();
  const now = mock.method(Date, 'now', () => 1700000000000);
  try {
    saveLocalProgress(snapshot('kitchen'), { syncRemote: false });
    const first = loadLocalProgress('shared')!.stats.lastSavedAt;
    saveLocalProgress(snapshot('bedroom'), { syncRemote: false });
    assert.ok(Date.parse(loadLocalProgress('shared')!.stats.lastSavedAt) > Date.parse(first));
  } finally { now.mock.restore(); }
});

test('a cloud load rechecks local progress if a save occurs during the request', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const old = snapshot('living', '2020-01-01T00:00:00.000Z');
  cloud.rows.set('SHARED', { code: 'SHARED', data: old, updated_at: old.stats.lastSavedAt });
  let release!: () => void;
  cloud.beforeRead = () => new Promise<void>((resolve) => { release = resolve; });
  const from = useCloud(cloud);
  try {
    const loading = loadProgress('shared');
    saveLocalProgress(snapshot('kitchen'), { syncRemote: false });
    release();
    assert.equal((await loading)?.lastRoom, 'kitchen');
    assert.equal(hasPendingProgress('shared'), true);
  } finally { from.mock.restore(); }
});

test('different home codes remain isolated and an unavailable cloud cannot create a new home', async () => {
  useStorage();
  const cloud = new FakeCloud();
  const from = useCloud(cloud);
  try {
    saveLocalProgress({ ...snapshot('kitchen'), code: 'HOME-A' }, { syncRemote: false });
    saveLocalProgress({ ...snapshot('bedroom'), code: 'HOME-B' }, { syncRemote: false });
    await Promise.all([syncPendingProgress('HOME-A'), syncPendingProgress('HOME-B')]);
    assert.equal((await loadProgress('HOME-A'))?.lastRoom, 'kitchen');
    assert.equal((await loadProgress('HOME-B'))?.lastRoom, 'bedroom');
    cloud.error = new Error('offline');
    await assert.rejects(loadProgress('missing'), /offline/);
    let remoteError: unknown;
    assert.equal((await loadProgress('HOME-A', (error) => { remoteError = error; }))?.lastRoom, 'kitchen');
    assert.match(String(remoteError), /offline/);
  } finally { from.mock.restore(); }
});

test('legacy saves do not import a shared avatar', async () => {
  const storage = useStorage();
  storage.setItem('cozy-avatar', '{"name":"Local"}');
  const legacy = { ...snapshot('library', '2099-01-01T00:00:00.000Z'), avatar: { name: 'Someone else' } };
  storage.setItem('cozy-progress:SHARED', JSON.stringify(legacy));
  const cloud = new FakeCloud();
  cloud.rows.set('SHARED', { code: 'SHARED', data: legacy, updated_at: legacy.stats.lastSavedAt });
  const from = useCloud(cloud);
  try {
    assert.equal('avatar' in loadLocalProgress('shared')!, false);
    assert.equal('avatar' in (await loadProgress('shared'))!, false);
    assert.equal(storage.getItem('cozy-avatar'), '{"name":"Local"}');
  } finally { from.mock.restore(); }
});

test('a stalled cloud load falls back locally or fails without creating a home', async (t) => {
  const storage = useStorage();
  storage.setItem('cozy-progress:SHARED', JSON.stringify(snapshot('library')));
  const signals: AbortSignal[] = [];
  const from = mock.method(supabase, 'from', () => ({
    select: () => ({ eq: () => ({ abortSignal: (signal: AbortSignal) => {
      signals.push(signal);
      return { maybeSingle: () => new Promise(() => {}) };
    } }) }),
  }) as never);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let remoteError: unknown;
    const cached = loadProgress('shared', (error) => { remoteError = error; });
    t.mock.timers.tick(8000);
    assert.equal((await cached)?.lastRoom, 'library');
    assert.match(String(remoteError), /timed out/);
    assert.equal(signals[0].aborted, true);
    const missing = loadProgress('missing');
    t.mock.timers.tick(8000);
    await assert.rejects(missing, /timed out/);
    assert.equal(signals[1].aborted, true);
  } finally { from.mock.restore(); }
});

test('home codes isolate realtime rooms and start with independent defaults', () => {
  assert.equal(homeChannelName('ROOM', ' home-a '), homeChannelName('ROOM', 'HOME-A'));
  assert.notEqual(homeChannelName('ROOM', 'HOME-A'), homeChannelName('ROOM', 'HOME-B'));
  assert.notEqual(homeChannelName('ROOM:home:HOME-A', 'HOME-B'), homeChannelName('ROOM', 'HOME-A'));
  const first = createDefaultProgress('home-a', 'default music');
  const second = createDefaultProgress('home-b', 'default music');
  first.furniture.pop();
  assert.equal(second.furniture.length, first.furniture.length + 1);
});
