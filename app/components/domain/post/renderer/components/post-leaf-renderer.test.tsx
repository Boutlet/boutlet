/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderToStaticMarkup, renderToString } from 'react-dom/server';

import { LinkPreviewCard } from './link-preview/link-preview-card';
import { PostCodeBlock } from './post-code-block';
import { PostHeadingBlock } from './post-heading-block';
import { PostHtmlBlock } from './post-html-block';
import { PostLinkPreviewBlock } from './post-link-preview-block';
import { PostListBlock } from './post-list-block';

const text = (value: string) => [{ type: 'text' as const, text: value }];

describe('post renderer leaf contracts', () => {
  it('keeps saved ordered list starts and nested checklist completion state', () => {
    const ordered = renderToStaticMarkup(
      <PostListBlock
        block={{
          id: 'ordered',
          type: 'list',
          kind: 'ordered',
          start: 4,
          items: [{ id: 'item', content: text('네 번째') }],
        }}
      />,
    );
    assert.match(ordered, /<ol start="4"/);
    const checks = renderToStaticMarkup(
      <PostListBlock
        block={{
          id: 'checks',
          type: 'list',
          kind: 'check',
          items: [
            {
              id: 'first',
              content: text('완료'),
              checked: true,
              children: [{ id: 'child', content: text('예정'), checked: false }],
            },
          ],
        }}
      />,
    );
    assert.match(checks, /data-slot="checkbox"/);
    assert.match(checks, /aria-checked="true"/);
    assert.match(checks, /aria-checked="false"/);
    assert.match(checks, /완료/);
    assert.match(checks, /예정/);
  });

  it('does not duplicate heading anchors or mount copy actions for measurement', () => {
    const heading = renderToStaticMarkup(
      <PostHeadingBlock
        measurement
        block={{
          id: 'heading',
          anchorId: 'chapter',
          type: 'heading',
          level: 2,
          content: text('제목'),
        }}
      />,
    );
    assert.doesNotMatch(heading, /id="chapter"/);
    const code = renderToStaticMarkup(
      <PostCodeBlock
        measurement
        block={{
          id: 'code',
          type: 'code',
          filename: 'example.ts',
          code: 'const answer = 42;',
        }}
      />,
    );
    assert.match(code, /data-post-measure-content/);
    assert.match(code, /example.ts/);
    assert.match(code, /const answer = 42;/);
    assert.doesNotMatch(code, /코드 복사/);
  });

  it('renders an external preview with native link semantics', () => {
    const html = renderToStaticMarkup(
      <LinkPreviewCard data={{ url: 'https://example.com/article', title: '기사' }} />,
    );
    assert.match(html, /<a href="https:\/\/example.com\/article"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.doesNotMatch(html, /<button/);
  });

  it('shows available link metadata and omits missing-preview status text', () => {
    const url = 'https://investors.micron.com/news/press-release/2026/report';
    const missing = renderToStaticMarkup(
      <LinkPreviewCard data={{ url, status: 'failed' }} />,
    );
    assert.match(missing, /investors\.micron\.com/);
    assert.match(missing, new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.equal((missing.match(/press-release\/2026\/report/g) ?? []).length, 2);
    assert.doesNotMatch(
      missing,
      /미리보기 없음|미리보기 제한|No preview|Preview unavailable|プレビューなし|プレビューを表示できません/,
    );

    const present = renderToStaticMarkup(
      <LinkPreviewCard
        data={{
          url: 'https://example.com/article',
          title: '실적 발표',
          description: '분기 실적',
          siteName: 'Micron',
          status: 'blocked',
        }}
      />,
    );
    assert.match(present, /실적 발표/);
    assert.match(present, /분기 실적/);
    assert.match(present, /Micron/);
    assert.doesNotMatch(
      present,
      /미리보기 없음|미리보기 제한|No preview|Preview unavailable/,
    );

    const fromRecord = renderToStaticMarkup(
      <PostLinkPreviewBlock
        block={{
          id: 'card',
          type: 'linkPreview',
          url: 'https://react.dev/reference/react/useOptimistic',
          linkPreviewId: 'preview',
          title: 'React Documentation: useOptimistic',
          edited: true,
        }}
        linkPreviewsById={{
          preview: {
            url: 'https://react.dev/reference/react/useOptimistic',
            normalizedUrl: 'https://react.dev/reference/react/useOptimistic',
            status: 'SUCCESS',
            title: 'useOptimistic',
            description: 'The library for web and native user interfaces',
            image: 'https://react.dev/og/useOptimistic.png',
            siteName: 'React',
            favicon: 'https://react.dev/favicon.ico',
          },
        }}
      />,
    );
    assert.match(fromRecord, /React Documentation: useOptimistic/);
    assert.match(fromRecord, /The library for web and native user interfaces/);
    assert.match(fromRecord, /React/);
    assert.match(fromRecord, /https:\/\/react\.dev\/og\/useOptimistic\.png/);
    assert.match(fromRecord, /https:\/\/react\.dev\/favicon\.ico/);
  });

  it('does not emit unsanitized HTML or require a browser DOM during SSR', () => {
    const html = renderToString(
      <PostHtmlBlock
        block={{
          id: 'html',
          type: 'html',
          html: '<img src=x onerror="alert(1)"><script>alert(2)</script>',
        }}
      />,
    );
    assert.doesNotMatch(html, /onerror|<script|alert\(/);
    assert.match(html, /aria-busy="true"/);
  });
});
