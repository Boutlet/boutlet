import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import ts from 'typescript';

import {
  createStreamedList,
  LIST_QUERY_TIMEOUT_MS,
} from '~/.server/lib/create-streamed-list';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '~/.server/services/posts/home-posts.dto';
import {
  HOME_POSTS_SCOPE_HEADER,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

type FixtureOptions = {
  viewerId?: string | null;
  language?: string;
  load?: (args: { postId: string; userId?: string; signal: AbortSignal }) => unknown;
  timeoutMs?: number;
};

function fixture({
  viewerId = 'reader',
  language = 'ja',
  load,
  timeoutMs,
}: FixtureOptions = {}) {
  const calls: Array<{ kind: string; args: any }> = [];
  const reports: unknown[] = [];
  const context = {
    getUser: async () => (viewerId ? { id: viewerId } : null),
    getLanguage: () => language,
  };
  const result = {
    items: [{ id: 'signal', publishedAt: new Date('2026-10-19T01:00:00Z') }],
    cursor: null,
    totalCount: 9,
    filesById: { image: { id: 'image', size: 500n } },
    linkPreviewsById: { preview: { id: 'preview', title: 'Evidence' } },
    codeHtmlsByPostId: { signal: '<code>example</code>' },
    paywallsByPostId: {},
    lockedPaywallsByPostId: {},
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./post-participations.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const mocks: Record<string, unknown> = {
    '~/.server/lib/create-streamed-list': {
      LIST_QUERY_TIMEOUT_MS,
      createStreamedList: (args: Parameters<typeof createStreamedList>[0]) => {
        calls.push({ kind: 'stream', args });
        return createStreamedList({
          ...args,
          ...(timeoutMs !== undefined && { timeoutMs }),
        });
      },
    },
    '~/.server/lib/request-context': {
      getRequestContext: (value: unknown) => {
        assert.equal(value, context);
        return value;
      },
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_info: unknown, loader: unknown) => loader,
      reportControllerError: (error: unknown) => reports.push(error),
    },
    '~/.server/services/posts/home-posts.dto': {
      PRIVATE_LIST_HEADERS,
      serializeListValue,
    },
    '~/.server/services/posts/home-posts.service': {
      getHomePostsScope: async (value: typeof context) => {
        calls.push({ kind: 'scope', args: value });
        return {
          viewerId: (await value.getUser())?.id ?? null,
          language: value.getLanguage(),
        };
      },
    },
    '~/.server/services/posts/recommended-participations.service': {
      searchRecommendedPostParticipations: async (args: any) => {
        calls.push({ kind: 'list', args });
        return load ? load(args) : result;
      },
    },
    '~/lib/posts/home-posts.types': { HOME_POSTS_SCOPE_HEADER, isSameHomePostsScope },
  };
  const module = {
    exports: {} as {
      postParticipationsLoader: (args: unknown) => Promise<Response>;
    },
  };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    calls,
    reports,
    result,
    context,
    load: ({
      query = 'postId=source',
      signal = new AbortController().signal,
      requestedScope,
    }: {
      query?: string;
      signal?: AbortSignal;
      requestedScope?: string;
    } = {}) =>
      module.exports.postParticipationsLoader({
        request: new Request(
          `https://test.invalid/resources/post-participations?${query}`,
          {
            signal,
            headers: {
              ...(requestedScope !== undefined && {
                [HOME_POSTS_SCOPE_HEADER]: requestedScope,
              }),
            },
          },
        ),
        params: {},
        context,
      }),
  };
}

function assertPrivate(response: Response) {
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(response.headers.get('Vary'), 'Cookie, Accept-Language');
}

test('authenticated request uses viewer scope and returns serialized flattened resources', async () => {
  const current = fixture();
  const before = Date.now();
  const response = await current.load({
    requestedScope: JSON.stringify({ viewerId: 'reader', language: 'ja' }),
  });
  assert.equal(response.status, 200);
  assertPrivate(response);
  const page = await response.json();
  assert.deepEqual(page.items, [
    { id: 'signal', publishedAt: '2026-10-19T01:00:00.000Z' },
  ]);
  assert.equal(page.cursor, null);
  assert.equal(page.totalCount, 9);
  assert.deepEqual(page.filesById, { image: { id: 'image', size: '500' } });
  assert.deepEqual(page.linkPreviewsById, current.result.linkPreviewsById);
  assert.deepEqual(page.codeHtmlsByPostId, current.result.codeHtmlsByPostId);
  assert.deepEqual(page.paywallsByPostId, {});
  assert.deepEqual(page.lockedPaywallsByPostId, {});
  assert.equal(page.resources, undefined);
  assert.deepEqual(page.meta.scope, { viewerId: 'reader', language: 'ja' });
  assert.ok(page.meta.fetchedAt >= before && page.meta.fetchedAt <= Date.now());
  const stream = current.calls.find((call) => call.kind === 'stream')!;
  assert.equal(stream.args.timeoutMs, 8_000);
  const list = current.calls.find((call) => call.kind === 'list')!;
  assert.equal(list.args.postId, 'source');
  assert.equal(list.args.userId, 'reader');
  assert.ok(list.args.signal instanceof AbortSignal);
});

test('anonymous request keeps its language and has no authenticated viewer', async () => {
  const current = fixture({ viewerId: null, language: 'ko' });
  const response = await current.load();
  const page = await response.json();
  assert.deepEqual(page.meta.scope, { viewerId: null, language: 'ko' });
  assert.equal(
    current.calls.find((call) => call.kind === 'list')!.args.userId,
    undefined,
  );
  assertPrivate(response);
});

test('missing, blank, long, repeated and unsupported query parameters never load a list', async () => {
  for (const query of [
    '',
    'postId=',
    'postId=%20%20',
    `postId=${'a'.repeat(33)}`,
    `postId=${'%20'.repeat(33)}source`,
    'postId=source&postId=other',
    'postId=source&cursor=anything',
    'postId=source&sort=latest',
    'postId=source&unknown=',
  ]) {
    const current = fixture();
    const response = await current.load({ query });
    assert.equal(response.status, 400, query);
    assertPrivate(response);
    assert.deepEqual(current.calls, [], query);
  }
});

test('malformed scope headers are rejected without querying participation data', async () => {
  for (const requestedScope of [
    '{',
    '',
    'null',
    '[]',
    '"reader"',
    '{}',
    '{"viewerId":17,"language":"ja"}',
    '{"viewerId":"reader","language":""}',
  ]) {
    const current = fixture();
    const response = await current.load({ requestedScope });
    assert.equal(response.status, 400, requestedScope);
    assertPrivate(response);
    assert.deepEqual(
      current.calls.map((call) => call.kind),
      ['scope'],
    );
  }
});

test('a changed viewer or language returns the cache scope conflict without loading', async () => {
  for (const scope of [
    { viewerId: null, language: 'ja' },
    { viewerId: 'other', language: 'ja' },
    { viewerId: 'reader', language: 'en' },
  ]) {
    const current = fixture();
    const response = await current.load({ requestedScope: JSON.stringify(scope) });
    assert.equal(response.status, 409);
    assertPrivate(response);
    assert.deepEqual(await response.json(), { code: 'LIST_SCOPE_CHANGED' });
    assert.deepEqual(
      current.calls.map((call) => call.kind),
      ['scope'],
    );
  }
});

test('inaccessible or missing source returns a generic private JSON status', async () => {
  for (const error of [
    Object.assign(new Error('Private source'), { status: 403 }),
    Object.assign(new Error('Missing source'), { status: 404 }),
    new Response('Missing source', { status: 404 }),
  ]) {
    const current = fixture({
      load: () => {
        throw error;
      },
    });
    const response = await current.load();
    assert.equal(response.status, error.status);
    assertPrivate(response);
    assert.deepEqual(await response.json(), {
      code: 'POST_PARTICIPATIONS_UNAVAILABLE',
    });
  }
});

test('aborted requests never load and in-flight cancellation reaches the service signal', async () => {
  const alreadyAborted = new AbortController();
  alreadyAborted.abort();
  const untouched = fixture();
  await assert.rejects(untouched.load({ signal: alreadyAborted.signal }), {
    name: 'AbortError',
  });
  assert.deepEqual(untouched.calls, []);

  const controller = new AbortController();
  let started: () => void;
  const running = new Promise<void>((resolve) => (started = resolve));
  const current = fixture({
    load: () => {
      started();
      return new Promise(() => undefined);
    },
  });
  const pending = current.load({ signal: controller.signal });
  await running;
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(
    current.calls.find((call) => call.kind === 'list')!.args.signal.aborted,
    true,
  );
  assert.deepEqual(current.reports, []);
});

test('query deadlines are private 504 JSON and abort the pending service signal', async () => {
  const current = fixture({
    timeoutMs: 5,
    load: () => new Promise(() => undefined),
  });
  const response = await current.load();
  assert.equal(response.status, 504);
  assertPrivate(response);
  assert.deepEqual(await response.json(), { code: 'LIST_QUERY_TIMEOUT' });
  assert.equal(
    current.calls.find((call) => call.kind === 'list')!.args.signal.aborted,
    true,
  );
  assert.equal(current.reports.length, 1);
});

test('unexpected service failures retain their error identity and are reported', async () => {
  const expected = new Error('Database unavailable');
  const current = fixture({
    load: () => {
      throw expected;
    },
  });
  await assert.rejects(current.load(), (error: unknown) => error === expected);
  assert.deepEqual(current.reports, [expected]);
});
