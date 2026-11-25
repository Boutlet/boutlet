import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

import { serializeListValue } from '~/.server/services/posts/home-posts.dto';
import { isChannelWritable } from '~/lib/channels/channel-posting-policy';

// Exercise the real loader and draft query without opening a database connection.
function load(relative: string, mocks: Record<string, unknown>) {
  const url = new URL(relative, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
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

function setup({
  viewer = 'viewer',
  member = { role: 'CREATOR', status: 'ACTIVE' },
  missing = false,
  policy = 'CREATORS_ONLY',
  visibility = 'PUBLIC',
  status = 'ACTIVE',
  deleted = false,
  resumedChannel = false,
}: {
  viewer?: string | null;
  member?: { role: string; status: string } | null;
  missing?: boolean;
  policy?: string;
  visibility?: string;
  status?: string;
  deleted?: boolean;
  resumedChannel?: boolean;
} = {}) {
  const queries: any[] = [];
  const channelReads: any[] = [];
  const draftModule = load('../../services/posts/post-draft.service.ts', {
    '@prisma/client': {
      PostStatus: { DRAFT: 'DRAFT' },
      UserFileAttachmentTargetType: {},
    },
    '~/.server/services/files/nsfw-response.service': {
      sanitizeNsfwPayload: async (value: unknown) => value,
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        post: {
          findFirst: async (query: unknown) => {
            queries.push(query);
            return null;
          },
        },
      },
    },
    '~/common/utils/paywall-structure-preview': {},
    './utils/atomic-amount-to-string': {},
    './utils/build-code-htmls': {},
    './utils/build-link-previews-by-id': {},
    './utils/collect-file-ids': {},
    './utils/collect-link-preview-ids': {},
    './utils/post-paywall-select': {},
  });
  const channel = {
    id: 'channel-id',
    slug: 'crypto-research',
    name: 'Crypto Research',
    postingPolicy: policy,
    visibility,
    status,
    members: member ? [member] : [],
  };
  const channelModule = load('../../services/channels/compose-channel.service.ts', {
    '~/.server/services/files/nsfw-response.service': {
      sanitizeNsfwPayload: async (value: unknown) => value,
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        channel: {
          findFirst: async (query: any) => {
            channelReads.push(query);
            return missing || deleted || status !== query.where.status ? null : channel;
          },
        },
      },
    },
    '~/.server/services/posts/home-posts.dto': { serializeListValue },
    '~/lib/channels/channel-posting-policy': { isChannelWritable },
  });
  const { composeLoader } = load('./compose.controller.ts', {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => (viewer ? { id: viewer } : null),
        getTheme: () => 'dark',
        getLanguage: () => 'ko',
      }),
    },
    '~/.server/services/channels/compose-channel.service': channelModule,
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_: unknown, handler: unknown) => handler,
    },
    '~/.server/services/posts/post-draft.service': {
      findLatestPostDraft: async (...args: unknown[]) => {
        const bundle = await draftModule.findLatestPostDraft(...args);
        return resumedChannel
          ? { ...bundle, draft: { id: 'saved-draft', channel } }
          : bundle;
      },
    },
  });
  return {
    run: (path = '/compose?channelSlug=crypto-research') =>
      composeLoader({ request: new Request(`https://example.test${path}`), context: {} }),
    queries,
    channelReads,
    channel,
  };
}

it('selects the requested channel and scopes draft lookup so another channel draft is not moved', async () => {
  const fixture = setup();
  const result = await fixture.run();
  assert.equal(result.data.channel.id, 'channel-id');
  assert.equal(result.data.draft.draft, null);
  assert.equal(fixture.channelReads[0].where.slug, 'crypto-research');
  assert.equal(fixture.channelReads[0].select.members.where.userId, 'viewer');
  assert.deepEqual(fixture.queries[0].where, {
    authorId: 'viewer',
    channelId: 'channel-id',
    status: 'DRAFT',
    boutRoot: { is: null },
    mission: { is: null },
    composeDraftSlot: { is: null },
    quoteDraftSlot: { is: null },
    deletedAt: null,
  });
});

it('preserves ordinary compose draft resume and leaves guest requests unauthenticated', async () => {
  const regular = setup();
  const result = await regular.run('/compose');
  assert.equal(result.data.channel, null);
  assert.equal(regular.channelReads.length, 0);
  assert.equal(Object.hasOwn(regular.queries[0].where, 'channelId'), false);
  const guest = setup({ viewer: null });
  const guestResult = await guest.run();
  assert.equal(guestResult.data.viewerId, null);
  assert.equal(guestResult.data.channel, null);
  assert.equal(guest.queries.length, 0);
  assert.equal(guest.channelReads.length, 0);
});

it('clears forbidden, missing, inactive or deleted destinations and reads only personal drafts', async () => {
  for (const options of [
    { member: null },
    { member: { role: 'MEMBER', status: 'ACTIVE' } },
    { member: { role: 'CREATOR', status: 'LEFT' } },
    { missing: true },
    { status: 'SUSPENDED' },
    { deleted: true },
  ]) {
    const fixture = setup(options);
    const { data } = await fixture.run();
    assert.equal(data.channel, null);
    assert.equal(data.initialChannel, null);
    assert.equal(fixture.queries[0].where.channelId, null);
    assert.equal(fixture.channelReads[0].where.deletedAt, null);
  }
});

it('treats an empty channel query as an explicit personal destination', async () => {
  const fixture = setup();
  const { data } = await fixture.run('/compose?channelSlug=');
  assert.equal(data.channel, null);
  assert.equal(data.initialChannel, null);
  assert.equal(fixture.queries[0].where.channelId, null);
});

it('supports writable private channels and EVERYONE posting using the server policy', async () => {
  for (const options of [
    { visibility: 'PRIVATE' },
    { policy: 'EVERYONE', member: null },
  ]) {
    const fixture = setup(options);
    const { data } = await fixture.run();
    assert.equal(data.channel.id, 'channel-id');
    assert.equal(Object.hasOwn(fixture.channelReads[0].where, 'visibility'), false);
    assert.equal(Object.hasOwn(data.channel, 'members'), false);
    assert.equal(Object.hasOwn(data.channel, 'postingPolicy'), false);
  }
});

it('validates restored draft destinations without replacing or discarding their content', async () => {
  const allowed = setup({ resumedChannel: true });
  const allowedResult = await allowed.run('/compose');
  assert.equal(allowedResult.data.channel, null);
  assert.equal(allowedResult.data.initialChannel.id, 'channel-id');
  assert.equal(allowedResult.data.draft.draft.id, 'saved-draft');

  const denied = setup({ resumedChannel: true, member: null });
  const deniedResult = await denied.run('/compose');
  assert.equal(deniedResult.data.channel, null);
  assert.equal(deniedResult.data.initialChannel, null);
  // Keep the original destination as the saved baseline, so the editor autosaves its removal.
  assert.equal(deniedResult.data.draft.draft.channel.id, 'channel-id');
  assert.equal(deniedResult.data.draft.draft.id, 'saved-draft');
});

it('falls back only for a genuinely absent context-draft table, preserving other draft filters', async () => {
  const queries: any[] = [];
  let failure: any = { code: 'P2021', meta: { table: 'public.compose_draft_slots' } };
  const { findLatestPostDraft } = load('../../services/posts/post-draft.service.ts', {
    '@prisma/client': {
      PostStatus: { DRAFT: 'DRAFT' },
      UserFileAttachmentTargetType: {},
    },
    '~/.server/services/files/nsfw-response.service': {
      sanitizeNsfwPayload: async (value: unknown) => value,
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        post: {
          findFirst: async (query: any) => {
            queries.push(query);
            const field = String(failure.meta?.table).includes('quote_draft_slots')
              ? 'quoteDraftSlot'
              : 'composeDraftSlot';
            if (query.where[field]) throw failure;
            return null;
          },
        },
      },
    },
    '~/common/utils/paywall-structure-preview': {},
    './utils/atomic-amount-to-string': {},
    './utils/build-code-htmls': {},
    './utils/build-link-previews-by-id': {},
    './utils/collect-file-ids': {},
    './utils/collect-link-preview-ids': {},
    './utils/post-paywall-select': {},
  });
  await findLatestPostDraft('viewer');
  assert.equal(queries.length, 2);
  assert.equal(Object.hasOwn(queries[1].where, 'composeDraftSlot'), false);
  assert.deepEqual(queries[1].where.boutRoot, { is: null });
  assert.deepEqual(queries[1].where.quoteDraftSlot, { is: null });
  queries.length = 0;
  failure = { code: 'P2021', meta: { table: 'public.quote_draft_slots' } };
  await findLatestPostDraft('viewer');
  assert.equal(queries.length, 2);
  assert.equal(Object.hasOwn(queries[1].where, 'quoteDraftSlot'), false);
  assert.deepEqual(queries[1].where.composeDraftSlot, { is: null });
  failure = { code: 'P2021', meta: { table: 'public.posts' } };
  await assert.rejects(findLatestPostDraft('viewer'), (error) => error === failure);
});

it('opens an imported draft by ID within the signed-in author’s ordinary drafts', async () => {
  const fixture = setup();
  await fixture.run('/compose?draftId=imported');
  assert.equal(fixture.queries[0].where.id, 'imported');
  assert.equal(fixture.queries[0].where.authorId, 'viewer');
  assert.equal(fixture.queries[0].where.status, 'DRAFT');
  assert.equal(fixture.queries[0].where.deletedAt, null);
});
