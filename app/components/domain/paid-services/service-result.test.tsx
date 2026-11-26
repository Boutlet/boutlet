import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { ResultDto } from '~/lib/paid-services/types';

import { ServiceResultDocument } from './service-result';

const result = (document?: unknown, markdown?: string): ResultDto => ({
  id: 'owned-result',
  runId: 'run',
  title: 'Private report',
  language: 'en',
  document,
  markdown,
  accessUntil: null,
  retentionUntil: null,
  createdAt: '2026-11-17T00:00:00.000Z',
});
test('private results do not eagerly render externally hosted widgets', () => {
  const markup = renderToStaticMarkup(
    <ServiceResultDocument
      onRefresh={() => {}}
      result={result({
        version: 1,
        blocks: [
          {
            id: 'p',
            type: 'paragraph',
            content: [{ type: 'text', text: 'Owned analysis' }],
          },
          {
            id: 'video',
            type: 'embed',
            provider: 'youtube',
            url: 'https://www.youtube.com/watch?v=video',
          },
          { id: 'ticker', type: 'cryptoTicker', symbol: 'BTC', assetSlug: 'bitcoin' },
        ],
      })}
    />,
  );
  assert.match(markup, /Owned analysis/);
  assert.match(markup, /External content loads only/);
  assert.doesNotMatch(markup, /<iframe|youtube\.com|<script|data-post-view/);
});
test('legacy Markdown fallback rejects raw HTML and remote tracking images', () => {
  const markup = renderToStaticMarkup(
    <ServiceResultDocument
      onRefresh={() => {}}
      result={result(
        undefined,
        '# Stored report\n\n<script>alert(1)</script>\n\n![private image](https://seller.example/track.gif)',
      )}
    />,
  );
  assert.match(markup, /Stored report/);
  assert.doesNotMatch(markup, /<script|<img|seller\.example/);
});

test('workspace first HTML contains the post blocks and one copy of the article title', () => {
  const markup = renderToStaticMarkup(
    <article>
      <h1>Private report</h1>
      <ServiceResultDocument
        displayedTitle="Private report"
        onRefresh={() => {}}
        result={result({
          version: 1,
          blocks: [
            {
              id: 'heading',
              type: 'heading',
              level: 1,
              content: [{ type: 'text', text: 'Private report' }],
            },
            {
              id: 'subheading',
              type: 'heading',
              level: 2,
              content: [{ type: 'text', text: 'Findings' }],
            },
            {
              id: 'body',
              type: 'paragraph',
              content: [{ type: 'text', text: 'Visible before hydration' }],
            },
          ],
        })}
      />
    </article>,
  );
  assert.equal(markup.match(/Private report/g)?.length, 1);
  assert.equal(markup.match(/data-slot="post-document"/g)?.length, 1);
  assert.match(markup, /Findings/);
  assert.match(markup, /Visible before hydration/);
});

test('review and buyer documents use the private file map for inline chart images', () => {
  const fileId = 'service-artifact:price';
  const markup = renderToStaticMarkup(
    <ServiceResultDocument
      onRefresh={() => {}}
      result={{
        id: 'test-run',
        document: {
          version: 1,
          blocks: [
            { id: 'chart', type: 'image', fileId, alt: 'ETH hourly close' },
            {
              id: 'caption',
              type: 'paragraph',
              content: [{ type: 'text', text: 'Volume fell during the rebound.' }],
            },
          ],
        },
        filesById: {
          [fileId]: {
            id: fileId,
            publicUrl: 'https://cdn.example/price.webp?signed=1',
            mimeType: 'image/webp',
            renderCache: null,
          },
        },
      }}
    />,
  );
  assert.match(markup, /<img[^>]+price\.webp/);
  assert.match(markup, /ETH hourly close/);
  assert.ok(markup.indexOf('<img') < markup.indexOf('Volume fell'));
});
