import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import {
  getPostLocalization,
  resolvePostLocaleRoute,
} from '~/common/utils/post-localization';

import {
  getPostAuthorPresentation,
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
    const quote = {
      kind: 'POST' as const,
      id: 'quoted',
      title: 'Quoted title',
      previewText: null,
      lang: 'ja',
      publishedAt: null,
      author: null,
      thumbnail: null,
    };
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
  const quote = {
    kind: 'POST' as const,
    id: 'quoted',
    title: 'Quoted title',
    previewText: null,
    lang: 'ja',
    publishedAt: null,
    author: null,
    thumbnail: null,
  };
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
    id: 'child',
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

it('does not turn representative content or Bout metadata into a fabricated original quote', () => {
  const before = JSON.stringify(post);
  assert.equal(getPostBoutQuote(post), null);
  assert.equal(
    getPostBoutQuote({ ...post, originalPostId: 'quoted' }),
    null,
    'unhydrated explicit target is not safe to display',
  );
  assert.equal(JSON.stringify(post), before);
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

it('uses the representative title, legacy summary and neutral links for Mission cards and Signals without a Mission', () => {
  for (const role of ['MISSION', 'SIGNAL'] as const) {
    const quote = getPostBoutQuote({
      ...post,
      id: 'child',
      boutContext: { ...context, role },
    });
    assert.equal(quote?.kind, 'BOUT');
    assert.equal(quote?.id, 'root-post');
    assert.equal(quote?.title, context.topic.post!.title);
    assert.equal(quote?.previewText, context.topic.summary);
    assert.equal(quote?.author, null);
    assert.equal(quote?.thumbnail, null);
  }
  assert.equal(getPostBoutContextPath({ id: 'a/b c' }), '/posts/a%2Fb%20c');
});

it('requests the supported UI locale for linked Posts and keeps original-language URLs neutral', () => {
  for (const [language, suffix] of [
    ['ko-KR', '/ko'],
    ['EN-us', '/en'],
    ['ja-JP', ''],
    ['fr', ''],
    ['invalid/path', ''],
    [null, ''],
    [undefined, ''],
  ] as const) {
    assert.equal(
      getPostBoutContextPath({ id: 'a/b c', lang: 'JA-jp' }, language),
      `/posts/a%2Fb%20c${suffix}`,
    );
  }
});

it('opens body-only translations and lets the detail route fall back for missing or stale translations', () => {
  const source = {
    id: 'body-only',
    lang: 'ja',
    title: null,
    previewText: null,
    i18n: { localizationVersion: 2 },
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'body',
            type: 'paragraph',
            content: [{ type: 'text', text: '元の本文' }],
          },
        ],
      },
      i18nByBlockId: { body: { content: { ja: '元の本文', ko: '번역된 본문' } } },
    },
  };
  const requestedPath = getPostBoutContextPath(source, 'ko');
  assert.equal(requestedPath, '/posts/body-only/ko');
  const request = (post: Parameters<typeof getPostLocalization>[0] & { id: string }) =>
    resolvePostLocaleRoute({
      postId: post.id,
      requestedLocale: requestedPath.split('/').at(-1),
      localization: getPostLocalization(post),
    });
  const translated = request(source);
  assert.equal(translated.contentLocale, 'ko');
  assert.equal(translated.canonicalPath, requestedPath);
  assert.equal(translated.redirect, undefined);
  for (const candidate of [
    { ...source, document: { ...source.document, i18nByBlockId: {} } },
    {
      ...source,
      lastEditedAt: '2026-10-23T00:00:00Z',
      lastLocalizedAt: '2026-10-22T00:00:00Z',
    },
  ]) {
    const fallback = request(candidate);
    assert.equal(fallback.contentLocale, 'ja');
    assert.deepEqual(fallback.redirect, { status: 302, path: '/posts/body-only' });
  }
});

it('treats an explicitly null quote as authoritative for every role', () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const)
    for (const parent of [null, mission])
      assert.equal(
        getPostBoutQuote({
          ...post,
          boutContext: { ...context, role, mission: parent, quote: null },
        }),
        null,
      );
  assert.equal(getPostBoutQuote({ ...post, boutContext: null }), null);
});

it('never quotes a Bout representative Post and keeps parent fallback limited to undefined legacy DTOs', () => {
  assert.equal(
    getPostBoutQuote({
      ...post,
      boutContext: { ...context, topic: { ...context.topic, post: null } },
    }),
    null,
  );
  const fallback = getPostBoutQuote({
    ...post,
    id: 'child',
    boutContext: { ...context, role: 'MISSION', topic: { ...context.topic, post: null } },
  });
  assert.equal(fallback?.id, null);
  assert.equal(fallback?.kind, 'BOUT');
});

it('preserves any explicitly hydrated quote instead of replacing it with an implied Mission', () => {
  const explicit = {
    kind: 'POST' as const,
    id: 'chosen',
    title: 'Chosen post',
    previewText: null,
    lang: 'ja',
    publishedAt: null,
    author: null,
    thumbnail: null,
  };
  assert.equal(
    getPostBoutQuote({
      ...post,
      boutContext: { ...context, role: 'SIGNAL', mission, quote: explicit },
    }),
    explicit,
  );
  const legacy = getPostBoutQuote({
    ...post,
    boutContext: { ...context, role: 'SIGNAL', mission },
  });
  assert.equal(legacy?.kind, 'MISSION');
  assert.equal(legacy?.id, 'mission-post');
});

it('suppresses hydrated selfquotes rather than displaying the parent or current-post media', () => {
  const self = {
    kind: 'POST' as const,
    id: post.id,
    title: 'Self',
    previewText: null,
    lang: 'ja',
    publishedAt: null,
    author: null,
    thumbnail: null,
  };
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const)
    assert.equal(
      getPostBoutQuote({
        ...post,
        boutContext: { ...context, role, mission, quote: self },
      }),
      null,
    );
});

it('never borrows the current Post thumbnail or avatar for an unhydrated quote', () => {
  assert.equal(getPostBoutQuote(post), null);
  const legacy = getPostBoutQuote({
    ...post,
    id: 'child',
    boutContext: { ...context, role: 'MISSION' },
  });
  assert.equal(legacy?.thumbnail, null);
  assert.equal(legacy?.author, null);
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

it('displays a deliberately announced budget before recruitment and prefers a public round', () => {
  const bountyBudget = { budgetUnits: '100000000', unitDecimals: 6, unitSymbol: 'BOUT' };
  assert.equal(
    getPostBoutBountyAmount({ ...context, round: null, bountyBudget }),
    '100 BOUT',
  );
  assert.equal(
    getPostBoutBountyAmount({ ...context, role: 'MISSION', round: null, bountyBudget }),
    '100 BOUT',
  );
  assert.equal(
    getPostBoutBountyAmount({ ...context, role: 'SIGNAL', round: null, bountyBudget }),
    null,
  );
  assert.equal(getPostBoutBountyAmount({ ...context, bountyBudget }), '1,000 R');
  assert.equal(getPostBoutRoundState(null, Date.now()), null);
});

it('carries only representative title translations into legacy parent quotes, never entity summary translations', () => {
  const i18n = {
    title: { en: 'Translated post title' },
    previewText: { en: 'Post body preview translation' },
  };
  const topic = { ...context.topic, post: { ...context.topic.post!, i18n } };
  const translatedMission = { ...mission, post: { ...mission.post!, i18n } };
  for (const [role, parentMission] of [
    ['MISSION', null],
    ['SIGNAL', translatedMission],
  ] as const) {
    const quote = getPostBoutQuote({
      ...post,
      id: 'child',
      boutContext: { ...context, role, topic, mission: parentMission },
    });
    assert.equal(
      quote?.title,
      parentMission ? translatedMission.post.title : topic.post.title,
    );
    assert.deepEqual(quote?.i18n, { title: i18n.title });
    assert.equal(
      quote?.previewText,
      parentMission ? mission.description : context.topic.summary,
    );
    assert.equal(quote?.lang, parentMission ? mission.post!.lang : topic.post.lang);
  }
});

it('does not apply a removed representative title translation to a legacy entity title', () => {
  for (const title of [null, '', '  ']) {
    const quote = getPostBoutQuote({
      ...post,
      id: 'child',
      boutContext: {
        ...context,
        role: 'MISSION',
        topic: {
          ...context.topic,
          post: {
            ...context.topic.post!,
            title,
            i18n: { title: { en: 'Removed title translation' } },
          },
        },
      },
    });
    assert.equal(quote?.title, context.topic.title);
    assert.equal(quote?.i18n?.title, undefined);
  }
});
