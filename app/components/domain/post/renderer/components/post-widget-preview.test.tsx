import assert from 'node:assert/strict';
import test from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type {
  EmbedBlock,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import PostItem from '~/components/domain/post/post-item/post-item';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import type { PostRenderAssets } from '~/components/domain/post/renderer/types/post-renderer.types';
import { Theme, ThemeProvider } from '~/hooks/use-theme';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { usePostTranslationView } from '~/stores/use-post-translation-view';

const detailPath = '/posts/widget-post';
const providers = [
  {
    provider: 'google-workspace',
    url: 'https://docs.google.com/document/d/WorkspaceDocument/edit?usp=sharing',
    marker: 'data-google-workspace-embed',
  },
  { provider: 'x', url: 'https://x.com/jack/status/20', marker: 'data-x-post-embed' },
  {
    provider: 'threads',
    url: 'https://www.threads.com/@threads/post/DWjTI0cgH5O',
    marker: 'data-threads-post-embed',
  },
  {
    provider: 'instagram',
    url: 'https://www.instagram.com/p/fA9uwTtkSN/',
    marker: 'data-instagram-post-embed',
  },
  {
    provider: 'youtube',
    url: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
    marker: 'data-youtube-embed',
  },
  {
    provider: 'notion',
    url: 'https://workshop.notion.site/Document-d24c1f512cda4e53a82f17e3fbc514bb',
    marker: 'data-notion-embed',
  },
] as const;

function render(children: ReactNode, language = 'ko') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <ThemeProvider specifiedTheme={Theme.dark} themeAction="/api/theme">
        <MemoryRouter initialEntries={['/ko']}>{children}</MemoryRouter>
      </ThemeProvider>
    </UiLocaleProvider>,
  );
}

function renderDocument(
  blocks: PostBlock[],
  {
    variant = 'feed',
    to = detailPath,
    expanded = false,
    assets,
  }: {
    variant?: 'feed' | 'article';
    to?: string;
    expanded?: boolean;
    assets?: PostRenderAssets;
  } = {},
) {
  return render(
    <PostDocumentRenderer
      document={{ version: 1, blocks }}
      assets={assets}
      presentation={{ variant, feedEmbedLinkTo: to }}
      clamp={variant === 'feed' ? { lines: 7, expanded } : false}
    />,
  );
}

function overlayTag(html: string) {
  return html.match(/<a\b[^>]*data-slot="post-widget-preview-link"[^>]*>/)?.[0];
}

function assertFeedOverlay(html: string, to = detailPath) {
  assert.match(html, /data-slot="post-widget-preview"/);
  const body = html.match(/<div\b[^>]*data-slot="post-widget-preview-body"[^>]*>/)?.[0];
  assert.ok(body, 'the provider remains in a distinct visual subtree');
  assert.match(body, /\binert=""/);
  assert.ok(body.includes('pointer-events-none'));
  assert.ok(
    body.includes('[&amp;_button]:hidden'),
    'provider controls cannot suggest a feed action',
  );
  assert.ok(
    body.includes('[&amp;_figcaption]:hidden'),
    'external source captions are hidden in the feed',
  );
  assert.ok(
    body.includes('[&amp;_a]:hidden'),
    'provider links cannot suggest an external feed action',
  );
  const link = overlayTag(html);
  assert.ok(link, 'keyboard and pointer navigation use a real sibling anchor');
  assert.ok(link.includes(`href="${to}"`));
  assert.match(link, /aria-label="포스트 상세 보기"/);
  assert.ok(link.includes('absolute') && link.includes('inset-0'));
  assert.doesNotMatch(link, /target=|role="button"|tabindex="-1"|onclick=/i);
  assert.ok(
    html.indexOf('post-widget-preview-body') < html.indexOf('post-widget-preview-link'),
  );
  assert.doesNotMatch(
    html,
    /<a\b[^>]*data-slot="post-widget-preview-link"[^>]*>[\s\S]*<iframe/,
  );
}

for (const { provider, url, marker } of providers) {
  for (const type of ['embed', 'linkPreview'] as const) {
    test(`${provider} ${type} becomes an inert feed preview with a native detail overlay`, () => {
      const block =
        type === 'embed'
          ? ({ id: `widget-${provider}`, type, provider, url } as EmbedBlock)
          : ({ id: `legacy-${provider}`, type, url, status: 'failed' } as const);
      const html = renderDocument([block]);
      assert.ok(html.includes(marker), 'the actual provider widget still renders');
      assertFeedOverlay(html);
    });
  }

  test(`${provider} stays interactive in details even if a feed destination is supplied`, () => {
    const html = renderDocument(
      [{ id: `detail-${provider}`, type: 'embed', provider, url } as EmbedBlock],
      { variant: 'article' },
    );
    assert.ok(html.includes(marker));
    assert.doesNotMatch(html, /data-slot="post-widget-preview(?:-body|-link)?"/);
  });
}

test('expanding a feed document retains the detail overlay and does not activate its widget', () => {
  const youtube = providers.find(({ provider }) => provider === 'youtube')!;
  const block: EmbedBlock = {
    id: 'expanded-youtube',
    type: 'embed',
    provider: 'youtube',
    url: youtube.url,
  };
  const html = renderDocument([block], { expanded: true });
  assert.match(html, /data-expanded="true"/);
  assertFeedOverlay(html);
});

test('standalone feed rendering without a post destination keeps the widget interactive', () => {
  const html = render(
    <PostDocumentRenderer
      document={{
        version: 1,
        blocks: [
          { id: 'standalone', type: 'embed', provider: 'youtube', url: providers[4].url },
        ],
      }}
      presentation={{ variant: 'feed' }}
      clamp={false}
    />,
  );
  assert.match(html, /data-youtube-embed/);
  assert.doesNotMatch(html, /data-slot="post-widget-preview(?:-body|-link)?"/);
});

test('ordinary link cards and invalid provider fallback links preserve their external destinations', () => {
  for (const block of [
    {
      id: 'ordinary',
      type: 'linkPreview',
      url: 'https://example.com/report',
      title: 'Report',
    },
    {
      id: 'invalid-provider',
      type: 'embed',
      provider: 'youtube',
      url: 'https://example.com/report',
    },
  ] as PostBlock[]) {
    const html = renderDocument([block]);
    assert.match(html, /href="https:\/\/example.com\/report"/);
    assert.match(html, /target="_blank"/);
    assert.doesNotMatch(html, /data-slot="post-widget-preview(?:-body|-link)?"/);
  }
});

test('a matching resolved Threads share link gets the overlay while mismatched metadata remains a link card', () => {
  const shareUrl = 'https://www.threads.com/share/QLje76jNi/';
  const block: PostBlock = {
    id: 'threads-share',
    type: 'linkPreview',
    url: shareUrl,
    linkPreviewId: 'share-metadata',
  };
  const record = {
    url: shareUrl,
    normalizedUrl: providers[2].url,
    status: 'SUCCESS',
  };
  const html = renderDocument([block], {
    assets: { linkPreviewsById: { 'share-metadata': record } },
  });
  assert.match(html, /data-threads-post-embed/);
  assertFeedOverlay(html);
  const mismatch = renderDocument([block], {
    assets: {
      linkPreviewsById: {
        'share-metadata': { ...record, url: 'https://www.threads.com/share/Different/' },
      },
    },
  });
  assert.doesNotMatch(mismatch, /data-threads-post-embed|post-widget-preview/);
  assert.match(mismatch, /href="https:\/\/www.threads.com\/share\/QLje76jNi\/"/);
});

const resources: HomePostsResources = {
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};
const paragraph = {
  id: 'body',
  type: 'paragraph',
  content: [{ type: 'text', text: '원문 본문' }],
} as const;
const post = {
  id: 'widget-post',
  type: 'NOTE',
  lang: 'ko',
  accessMode: 'FREE',
  title: '원문 제목',
  previewText: '원문 미리보기',
  i18n: { title: { en: 'English title' }, previewText: { en: 'English preview' } },
  author: null,
  channel: null,
  publishedAt: null,
  commentCount: 0,
  viewCount: 0,
  reactionCount: 0,
  bookmarkCount: 0,
  reactions: [],
  document: {
    structure: {
      version: 1,
      blocks: [
        paragraph,
        { id: 'youtube', type: 'embed', provider: 'youtube', url: providers[4].url },
      ],
    },
    i18nByBlockId: { body: { content: { en: 'English body' } } },
  },
} as unknown as SafePost;

function renderItem(
  item = post,
  presentation: 'feed' | 'article' = 'feed',
  uiLanguage = 'ko',
) {
  return render(
    <PostItem
      post={item}
      language="en"
      resources={resources}
      refreshFiles={async () => {}}
      presentation={presentation}
      expanded={false}
      onExpandedChange={() => {}}
    />,
    uiLanguage,
  );
}

test('PostItem prefers the UI language over a separate body preview language for its destination', () => {
  const html = renderItem();
  const detailLink = html.match(/<a\b[^>]*data-post-detail-link[^>]*>/)?.[0];
  assert.ok(detailLink?.includes('href="/posts/widget-post"'));
  assert.match(html, /English body/);
  assertFeedOverlay(html);
});

test('the feed original toggle changes only the body, keeping UI-language detail and widget destinations', (t) => {
  const key = JSON.stringify([post.id, 'en']);
  const snapshot = usePostTranslationView.getInitialState();
  const wasOriginal = snapshot.originals.has(key);
  snapshot.originals.add(key);
  t.after(() => {
    if (!wasOriginal) snapshot.originals.delete(key);
  });
  const sourceUi = renderItem();
  assert.match(sourceUi, /원문 본문/);
  assertFeedOverlay(sourceUi);
  assert.doesNotMatch(overlayTag(sourceUi)!, /href="\/posts\/widget-post\/(?:en|ja|ko)"/);

  const translatedUi = renderItem(post, 'feed', 'en');
  assert.match(translatedUi, /원문 본문/);
  assert.doesNotMatch(translatedUi, /English body/);
  const detailLink = translatedUi.match(/<a\b[^>]*data-post-detail-link[^>]*>/)?.[0];
  assert.ok(detailLink?.includes('href="/posts/widget-post/en"'));
  assert.ok(overlayTag(translatedUi)?.includes('href="/posts/widget-post/en"'));
});

test('textless PostItem widgets use the neutral detail URL rather than inventing a language version', () => {
  const item = {
    ...post,
    title: null,
    previewText: null,
    i18n: null,
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'youtube-only',
            type: 'embed',
            provider: 'youtube',
            url: providers[4].url,
          },
        ],
      } as PostDocumentV1,
      i18nByBlockId: null,
    },
  } as unknown as SafePost;
  assertFeedOverlay(renderItem(item), '/posts/widget-post');
});

test('the same PostItem on the detail page has no navigation overlay', () => {
  const html = renderItem(post, 'article');
  assert.match(html, /data-youtube-embed/);
  assert.doesNotMatch(html, /data-slot="post-widget-preview(?:-body|-link)?"/);
});

test('PostItem detail and widget overlay links select the complete UI-language translation', () => {
  const html = renderItem(post, 'feed', 'en');
  const detailLink = html.match(/<a\b[^>]*data-post-detail-link[^>]*>/)?.[0];
  assert.ok(detailLink?.includes('href="/posts/widget-post/en"'));
  assert.ok(overlayTag(html)?.includes('href="/posts/widget-post/en"'));
  assert.match(html, /English body/);
});

test('PostItem widget links fall back to source when the translation is incomplete or unavailable', () => {
  const partial = {
    ...post,
    document: { ...post.document, i18nByBlockId: {} },
  } as unknown as SafePost;
  for (const html of [
    renderItem(partial, 'feed', 'en'),
    renderItem(post, 'feed', 'ja'),
  ]) {
    const detailLink = html.match(/<a\b[^>]*data-post-detail-link[^>]*>/)?.[0];
    assert.ok(detailLink?.includes('href="/posts/widget-post"'));
    assert.ok(overlayTag(html)?.includes('href="/posts/widget-post"'));
  }
});
