import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import * as enums from '@prisma/client';
import ts from 'typescript';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { isPublicIndexablePost } from '~/common/utils/post-indexability';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

function fixture({
  postOverrides = {},
  context = null,
  lockedPostIds = [],
  restricted = false,
  restrictedHasAccess = false,
  quoteContext,
}: {
  postOverrides?: Record<string, unknown>;
  context?: PostBoutContext | null;
  lockedPostIds?: string[];
  restricted?: boolean;
  restrictedHasAccess?: boolean;
  quoteContext?: { quote: PostBoutContext['quote']; connectedPostCount: number };
} = {}) {
  const post = {
    id: 'current-post',
    authorId: 'author',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    accessMode: 'FREE',
    deletedAt: null,
    publishedAt: new Date('2026-01-01T00:00:00Z'),
    author: {
      id: 'author',
      displayName: 'Writer',
      handle: 'writer',
      isActive: true,
      deletedAt: null,
    },
    channel: null,
    document: { structure: { version: 1, blocks: [] } },
    paywalls: [],
    ...postOverrides,
  };
  const calls: string[] = [];
  const contextCalls: Array<{
    reader: unknown;
    posts: Array<Record<string, unknown>>;
    options: { userId?: string; lockedPaywallPostIds: Set<string>; now: Date };
  }> = [];
  const rewardCalls: Array<{ reader: unknown; context: PostBoutContext; now: Date }> = [];
  const quoteCalls: Array<{
    reader: unknown;
    posts: Array<Record<string, unknown>>;
    boutContexts: Map<string, PostBoutContext>;
    options: { userId?: string; lockedPaywallPostIds: Set<string>; now: Date };
  }> = [];
  const prisma = {
    post: { findUnique: async () => post },
    postPaywall: {
      findMany: async () => lockedPostIds.map((postId) => ({ postId })),
    },
  };
  const utils = {
    buildAccessiblePostPaywallWhereInput: () => ({}),
    buildLockedPostPaywallWhereInput: () => ({}),
    isPubliclyAccessibleChannelPost: () => !restricted,
    canAccessRestrictedChannelPost: async ({ userId }: { userId?: string }) =>
      !!userId && restrictedHasAccess,
    filterAccessiblePaywallsForPost: (entry: unknown) => entry,
    maskPremiumPostDocumentIfLocked: (entry: Record<string, unknown>) => ({
      ...entry,
      document: { structure: { version: 1, blocks: [{ id: 'public-body' }] } },
    }),
    buildPostQuoteContexts: async (
      reader: unknown,
      posts: Array<Record<string, unknown>>,
      boutContexts: Map<string, PostBoutContext>,
      options: { userId?: string; lockedPaywallPostIds: Set<string>; now: Date },
    ) => {
      quoteCalls.push({ reader, posts, boutContexts, options });
      return new Map(quoteContext ? [['current-post', quoteContext]] : []);
    },
    buildPostBoutContexts: async (
      reader: unknown,
      posts: Array<Record<string, unknown>>,
      options: { userId?: string; lockedPaywallPostIds: Set<string>; now: Date },
    ) => {
      contextCalls.push({ reader, posts, options });
      return new Map(context ? [['current-post', context]] : []);
    },
    readPostDetailRewardInfo: async (
      reader: unknown,
      context: PostBoutContext,
      now: Date,
    ) => {
      rewardCalls.push({ reader, context, now });
      return null;
    },
    collectAllAccessibleFileIdsFromPost: () => [],
    collectLockedThumbnailFileIdsFromPaywalls: () => [],
    buildSignedFilesById: async () => {
      calls.push('files');
      return {};
    },
    collectDisplayLinkPreviewIdsFromPost: () => [],
    fetchLinkPreviewsByIds: async () => ({}),
    parsePostDocumentStructure: () => null,
    buildMergedCodeHtmlsByDocuments: async () => ({}),
    buildPaywallsByKey: () => ({}),
    buildLockedPaywallsByPostIdFromPaywalls: () => ({}),
    publicPostScalarSelect: {},
  };
  const mocks: Record<string, unknown> = {
    '@prisma/client': enums,
    '~/.server/db/prisma/prisma': { prisma },
    '~/.server/lib/exceptions': { ForbiddenException: Error },
    '~/.server/services/files/nsfw-response.service': {
      sanitizeNsfwPayload: (value: unknown) => value,
    },
    '~/common/utils/post-indexability': { isPublicIndexablePost },
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./post-details.service.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = {
    exports: {} as {
      findPostDetails: (args: {
        postId: string;
        userId?: string;
      }) => Promise<{ post: Record<string, unknown> | null }>;
    },
  };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      if (name.startsWith('./utils/')) return utils;
      assert.ok(name in mocks, `Unexpected import ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    prisma,
    calls,
    contextCalls,
    rewardCalls,
    quoteCalls,
    load: (userId?: string) =>
      module.exports.findPostDetails({ postId: 'current-post', userId }),
  };
}

it('hydrates each public detail role with the feed context after masking and passes viewer/locked gates', async () => {
  for (const variant of ['bout', 'mission', 'signal'] as const) {
    const context = createPostCardFixture(variant, 'NOTE').boutContext!;
    const f = fixture({ context, lockedPostIds: ['other-post'] });
    const result = await f.load('viewer');
    assert.deepEqual(
      result.post?.boutContext,
      variant !== 'signal' ? { ...context, rewardInfo: null } : context,
    );
    assert.equal(f.rewardCalls.length, variant !== 'signal' ? 1 : 0);
    if (variant !== 'signal') {
      assert.equal(f.rewardCalls[0].reader, f.prisma);
      assert.equal(f.rewardCalls[0].context, context);
      assert.equal(f.rewardCalls[0].now, f.contextCalls[0].options.now);
    }
    assert.equal(f.contextCalls.length, 1);
    const { reader, posts, options } = f.contextCalls[0];
    assert.equal(reader, f.prisma);
    assert.equal(posts.length, 1);
    assert.deepEqual(posts[0].document, {
      structure: { version: 1, blocks: [{ id: 'public-body' }] },
    });
    assert.equal(options.userId, 'viewer');
    assert.deepEqual([...options.lockedPaywallPostIds], ['other-post']);
    assert.ok(options.now instanceof Date);
    assert.deepEqual(result.post?.author, {
      id: 'author',
      displayName: 'Writer',
      handle: 'writer',
    });
  }
});

it('passes the current locked paywall to context hydration and retains a null projection', async () => {
  const f = fixture({ lockedPostIds: ['current-post'] });
  const result = await f.load('viewer');
  assert.equal(result.post?.boutContext, null);
  assert.deepEqual([...f.contextCalls[0].options.lockedPaywallPostIds], ['current-post']);
});

it('uses an anonymous context and leaves ordinary details without relationships', async () => {
  const f = fixture();
  const result = await f.load();
  assert.equal(result.post?.boutContext, null);
  assert.equal(f.contextCalls[0].options.userId, undefined);
});

it('does not enrich unpublished, future, private, deleted or unavailable-author details', async () => {
  for (const postOverrides of [
    { status: 'DRAFT' },
    { publishedAt: null },
    { publishedAt: new Date('2999-01-01T00:00:00Z') },
    { visibility: 'PRIVATE' },
    { deletedAt: new Date('2026-01-02T00:00:00Z') },
    { author: { isActive: false, deletedAt: null } },
    { author: { isActive: true, deletedAt: new Date('2026-01-02T00:00:00Z') } },
  ]) {
    const f = fixture({
      postOverrides,
      context: createPostCardFixture('bout', 'NOTE').boutContext!,
    });
    const result = await f.load('viewer');
    assert.equal(result.post?.boutContext, null);
    assert.equal(f.contextCalls.length, 0);
    assert.equal(f.rewardCalls.length, 0);
  }
});

it('does not hydrate relationships or sign resources before restricted-channel permission succeeds', async () => {
  const f = fixture({ restricted: true });
  const result = await f.load('viewer');
  assert.equal(result.post, null);
  assert.equal(f.contextCalls.length, 0);
  assert.equal(f.rewardCalls.length, 0);
  assert.equal(f.quoteCalls.length, 0);
  assert.deepEqual(f.calls, []);
});

it('serializes ordinary quote metadata beside a null Bout context for public detail consumers', async () => {
  const quote = {
    kind: 'POST' as const,
    id: 'quoted',
    title: 'Quoted post',
    previewText: 'Preview',
    lang: 'KO',
    publishedAt: '2026-01-01T00:00:00.000Z',
    author: null,
    thumbnail: null,
  };
  const f = fixture({ quoteContext: { quote, connectedPostCount: 3 } });
  const result = await f.load('viewer');
  assert.equal(result.post?.boutContext, null);
  assert.deepEqual(result.post?.quote, quote);
  assert.equal(result.post?.connectedPostCount, 3);
  const unpublished = fixture({
    postOverrides: { status: 'DRAFT' },
    quoteContext: { quote, connectedPostCount: 3 },
  });
  const hidden = await unpublished.load('viewer');
  assert.equal(hidden.post?.quote, null);
  assert.equal(hidden.post?.connectedPostCount, 0);
});

it('hydrates quotes for authorized private-channel readers even when the outer post is not public-indexable', async () => {
  const quote = {
    kind: 'POST' as const,
    accessStatus: 'AVAILABLE' as const,
    id: 'same-channel-source',
    title: 'Private source title',
    previewText: 'Private source preview',
    lang: 'KO',
    publishedAt: '2026-01-01T00:00:00.000Z',
    author: null,
    thumbnail: null,
  };
  const f = fixture({
    restricted: true,
    restrictedHasAccess: true,
    postOverrides: {
      channel: {
        id: 'private-channel',
        slug: 'private-group',
        name: 'Private group',
        visibility: 'PRIVATE',
        status: 'ACTIVE',
        linkOnly: false,
        deletedAt: null,
      },
    },
    quoteContext: { quote, connectedPostCount: 0 },
  });
  const result = await f.load('private-reader');
  assert.equal(result.post?.publicIndexable, false);
  assert.deepEqual(result.post?.quote, quote);
  assert.equal(f.contextCalls.length, 0);
  assert.equal(f.quoteCalls.length, 1);
  assert.equal(f.quoteCalls[0].reader, f.prisma);
  assert.equal(f.quoteCalls[0].options.userId, 'private-reader');
  assert.deepEqual(f.quoteCalls[0].posts[0].document, {
    structure: { version: 1, blocks: [{ id: 'public-body' }] },
  });
});

it('retains a redacted quote placeholder when a viewer can read the public outer post but not its source', async () => {
  const quote = {
    kind: 'POST' as const,
    accessStatus: 'UNAVAILABLE' as const,
    id: 'restricted-source',
    title: null,
    previewText: null,
    lang: '',
    publishedAt: null,
    author: null,
    thumbnail: null,
  };
  const f = fixture({ quoteContext: { quote, connectedPostCount: 0 } });
  const result = await f.load('outer-only-reader');
  assert.equal(result.post?.publicIndexable, true);
  assert.deepEqual(result.post?.quote, quote);
  assert.equal(f.quoteCalls.length, 1);
  assert.equal(f.quoteCalls[0].options.userId, 'outer-only-reader');
});

it('does not hydrate supplied quote metadata when the outer private post itself is unreadable', async () => {
  const f = fixture({
    restricted: true,
    restrictedHasAccess: false,
    quoteContext: {
      quote: {
        kind: 'POST',
        accessStatus: 'AVAILABLE',
        id: 'restricted-source',
        title: 'Secret source title',
        previewText: 'Secret source preview',
        lang: 'KO',
        publishedAt: null,
        author: null,
        thumbnail: null,
      },
      connectedPostCount: 1,
    },
  });
  const result = await f.load('denied-reader');
  assert.equal(result.post, null);
  assert.equal(f.quoteCalls.length, 0);
  assert.equal(f.contextCalls.length, 0);
  assert.equal(f.rewardCalls.length, 0);
  assert.deepEqual(f.calls, []);
});
