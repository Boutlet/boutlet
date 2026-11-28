import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Prisma } from '@prisma/client';

import type { BoutPublicationOrigin } from '~/common/types/post-bout-context.types';

import {
  buildPostBoutContexts,
  collectPostReferenceIds,
  compareDisplayRounds,
  projectQuoteThumbnail,
  publicQuoteMediaUrl,
  referencedPostId,
  roundDisplayStatus,
  selectPostQuoteId,
} from './build-post-bout-context';
import { selectPostBoutRoundIds } from './select-post-bout-rounds';

const now = new Date('2026-10-12T12:00:00.000Z');
const past = new Date('2026-10-01T12:00:00.000Z');
const future = new Date('2026-10-31T12:00:00.000Z');
const season = {
  id: 'season',
  ordinal: 0,
  title: 'Season 0',
  unitSymbol: 'BOUT',
  unitDecimals: 6,
  status: 'ACTIVE',
  submissionsEndAt: future,
};
const topic = {
  id: 'topic',
  rootPostId: 'topic-post',
  publicationOrigin: undefined as BoutPublicationOrigin | undefined,
  creatorActorId: 'secret-topic-operator',
  title: '함께 확인할 질문',
  summary: '주제 요약',
  lang: 'KO',
  seasons: [{ season }],
};
const mission = {
  id: 'mission',
  postId: 'mission-post',
  publicationOrigin: undefined as BoutPublicationOrigin | undefined,
  creatorActorId: 'secret-mission-operator',
  title: '같은 조건으로 비교해 주세요',
  description: '원문을 비교해 주세요',
  lang: 'JA',
};
const document = {
  structure: {
    version: 1,
    blocks: [
      { type: 'quote', cite: 'https://boutlet.io/posts/reference', content: [] },
      { type: 'linkPreview', url: 'https://boutlet.io/posts/hidden-reference' },
    ],
  },
};
const source = (id: string) => ({
  id,
  visibility: 'PUBLIC',
  accessMode: 'FREE',
  updatedAt: now,
  document,
});
const signal = (postId: string) => ({
  id: `signal-${postId}`,
  postId,
  missionId: 'mission',
  bout: topic,
  mission,
  revisions: [
    {
      sourcePostUpdatedAt: now,
      contributionDelta: '두 자료의 기간을 직접 맞춰 비교했습니다.',
      _count: { evidence: 2 },
      // A future select expansion must never automatically expand the response DTO.
      proofSnapshot: 'secret-proof',
      structure: 'secret-snapshot',
    },
  ],
});
const amount =
  '123456789012345678901234567890123456789012345678901234567890123456789012345678';
const round = (id: string, missionId: string | null, status = 'OPEN') => ({
  id,
  boutId: 'topic',
  missionId,
  title: '공개 보상 모집',
  status,
  opensAt: past,
  submissionsCloseAt: future,
  budgetUnits: new Prisma.Decimal(amount),
  maxAwardUnits: new Prisma.Decimal('900719925474099312345'),
  seasonBout: { status: 'ACTIVE', season },
  rubric: 'secret-rubric',
});

const quoteFile = (overrides: Record<string, unknown> = {}) => ({
  kind: 'IMAGE',
  mimeType: 'image/webp',
  status: 'READY',
  visibility: 'UNLISTED',
  deletedAt: null,
  nsfwStatus: 'ALLOWED',
  key: 'users/root/image.webp',
  publicUrl: 'https://cdn.boutlet.io/users/root/image.webp',
  width: 640,
  height: 480,
  blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
  renderCache: {
    version: 1,
    thumbnails: {
      sm: {
        key: 'users/root/thumb.webp',
        url: 'https://cdn.boutlet.io/users/root/thumb.webp',
        width: 160,
        height: 120,
      },
    },
    original: { url: 'https://cdn.boutlet.io/users/root/image.webp' },
    auditMetadata: 'secret-cache-audit',
  },
  bucket: 'secret-storage-bucket',
  ...overrides,
});
const quoteAvatar = (overrides: Record<string, unknown> = {}) => ({
  status: 'READY',
  isPublic: true,
  deletedAt: null,
  file: quoteFile(),
  renderCache: {
    version: 1,
    derivatives: {
      xs: {
        key: 'users/root/avatar.webp',
        url: 'https://cdn.boutlet.io/users/root/avatar.webp',
      },
    },
    internalMetadata: 'secret-avatar-cache',
  },
  extra: 'secret-avatar-extra',
  ...overrides,
});

function fixture({
  signals = [signal('signal-post')],
  bouts = [topic],
  missions = [{ ...mission, bout: topic }],
  rounds = [round('topic-round', null), round('mission-round', 'mission')],
  announcedBounties = [] as ReturnType<typeof round>[],
  hiddenIds = ['hidden-reference'],
  linkedPostOverrides = {} as Record<string, Record<string, unknown>>,
} = {}) {
  const calls: Array<{ name: string; args: any }> = [];
  const capture = (name: string, value: unknown) => async (args: unknown) => {
    calls.push({ name, args });
    return value;
  };
  const reader = {
    bout: { findMany: capture('bout.findMany', bouts) },
    mission: {
      findMany: capture('mission.findMany', missions),
      groupBy: capture('mission.groupBy', []),
    },
    signal: {
      findMany: capture('signal.findMany', signals),
      groupBy: async (args: any) => {
        calls.push({ name: 'signal.groupBy', args });
        return args.by.length === 1 ? [{ boutId: 'topic', _count: { _all: 8 } }] : [];
      },
    },
    $queryRaw: async (args: unknown) => {
      calls.push({ name: '$queryRaw', args });
      return rounds.map((round) => ({ id: round.id }));
    },
    bounty: {
      findMany: async (args: any) => {
        calls.push({ name: 'bounty.findMany', args });
        return args.select.budgetUnits ? rounds : announcedBounties;
      },
    },
    post: {
      groupBy: capture('post.groupBy', []),
      findMany: async (args: any) => {
        calls.push({ name: 'post.findMany', args });
        return args.where.id.in
          .filter((id: string) => !hiddenIds.includes(id))
          .map((id: string) => ({
            id,
            title: `${id} title`,
            previewText: `${id} preview`,
            lang: 'EN',
            publishedAt: now,
            thumbnailFile: quoteFile(),
            author: {
              displayName: 'Jin',
              handle: 'jin',
              currentAvatar: quoteAvatar(),
              email: 'secret-email',
            },
            privateAudit: 'secret-post-audit',
            ...linkedPostOverrides[id],
          }));
      },
    },
  };
  return {
    reader: reader as unknown as Parameters<typeof buildPostBoutContexts>[0],
    calls,
  };
}

test('choice metadata is bounded, publication-filtered and frozen to the Signal revision', async () => {
  const version = (id: string, scope: 'BOUT' | 'MISSION', targetId: string): any => ({
    id,
    scope,
    targetId,
    boutId: 'topic',
    missionId: scope === 'MISSION' ? targetId : null,
    ownerKey: `${scope}:${targetId}`,
    configHash: 'd'.repeat(64),
    publishedAt: past,
    prompt: 'Choose one',
    selectionRequired: true,
    resolutionMode: 'MANUAL',
    options: [
      { id: `${id}-a`, key: 'A', label: 'First', description: null, displayOrder: 0 },
      { id: `${id}-b`, key: 'B', label: 'Second', description: null, displayOrder: 1 },
    ],
    observationSpec: { secret: 'private-observation' },
    resolutions: [
      {
        id: 'private-result',
        version: 1,
        status: 'PROVISIONAL',
        publishedAt: null,
        rationale: 'unpublished-answer',
        resolvedByActorId: 'secret-reviewer',
      },
    ],
  });
  const rootChoice = version('root-choice', 'BOUT', 'topic');
  const currentChoice = version('current-choice', 'MISSION', 'mission');
  const oldChoice = version('old-choice', 'MISSION', 'mission');
  const frozenSignal: any = signal('signal-post');
  frozenSignal.bout = { ...topic, activeChoiceVersion: rootChoice };
  frozenSignal.mission = { ...mission, activeChoiceVersion: currentChoice };
  Object.assign(frozenSignal.revisions[0], {
    choiceVersion: oldChoice,
    selectedChoiceOptionId: 'old-choice-a',
  });
  const f = fixture({
    bouts: [{ ...topic, activeChoiceVersion: rootChoice }] as any,
    missions: [
      { ...mission, activeChoiceVersion: currentChoice, bout: frozenSignal.bout },
    ] as any,
    signals: [frozenSignal],
  });
  const contexts = await buildPostBoutContexts(
    f.reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { now },
  );
  assert.equal(contexts.get('topic-post')?.choice?.scope, 'BOUT');
  assert.equal(contexts.get('mission-post')?.choice?.versionId, 'current-choice');
  assert.equal(contexts.get('signal-post')?.choice?.versionId, 'old-choice');
  assert.equal(contexts.get('signal-post')?.choice?.selectedOptionId, 'old-choice-a');
  assert.equal(contexts.get('signal-post')?.choice?.resolution, null);
  const json = JSON.stringify([...contexts.values()]);
  assert.doesNotMatch(json, /private-observation|unpublished-answer|secret-reviewer/);
  assert.equal(f.calls.filter((c) => c.name === 'signal.findMany').length, 1);
  assert.equal(f.calls.filter((c) => c.name === 'mission.findMany').length, 1);
});

test('no-choice posts do not acquire a new choice UI payload', async () => {
  const f = fixture();
  const contexts = await buildPostBoutContexts(
    f.reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { now },
  );
  for (const context of contexts.values())
    assert.equal(Object.hasOwn(context, 'choice'), false);
});

test('a generated Bout feed Post is not quoted as its own original, while linked Missions still quote the Bout', async () => {
  const f = fixture({
    linkedPostOverrides: {
      'topic-post': {
        extra: {
          adminBoutFeedProjection: { version: 1, kind: 'BOUT', sourceId: 'topic' },
        },
      },
    },
  });
  const contexts = await buildPostBoutContexts(
    f.reader,
    [source('topic-post'), source('mission-post')],
    { now },
  );
  assert.equal(contexts.get('topic-post')?.role, 'BOUT');
  assert.equal(contexts.get('topic-post')?.quote, null);
  assert.equal(contexts.get('mission-post')?.quote?.kind, 'BOUT');
  assert.equal(contexts.get('mission-post')?.quote?.id, 'topic-post');
  assert.equal(
    JSON.stringify([...contexts.values()]).includes('adminBoutFeedProjection'),
    false,
  );
});

test('Bout representative content is never implicitly quoted regardless of legacy ownership metadata', async () => {
  for (const publicationOrigin of [
    'PLATFORM_PREPARED',
    'COMMUNITY_PROMOTED',
    'USER_CREATED',
  ] as const) {
    const f = fixture({ bouts: [{ ...topic, publicationOrigin }] });
    const contexts = await buildPostBoutContexts(f.reader, [source('topic-post')], {
      now,
    });
    assert.equal(contexts.get('topic-post')?.quote, null);
    assert.equal(contexts.get('topic-post')?.publicationOrigin, publicationOrigin);
  }
});

test('references require explicit internal Post URLs, with no text/HTML/embed inference', () => {
  const valid = [
    '/posts/first',
    'https://boutlet.io/posts/second/ko',
    'https://www.boutlet.io/posts/third?x=1',
  ];
  valid.forEach((url, index) =>
    assert.equal(referencedPostId(url), ['first', 'second', 'third'][index]),
  );
  [
    'https://evil.test/posts/no',
    'https://boutlet.io.evil.test/posts/no',
    '//boutlet.io/posts/no',
    'javascript:alert(1)',
    'http://boutlet.io/posts/no',
    'https://secret@boutlet.io/posts/no',
    'https://boutlet.io:8443/posts/no',
    'https://boutlet.io/posts/no/comments',
  ].forEach((url) => assert.equal(referencedPostId(url), null));
  assert.deepEqual(
    collectPostReferenceIds({
      id: 'source',
      originalPostId: 'original',
      document: {
        structure: {
          version: 1,
          blocks: [
            { type: 'paragraph', content: [{ type: 'text', text: valid[0] }] },
            {
              type: 'paragraph',
              content: [{ type: 'link', href: valid[0], children: [] }],
            },
            { type: 'quote', cite: valid[1], content: [] },
            { type: 'linkPreview', url: valid[2] },
            { type: 'html', html: `<a href="/posts/hidden-html">text</a>` },
            { type: 'embed', url: '/posts/hidden-widget' },
            { type: 'paywall', key: 'locked', structure: document.structure },
          ],
        },
      },
      paywalls: [
        {
          structure: {
            version: 1,
            blocks: [{ type: 'linkPreview', url: '/posts/accessible-paywall' }],
          },
        },
      ],
    }),
    ['original', 'first', 'second', 'third', 'accessible-paywall'],
  );
});

test('reference traversal remains bounded on large documents', () => {
  const refs = collectPostReferenceIds({
    id: 'source',
    document: {
      structure: {
        version: 1,
        blocks: Array.from({ length: 5000 }, (_, index) => ({
          type: 'linkPreview',
          url: `/posts/ref-${index}`,
        })),
      },
    },
  });
  assert.equal(refs.length, 12);
});

test('closed deadlines and inactive season recruitment never display OPEN', () => {
  const active = round('active', null);
  assert.equal(roundDisplayStatus(active, now), 'OPEN');
  assert.equal(roundDisplayStatus({ ...active, submissionsCloseAt: now }, now), 'CLOSED');
  assert.equal(roundDisplayStatus({ ...active, opensAt: future }, now), 'CLOSED');
  assert.equal(
    roundDisplayStatus(
      { ...active, seasonBout: { ...active.seasonBout, status: 'CLOSED' } },
      now,
    ),
    'CLOSED',
  );
  assert.equal(
    roundDisplayStatus(
      {
        ...active,
        seasonBout: { ...active.seasonBout, season: { ...season, status: 'REVIEWING' } },
      },
      now,
    ),
    'CLOSED',
  );
  assert.equal(
    roundDisplayStatus(
      {
        ...active,
        seasonBout: {
          ...active.seasonBout,
          season: { ...season, submissionsEndAt: now },
        },
      },
      now,
    ),
    'CLOSED',
  );
  const expired = { ...active, submissionsCloseAt: past };
  const reviewing = round('reviewing', null, 'REVIEWING');
  assert.ok(compareDisplayRounds(reviewing, expired, now) < 0);
  assert.ok(compareDisplayRounds(active, reviewing, now) < 0);
  const finalized = {
    ...round('older-finalized', null, 'FINALIZED'),
    opensAt: new Date('2026-09-01T00:00:00Z'),
  };
  assert.ok(
    compareDisplayRounds(expired, finalized, now) < 0,
    'newer closed round wins over older finalized round',
  );
});

test('batch hydration supplies role-specific rounds, safe references and lossless units', async () => {
  const { reader, calls } = fixture();
  const contexts = await buildPostBoutContexts(
    reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { userId: 'viewer', now },
  );
  assert.equal(contexts.get('topic-post').role, 'BOUT');
  assert.equal(contexts.get('topic-post').round.id, 'topic-round');
  assert.equal(contexts.get('mission-post').role, 'MISSION');
  assert.equal(contexts.get('mission-post').round.id, 'mission-round');
  const content = contexts.get('signal-post');
  assert.equal(content.role, 'SIGNAL');
  assert.equal(content.round.id, 'mission-round');
  assert.equal(content.round.budgetUnits, amount);
  assert.equal(content.round.maxAwardUnits, '900719925474099312345');
  assert.equal(content.round.submissionsCloseAt, future.toISOString());
  assert.equal(content.round.seasonSubmissionsEndAt, future.toISOString());
  assert.equal(content.signalCount, 8);
  assert.equal(content.evidenceCount, 2);
  assert.equal(content.contributionDelta, '두 자료의 기간을 직접 맞춰 비교했습니다.');
  assert.deepEqual(
    content.references.map((post) => post.id),
    ['reference'],
  );
  const serialized = JSON.stringify([...contexts]);
  assert.ok(!serialized.includes('secret-'));
  assert.ok(!serialized.includes('sourcePostUpdatedAt'));
  assert.equal(calls.length, 12);
  assert.equal(contexts.get('topic-post').connectedPostCount, 0);
  assert.equal(contexts.get('mission-post').connectedPostCount, 0);
  assert.equal(contexts.get('signal-post').connectedPostCount, undefined);
  assert.equal(contexts.get('topic-post').connectedMissionCount, 0);
  assert.equal(contexts.get('topic-post').connectedSignalCount, 0);
  assert.equal(contexts.get('mission-post').connectedMissionCount, undefined);
  assert.equal(contexts.get('mission-post').connectedSignalCount, 0);
  assert.equal(contexts.get('signal-post').connectedMissionCount, undefined);
  assert.equal(contexts.get('signal-post').connectedSignalCount, undefined);
  const linked = calls.find((call) => call.name === 'post.findMany').args;
  assert.deepEqual(Object.keys(linked.select).sort(), [
    'author',
    'extra',
    'i18n',
    'id',
    'lang',
    'lastEditedAt',
    'lastLocalizedAt',
    'previewText',
    'publishedAt',
    'thumbnailFile',
    'title',
  ]);
  assert.equal(
    calls.find((call) => call.name === 'mission.findMany').args.select.lang,
    true,
  );
  assert.equal(
    calls.find((call) => call.name === 'signal.findMany').args.select.mission.select.lang,
    true,
  );
  const counts = calls.find((call) => call.name === 'signal.groupBy').args;
  assert.equal(counts.where.status, 'ACTIVE');
  assert.equal(counts.where.post.status, 'PUBLISHED');
  assert.equal(counts.where.post.accessMode, 'FREE');
  assert.equal(counts.where.post.visibility, 'PUBLIC');
  assert.deepEqual(counts.where.post.paywalls, { none: { status: 'ACTIVE' } });
  assert.ok(JSON.stringify(counts.where).includes('blockedBy'));
  assert.ok(JSON.stringify(counts.where).includes('linkOnly'));
  assert.deepEqual(calls.find((call) => call.name === 'bounty.findMany').args.where.OR, [
    { boutId: 'topic', missionId: null },
    { boutId: 'topic', missionId: 'mission' },
  ]);
  for (const call of calls.slice(0, 3)) {
    const encoded = JSON.stringify(call.args.where);
    assert.ok(encoded.includes('redactedAt'));
    assert.ok(encoded.includes('isActive'));
    assert.ok(encoded.includes('blockedBy'));
  }
});

test('reads remain seven batches when many signals share one topic', async () => {
  const posts = Array.from({ length: 30 }, (_, index) => source(`signal-${index}`));
  const { reader, calls } = fixture({
    signals: posts.map((post) => signal(post.id)),
    bouts: [],
    missions: [],
  });
  const contexts = await buildPostBoutContexts(reader, posts, { now });
  assert.equal(contexts.size, 30);
  assert.equal(calls.length, 7);
  const ids = calls.find((call) => call.name === 'post.findMany').args.where.id.in;
  assert.equal(ids.filter((id: string) => id === 'topic-post').length, 1);
  assert.equal(ids.filter((id: string) => id === 'mission-post').length, 1);
});

test('publication origin determines each card and parent quote independently, never user privileges', async () => {
  const origins: BoutPublicationOrigin[] = [
    'PLATFORM_PREPARED',
    'COMMUNITY_PROMOTED',
    'USER_CREATED',
  ];
  for (const topicOrigin of origins) {
    for (const missionOrigin of origins) {
      const ownTopic = { ...topic, publicationOrigin: topicOrigin };
      const ownMission = { ...mission, publicationOrigin: missionOrigin };
      const { reader, calls } = fixture({
        bouts: [ownTopic],
        missions: [{ ...ownMission, bout: ownTopic }],
        signals: [{ ...signal('signal-post'), bout: ownTopic, mission: ownMission }],
        linkedPostOverrides: {
          original: {
            author: {
              displayName: 'Jin',
              handle: 'jin',
              currentAvatar: quoteAvatar(),
              role: 'ADMIN',
              affiliation: 'PLATFORM',
            },
          },
        },
      });
      const posts = [
        {
          ...source('topic-post'),
          originalPostId: 'original',
          author: { id: 'jin', role: 'ADMIN' },
        },
        source('mission-post'),
        source('signal-post'),
      ];
      const before = JSON.stringify(posts);
      const contexts = await buildPostBoutContexts(reader, posts, { now });
      const boutContext = contexts.get('topic-post');
      const missionContext = contexts.get('mission-post');
      const signalContext = contexts.get('signal-post');
      const topicPresentation = topicOrigin === 'USER_CREATED' ? 'PROFILE' : 'NONE';
      const missionPresentation = missionOrigin === 'USER_CREATED' ? 'PROFILE' : 'NONE';
      assert.equal(boutContext.publicationOrigin, topicOrigin);
      assert.equal(boutContext.authorPresentation, topicPresentation);
      assert.equal(boutContext.topic.authorPresentation, topicPresentation);
      assert.equal(boutContext.quote.kind, 'POST');
      assert.equal(boutContext.quote.authorPresentation, 'PROFILE');
      assert.equal(boutContext.quote.publicationOrigin, undefined);
      assert.equal(
        boutContext.quote.author.handle,
        'jin',
        'original Post keeps attribution',
      );
      assert.equal(missionContext.publicationOrigin, missionOrigin);
      assert.equal(missionContext.authorPresentation, missionPresentation);
      assert.equal(missionContext.mission.authorPresentation, missionPresentation);
      assert.equal(missionContext.topic.publicationOrigin, topicOrigin);
      assert.equal(missionContext.quote.publicationOrigin, topicOrigin);
      assert.equal(missionContext.quote.authorPresentation, topicPresentation);
      assert.equal(signalContext.authorPresentation, 'PROFILE');
      assert.equal(signalContext.publicationOrigin, undefined);
      assert.equal(signalContext.quote.publicationOrigin, missionOrigin);
      assert.equal(signalContext.quote.authorPresentation, missionPresentation);
      assert.equal(
        JSON.stringify(posts),
        before,
        'presentation never rewrites Post authorship',
      );
      const serialized = JSON.stringify([...contexts]);
      assert.ok(!serialized.includes('creatorActorId'));
      assert.ok(!serialized.includes('secret-'));
      assert.ok(!serialized.includes('ADMIN'));
      assert.ok(!serialized.includes('affiliation'));
      const topicSelect = calls.find((call) => call.name === 'bout.findMany').args.select;
      const missionSelect = calls.find((call) => call.name === 'mission.findMany').args
        .select;
      assert.equal(topicSelect.publicationOrigin, true);
      assert.equal(missionSelect.publicationOrigin, true);
      assert.equal(topicSelect.creatorActorId, undefined);
      assert.equal(missionSelect.creatorActorId, undefined);
      assert.equal(
        calls.find((call) => call.name === 'post.findMany').args.select.author.select
          .role,
        undefined,
      );
    }
  }
});

test('legacy origin data hides topic/task profiles but keeps Signal and source Post attribution', async () => {
  const { reader } = fixture();
  const contexts = await buildPostBoutContexts(
    reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { now },
  );
  assert.equal(contexts.get('topic-post').publicationOrigin, 'PLATFORM_PREPARED');
  assert.equal(contexts.get('topic-post').authorPresentation, 'NONE');
  assert.equal(contexts.get('topic-post').quote, null);
  assert.equal(contexts.get('mission-post').authorPresentation, 'NONE');
  assert.equal(contexts.get('mission-post').quote.authorPresentation, 'NONE');
  assert.equal(contexts.get('signal-post').authorPresentation, 'PROFILE');
  assert.equal(contexts.get('signal-post').quote.authorPresentation, 'NONE');
});

test('a Signal without Mission uses its Bout origin for the quote, not for Signal authorship', async () => {
  for (const publicationOrigin of [
    'PLATFORM_PREPARED',
    'COMMUNITY_PROMOTED',
    'USER_CREATED',
  ] as BoutPublicationOrigin[]) {
    const { reader } = fixture({
      bouts: [],
      missions: [],
      signals: [
        {
          ...signal('signal-post'),
          missionId: null,
          mission: null,
          bout: { ...topic, publicationOrigin },
        },
      ],
    });
    const context = (
      await buildPostBoutContexts(reader, [source('signal-post')], { now })
    ).get('signal-post');
    assert.equal(context.authorPresentation, 'PROFILE');
    assert.equal(context.publicationOrigin, undefined);
    assert.equal(context.quote.kind, 'BOUT');
    assert.equal(context.quote.publicationOrigin, publicationOrigin);
    assert.equal(
      context.quote.authorPresentation,
      publicationOrigin === 'USER_CREATED' ? 'PROFILE' : 'NONE',
    );
  }
});

test('role priority is Signal, then Mission, then Bout', async () => {
  const { reader } = fixture({
    bouts: [{ ...topic, rootPostId: 'signal-post' }],
    missions: [{ ...mission, postId: 'signal-post', bout: topic }],
  });
  const contexts = await buildPostBoutContexts(reader, [source('signal-post')], { now });
  assert.equal(contexts.get('signal-post').role, 'SIGNAL');
});

test('paid, private, masked or deleted sources cannot supply context or snapshot delta', async () => {
  for (const unavailable of [
    { ...source('signal-post'), accessMode: 'PREMIUM' },
    { ...source('signal-post'), accessMode: 'BLOCK_PAYWALL' },
    { ...source('signal-post'), visibility: 'PRIVATE' },
    { ...source('signal-post'), document: null },
    { ...source('signal-post'), deletedAt: now },
  ]) {
    const { reader, calls } = fixture();
    const contexts = await buildPostBoutContexts(reader, [unavailable], { now });
    assert.equal(contexts.size, 0);
    assert.equal(calls.length, 0);
  }
  const { reader, calls } = fixture();
  const contexts = await buildPostBoutContexts(reader, [source('signal-post')], {
    now,
    lockedPaywallPostIds: new Set(['signal-post']),
  });
  assert.equal(contexts.size, 0);
  assert.equal(calls.length, 0);
});

test('stale source revisions cannot expose contribution or evidence count', async () => {
  const changed = source('signal-post');
  changed.updatedAt = future;
  const { reader } = fixture();
  const contexts = await buildPostBoutContexts(reader, [changed], { now });
  assert.equal(contexts.get(changed.id).contributionDelta, null);
  assert.equal(contexts.get(changed.id).evidenceCount, null);
});

test('a restricted representative topic/mission Post hides the whole associated context', async () => {
  for (const hidden of ['topic-post', 'mission-post']) {
    const { reader } = fixture({ hiddenIds: [hidden] });
    const contexts = await buildPostBoutContexts(reader, [source('signal-post')], {
      now,
    });
    assert.equal(contexts.size, 0);
  }
});

test('only missing V2 schema errors fall back; unrelated storage failures still reject', async () => {
  for (const failure of [
    { code: 'P2021', meta: { table: 'public.bouts' } },
    { code: 'P2022', meta: { column: 'public.signal_revisions.contributionDelta' } },
    {
      code: 'P2010',
      meta: { code: '42P01', message: 'relation "bounties" does not exist' },
    },
  ]) {
    const { reader } = fixture();
    reader.bout.findMany = (async () => {
      throw failure;
    }) as typeof reader.bout.findMany;
    assert.equal(
      (await buildPostBoutContexts(reader, [source('signal-post')], { now })).size,
      0,
    );
  }
  for (const failure of [
    { code: 'P2021', meta: { table: 'public.posts' } },
    { code: 'P2022', meta: { column: 'unknown' } },
    { code: 'P1001', meta: { table: 'public.bouts' } },
    {
      code: 'P2010',
      meta: { code: '42P01', message: 'relation "posts" does not exist' },
    },
    {
      code: 'P2010',
      meta: { code: '42703', message: 'column b.opensAt does not exist' },
    },
    new Error('connection failed'),
  ]) {
    const { reader } = fixture();
    reader.bout.findMany = (async () => {
      throw failure;
    }) as typeof reader.bout.findMany;
    await assert.rejects(buildPostBoutContexts(reader, [source('signal-post')], { now }));
  }
});

test('round ranking binds target IDs and returns one ID per partition before hydration', async () => {
  let query: Prisma.Sql;
  const reader = {
    $queryRaw: async (value: Prisma.Sql) => {
      query = value;
      return [{ id: 'topic-round' }, { id: 'mission-round' }];
    },
  } as unknown as Parameters<typeof selectPostBoutRoundIds>[0];
  const maliciousId = "topic' OR true --";
  const ids = await selectPostBoutRoundIds(
    reader,
    [
      { boutId: maliciousId, missionId: null },
      { boutId: 'topic', missionId: 'mission' },
    ],
    now,
  );
  assert.deepEqual(ids, ['topic-round', 'mission-round']);
  assert.ok(query.sql.includes('ROW_NUMBER() OVER'));
  assert.ok(query.sql.includes('PARTITION BY b."boutId", b."missionId"'));
  assert.ok(query.sql.includes('ranked.rank = 1'));
  assert.ok(query.sql.includes('IS NOT DISTINCT FROM'));
  assert.ok(!query.sql.includes(maliciousId));
  assert.ok(query.values.includes(maliciousId));
  assert.ok(query.values.includes(null));
  assert.deepEqual(await selectPostBoutRoundIds(reader, [], now), []);
});

test('explicit quote is separate from the representative Post while legacy children quote their parent content', async () => {
  const { reader } = fixture({
    linkedPostOverrides: {
      'mission-post': {
        publishedAt: past,
        author: {
          displayName: 'Mission author',
          handle: 'mission-author',
          currentAvatar: null,
        },
        thumbnailFile: quoteFile({
          renderCache: {
            thumbnails: {
              sm: { url: 'https://cdn.boutlet.io/users/mission/thumb.webp' },
            },
          },
        }),
      },
    },
  });
  const contexts = await buildPostBoutContexts(
    reader,
    [
      { ...source('topic-post'), originalPostId: 'original' },
      source('mission-post'),
      source('signal-post'),
    ],
    { now },
  );
  const ownQuote = contexts.get('topic-post').quote;
  assert.equal(ownQuote.kind, 'POST');
  assert.equal(ownQuote.id, 'original');
  assert.equal(ownQuote.title, 'original title');
  assert.equal(ownQuote.previewText, 'original preview');
  assert.equal(ownQuote.lang, 'EN');
  assert.equal(ownQuote.publishedAt, now.toISOString());
  assert.deepEqual(ownQuote.author, {
    displayName: 'Jin',
    handle: 'jin',
    avatarUrl: 'https://cdn.boutlet.io/users/root/avatar.webp',
  });
  assert.deepEqual(ownQuote.thumbnail, {
    url: 'https://cdn.boutlet.io/users/root/thumb.webp',
    width: 160,
    height: 120,
    blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
  });
  const missionContext = contexts.get('mission-post');
  assert.equal(missionContext.topic.lang, 'KO');
  assert.equal(missionContext.quote.kind, 'BOUT');
  assert.equal(missionContext.quote.id, 'topic-post');
  assert.equal(missionContext.quote.title, 'topic-post title');
  assert.equal(missionContext.quote.previewText, 'topic-post preview');
  assert.equal(missionContext.quote.lang, 'EN');
  assert.equal(missionContext.quote.author.handle, 'jin');
  assert.deepEqual(missionContext.quote.thumbnail, ownQuote.thumbnail);
  const signalContext = contexts.get('signal-post');
  assert.equal(signalContext.quote.kind, 'MISSION');
  assert.equal(signalContext.quote.id, mission.postId);
  assert.equal(signalContext.quote.title, 'mission-post title');
  assert.equal(signalContext.quote.previewText, 'mission-post preview');
  assert.equal(signalContext.quote.lang, 'EN');
  assert.equal(signalContext.quote.publishedAt, past.toISOString());
  assert.deepEqual(signalContext.quote.author, {
    displayName: 'Mission author',
    handle: 'mission-author',
    avatarUrl: null,
  });
  assert.equal(
    signalContext.quote.thumbnail.url,
    'https://cdn.boutlet.io/users/mission/thumb.webp',
  );
  assert.ok(
    !collectPostReferenceIds(source('topic-post')).includes('topic-post'),
    'self quote is separate from explicit reference relationships',
  );
  const serialized = JSON.stringify([...contexts]);
  assert.ok(!serialized.includes('secret-'));
  assert.ok(!serialized.includes('renderCache'));
  assert.ok(!serialized.includes('publicUrl'));
  assert.ok(!serialized.includes('currentAvatar'));
  assert.ok(!serialized.includes('thumbnailFile'));
  assert.deepEqual(Object.keys(contexts.get('signal-post').references[0]).sort(), [
    'author',
    'id',
    'lang',
    'previewText',
    'title',
  ]);
});

test('a rootless Bout leaves Mission quote null while its Signal can still quote an accessible Mission Post', async () => {
  const rootless = { ...topic, rootPostId: null };
  const { reader } = fixture({
    bouts: [],
    missions: [{ ...mission, bout: rootless }],
    signals: [{ ...signal('signal-post'), bout: rootless }],
  });
  const contexts = await buildPostBoutContexts(
    reader,
    [source('mission-post'), source('signal-post')],
    { now },
  );
  for (const context of contexts.values()) {
    assert.ok(Object.hasOwn(context, 'quote'));
    assert.equal(context.topic.post, null);
    assert.equal(context.topic.title, topic.title);
    assert.equal(context.topic.lang, 'KO');
  }
  assert.equal(contexts.get('mission-post').quote, null);
  assert.equal(contexts.get('signal-post').quote.kind, 'MISSION');
  assert.equal(contexts.get('signal-post').quote.id, 'mission-post');
});

test('a Signal without a Mission quotes its Bout metadata and representative Post', async () => {
  const { reader } = fixture({
    bouts: [],
    missions: [],
    signals: [{ ...signal('signal-post'), missionId: null, mission: null }],
  });
  const contexts = await buildPostBoutContexts(reader, [source('signal-post')], { now });
  const quote = contexts.get('signal-post').quote;
  assert.equal(quote.kind, 'BOUT');
  assert.equal(quote.id, 'topic-post');
  assert.equal(quote.title, 'topic-post title');
  assert.equal(quote.previewText, 'topic-post preview');
  assert.equal(quote.lang, 'EN');
  assert.equal(quote.author.handle, 'jin');
});

test('a Mission without a representative Post yields an explicit null Signal quote', async () => {
  const { reader, calls } = fixture({
    bouts: [],
    missions: [],
    signals: [{ ...signal('signal-post'), mission: { ...mission, postId: null } }],
  });
  const contexts = await buildPostBoutContexts(reader, [source('signal-post')], { now });
  const context = contexts.get('signal-post');
  assert.ok(Object.hasOwn(context, 'quote'));
  assert.equal(context.quote, null);
  assert.equal(context.topic.post.id, 'topic-post');
  assert.equal(context.mission.post, null);
  assert.ok(
    !calls.find((call) => call.name === 'post.findMany').args.where.id.in.includes(null),
  );
});

test('quote thumbnails only expose ready public unsigned previews', () => {
  assert.equal(
    projectQuoteThumbnail(quoteFile()).url,
    'https://cdn.boutlet.io/users/root/thumb.webp',
  );
  assert.equal(projectQuoteThumbnail(quoteFile({ visibility: 'PUBLIC' })).width, 160);
  for (const changes of [
    { visibility: 'PRIVATE' },
    { visibility: 'PROTECTED' },
    { status: 'PROCESSING' },
    { status: 'DELETED' },
    { deletedAt: now },
    { nsfwStatus: 'BLOCKED' },
    { key: 'protected/users/root/image.webp' },
    {
      renderCache: {
        nsfwStatus: 'BLOCKED',
        original: { url: 'https://cdn.boutlet.io/users/root/image.webp' },
      },
    },
  ])
    assert.equal(projectQuoteThumbnail(quoteFile(changes)), null);
  const onlyProtected = quoteFile({
    publicUrl: 'https://cdn.boutlet.io/protected/users/image.webp',
    renderCache: {
      thumbnails: {
        sm: {
          key: 'protected/users/image.webp',
          url: 'https://cdn.boutlet.io/users/cached.webp',
        },
      },
      preview: { url: 'https://cdn.boutlet.io/users/image.webp?Signature=secret' },
      original: {
        url: 'https://cdn.boutlet.io/users/image.webp?X-Amz-Credential=secret',
      },
    },
  });
  assert.equal(projectQuoteThumbnail(onlyProtected), null);
  const video = quoteFile({
    kind: 'VIDEO',
    mimeType: 'video/mp4',
    publicUrl: 'https://cdn.boutlet.io/users/video.mp4',
    renderCache: { original: { url: 'https://cdn.boutlet.io/users/video.mp4' } },
  });
  assert.equal(
    projectQuoteThumbnail(video),
    null,
    'a video original is not an image thumbnail',
  );
});

test('quote URL validation rejects private/protected paths, signed URLs and non-HTTPS schemes', () => {
  for (const value of [
    '/users/image.webp',
    '//cdn.boutlet.io/users/image.webp',
    'javascript:alert(1)',
    'data:image/png;base64,private',
    'blob:https://boutlet.io/private',
    'http://cdn.boutlet.io/users/image.webp',
    'https://user:secret@cdn.boutlet.io/users/image.webp',
    'https://cdn.boutlet.io/protected/users/image.webp',
    'https://cdn.boutlet.io/%70rotected%2fusers/image.webp',
    'https://cdn.boutlet.io/private/users/image.webp',
    'https://cdn.boutlet.io/users/image.webp?Policy=secret',
    'https://cdn.boutlet.io/users/image.webp?Key-Pair-Id=secret',
    'https://cdn.boutlet.io/users/image.webp?X-Amz-Signature=secret',
    'https://cdn.boutlet.io/users/image.webp?X-Goog-Signature=secret',
    'https://cdn.boutlet.io/users/image.webp?sig=secret',
    'https://cdn.boutlet.io/users/image.webp?token=secret',
  ])
    assert.equal(publicQuoteMediaUrl(value), null);
  assert.equal(
    publicQuoteMediaUrl('https://cdn.boutlet.io/users/image.webp?width=96'),
    'https://cdn.boutlet.io/users/image.webp?width=96',
  );
});

test('blocked/private/deleted thumbnail and avatar media disappear from quote without raw metadata', async () => {
  for (const avatarChanges of [
    { file: quoteFile({ nsfwStatus: 'BLOCKED' }) },
    { file: quoteFile({ visibility: 'PROTECTED' }) },
    { file: quoteFile({ deletedAt: now }) },
    { isPublic: false },
    { status: 'FAILED' },
    { deletedAt: now },
    {
      renderCache: {
        nsfwStatus: 'BLOCKED',
        derivatives: { xs: { url: 'https://cdn.boutlet.io/users/blocked.webp' } },
      },
    },
    {
      renderCache: {
        derivatives: { xs: { url: 'https://cdn.boutlet.io/protected/avatar.webp' } },
      },
    },
  ]) {
    const { reader } = fixture({
      linkedPostOverrides: {
        'mission-post': {
          author: {
            displayName: 'Root author',
            handle: 'root',
            currentAvatar: quoteAvatar(avatarChanges),
            email: 'secret-email',
          },
          thumbnailFile: quoteFile({ nsfwStatus: 'BLOCKED' }),
        },
      },
    });
    const contexts = await buildPostBoutContexts(reader, [source('signal-post')], {
      now,
    });
    const quote = contexts.get('signal-post').quote;
    assert.equal(quote.author.avatarUrl, null);
    assert.equal(quote.thumbnail, null);
    assert.ok(!JSON.stringify(quote).includes('secret-'));
    assert.ok(!JSON.stringify(quote).includes('blocked.webp'));
  }
});

test('a root becoming inaccessible between role and linked reads removes every associated context and quote', async () => {
  for (const reason of [
    'private',
    'deleted',
    'inactive-author',
    'blocked-author',
    'private-channel',
    'premium',
    'active-paywall',
  ]) {
    // The first role read succeeded; the second ACL-filtered root read now returns no row.
    const { reader, calls } = fixture({ hiddenIds: ['topic-post'] });
    const contexts = await buildPostBoutContexts(
      reader,
      [source('topic-post'), source('mission-post'), source('signal-post')],
      { userId: 'viewer', now },
    );
    assert.equal(contexts.size, 0, reason);
    const linkedQuery = calls.find((call) => call.name === 'post.findMany').args;
    assert.equal(linkedQuery.where.status, 'PUBLISHED');
    assert.equal(linkedQuery.where.visibility, 'PUBLIC');
    assert.equal(linkedQuery.where.accessMode, 'FREE');
    assert.equal(linkedQuery.where.deletedAt, null);
    assert.deepEqual(linkedQuery.where.author, { isActive: true, deletedAt: null });
    assert.deepEqual(linkedQuery.where.paywalls, { none: { status: 'ACTIVE' } });
    assert.ok(JSON.stringify(linkedQuery.where.AND).includes('blockedBy'));
    assert.ok(JSON.stringify(linkedQuery.where.AND).includes('"visibility":"PUBLIC"'));
    assert.ok(JSON.stringify(linkedQuery.where.AND).includes('"linkOnly":false'));
  }
});

test('explicit quote targets are batch-loaded with their own role and publication policy', async () => {
  for (const kind of ['POST', 'BOUT', 'MISSION', 'SIGNAL'] as const) {
    const targetBout = {
      ...topic,
      id: 'quoted-bout',
      rootPostId: 'quoted',
      publicationOrigin: 'USER_CREATED' as const,
    };
    const targetMission = {
      ...mission,
      id: 'quoted-mission',
      postId: 'quoted',
      publicationOrigin: 'PLATFORM_PREPARED' as const,
      bout: topic,
    };
    const f = fixture({
      bouts: kind === 'BOUT' ? [topic, targetBout] : [topic],
      missions:
        kind === 'MISSION'
          ? [{ ...mission, bout: topic }, targetMission]
          : [{ ...mission, bout: topic }],
      signals:
        kind === 'SIGNAL'
          ? [signal('signal-post'), signal('quoted')]
          : [signal('signal-post')],
    });
    const posts = [
      { ...source('topic-post'), originalPostId: 'quoted' },
      { ...source('mission-post'), originalPostId: 'quoted' },
      { ...source('signal-post'), originalPostId: 'quoted' },
    ];
    const before = JSON.stringify(posts);
    const contexts = await buildPostBoutContexts(f.reader, posts, { now });
    for (const post of posts) {
      assert.equal(contexts.get(post.id)?.quote?.id, 'quoted');
      assert.equal(contexts.get(post.id)?.quote?.kind, kind);
      assert.equal(contexts.get(post.id)?.quote?.title, 'quoted title');
      assert.equal(contexts.get(post.id)?.quote?.previewText, 'quoted preview');
      assert.equal(
        contexts.get(post.id)?.quote?.authorPresentation,
        kind === 'MISSION' ? 'NONE' : 'PROFILE',
      );
    }
    assert.equal(JSON.stringify(posts), before, 'no source document or Revision writes');
    assert.equal(f.calls.length, 12);
    assert.ok(f.calls[0].args.where.rootPostId.in.includes('quoted'));
    assert.equal(
      f.calls
        .find((call) => call.name === 'post.findMany')
        ?.args.where.id.in.filter((id: string) => id === 'quoted').length,
      1,
    );
  }
});

test('access-filtered explicit quotes never fall back to parent metadata or another parent Post', async () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
    const id =
      role === 'BOUT'
        ? 'topic-post'
        : role === 'MISSION'
          ? 'mission-post'
          : 'signal-post';
    const f = fixture({ hiddenIds: ['hidden-explicit'] });
    const context = (
      await buildPostBoutContexts(
        f.reader,
        [{ ...source(id), originalPostId: 'hidden-explicit' }],
        { now },
      )
    ).get(id);
    assert.equal(context?.role, role);
    assert.equal(context?.quote, null);
    assert.ok(!context?.references.some((ref) => ref.id === 'hidden-explicit'));
  }
});

test('self quotes are suppressed for every role and only absent explicit IDs use legacy parent links', () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
    const parent = {
      role,
      boutPostId: 'bout-post',
      missionPostId: 'mission-post',
      hasMission: role === 'SIGNAL',
    };
    assert.equal(selectPostQuoteId({ id: 'self', originalPostId: 'self' }, parent), null);
    assert.equal(
      selectPostQuoteId({ id: 'self', originalPostId: 'chosen' }, parent),
      'chosen',
    );
    assert.equal(
      selectPostQuoteId({ id: 'self', originalPostId: null }, parent),
      role === 'BOUT' ? null : role === 'SIGNAL' ? 'mission-post' : 'bout-post',
    );
  }
});

const announcedBudget = (overrides: Record<string, unknown> = {}) => ({
  version: 1,
  bountyId: 'announced-bounty',
  boutId: 'topic',
  missionId: null,
  publishedAt: past.toISOString(),
  budgetUnits: '100000000',
  unitSymbol: 'BOUT',
  unitDecimals: 6,
  ...overrides,
});

test('public bounty snapshots retain their announced amount without exposing unrelated data', async () => {
  for (const status of ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED']) {
    const announced = {
      ...round('announced-bounty', null, status),
      budgetUnits: new Prisma.Decimal('999000000'),
    };
    const f = fixture({
      rounds: [],
      announcedBounties: [announced],
      linkedPostOverrides: {
        'topic-post': {
          extra: {
            secretAdminData: 'secret-admin-budget',
            adminBoutBountyBudget: announcedBudget(),
          },
        },
      },
    });
    const contexts = await buildPostBoutContexts(f.reader, [source('topic-post')], {
      now,
    });
    const context = contexts.get('topic-post');
    assert.equal(context?.round, null);
    assert.deepEqual(context?.bountyBudget, {
      budgetUnits: '100000000',
      unitSymbol: 'BOUT',
      unitDecimals: 6,
      status,
      submissionsCloseAt: future.toISOString(),
    });
    const serialized = JSON.stringify(context);
    assert.doesNotMatch(serialized, /999000000|announced-bounty|secret-|rubric/);
    const lookup = f.calls.find((c) => c.name === 'bounty.findMany')!.args;
    assert.deepEqual(lookup.where.OR, [
      { id: 'announced-bounty', boutId: 'topic', missionId: null },
    ]);
    assert.deepEqual(lookup.select, {
      id: true,
      boutId: true,
      missionId: true,
      status: true,
      opensAt: true,
      submissionsCloseAt: true,
      seasonBout: {
        select: {
          status: true,
          season: {
            select: {
              unitSymbol: true,
              unitDecimals: true,
              status: true,
              submissionsEndAt: true,
            },
          },
        },
      },
    });
    assert.equal(lookup.take, 1);
    assert.deepEqual(lookup.where.status.in, [
      'OPEN',
      'REVIEWING',
      'FINALIZING',
      'FINALIZED',
    ]);
    assert.deepEqual(lookup.where.opensAt, { lte: now });
    assert.deepEqual(lookup.where.activePolicyVersion, {
      publishedAt: { not: null, lte: now },
    });
    assert.deepEqual(lookup.where.seasonBout.status.in, ['ACTIVE', 'CLOSED']);
    assert.deepEqual(lookup.where.seasonBout.season.startsAt, { lte: now });
    assert.ok(!lookup.where.seasonBout.season.status.in.includes('DRAFT'));
    assert.ok(!lookup.where.seasonBout.season.status.in.includes('SCHEDULED'));
  }
});

test('public round metadata retains an earlier season cutoff without replacing its own submission deadline', async () => {
  const seasonEndAt = new Date(now.getTime() + 60_000);
  for (const missionId of [null, 'mission']) {
    const postId = missionId ? 'mission-post' : 'topic-post';
    const selectedRound = {
      ...round('public-round', missionId),
      seasonBout: {
        status: 'ACTIVE',
        season: { ...season, submissionsEndAt: seasonEndAt },
      },
    };
    for (const [readAt, expectedStatus] of [
      [now, 'OPEN'],
      [seasonEndAt, 'CLOSED'],
    ] as const) {
      const f = fixture({ rounds: [selectedRound] });
      const context = (
        await buildPostBoutContexts(f.reader, [source(postId)], { now: readAt })
      ).get(postId);
      assert.equal(context?.round?.submissionsCloseAt, future.toISOString());
      assert.equal(context?.round?.seasonSubmissionsEndAt, seasonEndAt.toISOString());
      assert.equal(context?.round?.status, expectedStatus);
    }
  }
});

test('budget-only Bout and Mission contexts retain closure when an OPEN round or its season has expired', async () => {
  const beforeNow = new Date(now.getTime() - 1);
  for (const missionId of [null, 'mission']) {
    const postId = missionId ? 'mission-post' : 'topic-post';
    for (const [submissionsCloseAt, seasonEndAt] of [
      [beforeNow, future],
      [now, future],
      [future, beforeNow],
      [future, now],
    ]) {
      const announced = {
        ...round('announced-bounty', missionId),
        submissionsCloseAt,
        seasonBout: {
          status: 'ACTIVE',
          season: { ...season, submissionsEndAt: seasonEndAt },
        },
      };
      const f = fixture({
        rounds: [],
        announcedBounties: [announced],
        linkedPostOverrides: {
          [postId]: {
            extra: { adminBoutBountyBudget: announcedBudget({ missionId }) },
          },
        },
      });
      const context = (
        await buildPostBoutContexts(f.reader, [source(postId)], { now })
      ).get(postId);
      assert.equal(context?.round, null);
      assert.equal(context?.bountyBudget?.budgetUnits, '100000000');
      assert.equal(context?.bountyBudget?.status, 'CLOSED');
      assert.equal(
        context?.bountyBudget?.submissionsCloseAt,
        new Date(
          Math.min(submissionsCloseAt.getTime(), seasonEndAt.getTime()),
        ).toISOString(),
      );
      assert.doesNotMatch(JSON.stringify(context), /announced-bounty|secret-|rubric/);
    }
  }
});

test('budget-only contexts preserve lifecycle states and allow the next open recruitment to replace expired metadata', async () => {
  for (const status of ['REVIEWING', 'FINALIZING', 'FINALIZED']) {
    const f = fixture({
      rounds: [],
      announcedBounties: [round('announced-bounty', null, status)],
      linkedPostOverrides: {
        'topic-post': { extra: { adminBoutBountyBudget: announcedBudget() } },
      },
    });
    const context = (
      await buildPostBoutContexts(f.reader, [source('topic-post')], { now })
    ).get('topic-post');
    assert.equal(context?.round, null);
    assert.equal(context?.bountyBudget?.status, status);
  }
  const f = fixture({
    rounds: [round('new-round', null)],
    announcedBounties: [{ ...round('announced-bounty', null), submissionsCloseAt: past }],
    linkedPostOverrides: {
      'topic-post': { extra: { adminBoutBountyBudget: announcedBudget() } },
    },
  });
  const context = (
    await buildPostBoutContexts(f.reader, [source('topic-post')], { now })
  ).get('topic-post');
  assert.equal(context?.bountyBudget?.status, 'CLOSED');
  assert.equal(context?.round?.id, 'new-round');
  assert.equal(context?.round?.status, 'OPEN');
});

test('persisted draft snapshots never expose budget or bounty data on public Bout, Mission or Signal', async () => {
  const f = fixture({
    rounds: [],
    // Return draft records even though the production query excludes them, to
    // verify the final projection cannot trust stale announcement metadata.
    announcedBounties: [
      round('draft-bout-bounty', null, 'DRAFT'),
      round('draft-mission-bounty', 'mission', 'DRAFT'),
    ],
    linkedPostOverrides: {
      'topic-post': {
        extra: {
          adminBoutBountyBudget: announcedBudget({ bountyId: 'draft-bout-bounty' }),
        },
      },
      'mission-post': {
        extra: {
          adminBoutBountyBudget: announcedBudget({
            bountyId: 'draft-mission-bounty',
            missionId: 'mission',
          }),
        },
      },
      'signal-post': {
        extra: { adminBoutBountyBudget: announcedBudget() },
      },
    },
  });
  const contexts = await buildPostBoutContexts(
    f.reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { now },
  );
  for (const context of contexts.values()) {
    assert.equal(context.bountyBudget, null);
    assert.equal(context.round, null);
  }
  assert.doesNotMatch(
    JSON.stringify([...contexts.values()]),
    /100000000|draft-bout-bounty|draft-mission-bounty|budgetUnits|rubric|DRAFT/,
  );
  const lookup = f.calls.find((call) => call.name === 'bounty.findMany')!.args;
  assert.ok(!lookup.where.status.in.includes('DRAFT'));
  assert.ok(!Object.hasOwn(lookup.select, 'budgetUnits'));
  assert.ok(!Object.hasOwn(lookup.select, 'activePolicyVersion'));
});

test('an unpublished draft snapshot cannot replace a valid public recruitment budget', async () => {
  const f = fixture({
    rounds: [round('public-round', null)],
    announcedBounties: [round('draft-bounty', null, 'DRAFT')],
    linkedPostOverrides: {
      'topic-post': {
        extra: { adminBoutBountyBudget: announcedBudget({ bountyId: 'draft-bounty' }) },
      },
    },
  });
  const context = (
    await buildPostBoutContexts(f.reader, [source('topic-post')], { now })
  ).get('topic-post');
  assert.equal(context?.bountyBudget, null);
  assert.equal(context?.round?.id, 'public-round');
  assert.equal(context?.round?.budgetUnits, amount);
  assert.equal(context?.round?.status, 'OPEN');
});

test('published budgets remain isolated to their own Bout or Mission and never appear on Signal', async () => {
  const f = fixture({
    rounds: [],
    announcedBounties: [round('announced-bounty', 'mission', 'OPEN')],
    linkedPostOverrides: {
      'mission-post': {
        extra: { adminBoutBountyBudget: announcedBudget({ missionId: 'mission' }) },
      },
    },
  });
  const contexts = await buildPostBoutContexts(
    f.reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { now },
  );
  assert.equal(contexts.get('topic-post')?.bountyBudget, null);
  assert.equal(contexts.get('signal-post')?.bountyBudget, null);
  assert.equal(contexts.get('mission-post')?.bountyBudget?.budgetUnits, '100000000');
});

test('draft, missing, canceled, inaccessible, foreign-target or incompatible announced bounties suppress their budgets', async () => {
  for (const announcedBounties of [
    [],
    [round('announced-bounty', null, 'DRAFT')],
    [round('announced-bounty', null, 'CANCELED')],
    [round('announced-bounty', 'mission', 'OPEN')],
    [
      {
        ...round('announced-bounty', null, 'OPEN'),
        seasonBout: { status: 'SCHEDULED', season: { ...season, unitDecimals: 18 } },
      },
    ],
    [
      {
        ...round('announced-bounty', null, 'OPEN'),
        seasonBout: { status: 'SCHEDULED', season: { ...season, unitSymbol: 'USD' } },
      },
    ],
  ]) {
    const f = fixture({
      rounds: [],
      announcedBounties,
      linkedPostOverrides: {
        'topic-post': { extra: { adminBoutBountyBudget: announcedBudget() } },
      },
    });
    const contexts = await buildPostBoutContexts(f.reader, [source('topic-post')], {
      now,
    });
    assert.equal(contexts.get('topic-post')?.bountyBudget, null);
  }
  const hidden = fixture({
    rounds: [],
    hiddenIds: ['topic-post'],
    announcedBounties: [round('announced-bounty', null, 'OPEN')],
    linkedPostOverrides: {
      'topic-post': { extra: { adminBoutBountyBudget: announcedBudget() } },
    },
  });
  assert.equal(
    (await buildPostBoutContexts(hidden.reader, [source('topic-post')], { now })).size,
    0,
  );
  assert.equal(
    hidden.calls.some((c) => c.name === 'bounty.findMany'),
    false,
  );
});

test('Bout, Mission and Signal context parents, quotes and references carry bounded translations', async () => {
  const translated = (id: string) => ({
    lastEditedAt: now,
    lastLocalizedAt: now,
    i18n: {
      title: { en: `${id} title`, ko: `${id} 번역 제목`, ja: `${id} 翻訳タイトル` },
      previewText: { en: `${id} preview`, ko: `${id} 번역 요약`, ja: `${id} 翻訳概要` },
      contentText: { ko: 'FULL_TRANSLATED_BODY_SECRET' },
      internalMetadata: 'TRANSLATION_AUDIT_SECRET',
    },
  });
  const f = fixture({
    linkedPostOverrides: Object.fromEntries(
      ['topic-post', 'mission-post', 'reference', 'hidden-reference'].map((id) => [
        id,
        translated(id),
      ]),
    ),
  });
  const result = await buildPostBoutContexts(
    f.reader,
    [source('topic-post'), source('mission-post'), source('signal-post')],
    { now },
  );
  for (const [postId, role] of [
    ['topic-post', 'BOUT'],
    ['mission-post', 'MISSION'],
    ['signal-post', 'SIGNAL'],
  ]) {
    const context = result.get(postId)!;
    assert.equal(context.role, role);
    assert.equal(context.topic.post?.i18n?.title?.ko, 'topic-post 번역 제목');
    assert.equal(context.topic.post?.i18n?.title?.ja, 'topic-post 翻訳タイトル');
    assert.equal(context.topic.post?.i18n?.previewText, undefined);
    if (role !== 'BOUT') {
      assert.equal(context.mission?.post?.i18n?.title?.ko, 'mission-post 번역 제목');
      assert.equal(context.mission?.post?.i18n?.previewText, undefined);
    }
    const reference = context.references.find(({ id }) => id === 'reference')!;
    assert.equal(reference.i18n?.title?.ko, 'reference 번역 제목');
    assert.equal(reference.i18n?.previewText?.ja, 'reference 翻訳概要');
    assert.equal(
      context.references.some(({ id }) => id === 'hidden-reference'),
      false,
    );
    assert.doesNotMatch(JSON.stringify(context), /SECRET|hidden-reference 번역/);
  }
  assert.equal(
    result.get('mission-post')!.quote!.i18n?.title?.ko,
    'topic-post 번역 제목',
  );
  assert.equal(
    result.get('signal-post')!.quote!.i18n?.previewText?.ja,
    'mission-post 翻訳概要',
  );
  const select = f.calls.find(({ name }) => name === 'post.findMany')!.args.select;
  assert.equal(select.i18n, true);
  assert.equal(select.lastEditedAt, true);
  assert.equal(select.lastLocalizedAt, true);
  assert.equal(select.document, undefined);
  assert.equal(select.contentText, undefined);
});

test('discovery summary rows retain Bout, Mission and Signal contexts with a real minimal document', async () => {
  const f = fixture();
  const posts = ['topic-post', 'mission-post', 'signal-post'].map((id) => ({
    ...source(id),
    document: { id: `document-${id}`, structure: { version: 1, blocks: [] } },
  }));
  const contexts = await buildPostBoutContexts(f.reader, posts, { now });
  assert.equal(contexts.get('topic-post')?.role, 'BOUT');
  assert.equal(contexts.get('mission-post')?.role, 'MISSION');
  assert.equal(contexts.get('signal-post')?.role, 'SIGNAL');
  assert.equal(contexts.get('mission-post')?.quote?.id, 'topic-post');
  assert.equal(contexts.get('signal-post')?.quote?.id, 'mission-post');
});
