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
function render(quote: PostBoutQuote, language: 'en' | 'ja' | 'ko' = 'en') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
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
            i18n: {
              title: { en: 'Private translated title' },
              previewText: { en: 'Private translated preview' },
            },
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
    /Source title|Source summary|Source writer|source\.jpg|private-image|2026-10-11|href=|<img|<time|Private source action|Private translated|<button|post-bout-quote-role/,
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

it('opens the selected localized detail for translated previews of every source role', () => {
  for (const kind of ['BOUT', 'MISSION', 'SIGNAL', 'POST'] as const) {
    for (const language of ['en', 'ja', 'ko'] as const) {
      const html = render(
        {
          ...source,
          kind,
          lang: 'fr',
          i18n: {
            title: { en: 'English title', ja: '日本語のタイトル', ko: '한국어 제목' },
            previewText: {
              en: 'English preview',
              ja: '日本語の概要',
              ko: '한국어 미리보기',
            },
          },
        },
        language,
      );
      const labels = {
        en: ['English title', 'English preview'],
        ja: ['日本語のタイトル', '日本語の概要'],
        ko: ['한국어 제목', '한국어 미리보기'],
      };
      for (const label of labels[language]) assert.ok(html.includes(label));
      assert.equal((html.match(new RegExp(`lang="${language}"`, 'g')) ?? []).length, 2);
      assert.doesNotMatch(html, /Source title|Source summary/);
      assert.ok(html.includes(`href="/posts/source/${language}"`));
    }
  }
});

it('falls back per field with each field marked in its actual language', () => {
  const html = render(
    {
      ...source,
      lang: 'ko',
      i18n: {
        title: { ja: '日本語のタイトル' },
        previewText: { ja: '  ', en: 'Unselected preview' },
      },
    },
    'ja',
  );
  assert.match(html, /<p lang="ja"[^>]*>日本語のタイトル<\/p>/);
  assert.match(html, /<p lang="ko"[^>]*>Source summary<\/p>/);
  assert.doesNotMatch(html, /Source title|Unselected preview/);
  const missing = render({ ...source, lang: 'ko' }, 'ja');
  assert.match(missing, /Source title/);
  assert.match(missing, /Source summary/);
  assert.equal((missing.match(/lang="ko"/g) ?? []).length, 2);
  assert.match(missing, /href="\/posts\/source\/ja"/);
});

it('uses current source text over stale same-language i18n and never resurrects empty metadata', () => {
  const html = render({
    ...source,
    lang: 'en-US',
    i18n: {
      title: { en: 'Old source title' },
      previewText: { en: 'Old source preview' },
    },
  });
  assert.match(html, /Source title/);
  assert.match(html, /Source summary/);
  assert.doesNotMatch(html, /Old source/);
  assert.match(html, /href="\/posts\/source"/);
  const empty = render({
    ...source,
    lang: 'ko',
    title: null,
    previewText: '',
    i18n: { title: { en: 'Removed title' }, previewText: { en: 'Removed preview' } },
  });
  assert.doesNotMatch(empty, /Removed title|Removed preview/);
  assert.match(empty, /href="\/posts\/source\/en"/);
});

it('removes a repeated translated title prefix using the shared post preview behavior', () => {
  const html = render({
    ...source,
    lang: 'ko',
    i18n: {
      title: { en: 'Translated title' },
      previewText: { en: 'Translated title: Remaining summary' },
    },
  });
  assert.equal((html.match(/Translated title/g) ?? []).length, 1);
  assert.match(html, /Remaining summary/);
});
