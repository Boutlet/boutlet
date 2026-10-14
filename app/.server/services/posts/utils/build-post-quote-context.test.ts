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
function fixture(visible: ReturnType<typeof preview>[]) {
  const calls: any[] = [];
  const reader = {
    post: {
      findMany: async (args: any) => {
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
  assert.equal(f.calls.length, 4);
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
  assert.equal(f.calls.length, 4);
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
    quote: { ...preview('original'), kind: 'POST' },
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
  assert.doesNotMatch(JSON.stringify(redacted), /Title original|Writer|writer|Preview/);
});
