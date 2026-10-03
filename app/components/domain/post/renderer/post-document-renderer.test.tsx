/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { Theme, ThemeProvider } from '~/hooks/use-theme';

import { PostDocumentRenderer } from './post-document-renderer';

const text = (value: string) => [{ type: 'text' as const, text: value }];

describe('post document server rendering', () => {
  const document: PostDocumentV1 = {
    version: 1,
    blocks: Array.from({ length: 7 }, (_, index) => ({
      id: `paragraph-${index}`,
      type: 'paragraph',
      content: text(`본문_${index}`),
    })),
  };

  it('renders the full document with no hidden measurement tree when clamp is disabled', () => {
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer document={document} clamp={false} className="article-root" />,
    );
    assert.equal((markup.match(/data-post-block-id=/g) ?? []).length, 7);
    assert.equal((markup.match(/article-root/g) ?? []).length, 1);
    assert.match(markup, /본문_6/);
    assert.doesNotMatch(markup, /post-measurements|aria-busy|max-height|펼치기/);
  });

  it('bounds the initial preview and only emits the possible prefix for measurement', () => {
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer document={document} clamp={{ lines: 2 }} />,
    );
    assert.equal((markup.match(/data-post-block-id=/g) ?? []).length, 2);
    assert.match(markup, /max-height:48px;overflow:hidden/);
    assert.match(markup, /aria-busy="true"/);
    assert.match(markup, /aria-hidden="true" inert="" data-slot="post-measurements"/);
    assert.match(markup, /본문_0/);
    assert.match(markup, /본문_1/);
    assert.doesNotMatch(markup, /본문_[2-6]/);
  });

  it('restores an expanded virtual row without emitting a collapsed preview or measurement tree', () => {
    let expansionChanges = 0;
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer
        document={document}
        clamp={{
          lines: 2,
          expanded: true,
          onExpandedChange: () => {
            expansionChanges += 1;
          },
        }}
      />,
    );
    assert.equal((markup.match(/data-post-block-id=/g) ?? []).length, 7);
    assert.match(markup, /data-expanded="true"/);
    assert.match(markup, /본문_6/);
    assert.doesNotMatch(markup, /post-measurements|aria-busy|max-height|펼치기/);
    assert.equal(expansionChanges, 0);
  });

  it('keeps a controlled collapsed row within its initial line budget', () => {
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer document={document} clamp={{ lines: 2, expanded: false }} />,
    );
    assert.equal((markup.match(/data-post-block-id=/g) ?? []).length, 2);
    assert.match(markup, /max-height:48px;overflow:hidden/);
    assert.doesNotMatch(markup, /data-expanded|본문_[2-6]/);
  });

  it('normalizes fractional and invalid initial budgets consistently with the clamp planner', () => {
    const fractional = renderToStaticMarkup(
      <PostDocumentRenderer document={document} clamp={{ lines: 2.8 }} />,
    );
    const invalid = renderToStaticMarkup(
      <PostDocumentRenderer document={document} clamp={{ lines: NaN }} />,
    );
    assert.match(fractional, /max-height:48px/);
    assert.equal((fractional.match(/data-post-block-id=/g) ?? []).length, 2);
    assert.match(invalid, /max-height:120px/);
    assert.equal((invalid.match(/data-post-block-id=/g) ?? []).length, 5);
    assert.doesNotMatch(invalid, /NaN/);
  });

  it('keeps an atomic media block out of the hidden measurement subtree', () => {
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer
        document={{
          version: 1,
          blocks: [
            { id: 'video', type: 'video', fileId: 'missing' },
            { id: 'paragraph', type: 'paragraph', content: text('비디오 다음 본문') },
          ],
        }}
        clamp={{ lines: 4 }}
      />,
    );
    assert.equal((markup.match(/동영상을 불러올 수 없습니다/g) ?? []).length, 1);
    assert.equal((markup.match(/비디오 다음 본문/g) ?? []).length, 2);
  });

  it('treats an image carousel as one atomic block without duplicating image requests for measurement', () => {
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer
        document={{
          version: 1,
          blocks: [
            {
              id: 'carousel',
              type: 'imageCarousel',
              items: [
                { id: 'slide-1', fileId: 'photo-1' },
                { id: 'slide-2', fileId: 'photo-2' },
                { id: 'slide-3', fileId: 'photo-3' },
              ],
            },
            {
              id: 'paragraph',
              type: 'paragraph',
              content: text('Carousel following text'),
            },
          ],
        }}
        assets={{
          filesById: {
            'photo-1': {
              id: 'photo-1',
              mimeType: 'image/png',
              renderCache: null,
              publicUrl: '/first.png',
              width: 800,
              height: 600,
            },
            'photo-2': {
              id: 'photo-2',
              mimeType: 'image/png',
              renderCache: null,
              publicUrl: '/second.png',
              width: 800,
              height: 600,
            },
            'photo-3': {
              id: 'photo-3',
              mimeType: 'image/png',
              renderCache: null,
              publicUrl: '/third.png',
              width: 800,
              height: 600,
            },
          },
        }}
        clamp={{ lines: 4 }}
      />,
    );
    assert.equal((markup.match(/data-post-media="image-carousel"/g) ?? []).length, 1);
    assert.equal((markup.match(/<img\b/g) ?? []).length, 2);
    assert.equal((markup.match(/Carousel following text/g) ?? []).length, 2);
    assert.doesNotMatch(markup, /src="\/third.png"/);
  });

  it('renders missing-media fallback text in Korean without root-loader data', () => {
    const markup = renderToStaticMarkup(
      <PostDocumentRenderer
        document={{
          version: 1,
          blocks: [
            { id: 'image', type: 'image', fileId: 'missing-image' },
            { id: 'video', type: 'video', fileId: 'missing-video' },
          ],
        }}
      />,
    );
    assert.match(markup, /이미지를 불러올 수 없습니다/);
    assert.match(markup, /동영상을 불러올 수 없습니다/);
    assert.doesNotMatch(markup, /<img\b|<video\b/);
  });
});

describe('feed widget previews', () => {
  const xDocument: PostDocumentV1 = {
    version: 1,
    blocks: [
      { id: 'x', type: 'embed', provider: 'x', url: 'https://x.com/jack/status/20' },
    ],
  };
  const render = (props: Partial<ComponentProps<typeof PostDocumentRenderer>> = {}) =>
    renderToStaticMarkup(
      <ThemeProvider specifiedTheme={Theme.dark} themeAction="/api/theme">
        <PostDocumentRenderer
          document={xDocument}
          presentation={{ variant: 'feed' }}
          clamp={{ lines: 7 }}
          {...props}
        />
      </ThemeProvider>,
    );

  it('reserves an inert document expansion slot before a single X widget loads', () => {
    const markup = render();
    assert.equal((markup.match(/data-x-widget-target/g) ?? []).length, 1);
    assert.match(markup, /data-x-preview=""/);
    assert.equal((markup.match(/data-slot="post-expand-controls"/g) ?? []).length, 1);
    assert.match(
      markup,
      /data-slot="post-expand-controls" aria-hidden="true" inert="" class="invisible"/,
    );
    assert.match(markup, /tabindex="-1"/);
    assert.doesNotMatch(markup, /post-measurements/);
  });

  it('does not reserve a feed expansion slot for article, expanded, or non-expandable documents', () => {
    for (const props of [
      { presentation: { variant: 'article' as const } },
      { clamp: { lines: 7, expanded: true } },
      { clamp: { lines: 7, showExpand: false } },
      { clamp: false as const },
    ]) {
      const markup = render(props);
      assert.equal((markup.match(/data-x-widget-target/g) ?? []).length, 1);
      assert.doesNotMatch(markup, /post-expand-controls|data-x-preview/);
    }
  });

  it('does not reserve X preview controls for YouTube or invalid X URLs', () => {
    for (const props of [
      {
        document: {
          version: 1 as const,
          blocks: [
            {
              id: 'youtube',
              type: 'embed' as const,
              provider: 'youtube' as const,
              url: 'https://youtu.be/dQw4w9WgXc',
            },
          ],
        },
      },
      {
        document: {
          version: 1 as const,
          blocks: [
            {
              id: 'invalid-x',
              type: 'embed' as const,
              provider: 'x' as const,
              url: 'https://example.com/',
            },
          ],
        },
      },
    ]) {
      assert.doesNotMatch(render(props), /post-expand-controls/);
    }
  });

  it('does not load a hidden X but retains the ordinary document expansion action', () => {
    const markup = render({ clamp: { lines: 2 } });
    assert.doesNotMatch(markup, /data-x-widget-target|data-x-preview|class="invisible"/);
    assert.match(markup, /data-slot="post-expand-controls"/);
  });

  it('uses the same feed preview policy for legacy X link cards without duplicate widgets', () => {
    const markup = render({
      document: {
        version: 1,
        blocks: [
          {
            id: 'legacy',
            type: 'linkPreview',
            url: 'https://twitter.com/jack/status/20',
          },
          { id: 'text', type: 'paragraph', content: text('Following text') },
        ],
      },
    });
    assert.equal((markup.match(/data-x-widget-target/g) ?? []).length, 1);
    assert.match(markup, /data-x-preview=""/);
    assert.equal((markup.match(/data-slot="post-expand-controls"/g) ?? []).length, 1);
    assert.equal((markup.match(/Following text/g) ?? []).length, 2);
  });
});

describe('Threads feed rendering', () => {
  const post: PostDocumentV1['blocks'][number] = {
    id: 'threads',
    type: 'embed',
    provider: 'threads',
    url: 'https://www.threads.com/@threads/post/DWjTI0cgH5O',
  };
  const render = (props: Partial<ComponentProps<typeof PostDocumentRenderer>> = {}) =>
    renderToStaticMarkup(
      <ThemeProvider specifiedTheme={Theme.dark} themeAction="/api/theme">
        <PostDocumentRenderer
          document={{ version: 1, blocks: [post] }}
          presentation={{ variant: 'feed' }}
          clamp={{ lines: 7 }}
          {...props}
        />
      </ThemeProvider>,
    );

  it('reserves a single inert expansion slot and Skeleton while the official widget is pending', () => {
    const markup = render();
    assert.equal((markup.match(/data-threads-widget-target/g) ?? []).length, 1);
    assert.match(markup, /data-threads-preview=""/);
    assert.match(markup, /data-slot="skeleton"/);
    assert.match(markup, /data-slot="post-expand-controls" aria-hidden="true" inert=""/);
    assert.doesNotMatch(markup, /post-measurements|<script|<iframe/);
  });

  it('renders one widget for a legacy failed link card and aligns its source link in the same figure', () => {
    const markup = render({
      document: {
        version: 1,
        blocks: [
          {
            id: 'legacy',
            type: 'linkPreview',
            status: 'failed',
            url: 'https://threads.net/@threads/post/DWjTI0cgH5O',
          },
        ],
      },
    });
    assert.equal((markup.match(/data-threads-widget-target/g) ?? []).length, 1);
    assert.match(
      markup,
      /<figcaption><a href="https:\/\/www.threads.com\/@threads\/post\/DWjTI0cgH5O"/,
    );
    assert.equal((markup.match(/data-slot="post-expand-controls"/g) ?? []).length, 1);
    assert.doesNotMatch(markup, /post-measurements/);
  });

  it('shares one document expansion control between X and Threads', () => {
    const markup = render({
      document: {
        version: 1,
        blocks: [
          post,
          { id: 'x', type: 'embed', provider: 'x', url: 'https://x.com/jack/status/20' },
        ],
      },
    });
    assert.equal((markup.match(/data-threads-widget-target/g) ?? []).length, 1);
    assert.equal((markup.match(/data-x-widget-target/g) ?? []).length, 1);
    assert.equal((markup.match(/data-slot="post-expand-controls"/g) ?? []).length, 1);
  });

  it('does not crop detailed, expanded, or non-expandable Threads widgets', () => {
    for (const props of [
      { presentation: { variant: 'article' as const } },
      { clamp: { lines: 7, expanded: true } },
      { clamp: { lines: 7, showExpand: false } },
      { clamp: false as const },
    ]) {
      const markup = render(props);
      assert.equal((markup.match(/data-threads-widget-target/g) ?? []).length, 1);
      assert.doesNotMatch(markup, /data-threads-preview|post-expand-controls/);
    }
  });

  it('never loads widgets from hidden blocks or untrusted HTML in invalid Threads blocks', () => {
    assert.doesNotMatch(render({ clamp: { lines: 2 } }), /data-threads-widget-target/);
    const markup = render({
      document: {
        version: 1,
        blocks: [
          {
            ...post,
            url: 'javascript:alert(1)',
            html: '<iframe src="https://evil.example/" />',
            shortcode: 'DWjTI0cgH5O',
          },
        ],
      },
    });
    assert.doesNotMatch(
      markup,
      /data-threads-widget-target|post-expand-controls|evil.example|<iframe/,
    );
    assert.match(markup, /Threads/);
  });
});

it('renders a resolved legacy share link as an atomic Threads feed widget without duplicate measurement', () => {
  const url = 'https://www.threads.com/share/QLje76jNi/';
  const markup = renderToStaticMarkup(
    <ThemeProvider specifiedTheme={Theme.dark} themeAction="/api/theme">
      <PostDocumentRenderer
        document={{
          version: 1,
          blocks: [{ id: 'share', type: 'linkPreview', url, linkPreviewId: 'lookup' }],
        }}
        assets={{
          linkPreviewsById: {
            lookup: {
              url,
              normalizedUrl:
                'https://www.threads.com/@hyunbbai.com.me/post/DeA7NvpFMP4?xmt=tracking',
              status: 'SUCCESS',
            },
          },
        }}
        presentation={{ variant: 'feed' }}
        clamp={{ lines: 7 }}
      />
    </ThemeProvider>,
  );
  assert.equal((markup.match(/data-threads-widget-target/g) ?? []).length, 1);
  assert.match(markup, /data-threads-preview=""/);
  assert.match(markup, /data-slot="post-expand-controls" aria-hidden="true" inert=""/);
  assert.match(
    markup,
    /href="https:\/\/www.threads.com\/@hyunbbai.com.me\/post\/DeA7NvpFMP4"/,
  );
  assert.doesNotMatch(markup, /post-measurements|QLje76jNi/);
});
