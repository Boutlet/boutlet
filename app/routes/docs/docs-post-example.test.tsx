import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { getEditorExample } from '~/.server/services/docs/editor-examples';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import type { DocsLocale } from '~/lib/docs/locales';

import DocsPostExample from './components/docs-post-example';

function renderExample(locale: DocsLocale, id: string) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <DocsPostExample example={getEditorExample(locale, id)} locale={locale} />
        ),
      },
    ],
    { initialEntries: [`/docs/${locale}/editor`] },
  );
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

test('heading examples use real post typography without adding document headings or outline entries', () => {
  const html = renderExample('en', 'headings');
  assert.equal((html.match(/data-post-block-id=/g) ?? []).length, 6);
  assert.match(html, /data-slot="post-document"/);
  assert.match(html, /data-docs-post-example="headings"/);
  assert.doesNotMatch(html, /<h[1-6]\b|post-measurements|post-expand-controls/);
  assert.match(html, /text-3xl/);
  // Default post semantics remain unchanged outside documentation examples.
  const post = renderToStaticMarkup(
    <PostDocumentRenderer document={getEditorExample('en', 'headings').document} />,
  );
  assert.match(post, /<h1\b/);
  assert.match(post, /<h6\b/);
});

test('code controls and example captions follow the document language', () => {
  for (const locale of ['en', 'ja', 'ko'] as const) {
    const example = getEditorExample(locale, 'code');
    const html = renderExample(locale, 'code');
    assert.ok(html.includes(example.label));
    assert.match(html, /<pre\b/);
    assert.match(html, /<code\b/);
    assert.ok(!html.includes('<!-- post-example:'));
  }
});

test('media examples render their stable public resources without upload or account actions', () => {
  const image = renderExample('en', 'image');
  assert.match(image, /<img\b/);
  assert.match(image, /\/docs\/editor\/observation\.svg/);
  const video = renderExample('en', 'video');
  assert.match(video, /<video\b/);
  assert.match(video, /\/docs\/editor\/demo\.mp4/);
  const gallery = renderExample('en', 'gallery');
  assert.match(gallery, /data-post-block-id=/);
  assert.match(gallery, /\/docs\/editor\//);
});
