import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import type { PostBoutContext } from '~/lib/posts/post-bout-presentation';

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
    post: { id: 'topic-post', title: 'First use topic', lang: 'ko' },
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

it('places ARTICLE badges below the thumbnail and above the title, then the summary after its existing author row', () => {
  const html = render({ ...post, boutContext: context });
  const positions = [
    'data-slot="lazy-image"',
    'data-slot="post-bout-badges"',
    'Current article</h2>',
    'Writer',
    'data-slot="post-bout-context"',
    '포스트 활동',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (value, index) => value >= 0 && (!index || value > positions[index - 1]),
    ),
  );
  assert.match(html, /함께 알아보기|모집 중/);
  assert.match(html, /참여글 24개/);
  assert.match(html, /이번 모집 예산 1,000 R/);
  assert.match(html, /Compare first use experiences/);
  assert.doesNotMatch(html, /post-bout-topic-link|개인 최대/);
});

it('keeps badges above ARTICLE text when there is no thumbnail', () => {
  const html = render({
    ...post,
    thumbnailFile: null,
    thumbnailFileId: null,
    boutContext: context,
  });
  assert.doesNotMatch(html, /data-slot="lazy-image"/);
  assert.ok(
    html.indexOf('data-slot="post-bout-badges"') < html.indexOf('Current article</h2>'),
  );
});

it('shows NOTE mission badges between the author and body, with a topic link and a usable conditions CTA', () => {
  const missionContext: PostBoutContext = {
    ...context,
    role: 'MISSION',
    mission: {
      id: 'mission',
      title: 'Task',
      description: null,
      post: { id: post.id, title: 'Task', lang: 'ko' },
    },
  };
  const html = render({ ...post, type: 'NOTE', boutContext: missionContext });
  const positions = [
    'Writer',
    'data-slot="post-bout-badges"',
    'Current note body',
    'data-slot="post-bout-context"',
    '포스트 활동',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (value, index) => value >= 0 && (!index || value > positions[index - 1]),
    ),
  );
  assert.match(html, /도움 요청/);
  assert.match(html, /data-slot="post-bout-topic-link"[^>]*href="\/posts\/topic-post"/);
  assert.match(html, /개인 최대 120 R/);
  assert.match(html, /23:59 KST 마감/);
  assert.match(
    html,
    /data-slot="post-bout-mission-cta"[^>]*href="\/posts\/current-post"/,
  );
  assert.match(html, /조건 보고 참여하기/);
  assert.doesNotMatch(html, /\/bouts\/|\/missions\/|\/bounties\//);
});

it('uses a closed recruitment label and task details CTA after the deadline', () => {
  const expired: PostBoutContext = {
    ...context,
    role: 'MISSION',
    round: { ...context.round!, submissionsCloseAt: '2026-10-11T14:59:00Z' },
  };
  const html = render({ ...post, type: 'NOTE', boutContext: expired });
  assert.match(html, /모집 종료/);
  assert.match(html, /과제 내용 보기/);
  assert.doesNotMatch(html, /조건 보고 참여하기|모집 중/);
});

it('shows the connected topic, mission, real reference links and contribution evidence for signals', () => {
  const signal: PostBoutContext = {
    ...context,
    role: 'SIGNAL',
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
        title: 'First signing experience',
        previewText: 'A short source preview',
        lang: 'ko',
        author: { displayName: 'Haru', handle: 'haru' },
      },
      { id: 'ref-two', title: null, previewText: null, lang: 'ko', author: null },
      {
        id: 'ref-three',
        title: 'Third source',
        previewText: null,
        lang: 'ko',
        author: null,
      },
    ],
  };
  const html = render({ ...post, type: 'NOTE', boutContext: signal });
  assert.match(html, /참여글/);
  assert.match(html, /이 주제에 참여/);
  assert.match(html, /href="\/posts\/topic-post"/);
  assert.match(html, /href="\/posts\/mission-post"/);
  assert.match(html, /href="\/posts\/ref-one"/);
  assert.match(html, /href="\/posts\/ref-two"/);
  assert.doesNotMatch(html, /href="\/posts\/ref-three"|모집 상태|AI 보조/);
  assert.match(html, /Haru/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /id="bout-reference-ref-one-[^"]+"[^>]*hidden=""/);
  assert.match(html, /A short source preview/);
  assert.match(html, /내가 더한 내용/);
  assert.match(html, /참고 자료 2개/);
  assert.match(html, /data-no-post-open="true"/);
});

it('localizes interface labels in en, ja and ko while preserving original user content and neutral context links', () => {
  const references = [
    {
      id: 'ref-one',
      title: 'Original reference',
      previewText: null,
      lang: 'ko',
      i18n: { title: { en: 'Translated reference metadata' } },
      author: null,
    },
  ];
  const signal: PostBoutContext = {
    ...context,
    role: 'SIGNAL',
    contributionDelta: 'Original contribution',
    references,
  };
  for (const [language, label] of [
    ['en', 'Contributing to this topic'],
    ['ja', 'このテーマに参加'],
    ['ko', '이 주제에 참여'],
  ]) {
    const html = render({ ...post, type: 'NOTE', boutContext: signal }, language);
    assert.ok(html.includes(label));
    assert.match(html, /Original contribution/);
    assert.match(html, /Original reference/);
    assert.match(html, /href="\/posts\/ref-one"/);
    assert.doesNotMatch(
      html,
      /Translated reference metadata|href="\/posts\/ref-one\/en"/,
    );
  }
});

it('leaves ordinary cards and post detail content unchanged by feed-only Bout UI', () => {
  for (const type of ['ARTICLE', 'NOTE'] as const) {
    const ordinary = render({ ...post, type });
    assert.equal(render({ ...post, type, boutContext: null }), ordinary);
    assert.doesNotMatch(ordinary, /post-bout-|이번 모집 예산|참여글/);
    const detailed = render({ ...post, type, boutContext: context }, 'ko', 'article');
    assert.doesNotMatch(detailed, /post-bout-|이번 모집 예산|함께 알아보기/);
    assert.match(detailed, /Current note body/);
  }
});

it('uses unique reference preview IDs when separate feed cards cite the same post', () => {
  const signal: PostBoutContext = {
    ...context,
    role: 'SIGNAL',
    references: [
      {
        id: 'shared-reference',
        title: 'Shared source',
        previewText: 'Source preview',
        lang: 'ko',
        author: null,
      },
    ],
  };
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <MemoryRouter>
        {['signal-one', 'signal-two'].map((id) => (
          <PostItem
            key={id}
            post={{ ...post, id, type: 'NOTE', boutContext: signal }}
            language="ko"
            resources={resources}
            refreshFiles={async () => {}}
            expanded
            onExpandedChange={() => {}}
            seoSnapshotAt={snapshotAt}
          />
        ))}
      </MemoryRouter>
    </UiLocaleProvider>,
  );
  const controls = [...html.matchAll(/aria-controls="(bout-reference-[^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.equal(controls.length, 2);
  assert.equal(new Set(controls).size, 2);
  for (const id of controls) assert.ok(html.includes(`id="${id}"`));
});
