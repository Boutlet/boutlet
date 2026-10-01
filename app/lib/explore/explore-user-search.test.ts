import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { UserSearchItem } from '~/common/types/data.types';
import { usersList } from '~/lib/api/users/users-list.api';

import {
  canSearchExploreUsers,
  ExploreUserSearchError,
  normalizeExploreUserKeyword,
  searchExploreUsers,
} from './explore-user-search';

function user(index: number): UserSearchItem {
  return {
    id: `user-${index}`,
    displayName: `사용자 ${index}`,
    handle: `user${index}`,
    currentAvatar: {
      id: `avatar-${index}`,
      renderCache: {
        version: 1,
        derivatives: { xs: { url: `https://cdn.boutlet.test/avatar-${index}.webp` } },
      },
    },
  };
}

it('normalizes handles and display names to the Server keyword length limit', () => {
  assert.equal(normalizeExploreUserKeyword('  @@Alice  '), 'Alice');
  assert.equal(normalizeExploreUserKeyword(' @  홍 길동  '), '홍 길동');
  assert.equal(normalizeExploreUserKeyword('  @  '), '');
  assert.equal(normalizeExploreUserKeyword('  '), '');
  assert.equal(normalizeExploreUserKeyword(`@${'가'.repeat(120)}`), '가'.repeat(100));
  assert.equal(
    normalizeExploreUserKeyword(`${'a'.repeat(99)}🌎tail`),
    `${'a'.repeat(99)}🌎`,
  );
});

it('does not send a request below the minimum input threshold', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  for (const keyword of [
    '',
    '  ',
    '@',
    ' @@  ',
    'a',
    '@a',
    ' a ',
    'a!',
    'a ㄱ',
    'ㄱ',
    'ㄱㄴ',
    'ㅏㅓ',
    'ㄱㅏ',
    '\u1100\u1102',
  ]) {
    assert.deepEqual(await searchExploreUsers(keyword), []);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

it('requests at most eight matches by keyword and preserves avatar data', async (t) => {
  const controller = new AbortController();
  const expected = user(1);
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (..._args: Parameters<typeof globalThis.fetch>) =>
      Response.json({ cursor: null, items: [expected] }),
  );

  assert.deepEqual(await searchExploreUsers('  @홍 % & 길동  ', controller.signal), [
    expected,
  ]);
  const [url, options] = fetch.mock.calls[0].arguments;
  const parsed = new URL(String(url), 'https://boutlet.test');
  assert.equal(parsed.pathname, '/api/users');
  // Server's custom query parser decodes once more after qs.parse.
  assert.equal(decodeURIComponent(parsed.searchParams.get('keyword')!), '홍 % & 길동');
  assert.equal(parsed.searchParams.get('limit'), '8');
  assert.equal(parsed.searchParams.has('handle'), false);
  assert.equal(parsed.searchParams.has('signal'), false);
  assert.equal(options?.credentials, 'include');
  assert.equal(options?.method, 'GET');
  assert.equal(options?.signal, controller.signal);
});

it('omits users without a profile handle and bounds oversized responses', async (t) => {
  const items = Array.from({ length: 12 }, (_, index) => user(index));
  items[0].handle = '';
  items[1].handle = '   ';
  items[2].currentAvatar = null;
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ items, cursor: 'next' }),
  );

  assert.deepEqual(await searchExploreUsers('user'), items.slice(2, 10));
});

it('rejects malformed responses instead of reporting that there are no matching users', async (t) => {
  let payload: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(payload));
  for (payload of [
    null,
    {},
    { items: null },
    { items: [null] },
    { items: [{ ...user(1), handle: null }] },
  ]) {
    await assert.rejects(searchExploreUsers('user'), ExploreUserSearchError);
  }
});

it('propagates HTTP and network errors without retries', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: 'temporarily unavailable' } }, { status: 503 }),
  );
  await assert.rejects(searchExploreUsers('user'), {
    name: 'ExploreUserSearchError',
    message: 'temporarily unavailable',
    status: 503,
  });
  assert.equal(fetch.mock.callCount(), 1);

  const networkError = new TypeError('Network unavailable');
  fetch.mock.mockImplementation(async () => {
    throw networkError;
  });
  await assert.rejects(searchExploreUsers('user'), (error) => error === networkError);
  assert.equal(fetch.mock.callCount(), 2);
});

it('cancels before fetch, during fetch, and before accepting a late response', async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    (_url: unknown, options?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), {
          once: true,
        });
      }),
  );
  await assert.rejects(searchExploreUsers('user', AbortSignal.abort()), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.callCount(), 0);

  const pending = searchExploreUsers('user', controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });

  const late = new AbortController();
  fetch.mock.mockImplementation(async () => {
    late.abort();
    return Response.json({ cursor: null, items: [user(1)] });
  });
  await assert.rejects(searchExploreUsers('user', late.signal), { name: 'AbortError' });
});

it('keeps the existing usersList result contract for callers that omit a signal', async (t) => {
  const page = { cursor: null, items: [user(1)] };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(page));
  const response = await usersList({ keyword: 'user', limit: 10 });
  assert.equal(response.ok, true);
  assert.deepEqual(response.data, page);

  fetch.mock.mockImplementation(async () =>
    Response.json({ error: { message: 'failed' } }, { status: 500 }),
  );
  const failure = await usersList({ keyword: 'user' });
  assert.equal(failure.ok, false);
  assert.equal(failure.status, 500);
});

it('requires two non-Hangul letters or a single composed Hangul syllable', () => {
  for (const keyword of [
    'ab',
    '@Ji',
    '홍',
    '@가',
    '가ㄱ',
    'a가',
    '한 글',
    '12',
    'a1',
    'éa',
    '\u1100\u1161',
  ]) {
    assert.equal(canSearchExploreUsers(keyword), true, keyword);
  }
  for (const keyword of [
    'a',
    '@a',
    'a!',
    'a ㄱ',
    'ㄱㄴ',
    'ㅏㅓ',
    'ㄱㅏ',
    '\u1100\u1102',
    'é',
    'e\u0301',
    '🌎🌍',
  ]) {
    assert.equal(canSearchExploreUsers(keyword), false, keyword);
  }
});

it('searches a single complete Korean syllable and two-letter handles', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ items: [], cursor: null }),
  );
  for (const keyword of ['가', '@ji', '\u1100\u1161']) await searchExploreUsers(keyword);
  assert.equal(fetch.mock.callCount(), 3);
  assert.equal(normalizeExploreUserKeyword('\u1100\u1161'), '가');
});

it('accepts the minimal public search response without kind or bio and preserves avatar metadata', async (t) => {
  const expected: UserSearchItem = {
    id: 'user',
    displayName: '홍길동',
    handle: 'hong',
    currentAvatar: {
      id: 'avatar',
      nsfwStatus: 'ALLOWED',
      renderCache: {
        version: 1,
        derivatives: { xs: { url: 'https://cdn.test/avatar.webp' } },
      },
    },
  };
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ cursor: null, items: [expected] }),
  );
  assert.deepEqual(await searchExploreUsers('홍'), [expected]);
});

it('sends only keyword and limit even if a legacy caller supplies paging or sorting arguments', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ cursor: null, items: [] }),
  );
  await usersList({
    keyword: 'alice',
    limit: 8,
    cursor: 'legacy',
    orderBy: 'desc',
    handle: 'other',
  } as any);
  const parsed = new URL(
    String(fetch.mock.calls[0].arguments[0]),
    'https://boutlet.test',
  );
  assert.deepEqual([...parsed.searchParams.keys()].sort(), ['keyword', 'limit']);
});

it('surfaces search rate limits without automatic retries', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { message: 'Too many user searches. Please try again later.' } },
      { status: 429, headers: { 'Retry-After': '60' } },
    ),
  );
  await assert.rejects(searchExploreUsers('alice'), {
    name: 'ExploreUserSearchError',
    status: 429,
    message: 'Too many user searches. Please try again later.',
  });
  assert.equal(fetch.mock.callCount(), 1);
});
