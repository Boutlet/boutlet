import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import * as enums from '@prisma/client';
import ts from 'typescript';

import * as searchCursor from '~/.server/db/prisma/search/cursor';
import * as postIndexability from '~/common/utils/post-indexability';
import * as postLocalization from '~/common/utils/post-localization';
import * as participationPolicy from '~/lib/posts/post-participations';

import { sanitizeNotificationTemplateData } from '../notifications/notification-privacy';
import { serializeListValue, toHomePostsPage } from '../posts/home-posts.dto';
import * as connectedPostPolicy from '../posts/utils/build-connected-post-where';
import { buildPostQuoteContexts } from '../posts/utils/build-post-quote-context';
import { buildQuotePostPolicy } from '../posts/utils/build-quote-post-policy';

function load(path: string, mocks: Record<string, any>, utils?: Record<string, any>) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as any };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      if (name.startsWith('./utils/') && utils) return utils;
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}

function project(row: any, args: any): any {
  if (row == null) return row;
  const result = args.select ? {} : { ...row };
  for (const [key, value] of Object.entries(args.select ?? args.include ?? {})) {
    if (!value) continue;
    const entry = row[key];
    result[key] =
      value === true
        ? entry
        : Array.isArray(entry)
          ? entry.map((item) => project(item, value))
          : project(entry, value);
  }
  return result;
}

function fixture() {
  const queries: any[] = [];
  const user = (id: string) => ({
    id,
    kind: 'HUMAN',
    isActive: true,
    deletedAt: null,
    role: 'USER',
    email: `${id}@private.test`,
    displayName: id,
    handle: id,
    bio: null,
    currentAvatar: null,
    _count: { authoredPosts: 1 },
  });
  const post = {
    id: 'post',
    type: 'ARTICLE',
    authorId: 'other',
    originalPostId: 'quoted',
    visibility: 'PUBLIC',
    author: user('other'),
    title: 'post',
    status: 'PUBLISHED',
    deletedAt: null,
    publishedAt: new Date(),
    createdAt: new Date(),
    channel: null,
    accessMode: 'FREE',
    thumbnailFile: null,
    document: { structure: { version: 1, blocks: [] } },
    paywalls: [],
    reactions: [],
  };
  const quoted = {
    ...post,
    id: 'quoted',
    originalPostId: null,
    author: user('quoted-author'),
  };
  const read = (row: any, args: any) => {
    queries.push(args);
    return project(row, args);
  };
  const prisma = {
    $transaction: async (operation: any) => operation(prisma),
    $executeRaw: async () => 0,
    $queryRaw: async () => [{ now: new Date() }],
    user: {
      findUnique: async (args: any) => read(user(args.where.id ?? 'other'), args),
      findMany: async (args: any) => [read(user('other'), args)],
    },
    post: {
      findUnique: async (args: any) => read(post, args),
      findFirst: async (args: any) => read(post, args),
      findMany: async (args: any) => {
        const ids = args.where?.AND?.find((part: any) => part.id?.in)?.id?.in;
        return (ids ? [post, quoted].filter((row) => ids.includes(row.id)) : [post]).map(
          (row) => read(row, args),
        );
      },
      groupBy: async () => [],
    },
    userPinnedPost: {
      findMany: async (args: any) => [
        read({ id: 'pin', pinnedAt: new Date(), post }, args),
      ],
    },
    channelMember: { findMany: async () => [] },
    postPaywall: { findMany: async () => [] },
    notification: {
      count: async () => 1,
      findMany: async (args: any) => [
        read(
          {
            id: 'notification',
            createdAt: new Date(),
            recipient: user('viewer'),
            actorUser: user('other'),
            templateData: {
              actor: user('other'),
              resolution: { reviewedBy: user('reviewer') },
            },
          },
          args,
        ),
      ],
    },
  };
  const mocks: Record<string, any> = {
    '@prisma/client': enums,
    '~/common/utils/post-indexability': postIndexability,
    '~/.server/db/prisma/prisma': { prisma },
    '~/.server/db/prisma/search/cursor': searchCursor,
    '~/.server/db/prisma/search/search': {
      searchPrisma: async (delegate: any, args: any) => ({
        items: await delegate.findMany(args),
        cursor: null,
      }),
    },
    '~/.server/services/files/nsfw-response.service': {
      sanitizeNsfwPayload: async (value: any) => value,
    },
    '~/.server/lib/exceptions': {
      ForbiddenException: Error,
      InvalidException: Error,
      NotFoundException: Error,
    },
    '../cookies/user-session.service': { userIdFromSession: async () => 'viewer' },
    '~/common/constants': { OrderBy: { LATEST_BOOKMARK: 'latest-bookmark' } },
    '../channels/channels.service': { channelPreviewSelect: {} },
    '../channels/channel-events.service': { channelEventPreviewSelect: {} },
    '../channels/channel-requests.service': { channelRequestPreviewSelect: {} },
    './notification-privacy': { sanitizeNotificationTemplateData },
  };
  const users = load('./user.service.ts', mocks);
  mocks['./user.service'] = users;
  mocks['../users/user.service'] = users;
  const utils = {
    ...connectedPostPolicy,
    buildQuotePostPolicy,
    buildAccessiblePostPaywallWhereInput: () => ({}),
    buildLockedPostPaywallWhereInput: () => ({}),
    buildBlockedAuthorFilter: () => ({}),
    buildChannelPostAccessFilter: () => ({}),
    getEngagementWindowDays: () => null,
    isPubliclyAccessibleChannelPost: () => true,
    buildMergedCodeHtmlsByDocuments: async () => ({}),
    parsePostDocumentStructure: () => null,
    fetchLinkPreviewsByIds: async () => ({}),
    buildSignedFilesById: async () => ({}),
    collectDisplayLinkPreviewIdsFromPosts: () => [],
    collectDisplayLinkPreviewIdsFromPost: () => [],
    collectAllAccessibleFileIdsFromPosts: () => [],
    collectAllAccessibleFileIdsFromPost: () => [],
    collectLockedThumbnailFileIdsFromPaywalls: () => [],
    filterAccessiblePaywallsForPosts: (items: any) => items,
    filterAccessiblePaywallsForPost: (item: any) => item,
    maskPremiumPostDocumentIfLocked: (item: any) => item,
    buildPaywallsByPostId: () => ({}),
    buildPaywallsByKey: () => ({}),
    buildLockedPaywallsByPostIdFromPaywalls: () => ({}),
    publicPostScalarSelect: {
      id: true,
      status: true,
      publishedAt: true,
      deletedAt: true,
      visibility: true,
      accessMode: true,
      originalPostId: true,
    },
    buildPostQuoteContexts,
    buildPostBoutContexts: async () => new Map(),
    buildPostReactionSummaries: async (_db: any, ids: string[]) =>
      new Map(ids.map((id) => [id, { total: 0, byKind: {}, myKinds: [] }])),
  };
  const posts = load('../posts/posts-list.service.ts', mocks, utils);
  mocks['../posts/posts-list.service'] = posts;
  mocks['../comments/comments-list.service'] = load(
    '../comments/comments-list.service.ts',
    mocks,
  );
  return { queries, mocks, utils, users, posts };
}

it('public services omit email while the authenticated viewer session retains its own email', async () => {
  const { queries, mocks, utils, users, posts } = fixture();
  const session = await users.getUserSessionData(new Request('https://boutlet.test'));
  assert.equal(session.id, 'viewer');
  assert.equal(session.email, 'viewer@private.test');
  assert.equal(queries.pop().select.email, true);
  const details = load('../posts/post-details.service.ts', mocks, utils);
  const portfolio = load('../posts/post-portfolio.service.ts', mocks, utils);
  const userList = load('./users-list.service.ts', mocks);
  for (const result of [
    await users.getUserPreview(new Request('https://boutlet.test')),
    await users.findUserPostsDataByHandle('other'),
    await details.findPostDetails({ postId: 'post', userId: 'viewer' }),
    await portfolio.findPostPortfolioDetails({ userId: 'other' }),
    await posts.searchPostsList({ userId: 'viewer' }),
    await userList.findUsers({}),
  ]) {
    assert.ok(!JSON.stringify(result).includes('email'));
    assert.ok(!JSON.stringify(result).includes('@private.test'));
  }
  assert.ok(!JSON.stringify(queries).includes('"email":true'));
});

it('post and user-post loaders serialize public authors, including streamed posts and pins', async () => {
  const { mocks, utils, users, posts } = fixture();
  const home = load('../posts/home-posts.service.ts', {
    './home-posts.dto': { toHomePostsPage },
    '~/lib/posts/home-posts.types': { HOME_POSTS_QUERY: {} },
    './posts-list.service': posts,
  });
  const scope = { viewerId: 'viewer', language: 'en' };
  const controllerMocks = {
    'react-router': { data: (value: any) => value },
    '~/.server/lib/create-streamed-list': {
      createStreamedList: ({ load: read }: any) => read(new AbortController().signal),
    },
    '~/.server/lib/request-context': { getRequestContext: (context: any) => context },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_meta: any, handler: any) => handler,
    },
    '~/.server/services/posts/home-posts.dto': {
      serializeListValue,
      PRIVATE_LIST_HEADERS: {},
    },
    '~/.server/services/posts/home-posts.service': home,
    '~/.server/services/posts/post-details.service': load(
      '../posts/post-details.service.ts',
      mocks,
      utils,
    ),
    '~/.server/services/comments/post-comments-page.service': {
      requirePublishedCommentPost: async () => {},
      loadPostCommentsPage: async () => ({ items: [] }),
    },
    '~/common/utils/post-localization': postLocalization,
    '~/lib/posts/post-detail': {
      toPostDetailPage: (result: any) => toHomePostsPage({ items: [result.post] }),
    },
    '~/lib/posts/post-participations': participationPolicy,
    '~/.server/services/users/user-profile-route.service': {
      loadUserProfile: (_request: any, handle: string) =>
        users.findUserPostsDataByHandle(handle.slice(1)),
    },
    '~/lib/posts/post-list': {
      userPostsFilter: (authorId: string) => ({ authorId }),
      userPinnedPostsFilter: (authorId: string) => ({
        authorId,
        onlyPinned: true,
        pinScope: 'user',
      }),
    },
  };
  const context = {
    getUser: async () => ({ id: 'viewer', email: 'viewer@private.test' }),
    getLanguage: () => 'en',
  };
  const request = new Request('https://boutlet.test');
  const post = await load(
    '../../controllers/post/post.controller.ts',
    controllerMocks,
  ).postLoader({ request, context, params: { postId: 'post' } });
  const profile = await load(
    '../../controllers/users/user-posts.controller.ts',
    controllerMocks,
  ).userPostsLoader({ request, context, params: { handle: '@other' } });
  assert.deepEqual(post.scope, scope);
  const output = serializeListValue({
    post: { ...post, comments: await post.comments },
    profile: { ...profile, posts: await profile.posts, pins: await profile.pins },
  });
  assert.ok(!JSON.stringify(output).includes('email'));
  assert.ok(!JSON.stringify(output).includes('@private.test'));
  assert.equal(post.page.items[0].author.id, 'other');
  assert.equal((await profile.posts).items[0].author.id, 'other');
  assert.equal((await profile.pins).items[0].author.id, 'other');
});

it('notification loaders redact historical template users as well as live relations', async () => {
  const { mocks } = fixture();
  const service = load('../notifications/notifications-list.service.ts', mocks);
  const result = await service.searchNotificationsList({ recipientId: 'viewer' });
  assert.ok(!JSON.stringify(result).includes('email'));
  assert.equal(result.items[0].templateData.actor.id, 'other');
  assert.equal(result.items[0].templateData.resolution.reviewedBy.id, 'reviewer');
});

it('ordinary quote authors stay public-only through detail and list serialization', async () => {
  const { mocks, utils, posts } = fixture();
  const detail = await load(
    '../posts/post-details.service.ts',
    mocks,
    utils,
  ).findPostDetails({ postId: 'post', userId: 'viewer' });
  const list = await posts.searchPostsList({ userId: 'viewer' });
  for (const post of [detail.post, list.items[0]]) {
    assert.equal(post.boutContext, null);
    assert.equal(post.quote.kind, 'POST');
    assert.deepEqual(post.quote.author, {
      displayName: 'quoted-author',
      handle: 'quoted-author',
      avatarUrl: null,
    });
    assert.ok(!JSON.stringify(post.quote).includes('email'));
    assert.ok(!JSON.stringify(post.quote).includes('@private.test'));
  }
});
