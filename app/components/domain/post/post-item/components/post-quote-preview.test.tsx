import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import type { PostBoutQuote } from '~/lib/posts/post-bout-presentation';

import { PostQuotePreview } from './post-quote-preview';

const source: PostBoutQuote = {
  kind: 'BOUT',
  id: 'source',
  title: 'Source title',
  previewText: 'Source summary',
  lang: 'en',
  publishedAt: '2026-10-11T01:00:00Z',
  thumbnail: null,
  author: { displayName: 'Source writer', handle: 'source', avatarUrl: '/source.jpg' },
};
function render(quote: PostBoutQuote) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <MemoryRouter>
        <PostQuotePreview quote={quote} />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('hides a platform Bout or Mission quote profile but preserves the role, time and source link', () => {
  for (const kind of ['BOUT', 'MISSION'] as const)
    for (const authorPresentation of [undefined, 'NONE'] as const) {
      const html = render({ ...source, kind, authorPresentation });
      assert.doesNotMatch(html, /Source writer|data-slot="avatar"|source\.jpg/);
      assert.match(html, /post-bout-quote-role/);
      assert.match(html, /date[Tt]ime="2026-10-11T01:00:00Z"/);
      assert.match(html, /Source title|Source summary/);
      assert.match(html, /href="\/posts\/source"/);
    }
});

it('preserves original Post and Signal authors regardless of platform presentation metadata', () => {
  for (const kind of ['POST', 'SIGNAL'] as const) {
    const html = render({
      ...source,
      kind,
      authorPresentation: 'NONE',
      publicationOrigin: 'PLATFORM_PREPARED',
    });
    assert.match(html, /Source writer/);
    assert.match(html, /data-slot="avatar"/);
  }
});

it('shows a user-created Bout or Mission author from its own explicit origin', () => {
  for (const kind of ['BOUT', 'MISSION'] as const) {
    const html = render({ ...source, kind, publicationOrigin: 'USER_CREATED' });
    assert.match(html, /Source writer/);
    assert.match(html, /data-slot="avatar"/);
  }
});

it('places a quoted V2 role before its speaker while an original Post starts with the speaker', () => {
  for (const [kind, label] of [
    ['BOUT', 'Discover'],
    ['MISSION', 'Request'],
    ['SIGNAL', 'Contribution'],
  ] as const) {
    const html = render({ ...source, kind, publicationOrigin: 'USER_CREATED' });
    const roleIndex = html.indexOf('data-slot="post-bout-quote-role"');
    const avatarIndex = html.indexOf('data-slot="avatar"');
    const authorIndex = html.indexOf('Source writer');
    assert.ok(roleIndex >= 0 && avatarIndex > roleIndex && authorIndex > avatarIndex);
    assert.match(html, new RegExp(`>${label}</span>`));
  }

  const original = render({ ...source, kind: 'POST' });
  assert.doesNotMatch(original, /post-bout-quote-role|Original/);
  assert.match(original, /data-slot="avatar"[\s\S]*Source writer/);
});

it('uses only the role for platform-prepared and promoted quote attribution even if a profile was provided', () => {
  for (const kind of ['BOUT', 'MISSION'] as const)
    for (const publicationOrigin of [
      'PLATFORM_PREPARED',
      'COMMUNITY_PROMOTED',
    ] as const) {
      const html = render({
        ...source,
        kind,
        publicationOrigin,
        authorPresentation: 'PROFILE',
      });
      assert.match(html, /post-bout-quote-role/);
      assert.doesNotMatch(html, /Source writer|data-slot="avatar"|source\.jpg/);
    }
});
