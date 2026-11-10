import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';

import { buildAccessibleConnectedPostWhere } from './build-connected-post-where';
import { buildPostQuoteContexts } from './build-post-quote-context';
import { buildQuotePostPolicy } from './build-quote-post-policy';

const now = new Date('2026-10-14T00:00:00Z');
const options = { now, userId: 'viewer', accessibleChannelIds: ['channel'] };
const source = (id: string, originalPostId: string | null = null) => ({
  id,
  originalPostId,
  visibility: 'PUBLIC',
  accessMode: 'FREE',
  deletedAt: null,
  document: {},
});
const preview = (id: string, role?: 'BOUT' | 'MISSION' | 'SIGNAL') => ({
  id,
  title: `Title ${id}`,
  previewText: 'Preview',
  lang: 'KO',
  publishedAt: now,
  author: { displayName: 'Writer', handle: 'writer', currentAvatar: null },
  thumbnailFile: null,
  boutRoot: role === 'BOUT' ? { publicationOrigin: 'PLATFORM_PREPARED' } : null,
  mission: role === 'MISSION' ? { publicationOrigin: 'USER_CREATED' } : null,
  signal: role === 'SIGNAL' ? { id: 'signal' } : null,
});
function fixture(
  visible: ReturnType<typeof preview>[],
  publicPosts: Array<{ id: string; type: string }> = [],
) {
  const calls: any[] = [];
  const reader = {
    post: {
      findMany: async (args: any) => {
        if (args.select.type) {
          calls.push({ kind: 'public', args });
          return publicPosts;
        }
        calls.push({ kind: 'preview', args });
        return visible;
      },
      groupBy: async (args: any) => {
        calls.push({ kind: 'count', args });
        return [{ originalPostId: 'post', _count: { _all: 2 } }];
      },
    },
    mission: {
      groupBy: async () => {
        throw new Error('Unexpected legacy mission query');
      },
    },
    signal: {
      groupBy: async () => {
        throw new Error('Unexpected legacy signal query');
      },
    },
  } as unknown as Parameters<typeof buildPostQuoteContexts>[0];
  return { reader, calls };
}

test('ordinary quote returns the shared shallow preview and direct count without inventing a role', async () => {
  const f = fixture([preview('post'), preview('original')]);
  const contexts = new Map<string, PostBoutContext>();
  const result = await buildPostQuoteContexts(
    f.reader,
    [source('post', 'original')],
    contexts,
    options,
  );
  assert.equal(contexts.size, 0);
  assert.deepEqual(result.get('post'), {
    quote: {
      kind: 'POST',
      authorPresentation: 'PROFILE',
      id: 'original',
      title: 'Title original',
      previewText: 'Preview',
      lang: 'KO',
      publishedAt: now.toISOString(),
      author: { displayName: 'Writer', handle: 'writer', avatarUrl: null },
      thumbnail: null,
    },
    connectedPostCount: 2,
  });
  assert.deepEqual(
    f.calls[0].args.where.AND[0],
    buildAccessibleConnectedPostWhere(buildQuotePostPolicy(options)),
  );
  assert.deepEqual(f.calls[0].args.where.AND[1], { id: { in: ['post', 'original'] } });
  assert.equal(f.calls.length, 5);
});

test('quoted role is independent of ordinary author and does not recursively expose its parent', async () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
    const f = fixture([preview('post'), preview('original', role)]);
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post', 'original')],
      new Map(),
      options,
    );
    assert.equal(result.get('post')?.quote?.kind, role);
    assert.equal(
      result.get('post')?.quote?.authorPresentation,
      role === 'BOUT' ? 'NONE' : 'PROFILE',
    );
    assert.equal('quote' in result.get('post')!.quote!, false);
  }
});

test('unreadable targets retain only an unavailable card; self quotes are suppressed', async () => {
  for (const original of ['hidden', 'post']) {
    const f = fixture([preview('post')]);
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post', original)],
      new Map(),
      options,
    );
    if (original === 'post') assert.equal(result.get('post')?.quote, null);
    else
      assert.deepEqual(result.get('post')?.quote, {
        id: 'hidden',
        kind: 'POST',
        accessStatus: 'UNAVAILABLE',
        authorPresentation: 'NONE',
        title: null,
        previewText: null,
        lang: '',
        publishedAt: null,
        author: null,
        thumbnail: null,
      });
  }
  const f = fixture([]);
  assert.equal(
    (
      await buildPostQuoteContexts(
        f.reader,
        [source('post', 'original')],
        new Map(),
        options,
      )
    ).size,
    0,
  );
});

test('Signal uses its existing quote while its incoming count is independently queried', async () => {
  const f = fixture([preview('post', 'SIGNAL')]);
  const context = { role: 'SIGNAL', quote: null } as PostBoutContext;
  const result = await buildPostQuoteContexts(
    f.reader,
    [source('post')],
    new Map([['post', context]]),
    options,
  );
  assert.deepEqual(result.get('post'), { quote: null, connectedPostCount: 2 });
  assert.equal(f.calls.length, 4);
});

test('Bout and Mission keep existing quote and count without additional count queries', async () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    const f = fixture([preview('post', role)]);
    const context = { role, quote: null, connectedPostCount: 7 } as PostBoutContext;
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post')],
      new Map([['post', context]]),
      options,
    );
    assert.deepEqual(result.get('post'), { quote: null, connectedPostCount: 7 });
    assert.equal(f.calls.length, 1);
  }
});

test('batch size is bounded and masked/private source metadata is revalidated with viewer ACL', async () => {
  const posts = Array.from({ length: 40 }, (_, i) => source(`post-${i}`, 'original'));
  const f = fixture([...posts.map((post) => preview(post.id)), preview('original')]);
  const result = await buildPostQuoteContexts(f.reader, posts, new Map(), options);
  assert.equal(result.size, 40);
  assert.equal(f.calls.length, 5);
  for (const overrides of [
    { visibility: 'PRIVATE' },
    { accessMode: 'PREMIUM' },
    { deletedAt: now },
    { document: null },
  ]) {
    const gated = fixture([]);
    const result = await buildPostQuoteContexts(
      gated.reader,
      [{ ...source('post'), ...overrides }],
      new Map(),
      options,
    );
    assert.equal(result.size, 0);
    assert.equal(gated.calls.length, overrides.deletedAt ? 0 : 1);
  }
  const locked = fixture([]);
  await buildPostQuoteContexts(locked.reader, [source('post')], new Map(), {
    ...options,
    lockedPaywallPostIds: new Set(['post']),
  });
  assert.equal(locked.calls.length, 1);
});

test('premium quote uses only the authored public teaser, not gated body text or its thumbnail', async () => {
  const original = {
    ...preview('original'),
    accessMode: 'PREMIUM',
    previewText: 'PAID_BODY_SECRET',
    i18n: {
      title: { ko: 'Title original', en: 'Translated paid title' },
      previewText: { ko: 'PAID_BODY_SECRET', en: 'PAID_TRANSLATION_SECRET' },
      contentText: { en: 'PAID_TRANSLATED_CONTENT_SECRET' },
    },
    contentText: 'PAID_CONTENT_SECRET',
    document: { structure: 'PAID_DOCUMENT_SECRET' },
    thumbnailFile: { key: 'PAID_THUMBNAIL_SECRET' },
    paywalls: [{ description: 'Public teaser', thumbnailFile: null }],
  };
  const f = fixture([preview('post'), original]);
  const result = await buildPostQuoteContexts(
    f.reader,
    [source('post', 'original')],
    new Map(),
    options,
  );
  const quote = result.get('post')!.quote!;
  assert.equal(quote.title, 'Title original');
  assert.equal(quote.previewText, 'Public teaser');
  assert.equal(quote.i18n?.title?.en, 'Translated paid title');
  assert.equal(quote.i18n?.previewText, undefined);
  assert.equal(quote.thumbnail, null);
  assert.doesNotMatch(JSON.stringify(result.get('post')), /PAID_.*SECRET/);
  const select = f.calls[0].args.select;
  assert.equal(select.accessMode, true);
  assert.equal(select.document, undefined);
  assert.equal(select.contentText, undefined);
  assert.equal(select.paywalls.select.description, true);
  assert.equal(select.paywalls.select.structure, undefined);
  assert.equal(select.paywalls.select.markdown, undefined);
  original.paywalls = [];
  assert.equal(
    (
      await buildPostQuoteContexts(
        f.reader,
        [source('post', 'original')],
        new Map(),
        options,
      )
    ).get('post')!.quote!.previewText,
    null,
  );
});

test('private channel and locked premium outer posts can display independently readable quote metadata', async () => {
  for (const overrides of [
    { visibility: 'PRIVATE' },
    { accessMode: 'PREMIUM', document: null },
  ]) {
    const f = fixture([preview('post'), preview('original')]);
    const result = await buildPostQuoteContexts(
      f.reader,
      [{ ...source('post', 'original'), ...overrides }],
      new Map(),
      { ...options, lockedPaywallPostIds: new Set(['post']) },
    );
    assert.equal(result.get('post')!.quote!.title, 'Title original');
    const branches = f.calls[0].args.where.AND[0].AND[0].AND[1].OR;
    assert.deepEqual(branches[1].OR[1].channel.members.some, {
      userId: 'viewer',
      status: 'ACTIVE',
    });
  }
});

test('after source access is revoked, historical quote metadata and stale role fallbacks are redacted', async () => {
  const posts = [source('post', 'original')];
  const accessible = fixture([preview('post'), preview('original')]);
  assert.equal(
    (await buildPostQuoteContexts(accessible.reader, posts, new Map(), options)).get(
      'post',
    )!.quote!.title,
    'Title original',
  );
  const revoked = fixture([preview('post')]);
  const staleContext = {
    role: 'SIGNAL',
    quote: {
      ...preview('original'),
      kind: 'POST',
      i18n: { title: { en: 'REVOKED_TRANSLATION_SECRET' } },
    },
  } as unknown as PostBoutContext;
  const redacted = (
    await buildPostQuoteContexts(
      revoked.reader,
      posts,
      new Map([['post', staleContext]]),
      options,
    )
  ).get('post')!.quote!;
  assert.equal(redacted.accessStatus, 'UNAVAILABLE');
  assert.equal(redacted.title, null);
  assert.equal(redacted.author, null);
  assert.equal(redacted.publishedAt, null);
  assert.equal(redacted.thumbnail, null);
  assert.equal(redacted.publicationOrigin, undefined);
  assert.equal(redacted.i18n, undefined);
  assert.doesNotMatch(JSON.stringify(redacted), /REVOKED_TRANSLATION_SECRET/);
  assert.doesNotMatch(JSON.stringify(redacted), /Title original|Writer|writer|Preview/);
});

test('SEO metadata is independently proven anonymously and selects only source identity/type', async () => {
  for (const type of ['ARTICLE', 'NOTE']) {
    const f = fixture([preview('post'), preview('original')], [{ id: 'original', type }]);
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post', 'original')],
      new Map(),
      options,
    );
    const seo = result.get('post')!.quote!.seo!;
    assert.equal(seo.publicIndexable, true);
    assert.equal(seo.type, type);
    assert.equal(new URL(seo.canonicalUrl).pathname, '/posts/original');
    const publicRead = f.calls.find((call) => call.kind === 'public').args;
    assert.deepEqual(publicRead.select, { id: true, type: true });
    assert.deepEqual(publicRead.where, {
      AND: [
        buildAccessibleConnectedPostWhere(buildQuotePostPolicy({ now })),
        { id: { in: ['original'] } },
      ],
    });
    const publicPolicy = publicRead.where.AND[0].AND[0];
    assert.deepEqual(publicPolicy.publishedAt, { not: null, lte: now });
    assert.deepEqual(publicPolicy.author, { isActive: true, deletedAt: null });
    assert.equal(publicPolicy.AND[1].OR.length, 1);
    assert.equal(publicPolicy.AND[1].OR[0].visibility, 'PUBLIC');
    const channel = publicPolicy.AND[1].OR[0].OR[1].channel;
    assert.equal(channel.status, 'ACTIVE');
    assert.equal(channel.linkOnly, false);
    assert.equal(channel.deletedAt, null);
    assert.deepEqual(channel.visibility, { in: ['PUBLIC', 'SYSTEM'] });
  }
});

test('known links may surface unlisted purchases without relaxing the quote or parent-role policy', () => {
  const normal = buildQuotePostPolicy(options);
  const knownLinks = buildQuotePostPolicy({ ...options, allowKnownLinks: true });
  const [publicPost, privatePost] = knownLinks.accessiblePostWhere.AND[1].OR!;
  assert.deepEqual(publicPost?.visibility, { in: ['PUBLIC', 'UNLISTED'] });
  assert.deepEqual(publicPost?.OR?.[1].channel, {
    status: 'ACTIVE',
    deletedAt: null,
    visibility: { in: ['PUBLIC', 'SYSTEM'] },
  });
  assert.deepEqual(privatePost?.visibility, { in: ['PUBLIC', 'PRIVATE', 'UNLISTED'] });
  assert.deepEqual(privatePost?.OR, [
    { authorId: 'viewer' },
    { channel: { members: { some: { userId: 'viewer', status: 'ACTIVE' } } } },
  ]);
  assert.deepEqual(
    knownLinks.accessiblePostWhere.AND[0],
    normal.accessiblePostWhere.AND[0],
  );
  assert.deepEqual(knownLinks.visibleBoutWhere, normal.visibleBoutWhere);
  assert.deepEqual(knownLinks.visibleMissionWhere, normal.visibleMissionWhere);
});

test('viewer-readable private quotes and unsupported Post types do not acquire SEO metadata', async () => {
  for (const publicPosts of [[], [{ id: 'original', type: 'THREAD' }]]) {
    const f = fixture([preview('post'), preview('original')], publicPosts);
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post', 'original')],
      new Map(),
      options,
    );
    const quote = result.get('post')!.quote!;
    assert.equal(quote.title, 'Title original');
    assert.equal(quote.seo, undefined);
  }
});

test('legacy parent quotes are revalidated without mutating or trusting cached SEO eligibility', async () => {
  const quote = {
    id: 'mission/id',
    kind: 'MISSION',
    authorPresentation: 'NONE',
    title: 'Parent mission',
    previewText: 'Public instructions',
    lang: 'KO',
    publishedAt: now.toISOString(),
    author: null,
    thumbnail: null,
    seo: {
      publicIndexable: true,
      type: 'NOTE',
      canonicalUrl: 'https://www.boutlet.io/posts/stale',
    },
  } as const;
  const context = { role: 'SIGNAL', quote } as PostBoutContext;
  for (const isPublic of [true, false]) {
    const f = fixture(
      [preview('post', 'SIGNAL')],
      isPublic ? [{ id: 'mission/id', type: 'ARTICLE' }] : [],
    );
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post')],
      new Map([['post', context]]),
      options,
    );
    const derived = result.get('post')!.quote!;
    assert.equal(derived.kind, 'MISSION');
    assert.equal(derived.title, quote.title);
    if (isPublic) {
      assert.equal(derived.seo!.type, 'ARTICLE');
      assert.equal(new URL(derived.seo!.canonicalUrl).pathname, '/posts/mission%2Fid');
    } else assert.equal(derived.seo, undefined);
    assert.equal(context.quote, quote);
    assert.equal(context.quote!.seo!.canonicalUrl, 'https://www.boutlet.io/posts/stale');
    assert.deepEqual(f.calls.find((call) => call.kind === 'public').args.where.AND[1], {
      id: { in: ['mission/id'] },
    });
  }
});

test('anonymous quote eligibility remains bounded to unique final targets on a feed page', async () => {
  const posts = Array.from({ length: 40 }, (_, i) => source(`post-${i}`, 'original'));
  const f = fixture(
    [...posts.map((post) => preview(post.id)), preview('original')],
    [{ id: 'original', type: 'NOTE' }],
  );
  const result = await buildPostQuoteContexts(f.reader, posts, new Map(), options);
  assert.equal(result.size, 40);
  assert.equal(f.calls.filter((call) => call.kind === 'public').length, 1);
  assert.deepEqual(f.calls.at(-1).args.where.AND[1], { id: { in: ['original'] } });
});

test('all quote roles hydrate only current title and preview translations without changing canonical identity', async () => {
  for (const role of [undefined, 'BOUT', 'MISSION', 'SIGNAL'] as const) {
    const original = {
      ...preview('original', role),
      lastEditedAt: now,
      lastLocalizedAt: now,
      i18n: {
        title: { ko: 'Title original', en: 'English title', ja: '日本語のタイトル' },
        previewText: { ko: 'Preview', en: 'English summary', ja: '日本語の要約' },
        contentText: { en: 'FULL_TRANSLATED_BODY_SECRET' },
        audit: 'TRANSLATION_AUDIT_SECRET',
      },
    };
    const f = fixture([preview('post'), original], [{ id: 'original', type: 'NOTE' }]);
    const result = await buildPostQuoteContexts(
      f.reader,
      [source('post', 'original')],
      new Map(),
      options,
    );
    const quote = result.get('post')!.quote!;
    assert.equal(quote.kind, role ?? 'POST');
    assert.equal(quote.title, 'Title original');
    assert.equal(quote.i18n?.title?.en, 'English title');
    assert.equal(quote.i18n?.title?.ja, '日本語のタイトル');
    assert.equal(quote.i18n?.previewText?.en, 'English summary');
    assert.equal(quote.i18n?.previewText?.ja, '日本語の要約');
    assert.deepEqual(Object.keys(quote.i18n!).sort(), ['previewText', 'title']);
    assert.doesNotMatch(JSON.stringify(quote), /SECRET/);
    assert.equal(new URL(quote.seo!.canonicalUrl).pathname, '/posts/original');
    const select = f.calls[0].args.select;
    assert.equal(select.i18n, true);
    assert.equal(select.lastEditedAt, true);
    assert.equal(select.lastLocalizedAt, true);
    assert.equal(select.document, undefined);
    assert.equal(select.contentText, undefined);
  }
});

test('edited quoted posts omit stale translations and retain source previews', async () => {
  const original = {
    ...preview('original', 'SIGNAL'),
    lastEditedAt: new Date(now.getTime() + 1000),
    lastLocalizedAt: now,
    i18n: {
      title: { ko: 'Title original', en: 'OLD_TRANSLATED_TITLE' },
      previewText: { ko: 'Preview', en: 'OLD_TRANSLATED_PREVIEW' },
    },
  };
  const f = fixture([preview('post'), original]);
  const result = await buildPostQuoteContexts(
    f.reader,
    [source('post', 'original')],
    new Map(),
    options,
  );
  const quote = result.get('post')!.quote!;
  assert.equal(quote.title, 'Title original');
  assert.equal(quote.previewText, 'Preview');
  assert.equal(quote.i18n, undefined);
});
