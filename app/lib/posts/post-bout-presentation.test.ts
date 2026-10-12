import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';

import {
  getPostAuthorPresentation,
  getPostBoutBody,
  getPostBoutBountyAmount,
  getPostBoutContextPath,
  getPostBoutQuote,
  getPostBoutRoundState,
  getPostFeedPresentation,
  getPostQuoteAuthorPresentation,
  type PostBoutContext,
} from './post-bout-presentation';

const context: PostBoutContext = {
  role: 'BOUT',
  topic: {
    id: 'bout',
    title: 'Topic metadata',
    summary: 'Topic summary',
    lang: 'ko',
    post: { id: 'root-post', title: 'Original post title', lang: 'ja' },
  },
  mission: null,
  season: { id: 'season', ordinal: 0, name: 'Season 0' },
  round: {
    id: 'round',
    title: 'Round',
    status: 'OPEN',
    submissionsCloseAt: '2026-10-20T14:59:00Z',
    budgetUnits: '1000000000',
    maxAwardUnits: '120000000',
    unitSymbol: 'R',
    unitDecimals: 6,
  },
  signalCount: null,
  evidenceCount: 2,
  contributionDelta: 'Compared two screens',
  references: [],
};
const mission: NonNullable<PostBoutContext['mission']> = {
  id: 'mission',
  title: 'Compare signing screens',
  description: 'Record how both signing screens explain permissions',
  post: { id: 'mission-post', title: 'Original Mission post title', lang: 'en' },
};
const post = {
  id: 'root-post',
  title: 'Original post title',
  previewText: 'Original post preview',
  lang: 'ja',
  publishedAt: '2026-10-11T01:00:00Z',
  author: {
    displayName: 'Original writer',
    handle: 'writer',
    currentAvatar: { renderCache: { derivatives: { md: { url: '/avatar.jpg' } } } },
  },
  thumbnailFileId: 'cover',
  thumbnailFile: { renderCache: { version: 1, preview: { url: '/old-cover.jpg' } } },
  boutContext: context,
} as unknown as SafePost;

it('uses normal expandable cards for Bout and Mission without changing ordinary ARTICLE or Signal formats', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
      assert.equal(
        getPostFeedPresentation({ type, boutContext: { ...context, role } }),
        type === 'ARTICLE' && role === 'SIGNAL' ? 'article' : 'note',
      );
    }
    assert.equal(
      getPostFeedPresentation({ type, boutContext: null }),
      type === 'ARTICLE' ? 'article' : 'note',
    );
    assert.equal(
      getPostFeedPresentation({ type, boutContext: undefined }),
      type === 'ARTICLE' ? 'article' : 'note',
    );
  }
});

it('uses publication policy rather than user roles, preserving ordinary Post and Signal attribution', () => {
  assert.equal(getPostAuthorPresentation({ boutContext: null }), 'PROFILE');
  assert.equal(getPostAuthorPresentation({ boutContext: undefined }), 'PROFILE');
  assert.equal(
    getPostAuthorPresentation({
      boutContext: { ...context, role: 'SIGNAL', authorPresentation: 'NONE' },
    }),
    'PROFILE',
  );
  for (const role of ['BOUT', 'MISSION'] as const) {
    const scoped = { ...context, role, mission };
    assert.equal(getPostAuthorPresentation({ boutContext: scoped }), 'NONE');
    for (const publicationOrigin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const)
      assert.equal(
        getPostAuthorPresentation({ boutContext: { ...scoped, publicationOrigin } }),
        'NONE',
      );
    assert.equal(
      getPostAuthorPresentation({
        boutContext: { ...scoped, publicationOrigin: 'USER_CREATED' },
      }),
      'PROFILE',
    );
    assert.equal(
      getPostAuthorPresentation({
        boutContext: {
          ...scoped,
          publicationOrigin: 'USER_CREATED',
          authorPresentation: 'NONE',
        },
      }),
      'NONE',
    );
    for (const authorPresentation of ['UNRECOGNIZED', null])
      assert.equal(
        getPostAuthorPresentation({
          boutContext: {
            ...scoped,
            publicationOrigin: 'USER_CREATED',
            authorPresentation,
          } as unknown as PostBoutContext,
        }),
        'NONE',
      );
  }
  assert.equal(
    getPostAuthorPresentation({
      boutContext: {
        ...context,
        topic: { ...context.topic, publicationOrigin: 'USER_CREATED' },
      },
    }),
    'PROFILE',
  );
  assert.equal(
    getPostAuthorPresentation({
      boutContext: {
        ...context,
        role: 'MISSION',
        mission: { ...mission, publicationOrigin: 'USER_CREATED' },
      },
    }),
    'PROFILE',
  );
});

it('publication origin hides platform profiles even when explicit presentation metadata conflicts', () => {
  for (const publicationOrigin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const) {
    for (const role of ['BOUT', 'MISSION'] as const) {
      assert.equal(
        getPostAuthorPresentation({
          boutContext: {
            ...context,
            role,
            mission,
            publicationOrigin,
            authorPresentation: 'PROFILE',
          },
        }),
        'NONE',
      );
      const publication = { publicationOrigin, authorPresentation: 'PROFILE' as const };
      assert.equal(
        getPostAuthorPresentation({
          boutContext: {
            ...context,
            role,
            topic: { ...context.topic, ...publication },
            mission: { ...mission, ...publication },
          },
        }),
        'NONE',
      );
    }
    const quote = getPostBoutQuote(post)!;
    for (const kind of ['BOUT', 'MISSION'] as const)
      assert.equal(
        getPostQuoteAuthorPresentation({
          ...quote,
          kind,
          publicationOrigin,
          authorPresentation: 'PROFILE',
        }),
        'NONE',
      );
    assert.equal(
      getPostAuthorPresentation({
        boutContext: {
          ...context,
          role: 'SIGNAL',
          publicationOrigin,
          authorPresentation: 'NONE',
        },
      }),
      'PROFILE',
    );
  }
});

it('resolves each quoted entity independently and never hides original Post or Signal authors', () => {
  const quote = getPostBoutQuote(post)!;
  for (const kind of ['POST', 'SIGNAL'] as const)
    assert.equal(
      getPostQuoteAuthorPresentation({ ...quote, kind, authorPresentation: 'NONE' }),
      'PROFILE',
    );
  for (const kind of ['BOUT', 'MISSION'] as const) {
    assert.equal(getPostQuoteAuthorPresentation({ ...quote, kind }), 'NONE');
    assert.equal(
      getPostQuoteAuthorPresentation({
        ...quote,
        kind,
        publicationOrigin: 'USER_CREATED',
      }),
      'PROFILE',
    );
    assert.equal(
      getPostQuoteAuthorPresentation({
        ...quote,
        kind,
        authorPresentation: 'NONE',
        publicationOrigin: 'USER_CREATED',
      }),
      'NONE',
    );
  }
  const fallback = getPostBoutQuote({
    ...post,
    boutContext: {
      ...context,
      role: 'SIGNAL',
      authorPresentation: 'PROFILE',
      mission: {
        ...mission,
        authorPresentation: 'NONE',
        publicationOrigin: 'PLATFORM_PREPARED',
      },
    },
  });
  assert.equal(fallback?.authorPresentation, 'NONE');
  assert.equal(fallback?.publicationOrigin, 'PLATFORM_PREPARED');
  const topic = getPostBoutQuote({
    ...post,
    boutContext: {
      ...context,
      role: 'MISSION',
      authorPresentation: 'NONE',
      topic: {
        ...context.topic,
        authorPresentation: 'PROFILE',
        publicationOrigin: 'USER_CREATED',
      },
    },
  });
  assert.equal(topic?.authorPresentation, 'PROFILE');
  assert.equal(topic?.publicationOrigin, 'USER_CREATED');
});

it('keeps Bout metadata separate from its root Post and does not mutate either', () => {
  const original = JSON.stringify(post);
  assert.deepEqual(getPostBoutBody(post), {
    title: 'Topic metadata',
    summary: 'Topic summary',
    lang: 'ko',
  });
  const quote = getPostBoutQuote(post);
  assert.equal(quote?.kind, 'POST');
  assert.equal(quote?.id, 'root-post');
  assert.equal(quote?.title, post.title);
  assert.equal(quote?.previewText, post.previewText);
  assert.equal(quote?.author?.displayName, 'Original writer');
  assert.equal(quote?.author?.avatarUrl, '/avatar.jpg');
  assert.equal(quote?.lang, 'ja');
  assert.equal(JSON.stringify(post), original);
});

it('uses the hydrated quote author and media without falling back to current-post metadata', () => {
  const source = {
    kind: 'BOUT' as const,
    id: 'another-root',
    title: 'Linked Bout',
    previewText: 'Linked Bout summary',
    lang: 'ko',
    publishedAt: null,
    author: { displayName: 'Source writer', handle: 'source', avatarUrl: null },
    thumbnail: null,
  };
  const signal = {
    ...post,
    boutContext: { ...context, role: 'SIGNAL' as const, quote: source },
  };
  assert.equal(getPostBoutQuote(signal), source);
  assert.equal(getPostBoutBody(signal), null);
  const missionSource = {
    ...source,
    kind: 'MISSION' as const,
    id: 'mission-post',
    title: mission.title,
    previewText: mission.description,
    lang: 'en',
    publishedAt: '2026-10-11T03:00:00Z',
    author: {
      displayName: 'Mission author',
      handle: 'requester',
      avatarUrl: '/mission-avatar.jpg',
    },
    thumbnail: { url: '/mission-cover.jpg' },
  };
  assert.equal(
    getPostBoutQuote({
      ...post,
      boutContext: { ...context, role: 'SIGNAL', mission, quote: missionSource },
    }),
    missionSource,
  );
});

it('uses Bout metadata and neutral links for legacy Mission cards and Signals without a Mission', () => {
  for (const role of ['MISSION', 'SIGNAL'] as const) {
    const quote = getPostBoutQuote({
      ...post,
      id: 'child',
      boutContext: { ...context, role },
    });
    assert.equal(quote?.kind, 'BOUT');
    assert.equal(quote?.id, 'root-post');
    assert.equal(quote?.title, context.topic.title);
    assert.equal(quote?.previewText, context.topic.summary);
    assert.equal(quote?.author, null);
    assert.equal(quote?.thumbnail, null);
  }
  assert.equal(getPostBoutContextPath({ id: 'a/b c' }), '/posts/a%2Fb%20c');
});

it('does not resurrect access-filtered original text or media when quote is explicitly null', () => {
  assert.equal(
    getPostBoutQuote({ ...post, boutContext: { ...context, quote: null } }),
    null,
  );
  const signal = getPostBoutQuote({
    ...post,
    boutContext: { ...context, role: 'SIGNAL', quote: null },
  });
  assert.equal(signal?.id, null);
  assert.equal(signal?.title, context.topic.title);
  assert.equal(signal?.author, null);
  assert.equal(signal?.thumbnail, null);
  const filteredMission = getPostBoutQuote({
    ...post,
    boutContext: { ...context, role: 'SIGNAL', mission, quote: null },
  });
  assert.deepEqual(filteredMission, {
    kind: 'MISSION',
    id: null,
    title: mission.title,
    previewText: mission.description,
    lang: 'en',
    publishedAt: null,
    author: null,
    thumbnail: null,
  });
  assert.equal(getPostBoutQuote({ ...post, boutContext: null }), null);
});

it('avoids fabricating a linked root Post and preserves ordinary content when Bout copy is empty', () => {
  assert.equal(
    getPostBoutQuote({
      ...post,
      boutContext: { ...context, topic: { ...context.topic, post: null } },
    }),
    null,
  );
  const missingCopy = {
    ...post,
    boutContext: { ...context, topic: { ...context.topic, title: ' ', summary: null } },
  };
  assert.equal(getPostBoutBody(missingCopy), null);
  assert.equal(getPostBoutQuote(missingCopy), null);
  const topicOnly = getPostBoutQuote({
    ...post,
    boutContext: { ...context, role: 'MISSION', topic: { ...context.topic, post: null } },
  });
  assert.equal(topicOnly?.id, null);
  assert.equal(topicOnly?.kind, 'BOUT');
});

it('uses Mission metadata for legacy Signals instead of borrowing their old Bout author or media', () => {
  const oldBout = {
    kind: 'BOUT' as const,
    id: 'root-post',
    title: 'Old Bout title',
    previewText: 'Old Bout summary',
    lang: 'ja',
    publishedAt: '2026-10-10T01:00:00Z',
    author: { displayName: 'Bout author', handle: 'bout', avatarUrl: '/bout-avatar.jpg' },
    thumbnail: { url: '/bout-cover.jpg' },
  };
  for (const quote of [undefined, oldBout])
    assert.deepEqual(
      getPostBoutQuote({
        ...post,
        boutContext: { ...context, role: 'SIGNAL', mission, quote },
      }),
      {
        kind: 'MISSION',
        id: 'mission-post',
        title: mission.title,
        previewText: mission.description,
        lang: 'en',
        publishedAt: null,
        author: null,
        thumbnail: null,
      },
    );
});

it('keeps a Signal Mission unlinked when its representative Post is missing without replacing it with the Bout', () => {
  const oldBout = {
    kind: 'BOUT' as const,
    id: 'root-post',
    title: 'Old Bout title',
    previewText: 'Old Bout summary',
    lang: 'ja',
    publishedAt: null,
    author: { displayName: 'Bout author', handle: 'bout' },
    thumbnail: { url: '/bout-cover.jpg' },
  };
  for (const quote of [undefined, null, oldBout])
    assert.deepEqual(
      getPostBoutQuote({
        ...post,
        boutContext: {
          ...context,
          role: 'SIGNAL',
          mission: { ...mission, post: null },
          quote,
        },
      }),
      {
        kind: 'MISSION',
        id: null,
        title: mission.title,
        previewText: mission.description,
        lang: '',
        publishedAt: null,
        author: null,
        thumbnail: null,
      },
    );
});

it('uses refreshed legacy thumbnails but never treats a video URL or blocked image as a thumbnail', () => {
  const refreshed = {
    cover: {
      id: 'cover',
      mimeType: 'image/jpeg',
      publicUrl: null,
      renderCache: { preview: { url: '/fresh-cover.jpg' } },
    },
  };
  assert.equal(getPostBoutQuote(post, refreshed)?.thumbnail?.url, '/fresh-cover.jpg');
  const video = {
    ...post,
    thumbnailFile: {
      renderCache: {
        version: 1,
        original: { url: '/original.mp4', mimeType: 'video/mp4' },
      },
    },
  } as SafePost;
  assert.equal(getPostBoutQuote(video)?.thumbnail, null);
  const withPoster = {
    ...video,
    thumbnailFile: {
      renderCache: {
        ...video.thumbnailFile?.renderCache,
        preview: { url: '/poster.jpg' },
      },
    },
  } as SafePost;
  assert.equal(getPostBoutQuote(withPoster)?.thumbnail?.url, '/poster.jpg');
  const blocked = {
    ...post,
    thumbnailFile: { ...post.thumbnailFile, nsfwStatus: 'BLOCKED' },
  } as SafePost;
  assert.equal(getPostBoutQuote(blocked)?.thumbnail, null);
});

it('closes an OPEN round at the cutoff and distinguishes review and settlement', () => {
  const round = context.round!;
  const cutoff = Date.parse(round.submissionsCloseAt);
  assert.equal(getPostBoutRoundState(round, cutoff - 1), 'open');
  assert.equal(getPostBoutRoundState(round, cutoff), 'closed');
  for (const [status, expected] of [
    ['REVIEWING', 'reviewing'],
    ['FINALIZING', 'finalizing'],
    ['FINALIZED', 'closed'],
    ['CLOSED', 'closed'],
  ] as const)
    assert.equal(getPostBoutRoundState({ ...round, status }, cutoff), expected);
  assert.equal(getPostBoutRoundState(null, cutoff), null);
  assert.equal(
    getPostBoutRoundState({ ...round, submissionsCloseAt: 'bad-date' }, cutoff),
    null,
  );
});

it('shows the full round budget for Bout and Mission while omitting Signal and absent rounds', () => {
  for (const role of ['BOUT', 'MISSION'] as const)
    assert.equal(getPostBoutBountyAmount({ ...context, role }), '1,000 R');
  assert.equal(getPostBoutBountyAmount({ ...context, role: 'SIGNAL' }), null);
  assert.equal(getPostBoutBountyAmount({ ...context, round: null }), null);
  assert.equal(getPostBoutBountyAmount(null), null);
  assert.equal(getPostBoutBountyAmount(undefined), null);
});

it('preserves all budget digits through 78 integer digits and 18 decimals without rounding', () => {
  for (const [budgetUnits, unitDecimals, expected] of [
    ['900719925474099312345678', 6, '900,719,925,474,099,312.345678 R'],
    ['9'.repeat(78), 18, `${Array(20).fill('999').join(',')}.999999999999999999 R`],
    ['9'.repeat(78), 0, `${Array(26).fill('999').join(',')} R`],
    ['1', 18, '0.000000000000000001 R'],
    ['1200100', 6, '1.2001 R'],
    ['0001000000', 6, '1 R'],
    ['1234567', 0, '1,234,567 R'],
  ] as const)
    assert.equal(
      getPostBoutBountyAmount({
        ...context,
        round: { ...context.round!, budgetUnits, unitDecimals },
      }),
      expected,
    );
  assert.equal(
    getPostBoutBountyAmount({
      ...context,
      round: { ...context.round!, unitSymbol: ' R ' },
    }),
    '1,000 R',
  );
});

it('omits zero budgets and malformed units, decimal precision, or unit symbols', () => {
  for (const budgetUnits of [
    '',
    '0',
    '0000',
    '-1',
    '+1',
    '1.5',
    '1e6',
    ' 1',
    '1 ',
    '1\n',
    '1\r\n',
    '9'.repeat(79),
    1000000,
    null,
    undefined,
  ])
    assert.equal(
      getPostBoutBountyAmount({
        ...context,
        round: { ...context.round!, budgetUnits: budgetUnits as string },
      }),
      null,
    );
  for (const unitDecimals of [-1, 19, 0.5, NaN, Infinity, '6', null, undefined])
    assert.equal(
      getPostBoutBountyAmount({
        ...context,
        round: { ...context.round!, unitDecimals: unitDecimals as number },
      }),
      null,
    );
  for (const unitSymbol of ['', ' \t\n', 42, null, undefined])
    assert.equal(
      getPostBoutBountyAmount({
        ...context,
        round: { ...context.round!, unitSymbol: unitSymbol as string },
      }),
      null,
    );
});
