import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import { UiLocaleProvider } from '~/lib/i18n';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { buildPostConnectionsSourceQuote } from './post-connections-source-quote';

const avatarCache: AvatarRenderCache = {
  version: 1,
  derivatives: { md: { url: '/avatar-md.jpg' } },
  original: { url: '/avatar-original.jpg' },
};

function sourceWithAvatar(cache: AvatarRenderCache | null): SafePost {
  const source = createPostCardFixture('standard', 'ARTICLE');
  return {
    ...source,
    author: {
      ...source.author,
      displayName: 'Nari',
      handle: 'nari',
      currentAvatar: cache ? { fileId: 'avatar-file', renderCache: cache } : null,
    },
  };
}

function render(source: SafePost, language = 'en') {
  const quote = buildPostConnectionsSourceQuote(source, {});
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostQuotePreview quote={quote} showRoleIcon />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('passes the preferred avatar derivative through the connected-source quote projection', () => {
  const source = sourceWithAvatar(avatarCache);
  const quote = buildPostConnectionsSourceQuote(source, {});
  assert.equal(quote.author?.avatarUrl, '/avatar-md.jpg');
  assert.equal(quote.author?.displayName, 'Nari');
  assert.equal(quote.author?.handle, 'nari');
  assert.equal(quote.kind, 'POST');
  assert.equal(quote.authorPresentation, 'PROFILE');
  assert.match(render(source), /<img[^>]*src="\/avatar-md\.jpg"/);
});

it('uses the original avatar when a medium derivative is unavailable', () => {
  for (const derivatives of [undefined, { md: { url: null } }, { md: { url: '' } }]) {
    const source = sourceWithAvatar({ ...avatarCache, derivatives });
    assert.equal(
      buildPostConnectionsSourceQuote(source, {}).author?.avatarUrl,
      '/avatar-original.jpg',
    );
    assert.match(render(source), /<img[^>]*src="\/avatar-original\.jpg"/);
  }
});

it('retains the initial fallback when no avatar URL remains after serialization', () => {
  for (const source of [
    sourceWithAvatar(null),
    sourceWithAvatar({ version: 1 }),
    {
      ...sourceWithAvatar(null),
      author: {
        ...sourceWithAvatar(null).author,
        currentAvatar: { fileId: 'sanitized-file', renderCache: null },
      },
    },
  ]) {
    assert.equal(buildPostConnectionsSourceQuote(source, {}).author?.avatarUrl, null);
    const html = render(source);
    assert.match(html, /data-slot="avatar-fallback"[^>]*>N<\/span>/);
    assert.doesNotMatch(html, /src="\/avatar-(?:md|original)\.jpg"/);
  }
});

it('does not restore avatar URLs from blocked avatar or render-cache metadata', () => {
  for (const flags of [
    { nsfwStatus: 'BLOCKED' as const },
    { blockedReason: 'NSFW' as const },
  ]) {
    const base = sourceWithAvatar(avatarCache);
    for (const source of [
      sourceWithAvatar({ ...avatarCache, ...flags }),
      {
        ...base,
        author: {
          ...base.author,
          currentAvatar: { fileId: 'avatar-file', renderCache: avatarCache, ...flags },
        },
      },
    ]) {
      assert.equal(buildPostConnectionsSourceQuote(source, {}).author?.avatarUrl, null);
      assert.doesNotMatch(render(source), /src="\/avatar-(?:md|original)\.jpg"/);
    }
  }
});

it('keeps platform Bout and Mission speaker-hiding rules when an avatar exists', () => {
  for (const variant of ['bout', 'mission'] as const) {
    for (const origin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const) {
      const source = {
        ...createPostCardFixture(variant, 'ARTICLE', 'OPEN', origin),
        author: sourceWithAvatar(avatarCache).author,
      };
      const quote = buildPostConnectionsSourceQuote(source, {});
      assert.equal(quote.authorPresentation, 'NONE');
      assert.doesNotMatch(render(source), /data-slot="avatar"|Nari|avatar-md\.jpg/);
      assert.match(render(source), /post-bout-quote-role/);
    }
  }
});

it('retains visible avatars for user-created publications and Signals', () => {
  for (const variant of ['bout', 'mission', 'signal'] as const) {
    const source = {
      ...createPostCardFixture(variant, 'ARTICLE'),
      author: sourceWithAvatar(avatarCache).author,
    };
    assert.equal(
      buildPostConnectionsSourceQuote(source, {}).authorPresentation,
      'PROFILE',
    );
    assert.match(render(source), /<img[^>]*src="\/avatar-md\.jpg"/);
    assert.match(render(source), /Nari/);
  }
});

it('preserves localized public previews, source dates and links alongside the avatar', () => {
  const source: SafePost = {
    ...sourceWithAvatar(avatarCache),
    id: 'source-post',
    title: '원문 제목',
    previewText: '원문 미리보기',
    i18n: {
      title: { en: 'Public heading' },
      previewText: { en: 'Public heading\nPublic summary' },
    },
    publishedAt: '2026-10-14T03:00:00.000Z',
  };
  const quote = buildPostConnectionsSourceQuote(source, {});
  assert.equal(quote.id, source.id);
  assert.equal(quote.title, source.title);
  assert.equal(quote.previewText, source.previewText);
  assert.equal(quote.i18n?.title?.en, 'Public heading');
  assert.equal(quote.i18n?.previewText?.en, 'Public heading\nPublic summary');
  assert.equal(quote.lang, source.lang);
  assert.equal(quote.publishedAt, source.publishedAt);
  assert.ok(quote.thumbnail?.url);
  const html = render(source);
  assert.match(html, /href="\/posts\/source-post\/en"/);
  assert.match(html, /Public heading|Public summary/);
  assert.match(html, /date[Tt]ime="2026-10-14T03:00:00\.000Z"/);
  assert.match(html, /<img[^>]*src="\/avatar-md\.jpg"/);
});

it('keeps connected-source translations selectable when the UI language changes', () => {
  for (const variant of ['bout', 'mission', 'signal'] as const) {
    const source: SafePost = {
      ...createPostCardFixture(variant, 'ARTICLE'),
      lang: 'KO',
      title: '원문 제목',
      previewText: '원문 요약',
      lastEditedAt: null,
      i18n: {
        title: { ko: '원문 제목', en: 'English title', ja: '日本語のタイトル' },
        previewText: { ko: '원문 요약', en: 'English summary', ja: '日本語の概要' },
        contentText: { en: 'FULL_BODY_NOT_FOR_QUOTES' },
      },
    };
    for (const [language, title, suffix] of [
      ['en-US', 'English title', '/en'],
      ['ja', '日本語のタイトル', '/ja'],
      ['ko', '원문 제목', ''],
    ]) {
      const html = render(source, language);
      assert.ok(html.includes(title));
      assert.ok(html.includes(`href="/posts/${source.id}${suffix}"`));
    }
    assert.doesNotMatch(
      JSON.stringify(buildPostConnectionsSourceQuote(source, {})),
      /FULL_BODY_NOT_FOR_QUOTES/,
    );
  }
});
