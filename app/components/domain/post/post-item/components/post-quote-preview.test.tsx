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

it('shows an unavailable quote card without metadata, source links or interactive accessories', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <MemoryRouter>
        <PostQuotePreview
          quote={{
            ...source,
            accessStatus: 'UNAVAILABLE',
            kind: 'SIGNAL',
            thumbnail: { url: '/private-image.jpg' },
          }}
          showRoleIcon
          roleAccessory={<button>Private source action</button>}
        />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
  assert.match(html, /data-slot="post-bout-quote"/);
  assert.match(html, /data-quote-access="unavailable"/);
  assert.match(html, /data-no-post-open/);
  assert.match(html, /cannot view the quoted content/);
  assert.doesNotMatch(
    html,
    /Source title|Source summary|Source writer|source\.jpg|private-image|2026-10-11|href=|<img|<time|Private source action|<button|post-bout-quote-role/,
  );
});

it('localizes inaccessible quote guidance in Korean and Japanese', () => {
  for (const [language, message] of [
    ['ko', '인용 콘텐츠를 확인할 수 없습니다'],
    ['ja', '引用内容を表示できません'],
  ] as const) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <MemoryRouter>
          <PostQuotePreview quote={{ ...source, accessStatus: 'UNAVAILABLE' }} />
        </MemoryRouter>
      </UiLocaleProvider>,
    );
    assert.ok(html.includes(message));
    assert.doesNotMatch(html, /Source title|Source summary|href=/);
  }
});
