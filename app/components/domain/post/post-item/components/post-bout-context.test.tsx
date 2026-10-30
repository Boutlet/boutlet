import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import type { PostBoutContext } from '~/lib/posts/post-bout-presentation';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import { usePostTranslationView } from '~/stores/use-post-translation-view';

import { PostArticleItem } from '../post-article-item';
import PostItem from '../post-item';

const snapshotAt = Date.parse('2026-10-12T01:00:00Z');
const resources: HomePostsResources = {
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};
const context: PostBoutContext = {
  role: 'BOUT',
  quote: {
    kind: 'POST',
    id: 'quoted-source',
    title: 'Quoted source title',
    previewText: 'Quoted source preview',
    lang: 'ko',
    publishedAt: null,
    author: { displayName: 'Original writer', handle: 'original' },
    thumbnail: { url: '/source.jpg' },
  },
  publicationOrigin: 'USER_CREATED',
  topic: {
    id: 'bout',
    title: 'First use topic',
    summary: 'Compare first use experiences',
    lang: 'ja',
    post: { id: 'current-post', title: 'Current article', lang: 'ko' },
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
  signalCount: 24,
  contributionDelta: null,
  evidenceCount: null,
  references: [],
};
const post = {
  id: 'current-post',
  type: 'ARTICLE',
  lang: 'ko',
  title: 'Current article',
  previewText: 'Current preview',
  i18n: null,
  thumbnailFileId: 'cover',
  thumbnailFile: { renderCache: { version: 1, preview: { url: '/cover.jpg' } } },
  author: { displayName: 'Writer', handle: 'writer', currentAvatar: null },
  channel: null,
  publishedAt: null,
  viewCount: 126,
  commentCount: 4,
  bookmarkCount: 0,
  reactionCount: 8,
  reactions: [],
  document: {
    structure: {
      version: 1,
      blocks: [
        {
          id: 'body',
          type: 'paragraph',
          content: [{ type: 'text', text: 'Current note body' }],
        },
      ],
    },
  },
} as unknown as SafePost;
const linkedBout = {
  kind: 'BOUT' as const,
  authorPresentation: 'PROFILE' as const,
  publicationOrigin: 'USER_CREATED' as const,
  id: 'topic-post',
  title: 'Linked Bout title',
  previewText: 'Linked Bout summary',
  lang: 'ja',
  publishedAt: '2026-10-11T02:00:00Z',
  author: {
    displayName: 'Source writer',
    handle: 'source',
    avatarUrl: '/source-avatar.jpg',
  },
  thumbnail: { url: '/source-cover.jpg' },
};
const linkedMission = {
  ...linkedBout,
  kind: 'MISSION' as const,
  id: 'mission-post',
  title: 'Compare screens',
  previewText: 'Record the differences',
  author: {
    displayName: 'Mission writer',
    handle: 'mission-writer',
    avatarUrl: '/mission-avatar.jpg',
  },
};

function render(
  item: SafePost,
  language = 'ko',
  presentation: 'feed' | 'article' = 'feed',
) {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        {getPostFeedPresentation(item) === 'article' && presentation === 'feed' ? (
          <PostArticleItem
            post={item}
            language={language}
            resources={resources}
            seoSnapshotAt={snapshotAt}
          />
        ) : (
          <PostItem
            post={item}
            language={language}
            resources={resources}
            presentation={presentation}
            refreshFiles={async () => {}}
            expanded
            onExpandedChange={() => {}}
            seoSnapshotAt={snapshotAt}
          />
        )}
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}
function quoteCount(html: string) {
  return (html.match(/data-slot="post-bout-quote"/g) ?? []).length;
}

it('renders an ARTICLE Bout with its actual Post body followed by a separate source quote', () => {
  const html = render({ ...post, boutContext: context });
  const positions = [
    'post-bout-badges',
    'post-item-header',
    'Current article</h2>',
    'Current note body',
    'post-bout-context',
    'Quoted source title',
    '포스트 활동',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (value, index) => value >= 0 && (!index || value > positions[index - 1]),
    ),
  );
  assert.equal(quoteCount(html), 1);
  assert.doesNotMatch(
    html,
    /First use topic|Compare first use experiences|data-post-type="ARTICLE"|post-bout-body/,
  );
  assert.match(html, /data-slot="post-bout-quote"[^>]*href="\/posts\/quoted-source"/);
});

it('uses representative rich content for a NOTE Bout rather than metadata summary', () => {
  const html = render({ ...post, type: 'NOTE', boutContext: context });
  assert.ok(html.indexOf('post-bout-badges') < html.indexOf('Writer'));
  assert.ok(html.indexOf('Current note body') < html.indexOf('post-bout-context'));
  assert.match(html, /data-slot="post-document"/);
  assert.doesNotMatch(
    html,
    /First use topic|Compare first use experiences|post-bout-body/,
  );
  assert.equal(quoteCount(html), 1);
});

it('preserves the Mission body and quotes one linked Bout using its source author and date', () => {
  const html = render({
    ...post,
    type: 'NOTE',
    boutContext: {
      ...context,
      role: 'MISSION',
      publicationOrigin: 'PLATFORM_PREPARED',
      quote: linkedBout,
      mission: {
        id: 'mission',
        title: 'Task',
        description: null,
        post: { id: post.id, title: 'Task', lang: 'ko' },
      },
    },
  });
  assert.match(html, /Current note body/);
  assert.doesNotMatch(html, /@writer|>Writer<|href="\/@writer"/);
  assert.match(html, /Source writer/);
  assert.match(html, /dateTime="2026-10-11T02:00:00Z"|datetime="2026-10-11T02:00:00Z"/);
  assert.match(html, /data-slot="post-bout-quote"[^>]*href="\/posts\/topic-post\/ko"/);
  assert.match(html, /Linked Bout title|Linked Bout summary/);
  assert.equal(quoteCount(html), 1);
  assert.doesNotMatch(
    html,
    /post-bout-mission-link|post-bout-mission-cta|개인 최대|KST|조건 보고 참여하기/,
  );
});

it('quotes the submitted Mission for a Signal and falls back to Bout only without a Mission', () => {
  const signal: PostBoutContext = {
    ...context,
    role: 'SIGNAL',
    quote: linkedMission,
    mission: {
      id: 'mission',
      title: 'Compare screens',
      description: null,
      post: { id: 'mission-post', title: 'Compare screens', lang: 'ko' },
    },
    contributionDelta: 'Compared two signing screens',
    evidenceCount: 2,
    references: [
      {
        id: 'ref-one',
        title: 'Extra reference',
        previewText: 'Extra reference body',
        lang: 'ko',
        author: null,
      },
    ],
  };
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const html = render({ ...post, type, boutContext: signal });
    assert.equal(quoteCount(html), 1);
    assert.match(html, /Compare screens|Record the differences|Mission writer/);
    assert.match(
      html,
      /data-slot="post-bout-quote"[^>]*href="\/posts\/mission-post\/ko"/,
    );
    assert.match(html, /data-slot="post-bout-quote-role"[^>]*>참여 요청<\/span>/);
    assert.doesNotMatch(
      html,
      /post-bout-mission-link|post-bout-mission-summary|Linked Bout title|href="\/posts\/topic-post"/,
    );
    assert.doesNotMatch(
      html,
      /Extra reference|ref-one|Compared two signing screens|참고 자료|내가 더한 내용|모집 상태/,
    );
  }
  const absentMission = render({
    ...post,
    type: 'NOTE',
    boutContext: { ...signal, mission: null, quote: linkedBout },
  });
  assert.doesNotMatch(absentMission, /post-bout-mission-link|참여 요청/);
  assert.match(absentMission, /Linked Bout title|href="\/posts\/topic-post"/);
});

it('does not fabricate Mission metadata or parent links for an explicitly unavailable quote', () => {
  const html = render({
    ...post,
    type: 'NOTE',
    boutContext: {
      ...context,
      role: 'SIGNAL',
      quote: null,
      mission: { id: 'mission', title: 'No linked Post', description: null, post: null },
    },
  });
  assert.doesNotMatch(
    html,
    /post-bout-quote|No linked Post|First use topic|Source writer/,
  );
  assert.match(html, /Current note body/);
});

it('preserves ARTICLE representative content when a Bout has no quote or legacy metadata', () => {
  for (const topic of [context.topic, { ...context.topic, title: '', summary: null }]) {
    const html = render({ ...post, boutContext: { ...context, topic, quote: null } });
    assert.match(html, /Current article|Current note body/);
    assert.doesNotMatch(
      html,
      /post-bout-quote|First use topic|post-bout-body|data-post-type="ARTICLE"/,
    );
  }
});

it('keeps original quote text usable when its source title or author is missing', () => {
  const html = render({
    ...post,
    type: 'NOTE',
    boutContext: {
      ...context,
      role: 'SIGNAL',
      quote: { ...linkedBout, title: null, author: null, thumbnail: null },
    },
  });
  assert.match(html, /Linked Bout summary/);
  assert.match(html, /href="\/posts\/topic-post\/ko"/);
  assert.doesNotMatch(html, /Source writer|source-cover/);
  assert.equal(quoteCount(html), 1);
});

it('localizes representative content independently from unlocalized quoted source text', () => {
  const html = render(
    {
      ...post,
      i18n: { title: { en: 'Translated article' } },
      document: {
        ...post.document,
        i18nByBlockId: { body: { content: { en: 'Translated note body' } } },
      },
      boutContext: context,
    } as SafePost,
    'en',
  );
  assert.match(html, /Translated article|Translated note body|post-translation-notice/);
  assert.match(html, /Quoted source title|Quoted source preview/);
  assert.doesNotMatch(html, /First use topic|Compare first use experiences/);
});

it('localizes quoted roles before the author and keeps ordinary original post labels hidden', () => {
  for (const [language, originalLabel, topicLabel, missionLabel, signalLabel] of [
    ['en', 'Original post', 'Discover', 'Request', 'Contribution'],
    ['ja', '元の投稿', 'みんなで探る', '協力募集', '参加投稿'],
    ['ko', '원문', '함께 알아보기', '참여 요청', '참여글'],
  ]) {
    const bout = render({ ...post, boutContext: context }, language);
    assert.ok(!bout.includes(originalLabel));
    assert.ok(bout.includes(topicLabel));
    assert.match(bout, /Current article|Current note body/);
    const mission = render(
      {
        ...post,
        type: 'NOTE',
        boutContext: { ...context, role: 'MISSION', quote: linkedBout },
      },
      language,
    );
    assert.ok(mission.includes(missionLabel));
    assert.ok(mission.includes(topicLabel));
    const signal = render(
      {
        ...post,
        type: 'NOTE',
        boutContext: {
          ...context,
          role: 'SIGNAL',
          quote: linkedBout,
          mission: {
            id: 'mission',
            title: 'Original Mission title',
            description: null,
            post: { id: 'mission-post', title: 'Original Mission title', lang: 'ko' },
          },
        },
      },
      language,
    );
    assert.ok(!signal.includes(missionLabel));
    assert.ok(signal.includes(signalLabel));
    assert.ok(signal.includes(topicLabel));
    assert.match(signal, /Linked Bout title|href="\/posts\/topic-post"/);
    assert.doesNotMatch(signal, /Original Mission title|href="\/posts\/mission-post"/);
    assert.doesNotMatch(signal, /href="\/posts\/mission-post\/(en|ja|ko)"/);
    for (const [kind, roleLabel] of [
      ['POST', null],
      ['BOUT', topicLabel],
      ['MISSION', missionLabel],
      ['SIGNAL', signalLabel],
    ] as const) {
      const html = render(
        {
          ...post,
          type: 'NOTE',
          boutContext: { ...context, role: 'MISSION', quote: { ...linkedBout, kind } },
        },
        language,
      );
      const quote = html.match(/<a data-slot="post-bout-quote"[\s\S]*?<\/a>/)?.[0];
      assert.ok(quote);
      if (roleLabel) {
        assert.match(quote, /data-slot="post-bout-quote-role"/);
        assert.ok(quote.indexOf(roleLabel) < quote.indexOf('Source writer'));
      } else {
        assert.doesNotMatch(quote, /post-bout-quote-role/);
      }
    }
  }
});

it('leaves ordinary cards unchanged and shows one source above full role detail content', () => {
  for (const type of ['ARTICLE', 'NOTE'] as const) {
    const ordinary = render({ ...post, type });
    assert.equal(render({ ...post, type, boutContext: null }), ordinary);
    assert.doesNotMatch(ordinary, /post-bout-|함께 알아보기/);
    const detailed = render({ ...post, type, boutContext: context }, 'ko', 'article');
    assert.match(detailed, /data-slot="post-detail-thread-header"/);
    assert.match(detailed, /data-slot="post-detail-reference"/);
    assert.match(detailed, /data-slot="post-detail-thread-line"/);
    assert.doesNotMatch(detailed, /data-slot="post-bout-context"/);
    assert.ok(
      detailed.indexOf('Quoted source title') < detailed.indexOf('Current note body'),
    );
    assert.equal(quoteCount(detailed), 1);
    assert.match(detailed, /Current note body/);
  }
});

it('applies publication policy with card-style role actions in feed and detail', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const)
    for (const presentation of ['feed', 'article'] as const)
      for (const role of ['BOUT', 'MISSION'] as const)
        for (const publicationOrigin of [
          'PLATFORM_PREPARED',
          'COMMUNITY_PROMOTED',
        ] as const) {
          const item = {
            ...post,
            type,
            publishedAt: '2026-10-11T03:00:00Z',
            boutContext: {
              ...context,
              role,
              publicationOrigin,
              authorPresentation: 'NONE' as const,
              quote: null,
            },
          };
          const html = render(item, 'en', presentation);
          assert.match(html, /data-author-presentation="NONE"/);
          assert.doesNotMatch(
            html,
            /href="\/@writer"|@writer|>Writer<|data-slot="avatar"/,
          );
          assert.match(html, /More post options/);
          assert.match(html, /Post activity/);
          if (presentation === 'feed') {
            assert.match(html, /data-slot="post-feed-header"/);
            assert.doesNotMatch(html, /data-slot="post-item-header"/);
            assert.doesNotMatch(html, /<time|post-bout-published-at/);
            const order = [
              'data-slot="post-bout-badges"',
              'data-slot="post-bout-bounty-amount"',
              'data-slot="post-bout-header-actions"',
              'More post options',
            ].map((value) => html.indexOf(value));
            assert.ok(
              order.every(
                (value, index) => value >= 0 && (!index || value > order[index - 1]),
              ),
            );
          } else {
            assert.match(html, /data-slot="post-feed-header"/);
            assert.doesNotMatch(
              html.slice(0, html.indexOf('data-slot="post-document"')),
              /<time|post-bout-published-at/,
            );
            assert.match(html, /post-bout-header-actions/);
          }
          assert.equal((html.match(/More post options/g) ?? []).length, 1);
          const user = render(
            {
              ...item,
              boutContext: {
                ...item.boutContext,
                publicationOrigin: 'USER_CREATED',
                authorPresentation: 'PROFILE',
              },
            },
            'en',
            presentation,
          );
          assert.match(user, /href="\/@writer"/);
          assert.match(user, /@writer|>Writer</);
          assert.doesNotMatch(user, /post-bout-published-at/);
          if (presentation === 'feed') {
            assert.ok(
              user.indexOf('post-bout-header-actions') < user.indexOf('post-item-header'),
            );
          } else {
            assert.match(user, /post-bout-header-actions/);
            assert.ok(
              user.indexOf('post-bout-header-actions') < user.indexOf('post-item-header'),
            );
            assert.match(user, /date[Tt]ime="2026-10-11T03:00:00Z"/);
          }
        }
});

it('keeps the menu in the badge row for every NOTE role while retaining the speaker timestamp', () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
    const html = render(
      {
        ...post,
        type: 'NOTE',
        publishedAt: '2026-10-11T03:00:00Z',
        boutContext: { ...context, role, publicationOrigin: 'USER_CREATED', quote: null },
      },
      'en',
    );
    assert.match(html, /post-bout-header-actions/);
    assert.ok(html.indexOf('More post options') < html.indexOf('post-item-header'));
    assert.ok(
      html.indexOf('post-item-header') < html.indexOf('dateTime="2026-10-11T03:00:00Z"'),
    );
    assert.equal((html.match(/More post options/g) ?? []).length, 1);
    assert.match(html, /href="\/@writer"/);
  }
});

it('preserves an ARTICLE Mission title and its original-view toggle when rendered as a normal card', (t) => {
  const item = {
    ...post,
    boutContext: { ...context, role: 'MISSION' as const, quote: null },
    i18n: { title: { en: 'Translated Mission title' } },
  } as SafePost;
  const originals = usePostTranslationView.getInitialState().originals;
  const key = JSON.stringify([post.id, 'en']);
  const wasOriginal = originals.has(key);
  t.after(() => {
    if (wasOriginal) originals.add(key);
    else originals.delete(key);
  });
  for (const original of [false, true]) {
    if (original) originals.add(key);
    else originals.delete(key);
    const html = render(item, 'en');
    assert.match(html, /data-slot="post-representative-title"/);
    assert.match(html, /post-translation-notice/);
    assert.match(html, /Current note body/);
    assert.ok(
      html.includes(original ? 'Current article</h2>' : 'Translated Mission title</h2>'),
    );
    assert.doesNotMatch(html, /data-post-type="ARTICLE"/);
  }
});

it('keeps channel metadata and menu available for speakerless feeds with missing or invalid dates', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const)
    for (const publishedAt of [null, 'invalid-date']) {
      const html = render(
        {
          ...post,
          type,
          publishedAt,
          channel: {
            name: 'Shared channel',
            i18n: null,
          } as unknown as SafePost['channel'],
          boutContext: {
            ...context,
            publicationOrigin: 'PLATFORM_PREPARED',
            authorPresentation: 'NONE',
            quote: null,
          },
        },
        'en',
      );
      assert.match(html, /Shared channel|post-bout-header-actions/);
      assert.match(html, /More post options/);
      assert.doesNotMatch(
        html,
        /post-item-header|post-bout-published-at|Invalid Date|href="\/@writer"/,
      );
    }
});

it('keeps promoted source Post attribution but gives parent Bout and Mission quotes their own policy', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const promoted = render(
      {
        ...post,
        type,
        boutContext: {
          ...context,
          publicationOrigin: 'COMMUNITY_PROMOTED',
          authorPresentation: 'NONE',
        },
      },
      'en',
    );
    assert.match(promoted, /data-author-presentation="NONE"/);
    assert.doesNotMatch(promoted, /href="\/@writer"|@writer/);
    assert.match(promoted, /data-slot="post-bout-quote"[\s\S]*>Original writer</);
    const mission = render(
      {
        ...post,
        type,
        boutContext: {
          ...context,
          role: 'MISSION',
          authorPresentation: 'PROFILE',
          publicationOrigin: 'USER_CREATED',
          quote: {
            ...linkedBout,
            authorPresentation: 'NONE',
            publicationOrigin: 'PLATFORM_PREPARED',
          },
        },
      },
      'en',
    );
    assert.match(mission, /href="\/@writer"/);
    assert.doesNotMatch(mission, /Source writer|source-avatar/);
    const signal = render(
      {
        ...post,
        type,
        boutContext: {
          ...context,
          role: 'SIGNAL',
          authorPresentation: 'NONE',
          mission: {
            id: 'mission',
            title: 'Compare screens',
            description: null,
            post: { id: 'mission-post', title: 'Compare screens', lang: 'en' },
          },
          quote: {
            ...linkedMission,
            authorPresentation: 'NONE',
            publicationOrigin: 'PLATFORM_PREPARED',
          },
        },
      },
      'en',
    );
    assert.match(signal, /href="\/@writer"/);
    assert.doesNotMatch(signal, /Mission writer|mission-avatar/);
  }
});

it('shows the reward amount only while submissions are open in cards and details', () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    for (const presentation of ['feed', 'article'] as const) {
      for (const status of [
        'OPEN',
        'REVIEWING',
        'FINALIZING',
        'FINALIZED',
        'CLOSED',
      ] as const) {
        const html = render(
          {
            ...post,
            type: 'NOTE',
            boutContext: {
              ...context,
              role,
              quote: { ...linkedBout, kind: 'POST', thumbnail: null },
              round: { ...context.round!, status },
            },
          },
          'ko',
          presentation,
        );
        if (status === 'OPEN') {
          assert.match(html, /data-slot="post-bout-bounty-amount"[^>]*>1,000 R<\/span>/);
        } else {
          assert.doesNotMatch(html, /post-bout-bounty-amount/);
        }
        assert.doesNotMatch(html, /post-bout-round-status/);
      }
      for (const deadline of [snapshotAt - 1, snapshotAt]) {
        const expired = render(
          {
            ...post,
            type: 'NOTE',
            boutContext: {
              ...context,
              role,
              round: {
                ...context.round!,
                submissionsCloseAt: new Date(deadline).toISOString(),
              },
            },
          },
          'ko',
          presentation,
        );
        assert.doesNotMatch(expired, /post-bout-bounty-amount|post-bout-round-status/);
      }
    }
  }
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
    const html = render({
      ...post,
      type: 'NOTE',
      boutContext: { ...context, role, round: role === 'SIGNAL' ? context.round : null },
    });
    assert.doesNotMatch(html, /post-bout-bounty-amount|post-bout-round-status/);
  }
});

it('keeps translated detail navigation independent of temporary original-view preference and quote language', (t) => {
  const item = {
    ...post,
    accessMode: 'FREE',
    boutContext: context,
    i18n: {
      title: { en: 'Translated article' },
      previewText: { en: 'Translated preview' },
    },
    document: {
      ...post.document,
      i18nByBlockId: { body: { content: { en: 'Translated note body' } } },
    },
  } as SafePost;
  const originals = usePostTranslationView.getInitialState().originals;
  const key = JSON.stringify([post.id, 'en']);
  const wasOriginal = originals.has(key);
  t.after(() => {
    if (!wasOriginal) originals.delete(key);
  });
  for (const original of [false, true]) {
    if (original) originals.add(key);
    else originals.delete(key);
    for (const type of ['ARTICLE', 'NOTE'] as const) {
      const html = render({ ...item, type }, 'en');
      assert.match(html, /href="\/posts\/current-post\/en"/);
      assert.match(
        html,
        /data-slot="post-bout-quote"[^>]*href="\/posts\/quoted-source\/en"/,
      );
      assert.match(
        html,
        /Quoted source title|Quoted source preview|post-translation-notice/,
      );
      assert.match(html, original ? /Current note body/ : /Translated note body/);
      assert.doesNotMatch(html, /First use topic|Compare first use experiences/);
    }
  }
});

it('renders platform-authored rich Bout and Mission documents without duplicating their H1 or losing inline formatting', () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    const html = render({
      ...post,
      boutContext: {
        ...context,
        role,
        publicationOrigin: 'PLATFORM_PREPARED',
        quote: null,
      },
      document: {
        structure: {
          version: 1,
          blocks: [
            {
              id: 'title',
              type: 'heading',
              level: 1,
              content: [{ type: 'text', text: 'Actual rich title' }],
            },
            {
              id: 'body',
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Formatted representative body',
                  marks: { bold: true },
                },
              ],
            },
          ],
        },
      },
    } as SafePost);
    assert.equal((html.match(/Actual rich title/g) ?? []).length, 1);
    assert.match(html, /<strong><span>Formatted representative body<\/span><\/strong>/);
    assert.doesNotMatch(
      html,
      /post-representative-title|First use topic|Compare first use experiences|Current article<\/h2>|href="\/@writer"/,
    );
  }
});

it('places an announced budget beside the badge only with confirmed open intake', () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    const html = render({
      ...post,
      type: 'NOTE',
      boutContext: {
        ...context,
        role,
        round: null,
        bountyBudget: {
          budgetUnits: '100000000',
          unitDecimals: 6,
          unitSymbol: 'BOUT',
          status: 'OPEN',
          submissionsCloseAt: context.round!.submissionsCloseAt,
        },
      },
    });
    assert.match(html, /data-slot="post-bout-bounty-amount"[^>]*>100 BOUT<\/span>/);
    assert.match(html, /공개한 보상예산/);
    assert.doesNotMatch(html, /post-bout-round-status|보상 제출 마감|모집 중/);
  }
});

it('hides expired or unverified announcement amounts in cards and details without a round', () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    for (const presentation of ['feed', 'article'] as const) {
      const amount = { budgetUnits: '100000000', unitDecimals: 6, unitSymbol: 'BOUT' };
      for (const metadata of [
        {},
        { status: 'OPEN' as const },
        { status: 'OPEN' as const, submissionsCloseAt: 'invalid' },
        {
          status: 'OPEN' as const,
          submissionsCloseAt: new Date(snapshotAt).toISOString(),
        },
        {
          status: 'REVIEWING' as const,
          submissionsCloseAt: context.round!.submissionsCloseAt,
        },
        {
          status: 'FINALIZED' as const,
          submissionsCloseAt: context.round!.submissionsCloseAt,
        },
        {
          status: 'CLOSED' as const,
          submissionsCloseAt: context.round!.submissionsCloseAt,
        },
      ]) {
        const html = render(
          {
            ...post,
            type: 'NOTE',
            boutContext: {
              ...context,
              role,
              round: null,
              bountyBudget: { ...amount, ...metadata },
            },
          },
          'ko',
          presentation,
        );
        assert.doesNotMatch(html, /post-bout-bounty-amount|post-bout-round-status/);
      }
    }
  }
});

it('renders ordinary quote cards in both note and article feeds with no Signal classification', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const html = render({
      ...post,
      type,
      boutContext: null,
      quote: context.quote,
      originalPostId: context.quote!.id,
    });
    assert.equal((html.match(/data-slot="post-bout-quote"/g) ?? []).length, 1);
    assert.match(html, /href="\/posts\/quoted-source"/);
    assert.match(html, /Quoted source title/);
    assert.doesNotMatch(html, /post-bout-badges|post-detail-thread-line/);
  }
});

it('keeps localized quote destinations aligned across ordinary and role-linked cards and details', () => {
  for (const kind of ['POST', 'BOUT', 'MISSION', 'SIGNAL'] as const)
    for (const type of ['NOTE', 'ARTICLE'] as const)
      for (const presentation of ['feed', 'article'] as const) {
        const quote = {
          ...context.quote!,
          kind,
          i18n: {
            title: { en: 'Translated source title' },
            previewText: { en: 'Translated source preview' },
          },
        };
        const html = render(
          {
            ...post,
            type,
            ...(kind === 'POST'
              ? { boutContext: null, quote, originalPostId: quote.id }
              : { boutContext: { ...context, role: 'SIGNAL' as const, quote } }),
          },
          'en',
          presentation,
        );
        const sourceLink = html.match(/<a data-slot="post-bout-quote"[\s\S]*?<\/a>/)?.[0];
        assert.ok(sourceLink, `${kind} ${type} ${presentation} keeps its source link`);
        assert.match(sourceLink, /href="\/posts\/quoted-source\/en"/);
        assert.match(sourceLink, /Translated source title/);
        assert.doesNotMatch(sourceLink, /Quoted source title|Quoted source preview/);
      }
});
