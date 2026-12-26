import { strict as assert } from 'node:assert';
import { mock, test } from 'node:test';
import { supabase } from '../src/lib/supabaseClient';
import { PlayerProgress } from '../src/types/game';
import {
  createDefaultProgress,
  homeChannelName,
  loadLocalProgress,
  loadProgress,
  saveLocalProgress,
} from '../src/utils/playerProgress';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const snapshot = (room: PlayerProgress['lastRoom']): PlayerProgress => ({
  code: 'shared',
  lastRoom: room,
  furniture: [],
  spotifyUrl: '',
  stats: { timesPetted: 2, timesFed: 1, actionsDone: 3, lastSavedAt: '' },
});

test('shared saves replace the snapshot without sharing either device avatar', async () => {
  let remote: PlayerProgress | null = null;
  const from = mock.method(supabase, 'from', () => ({
    upsert: ({ data }: { data: PlayerProgress }) => {
      remote = structuredClone(data);
      return Promise.resolve({ error: null });
    },
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { data: remote }, error: null }) }) }),
  }) as never);
  try {
    const first = new MemoryStorage();
    const second = new MemoryStorage();
    first.setItem('cozy-avatar', '{"name":"First"}');
    second.setItem('cozy-avatar', '{"name":"Second"}');

    Object.defineProperty(globalThis, 'localStorage', { value: first, configurable: true });
    assert.equal(saveLocalProgress({
      ...snapshot('kitchen'),
      furniture: [{ id: 'chair', room: 'kitchen', item_type: 'chair', grid_x: 1, grid_y: 2, rotation: 0 }],
      spotifyUrl: 'https://example.com/music',
    }), true);
    await new Promise((resolve) => setTimeout(resolve, 5));

    Object.defineProperty(globalThis, 'localStorage', { value: second, configurable: true });
    assert.equal((await loadProgress('shared'))?.lastRoom, 'kitchen');
    const next = { ...snapshot('bedroom'), stats: { ...snapshot('bedroom').stats, timesPetted: 9 } };
    assert.equal(saveLocalProgress(next), true);
    assert.equal('avatar' in remote!, false);
    assert.equal(second.getItem('cozy-avatar'), '{"name":"Second"}');

    Object.defineProperty(globalThis, 'localStorage', { value: first, configurable: true });
    const loaded = await loadProgress('shared');
    assert.equal(loaded?.lastRoom, 'bedroom');
    assert.equal(loaded?.stats.timesPetted, 9);
    assert.deepEqual(loaded?.furniture, []);
    assert.equal(loaded?.spotifyUrl, '');
    assert.equal(first.getItem('cozy-avatar'), '{"name":"First"}');
    assert.equal('avatar' in JSON.parse(first.getItem('cozy-progress:SHARED')!), false);
  } finally {
    from.mock.restore();
  }
});

test('legacy snapshots load their progress without importing their avatar', async () => {
  const storage = new MemoryStorage();
  storage.setItem('cozy-avatar', '{"name":"Local"}');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  const legacy = {
    ...snapshot('library'),
    avatar: { name: 'Someone else' },
    stats: { ...snapshot('library').stats, lastSavedAt: '2099-01-01T00:00:00.000Z' },
  };
  storage.setItem('cozy-progress:SHARED', JSON.stringify(legacy));
  assert.equal('avatar' in loadLocalProgress('shared')!, false);

  const from = mock.method(supabase, 'from', () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { data: legacy }, error: null }) }) }),
  }) as never);
  try {
    const loaded = await loadProgress('shared');
    assert.equal(loaded?.lastRoom, 'library');
    assert.equal('avatar' in loaded!, false);
    assert.equal('avatar' in JSON.parse(storage.getItem('cozy-progress:SHARED')!), false);
    assert.equal(storage.getItem('cozy-avatar'), '{"name":"Local"}');
  } finally {
    from.mock.restore();
  }
});

test('home codes isolate realtime rooms and start with independent default snapshots', () => {
  assert.equal(homeChannelName('ROOM', ' home-a '), homeChannelName('ROOM', 'HOME-A'));
  assert.notEqual(homeChannelName('ROOM', 'HOME-A'), homeChannelName('ROOM', 'HOME-B'));
  assert.notEqual(homeChannelName('ROOM:home:HOME-A', 'HOME-B'), homeChannelName('ROOM', 'HOME-A'));
  assert.notEqual(homeChannelName('ROOM', 'HOME-A'), homeChannelName('OTHER', 'HOME-A'));

  const first = createDefaultProgress('home-a', 'default music');
  const second = createDefaultProgress('home-b', 'default music');
  first.furniture.pop();
  first.stats.timesPetted = 10;
  first.bookProgress.pageIndex = 5;
  assert.equal(second.furniture.length, first.furniture.length + 1);
  assert.equal(second.stats.timesPetted, 0);
  assert.equal(second.bookProgress.pageIndex, 0);
});

test('different home codes retain separate snapshots and an unavailable remote cannot create a new home', async () => {
  const storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  const remote = new Map<string, PlayerProgress>();
  const from = mock.method(supabase, 'from', () => ({
    upsert: ({ code, data }: { code: string; data: PlayerProgress }) => {
      remote.set(code, structuredClone(data));
      return Promise.resolve({ error: null });
    },
    select: () => ({ eq: (_field: string, code: string) => ({
      maybeSingle: async () => ({ data: remote.has(code) ? { data: remote.get(code) } : null, error: null }),
    }) }),
  }) as never);
  try {
    assert.equal(saveLocalProgress({ ...snapshot('kitchen'), code: 'home-a' }), true);
    assert.equal(saveLocalProgress({ ...snapshot('bedroom'), code: 'home-b' }), true);
    assert.equal((await loadProgress('home-a'))?.lastRoom, 'kitchen');
    assert.equal((await loadProgress('home-b'))?.lastRoom, 'bedroom');
    assert.equal(await loadProgress('unused'), null);
  } finally {
    from.mock.restore();
  }
  const failure = mock.method(supabase, 'from', () => ({
    select: () => ({ eq: () => ({
      maybeSingle: async () => ({ data: null, error: new Error('offline') }),
    }) }),
  }) as never);
  try {
    await assert.rejects(loadProgress('not-cached'), /offline/);
    assert.equal((await loadProgress('home-a'))?.lastRoom, 'kitchen');
  } finally {
    failure.mock.restore();
  }
});
