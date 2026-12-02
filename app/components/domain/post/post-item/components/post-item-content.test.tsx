import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import {
  getPostLocalization,
  postInlineSourceHash,
  resolvePostLocaleRoute,
} from '~/common/utils/post-localization';
import { PostItemContent } from '~/components/domain/post/post-item/components/post-item-content';
import PostItem from '~/components/domain/post/post-item/post-item';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { toPostDetailPage } from '~/lib/posts/post-detail';
import { PostTableOfContents } from '~/routes/pages/post/components/post-table-of-contents';
import {
  PostDetailTranslationViewContext,
  PostDetailTranslationViewProvider,
} from '~/stores/post-detail-translation-view';
import {
  usePostOriginal,
  usePostTranslationView,
} from '~/stores/use-post-translation-view';

const post = {
  id: 'localized-post',
  type: 'ARTICLE',
  lang: 'ko',
  author: null,
  channel: null,
  publishedAt: null,
  previewText: '원문 미리보기',
  i18n: { title: { en: 'English title' }, previewText: { en: 'English preview' } },
  document: {
    structure: {
      version: 1,
      blocks: [
        {
          id: 'heading',
          type: 'heading',
          level: 2,
          anchorId: 'stable-anchor',
          content: [{ type: 'text', text: '원문 제목' }],
        },
        {
          id: 'body',
          type: 'paragraph',
          content: [{ type: 'text', text: '원문 본문', marks: { bold: true } }],
        },
        {
          id: 'missing',
          type: 'paragraph',
          content: [{ type: 'text', text: '번역 없는 문단' }],
        },
        {
          id: 'blank',
          type: 'paragraph',
          content: [{ type: 'text', text: '빈 번역의 원문' }],
        },
      ],
    },
    i18nByBlockId: {
      heading: { content: { en: 'English heading' } },
      body: { content: { en: 'English body' } },
      blank: { content: { en: '  ' } },
    },
  },
} as unknown as SafePost;
const resources: HomePostsResources = {
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};
function render(
  item: SafePost,
  language: string,
  presentation: 'feed' | 'article' = 'article',
  suppliedResources: HomePostsResources = resources,
  uiLanguage = language,
  detailView?: { showOriginal: boolean; setShowOriginal: (value: boolean) => void },
  urlLanguage?: string,
  controls?: ReactNode,
) {
  // Exercise the same detail DTO, body, and outline path as PostPage.
  const detailPost = toPostDetailPage({ post: item }, item.id).items[0];
  const content = (
    <>
      {controls}
      <PostItemContent
        post={detailPost}
        language={language}
        presentation={presentation}
        resources={suppliedResources}
        refreshFiles={async () => {}}
        expanded
        onExpandedChange={() => {}}
      />
      <PostTableOfContents
        post={detailPost}
        language={language}
        paywallsByKey={suppliedResources.paywallsByPostId[item.id]}
        contentRef={{ current: null }}
      />
    </>
  );
  return renderToStaticMarkup(
    <UiLocaleProvider language={uiLanguage}>
      <MemoryRouter
        initialEntries={[
          `/posts/${encodeURIComponent(item.id)}${urlLanguage ? `/${urlLanguage}` : ''}`,
        ]}
      >
        {presentation === 'article' ? (
          <PostDetailTranslationViewProvider postId={item.id}>
            {detailView ? (
              <PostDetailTranslationViewContext.Provider
                value={{ postId: item.id, ...detailView }}
              >
                {content}
              </PostDetailTranslationViewContext.Provider>
            ) : (
              content
            )}
          </PostDetailTranslationViewProvider>
        ) : (
          content
        )}
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('uses the requested block translations in the detail body and outline on the first render', () => {
  const original = JSON.stringify(post);
  const html = render(post, 'en-US');
  assert.match(html, /English heading/);
  assert.equal((html.match(/English heading/g) ?? []).length, 2);
  assert.match(html, /English body/);
  assert.match(html, /<strong>/);
  assert.doesNotMatch(html, /원문 제목|원문 본문/);
  assert.match(html, /번역 없는 문단/);
  assert.match(html, /빈 번역의 원문/);
  assert.match(html, /id="stable-anchor"/);
  assert.match(html, /href="#stable-anchor"/);
  assert.equal(JSON.stringify(post), original);
});
it('shows original content for the original language or a language without translations', () => {
  for (const language of ['ko-KR', 'ja']) {
    const html = render(post, language);
    assert.match(html, /원문 제목/);
    assert.match(html, /원문 본문/);
    assert.doesNotMatch(html, /English heading|English body/);
  }
});
it('uses the same translated body in an expanded feed or comments surface', () => {
  const html = render({ ...post, type: 'NOTE' }, 'en', 'feed');
  assert.match(html, /English body/);
  assert.doesNotMatch(html, /원문 본문/);
});
it('localizes the preview fallback without shortening it when a document is unavailable', () => {
  const preview = 'English fallback '.repeat(20);
  const item = { ...post, document: null, i18n: { previewText: { en: preview } } };
  assert.ok(render(item, 'en').includes(preview.trim()));
  assert.match(render(item, 'ko'), /원문 미리보기/);
  assert.doesNotMatch(render(item, 'en'), /stable-anchor|원문 미리보기/);
});

it('places the translation notice above the body and omits it when no displayed field is translated', () => {
  const html = render(post, 'en');
  const notice = html.indexOf('data-slot="post-translation-notice"');
  assert.ok(notice >= 0 && notice < html.indexOf('English heading'));
  assert.match(html, /Translated from Korean/);
  assert.match(html, /<button[^>]*>View original<\/button>/);
  assert.doesNotMatch(html, /href="\/posts\/localized-post\/(ko|en)"/);
  for (const language of ['ko', 'ja']) {
    assert.doesNotMatch(render(post, language), /data-slot="post-translation-notice"/);
  }
  const unrelated = {
    ...post,
    document: {
      ...post.document!,
      i18nByBlockId: {
        missingBlock: { content: { en: 'Not in the document' } },
        blank: { content: { en: '  ' } },
      },
    },
  } as SafePost;
  // Translated metadata is insufficient when the displayed document has no translation.
  assert.doesNotMatch(render(unrelated, 'en'), /data-slot="post-translation-notice"/);
});

it('renders validated rich-only headings and formatted prose in SSR without a placeholder pass', () => {
  const blocks = (
    post.document!.structure as unknown as {
      blocks: { id: string; content: unknown[] }[];
    }
  ).blocks.slice(0, 2);
  const item = {
    ...post,
    document: {
      ...post.document,
      structure: { version: 1, blocks },
      i18nByBlockId: {
        heading: {
          '$inline:content': {
            en: {
              version: 1,
              sourceHash: postInlineSourceHash(blocks[0].content),
              nodes: [{ type: 'text', text: 'Rich English heading' }],
            },
          },
        },
        body: {
          '$inline:content': {
            en: {
              version: 1,
              sourceHash: postInlineSourceHash(blocks[1].content),
              nodes: [{ type: 'text', text: 'Rich English body', marks: { bold: true } }],
            },
          },
        },
      },
    },
  } as unknown as SafePost;
  const html = render(item, 'en');
  assert.equal((html.match(/Rich English heading/g) ?? []).length, 2);
  assert.match(html, /<strong><span>Rich English body<\/span><\/strong>/);
  assert.doesNotMatch(html, /원문 제목|원문 본문/);
  assert.match(html, /Translated from Korean/);
});

it('original-view controls preserve the real source language and source metadata is never taken from a stale source map', () => {
  const spanish = { ...post, lang: 'ES' } as unknown as SafePost;
  assert.match(render(spanish, 'en'), /Translated from Spanish/);
  assert.match(render(spanish, 'en'), /<button[^>]*>View original<\/button>/);
  const stale = {
    ...post,
    document: null,
    previewText: 'Actual original preview',
    i18n: { previewText: { ko: 'Stale original preview', en: 'Translated preview' } },
  } as unknown as SafePost;
  assert.match(render(stale, 'ko'), /Actual original preview/);
  assert.doesNotMatch(render(stale, 'ko'), /Stale original preview/);
  assert.match(
    render({ ...post, lang: 'UNKNOWN' } as unknown as SafePost, 'en'),
    /<button[^>]*>View original<\/button>/,
  );
});

it('a persisted feed original-view preference cannot override the first render of a base or explicit-language detail URL', (t) => {
  const key = JSON.stringify([post.id, 'en']);
  // Seed the selector's server snapshot to model the persisted browser choice.
  const snapshot = usePostTranslationView.getInitialState();
  const wasOriginal = snapshot.originals.has(key);
  snapshot.originals.add(key);
  t.after(() => {
    if (!wasOriginal) snapshot.originals.delete(key);
  });
  const completePost = {
    ...post,
    document: {
      ...post.document!,
      structure: {
        version: 1,
        blocks: (
          post.document!.structure as unknown as { blocks: unknown[] }
        ).blocks.slice(0, 2),
      },
    },
  } as unknown as SafePost;
  for (const urlLanguage of [undefined, 'en']) {
    const policy = resolvePostLocaleRoute({
      postId: post.id,
      requestedLocale: urlLanguage,
      preferredLocale: 'en',
      localization: getPostLocalization(completePost),
    });
    assert.equal(policy.redirect, undefined);
    const article = render(
      completePost,
      policy.contentLocale ?? '',
      'article',
      resources,
      'en',
      undefined,
      urlLanguage,
    );
    if (urlLanguage) {
      assert.equal((article.match(/English heading/g) ?? []).length, 2);
      assert.match(article, /English body/);
      assert.doesNotMatch(article, /원문 제목|원문 본문|View translation/);
      assert.match(article, /<button[^>]*>View original<\/button>/);
    } else {
      assert.equal((article.match(/원문 제목/g) ?? []).length, 2);
      assert.match(article, /원문 본문/);
      assert.doesNotMatch(
        article,
        /English heading|English body|data-slot="post-translation-notice"/,
      );
    }
    assert.doesNotMatch(article, /href="\/posts\/localized-post\/(ko|en)"/);
  }
  const feed = render({ ...post, type: 'NOTE' }, 'en', 'feed');
  assert.match(feed, /원문 본문/);
  assert.doesNotMatch(feed, /English body/);
  assert.match(feed, /View translation/);
});

it('detail original-view controls switch both the body and outline and leave feed choices independent', () => {
  const view = {
    showOriginal: false,
    setShowOriginal: (value: boolean) => {
      view.showOriginal = value;
    },
  };
  function DetailControl() {
    const state = usePostOriginal(post.id, 'en');
    assert.equal(state.setShowOriginal, view.setShowOriginal);
    return null;
  }
  const renderDetail = () =>
    render(post, 'en', 'article', resources, 'en', view, undefined, <DetailControl />);
  const translated = renderDetail();
  assert.equal((translated.match(/English heading/g) ?? []).length, 2);
  assert.match(translated, /English body/);
  view.setShowOriginal(true);
  const original = renderDetail();
  assert.equal((original.match(/원문 제목/g) ?? []).length, 2);
  assert.match(original, /원문 본문/);
  assert.doesNotMatch(original, /English heading|English body/);
  assert.match(original, /<button[^>]*>View translation<\/button>/);
  assert.match(original, /href="#stable-anchor"/);
  assert.doesNotMatch(original, /href="\/posts\/localized-post\/(ko|en)"/);
  const feed = render({ ...post, type: 'NOTE' }, 'en', 'feed');
  assert.match(feed, /English body/);
  assert.doesNotMatch(feed, /원문 본문/);
  view.setShowOriginal(false);
  assert.match(renderDetail(), /English body/);
});

it('a paywall-specific rich heading supplies its outline and translation notice even without a main-document map', () => {
  const heading = {
    id: 'unlocked-heading',
    type: 'heading',
    level: 2,
    content: [{ type: 'text', text: '공개된 원문 제목' }],
  };
  const item = {
    ...post,
    document: {
      structure: { version: 1, blocks: [{ id: 'gate', type: 'paywall', key: 'open' }] },
      i18nByBlockId: null,
    },
  } as unknown as SafePost;
  const publicResources = {
    ...resources,
    paywallsByPostId: {
      [item.id]: {
        open: {
          key: 'open',
          scope: 'BLOCK',
          options: [],
          freeUnlockEnabled: true,
          freeUnlockAt: '2026-01-01T00:00:00Z',
          structure: { version: 1, blocks: [heading] },
          i18nByBlockId: {
            'unlocked-heading': {
              '$inline:content': {
                en: {
                  version: 1,
                  sourceHash: postInlineSourceHash(heading.content),
                  nodes: [{ type: 'text', text: 'Unlocked rich English heading' }],
                },
              },
            },
          },
        },
      },
    },
  } as unknown as HomePostsResources;
  const html = render(item, 'en', 'article', publicResources);
  assert.match(html, /Translated from Korean/);
  assert.match(
    html,
    /href="#unlocked-heading"[^>]*><span lang="en">Unlocked rich English heading<\/span><\/a>/,
  );
  assert.doesNotMatch(html, /공개된 원문 제목/);
});

it('a private-only post enables detail translation controls and an outline that follows the original toggle', () => {
  const heading = {
    id: 'private-heading',
    type: 'heading',
    level: 2,
    content: [{ type: 'text', text: '구매한 원문 제목' }],
  };
  const item = {
    ...post,
    title: null,
    previewText: null,
    i18n: null,
    document: {
      structure: { version: 1, blocks: [{ id: 'gate', type: 'paywall', key: 'paid' }] },
      i18nByBlockId: {
        'private-heading': { content: { en: 'Wrong public map' } },
      },
    },
  } as unknown as SafePost;
  const paidResources = {
    ...resources,
    paywallsByPostId: {
      [item.id]: {
        paid: {
          id: 'paid',
          key: 'paid',
          scope: 'BLOCK',
          options: [],
          freeUnlockEnabled: false,
          freeUnlockAt: null,
          accesses: [
            {
              userId: 'buyer',
              grantType: 'PURCHASE',
              isActive: true,
              expiresAt: null,
              revokedAt: null,
              purchase: null,
            },
          ],
          structure: { version: 1, blocks: [heading] },
          i18nByBlockId: {
            'private-heading': {
              content: {
                en: 'Purchased English heading',
                ja: '購入した日本語の見出し',
              },
            },
          },
        },
      },
    },
  } as unknown as HomePostsResources;
  for (const [language, text, sourceLanguage] of [
    ['en', 'Purchased English heading', 'KO'],
    ['ja', '購入した日本語の見出し', 'KO'],
    ['en', 'Purchased English heading', 'UNKNOWN'],
    ['ja', '購入した日本語の見出し', 'UNKNOWN'],
  ]) {
    const source = { ...item, lang: sourceLanguage } as SafePost;
    const translated = render(source, language, 'article', paidResources, 'ko', {
      showOriginal: false,
      setShowOriginal: () => {},
    });
    // Static markup emits the outline while the lazy payment boundary suspends.
    assert.equal(translated.split(text).length - 1, 1);
    assert.match(translated, />원본 보기<\/button>/);
    assert.doesNotMatch(translated, /구매한 원문 제목|Wrong public map/);
    const original = render(source, language, 'article', paidResources, 'ko', {
      showOriginal: true,
      setShowOriginal: () => {},
    });
    assert.equal(original.split('구매한 원문 제목').length - 1, 1);
    assert.doesNotMatch(
      original,
      /Purchased English heading|購入した日本語の見出し|Wrong public map/,
    );
  }
  const missing = {
    ...paidResources,
    paywallsByPostId: {
      [item.id]: {
        paid: { ...paidResources.paywallsByPostId[item.id].paid, i18nByBlockId: null },
      },
    },
  } as HomePostsResources;
  const fallback = render(item, 'en', 'article', missing, 'ko');
  assert.match(fallback, /구매한 원문 제목/);
  assert.doesNotMatch(fallback, /Wrong public map|>원본 보기<\/button>/);
});

it('renders English URL content and outline while Korean header, dates and translation controls keep the UI locale', () => {
  const item = {
    ...post,
    channel: {
      name: 'Original channel',
      i18n: { name: { en: 'English channel', ko: '한국어 채널' } },
    },
    publishedAt: new Date().toISOString(),
  } as unknown as SafePost;
  const html = render(item, 'en', 'article', resources, 'ko');
  assert.match(html, /English heading/);
  assert.match(html, /English body/);
  assert.match(html, /한국어 채널/);
  assert.match(html, /방금 전/);
  assert.match(html, /한국어에서 번역됨/);
  assert.match(html, />원본 보기<\/button>/);
  assert.match(html, /aria-label="포스트 목차"/);
  assert.doesNotMatch(html, /English channel|just now|Translated from Korean/);
  // Only author text carries its content language; translated and fallback text differ.
  assert.match(html, /lang="en"[^>]*><span[^>]*><strong><span>English body/);
  assert.match(html, /lang="ko"[^>]*>[^<]*<span[^>]*><span>번역 없는 문단/);
  assert.match(
    html,
    /href="#stable-anchor"[^>]*><span lang="en">English heading<\/span>/,
  );
});

it('post activity counts use the global UI locale even when the detail body is English', () => {
  const item = {
    ...post,
    viewCount: 10_000,
    commentCount: 10_000,
    bookmarkCount: 0,
    reactionCount: 0,
    reactions: [],
  } as unknown as SafePost;
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <MemoryRouter>
        <PostItem
          post={item}
          language="en"
          presentation="article"
          resources={resources}
          refreshFiles={async () => {}}
          expanded
          onExpandedChange={() => {}}
        />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
  assert.match(html, /English body/);
  assert.match(html, /1만/);
  assert.doesNotMatch(html, /10k/);
  assert.match(html, /aria-label="조회수 10,000회"/);
});

it('shows one whole-post paywall instead of the locked body, summary, translations, or outline', () => {
  const premium = { ...post, accessMode: 'PREMIUM' } as SafePost;
  const paywall = { id: 'gate', key: '__post__', postId: post.id, scope: 'POST' };
  const lockedResources = {
    ...resources,
    lockedPaywallsByPostId: {
      [post.id]: {
        block: { ...paywall, id: 'block', key: 'block', scope: 'BLOCK' },
        __post__: paywall,
      },
    },
  } as unknown as HomePostsResources;
  for (const presentation of ['article', 'feed'] as const) {
    const html = render(premium, 'en', presentation, lockedResources);
    assert.equal((html.match(/data-slot="post-whole-paywall"/g) ?? []).length, 1);
    assert.match(html, /class="post-paid-content"/);
    assert.doesNotMatch(
      html,
      /English (body|heading|preview)|원문 (제목|본문|미리보기)|stable-anchor|post-translation-notice/,
    );
  }
  const missing = render(premium, 'ko');
  assert.match(missing, /data-slot="post-whole-paywall"/);
  assert.doesNotMatch(missing, /원문 (제목|본문|미리보기)|stable-anchor/);

  const authorized = {
    ...resources,
    paywallsByPostId: { [post.id]: { __post__: paywall } },
  } as unknown as HomePostsResources;
  const unlocked = render(premium, 'en', 'article', authorized);
  assert.match(unlocked, /English body/);
  assert.match(unlocked, /href="#stable-anchor"/);
  assert.doesNotMatch(unlocked, /data-slot="post-whole-paywall"/);
});
