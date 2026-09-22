/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderToStaticMarkup, renderToString } from 'react-dom/server';

import { LinkPreviewCard } from './link-preview/link-preview-card';
import { PostCodeBlock } from './post-code-block';
import { PostHeadingBlock } from './post-heading-block';
import { PostHtmlBlock } from './post-html-block';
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
