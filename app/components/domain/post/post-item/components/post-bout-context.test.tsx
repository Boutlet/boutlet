import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import type { PostBoutContext } from '~/lib/posts/post-bout-presentation';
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
        {item.type === 'ARTICLE' && presentation === 'feed' ? (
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

it('keeps the ARTICLE Bout thumbnail above its separate Bout copy and original Post quote', () => {
  const html = render({ ...post, boutContext: context });
  const positions = [
    'data-slot="lazy-image"',
    'data-slot="post-bout-badges"',
    'data-slot="post-item-header"',
    'First use topic</h2>',
    'Compare first use experiences',
    'data-slot="post-bout-context"',
    'Current article</p>',
    '포스트 활동',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (value, index) => value >= 0 && (!index || value > positions[index - 1]),
    ),
  );
  assert.equal(quoteCount(html), 1);
  assert.equal((html.match(/Current preview/g) ?? []).length, 1);
  assert.equal((html.match(/data-slot="lazy-image"/g) ?? []).length, 2);
  assert.match(
    html,
    /data-slot="post-bout-quote"[^>]*data-no-post-open="true"[^>]*href="\/posts\/current-post"/,
  );
  assert.doesNotMatch(html, /원문/);
  const quoteMarkup = html.match(/<a data-slot="post-bout-quote"[\s\S]*?<\/a>/)?.[0];
  assert.ok(quoteMarkup);
  assert.equal((quoteMarkup.match(/data-slot="lazy-image"/g) ?? []).length, 1);
  assert.doesNotMatch(quoteMarkup, /aria-expanded|<button/);
  assert.match(html, /<h2 lang="ja"/);
  assert.doesNotMatch(
    html,
    /참여글 24개|이번 모집 예산|개인 최대|post-bout-reference|post-bout-mission-cta/,
  );
});

it('uses plain Bout metadata in a NOTE feed instead of mounting the original document', () => {
  const html = render({ ...post, type: 'NOTE', boutContext: context });
  assert.ok(html.indexOf('data-slot="post-bout-badges"') < html.indexOf('Writer'));
  assert.ok(
    html.indexOf('First use topic') < html.indexOf('data-slot="post-bout-context"'),
  );
  assert.match(html, /data-slot="post-bout-body" lang="ja"/);
  assert.match(html, /Current preview/);
  assert.doesNotMatch(html, /Current note body|post-document-renderer/);
  assert.equal(quoteCount(html), 1);
});

it('preserves the Mission body and quotes one linked Bout using its source author and date', () => {
  const html = render({
    ...post,
    type: 'NOTE',
    boutContext: {
      ...context,
      role: 'MISSION',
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
  assert.match(html, /data-slot="post-bout-quote"[^>]*href="\/posts\/topic-post"/);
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
    assert.match(html, /data-slot="post-bout-quote"[^>]*href="\/posts\/mission-post"/);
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

it('keeps unavailable Mission metadata noninteractive without reusing Bout content or source media', () => {
  const html = render({
    ...post,
    type: 'NOTE',
    boutContext: {
      ...context,
      role: 'SIGNAL',
      quote: null,
      topic: { ...context.topic, post: null },
      mission: { id: 'mission', title: 'No linked Post', description: null, post: null },
    },
  });
  assert.match(html, /<div data-slot="post-bout-quote"/);
  assert.match(html, /No linked Post/);
  assert.match(html, /data-slot="post-bout-quote-role"[^>]*>참여 요청<\/span>/);
  assert.doesNotMatch(
    html,
    /post-bout-mission-link|post-bout-mission-summary|First use topic|Compare first use experiences|source-cover|Source writer|href="\/posts\/topic-post"/,
  );
});

it('keeps the ARTICLE Post thumbnail without restoring an explicit null quote and preserves the Post body when Bout copy is missing', () => {
  const filtered = render({ ...post, boutContext: { ...context, quote: null } });
  assert.match(filtered, /First use topic/);
  assert.doesNotMatch(filtered, /Current preview|Current article|post-bout-quote/);
  assert.equal((filtered.match(/data-slot="lazy-image"/g) ?? []).length, 1);
  assert.ok(
    filtered.indexOf('data-slot="lazy-image"') <
      filtered.indexOf('data-slot="post-bout-badges"'),
  );
  const noCopy = render({
    ...post,
    type: 'NOTE',
    boutContext: { ...context, topic: { ...context.topic, title: '', summary: null } },
  });
  assert.match(noCopy, /Current note body/);
  assert.doesNotMatch(noCopy, /post-bout-body|post-bout-quote/);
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
  assert.match(html, /href="\/posts\/topic-post"/);
  assert.doesNotMatch(html, /Source writer|source-cover/);
  assert.equal(quoteCount(html), 1);
});

it('does not label Bout metadata as translated from the original Post', () => {
  const translated = {
    ...post,
    i18n: {
      title: { en: 'Translated article' },
      previewText: { en: 'Translated preview' },
    },
    boutContext: context,
  };
  const html = render(translated, 'en');
  assert.match(html, /First use topic|Current article|Current preview/);
  assert.doesNotMatch(
    html,
    /Translated article|Translated preview|post-translation-notice|View original|href="\/posts\/current-post\/en"/,
  );
});

it('localizes quoted roles after the author and keeps ordinary originals and source links neutral', () => {
  for (const [language, originalLabel, topicLabel, missionLabel, signalLabel] of [
    ['en', 'Original post', 'Discover', 'Request', 'Contribution'],
    ['ja', '元の投稿', 'みんなで探る', '協力募集', '参加投稿'],
    ['ko', '원문', '함께 알아보기', '참여 요청', '참여글'],
  ]) {
    const bout = render({ ...post, boutContext: context }, language);
    assert.ok(!bout.includes(originalLabel));
    assert.ok(bout.includes(topicLabel));
    assert.match(bout, /Current article|Current preview/);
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
    assert.ok(signal.includes(missionLabel));
    assert.ok(signal.includes(signalLabel));
    assert.ok(!signal.includes(topicLabel));
    assert.match(signal, /Original Mission title|href="\/posts\/mission-post"/);
    assert.doesNotMatch(signal, /Linked Bout title|href="\/posts\/topic-post"/);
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
        assert.ok(quote.indexOf('Source writer') < quote.indexOf(roleLabel));
      } else {
        assert.doesNotMatch(quote, /post-bout-quote-role/);
      }
    }
  }
});

it('leaves ordinary cards and full detail content unchanged by the feed-only quote UI', () => {
  for (const type of ['ARTICLE', 'NOTE'] as const) {
    const ordinary = render({ ...post, type });
    assert.equal(render({ ...post, type, boutContext: null }), ordinary);
    assert.doesNotMatch(ordinary, /post-bout-|함께 알아보기/);
    const detailed = render({ ...post, type, boutContext: context }, 'ko', 'article');
    assert.doesNotMatch(detailed, /post-bout-|함께 알아보기/);
    assert.match(detailed, /Current note body/);
  }
});

it('applies publication policy to NOTE, ARTICLE and detail headers without removing menu or time', () => {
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
          assert.match(html, /date[Tt]ime="2026-10-11T03:00:00Z"/);
          assert.match(html, /Post activity/);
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
    assert.match(promoted, /data-slot="post-bout-quote"[\s\S]*>Writer</);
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

it('shows the linked bounty budget for Bout and Mission and recruitment text only after closing', () => {
  for (const role of ['BOUT', 'MISSION'] as const) {
    for (const status of [
      'OPEN',
      'REVIEWING',
      'FINALIZING',
      'FINALIZED',
      'CLOSED',
    ] as const) {
      const html = render({
        ...post,
        type: 'NOTE',
        boutContext: {
          ...context,
          role,
          quote: { ...linkedBout, kind: 'POST', thumbnail: null },
          round: { ...context.round!, status },
        },
      });
      assert.match(html, /data-slot="post-bout-bounty-amount"/);
      assert.match(html, /data-slot="post-bout-bounty-amount"[^>]*>1,000 R<\/span>/);
      assert.doesNotMatch(html, /모집 중|검토 중|정산 중|lazy-image|조건 보고 참여하기/);
      if (status === 'FINALIZED' || status === 'CLOSED') {
        assert.match(html, /data-slot="post-bout-round-status"/);
        assert.match(html, /모집 종료/);
      } else {
        assert.doesNotMatch(html, /post-bout-round-status|모집 종료/);
      }
    }
  }
  const expired = render({
    ...post,
    type: 'NOTE',
    boutContext: {
      ...context,
      round: {
        ...context.round!,
        submissionsCloseAt: new Date(snapshotAt).toISOString(),
      },
    },
  });
  assert.match(expired, /모집 종료/);
  for (const role of ['BOUT', 'MISSION', 'SIGNAL'] as const) {
    const html = render({
      ...post,
      type: 'NOTE',
      boutContext: {
        ...context,
        role,
        round: role === 'SIGNAL' ? context.round : null,
      },
    });
    assert.doesNotMatch(html, /post-bout-bounty-amount|post-bout-round-status/);
  }
});

it('keeps main Bout navigation localized independently of original preference while the quote stays source-neutral', (t) => {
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
      assert.match(html, /data-slot="post-bout-quote"[^>]*href="\/posts\/current-post"/);
      assert.match(html, /First use topic|Current preview/);
      assert.doesNotMatch(
        html,
        /Translated article|Translated preview|Translated note body|post-translation-notice/,
      );
    }
  }
});
