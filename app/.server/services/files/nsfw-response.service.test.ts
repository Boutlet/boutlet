import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

import { sanitizeNsfwPayload } from './nsfw-response';

function load(relative: string, mocks: Record<string, unknown>) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(relative, import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}

const blocked = {
  id: 'blocked',
  key: 'users/u/image.png',
  nsfwStatus: 'BLOCKED',
  blurhash: 'hash',
  width: 800,
  height: 600,
  derivatives: [],
};
const placeholder = () => ({ fileId: blocked.id, renderCache: null });
const media = () => ({
  id: blocked.id,
  mimeType: 'image/png',
  nsfwStatus: 'PENDING',
  publicUrl: 'https://cdn.test/users/u/image.png',
  renderCache: {
    original: { key: blocked.key, url: 'https://cdn.test/users/u/image.png' },
  },
});
const boundary = {
  sanitizeNsfwPayload: <T>(payload: T) =>
    sanitizeNsfwPayload(payload, {
      cloudfrontDomain: 'https://cdn.test',
      loadFiles: async () => [blocked],
    }),
};
const boundaryImport = '~/.server/services/files/nsfw-response.service';

it('batches current DB verdicts in chunks of 500 and resolves derivative owners', async () => {
  const queries: any[] = [];
  const adapter = load('./nsfw-response.service.ts', {
    '~/.server/db/prisma/prisma': {
      prisma: {
        userFile: {
          findMany: async (query: any) => {
            queries.push(query);
            const ids =
              query.where.OR.find((condition: any) => condition.id)?.id.in ?? [];
            assert.ok(ids.length <= 500);
            return ids.map((id: string) => ({ ...blocked, id, nsfwStatus: 'PENDING' }));
          },
        },
      },
    },
    './nsfw-response': { sanitizeNsfwPayload },
  });
  const files = Array.from({ length: 1101 }, (_, index) => ({
    id: `file-${index}`,
    renderCache: { original: { key: `users/u/${index}.png` } },
  }));
  const output = await adapter.sanitizeNsfwPayload(files);
  assert.equal(queries.length, 3);
  assert.equal(output[1100].nsfwStatus, 'PENDING');
  for (const query of queries) {
    assert.ok(query.where.OR.some((clause: any) => clause.key));
    assert.ok(query.where.OR.some((clause: any) => clause.derivatives?.some.key));
    assert.equal(query.select.nsfwStatus, true);
    assert.equal(query.select.blurhash, true);
  }
});

it('uses the WebApp CDN environment name for historical URL-only snapshots', async () => {
  const previous = process.env.AWS_CF_DOMAIN_URL;
  process.env.AWS_CF_DOMAIN_URL = 'https://cdn.test';
  try {
    const adapter = load('./nsfw-response.service.ts', {
      '~/.server/db/prisma/prisma': {
        prisma: {
          userFile: {
            findMany: async (query: any) => {
              assert.deepEqual(query.where.OR[0], { key: { in: [blocked.key] } });
              return [blocked];
            },
          },
        },
      },
      './nsfw-response': { sanitizeNsfwPayload },
    });
    const output = await adapter.sanitizeNsfwPayload({
      imageUrl: `https://cdn.test/${blocked.key}`,
    });
    assert.equal(output.imageUrl, null);
  } finally {
    if (previous === undefined) delete process.env.AWS_CF_DOMAIN_URL;
    else process.env.AWS_CF_DOMAIN_URL = previous;
  }
});

it('sanitizes the session and profile avatar before root loader and profile SEO consume it', async () => {
  const queries: any[] = [];
  const service = load('../users/user.service.ts', {
    '@prisma/client': {
      PostStatus: { PUBLISHED: 'PUBLISHED' },
      PostVisibility: { PUBLIC: 'PUBLIC' },
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        user: {
          findUnique: async (query: any) => {
            queries.push(query);
            return {
              id: 'author',
              currentAvatar: { id: 'avatar', ...placeholder() },
              _count: { authoredPosts: 3 },
            };
          },
        },
      },
    },
    [boundaryImport]: boundary,
    '../cookies/user-session.service': { userIdFromSession: async () => 'author' },
  });
  const session = await service.getUserSessionDataById('author');
  const profile = await service.findUserPostsDataByHandle('author');
  for (const user of [session, profile]) {
    assert.equal(user.currentAvatar.id, 'avatar');
    assert.equal(user.currentAvatar.nsfwStatus, 'BLOCKED');
    assert.equal(user.currentAvatar.renderCache.original.url, null);
    assert.equal(user.currentAvatar.renderCache.original.blurhash, 'hash');
  }
  assert.equal(profile.postCount, 3);
  assert.ok(queries.every((query) => query.select.currentAvatar.select.fileId));
});

it('sanitizes channel covers and avatars even before render caches exist', async () => {
  const now = { subtract: () => now, toDate: () => new Date() };
  const service = load('../channels/channel.service.ts', {
    '@prisma/client': {
      PostStatus: { PUBLISHED: 'PUBLISHED' },
      PostVisibility: { PUBLIC: 'PUBLIC', UNLISTED: 'UNLISTED' },
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        channel: {
          findUnique: async (query: any) => {
            assert.equal(query.select.currentAvatar.select.fileId, true);
            assert.equal(query.select.coverFile.select.id, true);
            return {
              id: 'channel',
              currentAvatar: placeholder(),
              coverFile: { id: 'blocked', renderCache: null },
              _count: { posts: 2 },
            };
          },
        },
      },
    },
    '~/.server/lib/utils': { getNowUtc: () => now },
    [boundaryImport]: boundary,
  });
  const channel = await service.findChannelBySlug('channel');
  for (const file of [channel.currentAvatar, channel.coverFile]) {
    assert.equal(file.nsfwStatus, 'BLOCKED');
    assert.equal(file.renderCache.original.url, null);
    assert.equal(file.renderCache.original.blurhash, 'hash');
  }
  assert.equal(channel.recentPostCount, 2);
});

it('sanitizes draft files and nested avatars before compose receives the bundle', async () => {
  const service = load('../posts/post-draft.service.ts', {
    '@prisma/client': {
      PostStatus: { DRAFT: 'DRAFT' },
      UserFileAttachmentTargetType: { POST: 'POST' },
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        post: {
          findFirst: async () => ({
            id: 'draft',
            updatedAt: new Date(),
            document: null,
            paywalls: [],
            author: { id: 'author', currentAvatar: placeholder() },
            channel: null,
          }),
        },
        userFileAttachment: { findMany: async () => [] },
        userFile: { findMany: async () => [media()] },
      },
    },
    [boundaryImport]: boundary,
    './utils/build-code-htmls': {},
    './utils/build-link-previews-by-id': { buildLinkPreviewsById: () => ({}) },
    './utils/collect-file-ids': { collectFileIdsFromStructure: () => ['blocked'] },
    './utils/collect-link-preview-ids': { collectLinkPreviewIdsFromStructure: () => [] },
    './utils/post-paywall-select': { postPaywallOptionSelect: {} },
  });
  const bundle = await service.findLatestPostDraft('author');
  assert.equal(bundle.filesById.blocked.nsfwStatus, 'BLOCKED');
  assert.equal(bundle.filesById.blocked.publicUrl, null);
  assert.equal(bundle.filesById.blocked.renderCache.original.blurhash, 'hash');
  assert.equal(bundle.draft.author.currentAvatar.nsfwStatus, 'BLOCKED');
  assert.ok(!JSON.stringify(bundle).includes('users/u'));
});
