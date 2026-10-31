import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data, redirect } from 'react-router';
import ts from 'typescript';

import type { SafePost } from '~/common/types/data.types';
import * as localization from '~/common/utils/post-localization';
import { toPostDetailPage } from '~/lib/posts/post-detail';
import * as participationPolicy from '~/lib/posts/post-participations';

import { createStreamedList } from '../../lib/create-streamed-list';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '../../services/posts/home-posts.dto';

const source = {
  id: 'post-1',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  accessMode: 'FREE',
  lang: 'KO',
  title: '원문 제목',
  previewText: '원문 요약',
  publishedAt: '2026-10-01T00:00:00Z',
  deletedAt: null,
  i18n: { title: { en: 'English title' }, previewText: { en: 'English summary' } },
  document: {
    structure: {
      version: 1,
      blocks: [
        { id: 'body', type: 'paragraph', content: [{ type: 'text', text: '원문 본문' }] },
      ],
    },
    i18nByBlockId: { body: { content: { en: 'English body' } } },
  },
} as unknown as SafePost;

function fixture({
  post = source,
  language = 'en',
  paywallsByKey = {},
  lockedPaywallsByKey = {},
  requestHeaders = { Cookie: 'language=ja', 'Accept-Language': 'ja' },
  loadParticipations = async () => ({ items: [] }),
}: {
  post?: SafePost;
  language?: string;
  paywallsByKey?: Record<string, unknown>;
  lockedPaywallsByKey?: Record<string, unknown>;
  requestHeaders?: HeadersInit;
  loadParticipations?: () => Promise<unknown>;
} = {}) {
  const calls: string[] = [];
  const participationRequests: unknown[] = [];
  const reports: string[] = [];
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./post.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const mocks: Record<string, unknown> = {
    'react-router': { data, redirect },
    '~/.server/lib/create-streamed-list': {
      createStreamedList,
    },
    '~/.server/lib/request-context': { getRequestContext: (context: unknown) => context },
    '~/.server/services/comments/post-comments-page.service': {
      requirePublishedCommentPost: async () => {
        calls.push('permission');
      },
      loadPostCommentsPage: async () => {
        calls.push('comments');
        return { items: [] };
      },
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_info: unknown, handler: unknown) => handler,
      reportControllerError: (_error: unknown, info: { operation: string }) => {
        reports.push(info.operation);
      },
    },
    '~/.server/services/posts/home-posts.dto': {
      PRIVATE_LIST_HEADERS,
      serializeListValue,
    },
    '~/.server/services/posts/home-posts.service': {
      getHomePostsScope: async () => ({ viewerId: null, language }),
      loadHomePostsPage: async (args: unknown) => {
        calls.push('participations');
        participationRequests.push(args);
        return loadParticipations();
      },
    },
    '~/.server/services/posts/post-details.service': {
      findPostDetails: async () => {
        calls.push('post');
        return { post, paywallsByKey, lockedPaywallsByKey };
      },
    },
    '~/common/utils/post-localization': localization,
    '~/lib/posts/post-detail': { toPostDetailPage },
    '~/lib/posts/post-participations': participationPolicy,
  };
  const module = {
    exports: {} as {
      postLoader: (args: unknown) => Promise<{
        data: {
          contentLanguage: string | null;
          scope: { language: string };
          comments: Promise<unknown>;
          participations?: Promise<unknown>;
        };
        init?: ResponseInit;
      }>;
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
    participationRequests,
    reports,
    load: (lang?: string, search = '') =>
      module.exports.postLoader({
        request: new Request(
          `https://www.boutlet.io/posts/post-1${lang ? `/${lang}` : ''}${search}`,
          {
            headers: requestHeaders,
          },
        ),
        context: {},
        params: { postId: source.id, ...(lang && { lang }) },
      }),
  };
}

async function rejection(
  fixtureValue: ReturnType<typeof fixture>,
  lang: string,
  status: number,
  location?: string,
  search = '',
) {
  await assert.rejects(fixtureValue.load(lang, search), (error: unknown) => {
    assert.ok(error instanceof Response);
    assert.equal(error.status, status);
    assert.equal(error.headers.get('Location'), location ?? null);
    if (status === 302)
      assert.equal(error.headers.get('Cache-Control'), 'private, no-store');
    return true;
  });
  assert.deepEqual(fixtureValue.calls, ['permission', 'post']);
}

test('an explicit content language wins over the viewer preference without changing the UI scope', async () => {
  for (const [language, route, expected] of [
    ['ko', 'en', 'en'],
    ['ja', 'en', 'en'],
  ]) {
    const current = fixture({ language });
    const result = await current.load(route);
    assert.equal(result.data.contentLanguage, expected);
    assert.equal(result.data.scope.language, language);
    assert.deepEqual(current.calls, ['permission', 'post', 'comments']);
    assert.equal(
      new Headers(result.init?.headers).get('Vary'),
      'Cookie, Accept-Language',
    );
    assert.equal(
      new Headers(result.init?.headers).get('Cache-Control'),
      'private, no-store',
    );
  }
});
test('partial or missing translations redirect to the source before any comments stream starts', async () => {
  await rejection(fixture(), 'ja', 302, '/posts/post-1');
  await rejection(
    fixture({
      post: {
        ...source,
        document: { ...source.document, i18nByBlockId: {} },
      } as SafePost,
    }),
    'en',
    302,
    '/posts/post-1',
  );
});
test('valid locale aliases redirect permanently, while unsupported locales return 404', async () => {
  await rejection(fixture(), 'EN-us', 308, '/posts/post-1/en');
  for (const lang of ['xx', 'es', 'en_US']) await rejection(fixture(), lang, 404);
});
test('base requests always return the original while preserving the global UI scope', async () => {
  for (const language of ['en', 'ja', 'ko']) {
    const result = await fixture({ language }).load();
    assert.equal(result.data.contentLanguage, 'ko');
    assert.equal(result.data.scope.language, language);
  }
  // A crawler with no saved preference or Accept-Language must see the source.
  assert.equal(
    (await fixture({ language: 'en', requestHeaders: {} }).load()).data.contentLanguage,
    'ko',
  );
  const spanish = {
    ...source,
    lang: 'ES',
    i18n: null,
    document: null,
  } as unknown as SafePost;
  assert.equal((await fixture({ post: spanish }).load()).data.contentLanguage, 'es');
  await rejection(fixture({ post: spanish }), 'es', 302, '/posts/post-1');
});

test('source-language aliases normalize temporarily without losing query state or starting secondary streams', async () => {
  const search = '?from=feed&highlight=comment%2F1';
  for (const lang of ['ko', 'KO', 'ko-KR', 'KO-kr']) {
    const current = fixture({
      post: { ...source, boutContext: { role: 'BOUT' } } as SafePost,
    });
    await rejection(current, lang, 302, `/posts/post-1${search}`, search);
    assert.deepEqual(current.participationRequests, []);
  }
  await rejection(fixture(), 'EN-us', 308, `/posts/post-1/en${search}`, search);
  await rejection(fixture(), 'ja', 302, `/posts/post-1${search}`, search);
});

test('unknown original language falls back to base without assigning a false English locale', async () => {
  const post = {
    ...source,
    lang: 'UNKNOWN',
    i18n: null,
    document: null,
  } as unknown as SafePost;
  assert.equal((await fixture({ post }).load()).data.contentLanguage, null);
  await rejection(fixture({ post }), 'en', 302, '/posts/post-1');
});
test('buyer-visible paid fields do not add languages or block otherwise complete public translations', async () => {
  const paidPost = {
    ...source,
    accessMode: 'BLOCK_PAYWALL',
    document: {
      ...source.document,
      structure: {
        version: 1,
        blocks: [
          ...(source.document.structure as unknown as { blocks: unknown[] }).blocks,
          { id: 'gate', type: 'paywall', key: 'paid' },
        ],
      },
    },
  } as unknown as SafePost;
  const privatePaid = {
    scope: 'BLOCK',
    freeUnlockEnabled: false,
    structure: {
      version: 1,
      blocks: [
        {
          id: 'private',
          type: 'paragraph',
          content: [{ type: 'text', text: '미번역 유료 본문' }],
        },
      ],
    },
  };
  const result = await fixture({
    post: paidPost,
    paywallsByKey: { paid: privatePaid },
  }).load('en');
  assert.equal(result.data.contentLanguage, 'en');
});

test('one unlocked POST gate cannot make the main premium document public while another remains locked', async () => {
  const post = {
    ...source,
    accessMode: 'PREMIUM',
    document: { ...source.document, i18nByBlockId: {} },
  } as unknown as SafePost;
  const result = await fixture({
    post,
    paywallsByKey: {
      open: {
        scope: 'POST',
        freeUnlockEnabled: true,
        freeUnlockAt: '2026-01-01T00:00:00Z',
      },
    },
    lockedPaywallsByKey: { closed: { scope: 'POST', freeUnlockEnabled: false } },
  }).load('en');
  assert.equal(result.data.contentLanguage, 'en');
});

test('a neutral image post retains the UI preference and redirects former language URLs before comments', async () => {
  const media = {
    ...source,
    lang: 'EN',
    title: null,
    previewText: null,
    i18n: null,
    document: {
      structure: {
        version: 1,
        blocks: [{ id: 'photo', type: 'image', fileId: 'photo' }],
      },
      i18nByBlockId: null,
    },
  } as unknown as SafePost;
  const neutral = fixture({ post: media, language: 'ko' });
  const result = await neutral.load();
  assert.equal(result.data.contentLanguage, null);
  assert.equal(result.data.scope.language, 'ko');
  await rejection(fixture({ post: media, language: 'ko' }), 'en', 302, '/posts/post-1');
  await rejection(fixture({ post: media, language: 'ko' }), 'xx', 404);
});

test('Bout and Mission start three-item participation streams using the same source and viewer language', async () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    const post = {
      ...source,
      boutContext: { role, connectedSignalCount: 0 },
    } as unknown as SafePost;
    const current = fixture({ post, language: 'ja' });
    const result = await current.load('en');
    assert.deepEqual(await result.data.participations, { items: [] });
    assert.equal(result.data.contentLanguage, 'en');
    assert.equal(current.participationRequests.length, 1);
    const request = current.participationRequests[0] as {
      scope: unknown;
      filters: unknown;
      signal: AbortSignal;
    };
    assert.deepEqual(request.scope, { viewerId: null, language: 'ja' });
    assert.deepEqual(
      request.filters,
      participationPolicy.postParticipationsFilter(source.id),
    );
    assert.ok(request.signal instanceof AbortSignal);
    assert.deepEqual(current.calls, ['permission', 'post', 'comments', 'participations']);
  }
});

test('ordinary posts and Signals do not request a participation stream', async () => {
  for (const boutContext of [null, { role: 'SIGNAL' }]) {
    const current = fixture({ post: { ...source, boutContext } as SafePost });
    const result = await current.load();
    assert.equal(result.data.participations, undefined);
    assert.deepEqual(current.participationRequests, []);
  }
});

test('locale redirects on a Bout never start secondary participation requests', async () => {
  const current = fixture({
    post: { ...source, boutContext: { role: 'BOUT' } } as SafePost,
  });
  await rejection(current, 'ja', 302, '/posts/post-1');
  assert.deepEqual(current.participationRequests, []);
});

test('slow or failed participation queries never prevent the post and comments from rendering', async () => {
  let reject: (error: Error) => void;
  const pending = new Promise<never>((_resolve, fail) => {
    reject = fail;
  });
  const current = fixture({
    post: { ...source, boutContext: { role: 'MISSION' } } as SafePost,
    loadParticipations: () => pending,
  });
  const result = await current.load();
  assert.deepEqual(await result.data.comments, { items: [] });
  assert.equal(current.calls.at(-1), 'participations');
  reject!(new Error('participation source unavailable'));
  await assert.rejects(result.data.participations!, /participation source unavailable/);
  await Promise.resolve();
  assert.deepEqual(current.reports, ['postLoader.participations']);
});
