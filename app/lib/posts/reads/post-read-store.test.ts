import assert from 'node:assert/strict';
import { it } from 'node:test';

import { PostReadStore } from './post-read-store';
import { PostReadRequestError } from './post-reads.api';

const input = { postId: 'post', source: 'DETAIL' as const, visibleMs: 2000 };
const result = { postId: 'post', status: 'counted' as const, readCount: 1 };
it('coalesces qualified reads across surfaces and deduplicates only within each account', async () => {
  let calls = 0;
  const store = new PostReadStore(async () => {
    calls++;
    return result;
  });
  await Promise.all([
    store.record('viewer', input, () => true),
    store.record('viewer', { ...input, source: 'COMMENTS_EXPAND' }, () => true),
  ]);
  await store.record('viewer', input, () => true);
  assert.equal(calls, 1);
  await store.record('other', input, () => true);
  assert.equal(calls, 2);
  store.dispose();
});
it('retries transient failures without optimistically marking a read as counted', async () => {
  let calls = 0;
  const store = new PostReadStore(
    async () => {
      if (++calls < 3) throw new PostReadRequestError(503);
      return result;
    },
    async () => {},
  );
  await store.record('viewer', input, () => true);
  assert.equal(calls, 3);
  await store.record('viewer', input, () => true);
  assert.equal(calls, 3);
  store.dispose();
});
it('does not retry stale authentication or continue delivery after a session changes', async () => {
  let calls = 0;
  const stale = new PostReadStore(
    async () => {
      calls++;
      throw new PostReadRequestError(409);
    },
    async () => {},
  );
  await stale.record('viewer', input, () => true);
  assert.equal(calls, 1);
  stale.dispose();
  let current = true;
  const switched = new PostReadStore(
    async () => {
      calls++;
      throw new Error('temporary');
    },
    async () => {
      current = false;
    },
  );
  await switched.record('viewer', input, () => current);
  assert.equal(calls, 2);
  await switched.record('viewer', input, () => current);
  assert.equal(calls, 2);
  switched.dispose();
});
it('aborts in-flight requests on logout and ignores late acknowledgements', async () => {
  let resolve!: (value: typeof result) => void;
  let signal!: AbortSignal;
  const store = new PostReadStore(async (_viewer, _input, requestSignal) => {
    signal = requestSignal;
    return new Promise((r) => {
      resolve = r;
    });
  });
  const pending = store.record('viewer', input, () => true);
  store.dispose();
  assert.equal(signal.aborted, true);
  resolve(result);
  await pending;
  await store.record('other', input, () => true);
});
