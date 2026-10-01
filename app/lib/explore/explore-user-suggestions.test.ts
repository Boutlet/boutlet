import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { UserSearchItem } from '~/common/types/data.types';

import {
  scheduleExploreUserSearch,
  type UserSuggestions,
} from './explore-user-suggestions';

it('waits 250ms and cancels superseded queries before they are sent', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const calls: string[] = [];
  const results: UserSuggestions[] = [];
  const search = async (keyword: string) => {
    calls.push(keyword);
    return [];
  };
  const cancel = scheduleExploreUserSearch('a', search, (result) => results.push(result));
  t.mock.timers.tick(200);
  assert.deepEqual(calls, []);
  cancel();
  scheduleExploreUserSearch('alice', search, (result) => results.push(result));
  t.mock.timers.tick(249);
  assert.deepEqual(calls, []);
  t.mock.timers.tick(1);
  await Promise.resolve();
  assert.deepEqual(calls, ['alice']);
  assert.equal(results.at(-1)?.status, 'success');
});

it('aborts in-flight requests and ignores late results even if the transport ignores cancellation', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let signal: AbortSignal | undefined;
  let resolve: (users: UserSearchItem[]) => void = () => {};
  const results: UserSuggestions[] = [];
  const cancel = scheduleExploreUserSearch(
    'old',
    (_keyword, nextSignal) => {
      signal = nextSignal;
      return new Promise((done) => {
        resolve = done;
      });
    },
    (result) => results.push(result),
  );
  t.mock.timers.tick(250);
  cancel();
  assert.equal(signal?.aborted, true);
  resolve([{ id: 'stale' } as UserSearchItem]);
  await Promise.resolve();
  assert.deepEqual(
    results.map((result) => result.status),
    ['loading'],
  );
});

it('exposes a retryable error state when a current request fails', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const results: UserSuggestions[] = [];
  scheduleExploreUserSearch(
    'alice',
    async () => {
      throw new Error('offline');
    },
    (result) => results.push(result),
  );
  t.mock.timers.tick(250);
  await Promise.resolve();
  assert.deepEqual(results.at(-1), { status: 'error', users: [] });
});
