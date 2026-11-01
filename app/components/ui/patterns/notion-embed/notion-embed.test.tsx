import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';
import { PostEmbedBlock } from '~/components/domain/post/renderer/components/post-embed-block';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import {
  buildClampPlan,
  getMeasurementBlocks,
} from '~/components/domain/post/renderer/utils/post-document-clamp';
import { getPostLinkPreviewSourceUrl } from '~/components/domain/post/renderer/utils/post-link-preview-source';
import { getSocialPostPreviewSource } from '~/components/domain/post/renderer/utils/post-social-preview';
import { UiLocaleProvider } from '~/lib/i18n';

import { admittedIframeComponent } from '../iframe-embed/iframe-render.fixture';
import { NotionEmbed } from './notion-embed';

const { NotionEmbed: AdmittedNotionEmbed } = admittedIframeComponent<
  typeof import('./notion-embed')
>(new URL('./notion-embed.tsx', import.meta.url));

const id = 'd24c1f512cda4e53a82f17e3fbc514bb';
const viewId = 'bd321098765432109876543210abcdef';
const url = `https://workshop.notion.site/Document-${id}?utm_source=test&v=${viewId}`;
const canonical = `https://workshop.notion.site/${id}?v=${viewId}`;
const block: EmbedBlock = {
  id: 'notion',
  type: 'embed',
  provider: 'notion',
  url,
  documentId: id,
};

test('connection warm-up receives the computed published embed URL, never an unverified source', () => {
  const calls: { lazy?: boolean; src?: string }[] = [];
  const { NotionEmbed: ProbedNotionEmbed } = admittedIframeComponent<
    typeof import('./notion-embed')
  >(new URL('./notion-embed.tsx', import.meta.url), 'loading', (options) =>
    calls.push(options),
  );
  const html = renderToStaticMarkup(<ProbedNotionEmbed url={url} />);
  assert.deepEqual(calls, [
    { lazy: true, src: `https://workshop.notion.site/ebd/${id}?v=${viewId}` },
  ]);
  const iframeSrc = html.match(/<iframe[^>]+src="([^"]+)"/)?.[1].replaceAll('&amp;', '&');
  assert.equal(calls[0].src, iframeSrc);
  renderToStaticMarkup(<ProbedNotionEmbed url={`https://notion.so/${id}`} />);
  renderToStaticMarkup(
    <ProbedNotionEmbed url={`https://workshop.notion.site.evil.test/${id}`} />,
  );
  assert.equal(
    calls.length,
    1,
    'unresolved and hostile sources must not warm connections',
  );
});

test('eager editor viewers keep the same safe SSR placeholder until hydration admission', () => {
  const html = renderToStaticMarkup(
    <NotionEmbed url={url} context="editor" lazy={false} />,
  );
  assert.match(html, /data-slot="skeleton"/);
  assert.ok(html.includes(`href="${canonical}"`));
  assert.doesNotMatch(html, /<iframe|<script/);
});

for (const [language, source, label] of [
  ['ko', 'Notion에서 보기', 'Notion 페이지'],
  ['en', 'View in Notion', 'Notion page'],
  ['ja', 'Notionで見る', 'Notionのページ'],
]) {
  test(`SSR reserves a localized Notion Skeleton and source without fetching a viewer in ${language}`, () => {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <NotionEmbed url={url} />
      </UiLocaleProvider>,
    );
    assert.match(html, /data-notion-embed/);
    assert.match(html, /data-notion-context="detail"/);
    assert.match(html, /height:640px/);
    assert.match(html, /data-slot="skeleton"/);
    assert.match(html, /aria-busy="true"/);
    assert.ok(html.includes(source));
    assert.ok(html.includes(`aria-label="${label}"`));
    assert.ok(html.includes(`href="${canonical}"`));
    assert.doesNotMatch(html, /<iframe|<script|utm_source|srcDoc/);
  });
}

test('eager viewers only use the computed official embed URL and retain the database view ID', () => {
  const html = renderToStaticMarkup(
    <AdmittedNotionEmbed url={url} lazy={false} title="Research notes" />,
  );
  assert.ok(html.includes(`src="https://workshop.notion.site/ebd/${id}?v=${viewId}"`));
  assert.match(html, /title="Research notes"/);
  assert.match(html, /loading="eager"/);
  assert.match(html, /referrerPolicy="strict-origin-when-cross-origin"/i);
  assert.match(
    html,
    /sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"/,
  );
  assert.doesNotMatch(html, /allow-top-navigation|srcDoc/);
});

test('feed height is reserved at 400px and expansion stays outside the iframe with accessible controls', () => {
  const html = renderToStaticMarkup(
    <AdmittedNotionEmbed url={url} context="preview" lazy={false} />,
  );
  assert.match(html, /height:400px/);
  assert.match(html, /data-no-post-open/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-controls="[^"]+"/);
  assert.ok(html.indexOf('</iframe>') < html.indexOf('aria-expanded='));
  assert.match(
    renderToStaticMarkup(<NotionEmbed url={url} context="editor" />),
    /height:640px/,
  );
});

test('a keyboard-focusable horizontal viewport bounds the wider native document in every context', () => {
  for (const context of ['preview', 'detail', 'editor'] as const) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="ko">
        <AdmittedNotionEmbed url={url} context={context} lazy={false} />
      </UiLocaleProvider>,
    );
    const scroller = html.match(/<div[^>]*data-notion-scroll-viewport[^>]*>/)?.[0] ?? '';
    assert.match(scroller, /role="region"/);
    assert.match(scroller, /aria-label="Notion 페이지"/);
    assert.match(scroller, /tabindex="0"/i);
    for (const token of [
      'flex',
      'h-full',
      'min-w-0',
      'w-full',
      'overflow-x-auto',
      'overflow-y-hidden',
    ])
      assert.ok(scroller.includes(token));
    assert.match(html, /relative w-full overflow-hidden rounded-xl/);
    assert.match(html, /<iframe[^>]+style="min-width:640px"/);
    const iframe = html.match(/<iframe[^>]+>/)?.[0] ?? '';
    assert.match(iframe, /min-h-0/);
    assert.match(iframe, /shrink-0/);
    assert.match(iframe, /self-stretch/);
    assert.doesNotMatch(iframe, /h-full|scroll-hidden/);
    // Loading/error overlays and captions stay outside the scrollable document.
    assert.ok(html.indexOf('</iframe></div>') < html.indexOf('data-slot="skeleton"'));
    assert.ok(html.indexOf('</iframe>') < html.indexOf('<figcaption'));
  }
});

test('minimum document width can be wider or automatic without accepting invalid CSS dimensions', () => {
  for (const [minimum, expected] of [
    [0, '0'],
    [720, '720px'],
    [NaN, '640px'],
    [Infinity, '640px'],
    [-1, '640px'],
  ] as const) {
    const html = renderToStaticMarkup(
      <AdmittedNotionEmbed url={url} lazy={false} minDocumentWidth={minimum} />,
    );
    assert.ok(html.includes(`style="min-width:${expected}"`));
    assert.doesNotMatch(html, /NaN|Infinity/);
    assert.match(html, /height:640px/);
    assert.equal((html.match(/<iframe/g) ?? []).length, 1);
  }
});

test('source links can be placed above or hidden without wrapping the viewer in a link', () => {
  const above = renderToStaticMarkup(
    <AdmittedNotionEmbed url={url} sourceLinkPosition="above" lazy={false} />,
  );
  assert.ok(above.indexOf('</figcaption>') < above.indexOf('<iframe'));
  const hidden = renderToStaticMarkup(
    <AdmittedNotionEmbed url={url} sourceLinkPosition="hidden" lazy={false} />,
  );
  assert.doesNotMatch(hidden, /<a /);
  assert.match(hidden, /<iframe/);
});

test('private aliases, missing IDs, hostile hosts and credentials never create an iframe', () => {
  for (const invalid of [
    `https://notion.so/${id}`,
    'https://workshop.notion.site/',
    'https://workshop.notion.site/document',
    `https://workshop.notion.site.evil.test/${id}`,
    `https://evil@workshop.notion.site/${id}`,
    'javascript:alert(1)',
  ]) {
    const html = renderToStaticMarkup(<AdmittedNotionEmbed url={invalid} lazy={false} />);
    assert.doesNotMatch(html, /<iframe|<script|<a /);
  }
});

test('typed Notion blocks and legacy published cards use the same reserved viewer', () => {
  for (const html of [
    renderToStaticMarkup(<PostEmbedBlock block={block} documentContext="preview" />),
    renderToStaticMarkup(
      <PostLinkPreviewBlock
        block={{ id: 'legacy', type: 'linkPreview', url, status: 'failed' }}
        documentContext="preview"
      />,
    ),
  ]) {
    assert.match(html, /data-notion-context="preview"/);
    assert.match(html, /height:400px/);
    assert.doesNotMatch(html, /<iframe|<script/);
  }
});

test('typed invalid blocks cannot execute supplied HTML or repair their URL from documentId', () => {
  const bad = renderToStaticMarkup(
    <PostEmbedBlock
      block={{
        ...block,
        url: 'javascript:alert(1)',
        html: '<iframe src="https://evil.example/" />',
      }}
    />,
  );
  assert.doesNotMatch(bad, /<iframe|<script|evil.example|data-notion-embed/);
  const unresolved = renderToStaticMarkup(
    <PostEmbedBlock
      block={{
        ...block,
        url: `https://notion.so/${id}`,
        html: '<iframe src="https://evil.example/" />',
      }}
    />,
  );
  assert.match(unresolved, /href="https:\/\/notion.so\//);
  assert.doesNotMatch(unresolved, /<iframe|evil.example|data-notion-embed/);
});

test('only matching successful server metadata resolves a legacy Notion alias', () => {
  const alias = {
    id: 'alias',
    type: 'linkPreview' as const,
    url: `https://notion.so/${id}`,
    linkPreviewId: 'lookup',
  };
  const record = { url: alias.url, normalizedUrl: canonical, status: 'SUCCESS' };
  assert.equal(getPostLinkPreviewSourceUrl(alias, { lookup: record }), canonical);
  assert.match(
    renderToStaticMarkup(
      <PostLinkPreviewBlock block={alias} linkPreviewsById={{ lookup: record }} />,
    ),
    /data-notion-embed/,
  );
  for (const update of [
    { status: 'FAILED' },
    { url: 'https://example.com' },
    { url: `https://notion.so/${viewId}` },
    { normalizedUrl: `https://workshop.notion.site/${viewId}` },
    { normalizedUrl: `https://evil.test/${id}` },
  ]) {
    assert.equal(
      getPostLinkPreviewSourceUrl(alias, { lookup: { ...record, ...update } }),
      alias.url,
    );
  }
  assert.equal(getPostLinkPreviewSourceUrl(alias), alias.url);
  assert.doesNotMatch(
    renderToStaticMarkup(<PostLinkPreviewBlock block={alias} />),
    /data-notion-embed|<iframe/,
  );
});

test('published root aliases may resolve through matching metadata without inventing a page identity', () => {
  const alias = {
    id: 'root',
    type: 'linkPreview' as const,
    url: 'https://workshop.notion.site/',
    linkPreviewId: 'lookup',
  };
  assert.equal(
    getPostLinkPreviewSourceUrl(alias, {
      lookup: { url: alias.url, normalizedUrl: canonical, status: 'SUCCESS' },
    }),
    canonical,
  );
  assert.equal(
    getPostLinkPreviewSourceUrl(alias, {
      lookup: {
        url: 'https://other.notion.site/',
        normalizedUrl: canonical,
        status: 'SUCCESS',
      },
    }),
    alias.url,
  );
});

test('Notion is atomic with cost3, excluded from social readiness and duplicate measurement trees', () => {
  const paragraph = {
    id: 'after',
    type: 'paragraph' as const,
    content: [{ type: 'text' as const, text: 'After document' }],
  };
  assert.deepEqual(
    buildClampPlan({ blocks: [block, paragraph], options: { lines: 3 } }).plan,
    [
      { blockId: 'notion', mode: 'full' },
      { blockId: 'after', mode: 'hidden' },
    ],
  );
  assert.deepEqual(getMeasurementBlocks([block], 3), []);
  assert.equal(getSocialPostPreviewSource(block), null);
  const html = renderToStaticMarkup(
    <PostDocumentRenderer
      document={{ version: 1, blocks: [block, paragraph] }}
      presentation={{ variant: 'feed' }}
      clamp={{ lines: 3 }}
    />,
  );
  assert.equal((html.match(/data-notion-embed/g) ?? []).length, 1);
  assert.match(html, /data-notion-context="preview"/);
  assert.doesNotMatch(html, /post-measurements|After document|<iframe/);
  const article = renderToStaticMarkup(
    <PostDocumentRenderer
      document={{ version: 1, blocks: [block] }}
      presentation={{ variant: 'article' }}
    />,
  );
  assert.match(article, /data-notion-context="detail"/);
  assert.match(article, /height:640px/);
});
