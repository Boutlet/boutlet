import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createExploreRecentSearchesStore,
  exploreRecentSearchesKey,
} from './explore-recent-searches';

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}
describe('Explore recent search history', () => {
  it('persists newest first, moves duplicate searches to the front, and limits history to ten', () => {
    const disk = storage();
    const store = createExploreRecentSearchesStore('key', () => disk);
    for (let i = 0; i < 12; i++) store.add(`term${i}`);
    store.add('  TERM5  ');
    store.add('   ');
    assert.deepEqual(store.getSnapshot(), [
      'TERM5',
      'term11',
      'term10',
      'term9',
      'term8',
      'term7',
      'term6',
      'term4',
      'term3',
      'term2',
    ]);
    assert.deepEqual(
      createExploreRecentSearchesStore('key', () => disk).getSnapshot(),
      store.getSnapshot(),
    );
  });
  it('removes individual searches and clears only the selected viewer history', () => {
    const disk = storage();
    const guest = createExploreRecentSearchesStore(
      exploreRecentSearchesKey(),
      () => disk,
    );
    const user = createExploreRecentSearchesStore(
      exploreRecentSearchesKey('user'),
      () => disk,
    );
    guest.add('AI');
    user.add('Web3');
    user.add('뉴스');
    user.remove('web3');
    assert.deepEqual(user.getSnapshot(), ['뉴스']);
    user.clear();
    assert.deepEqual(user.getSnapshot(), []);
    assert.deepEqual(guest.getSnapshot(), ['AI']);
    assert.equal(disk.getItem(exploreRecentSearchesKey('user')), null);
  });
  it('provides an empty server snapshot, sanitizes stored data and refreshes cross-tab changes', () => {
    const disk = storage();
    disk.setItem('key', JSON.stringify([' AI ', 'ai', 123, '', 'b'.repeat(130)]));
    const store = createExploreRecentSearchesStore('key', () => disk);
    assert.deepEqual(store.getServerSnapshot(), []);
    assert.deepEqual(store.getSnapshot(), ['AI', 'b'.repeat(120)]);
    let changes = 0;
    const unsubscribe = store.subscribe(() => changes++);
    disk.setItem('key', JSON.stringify(['다른 탭']));
    store.refresh();
    assert.deepEqual(store.getSnapshot(), ['다른 탭']);
    assert.equal(changes, 1);
    unsubscribe();
  });
  it('tolerates corrupt data and blocked browser storage while retaining session operations', () => {
    const disk = storage();
    disk.setItem('key', '{broken');
    const malformed = createExploreRecentSearchesStore('key', () => disk);
    assert.deepEqual(malformed.getSnapshot(), []);
    for (const access of [
      () => undefined,
      () => {
        throw new Error('blocked');
      },
    ]) {
      const store = createExploreRecentSearchesStore('key', access);
      store.add('AI');
      store.add('뉴스');
      store.remove('AI');
      assert.deepEqual(store.getSnapshot(), ['뉴스']);
      store.clear();
      assert.deepEqual(store.getSnapshot(), []);
    }
  });
});
