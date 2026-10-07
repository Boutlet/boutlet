import assert from 'node:assert/strict';
import test from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import { postDetailKey, PostDetailUnavailableError } from '~/lib/posts/post-detail';

import { getPostRouteSeo, type PostSeoRouteData } from './post-route-seo';

const scope = { viewerId: null, language: 'en' };
const post = {
  id: 'post-1',
  type: 'ARTICLE',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  accessMode: 'FREE',
  title: '원문',
  previewText: '공개 미리보기',
  lang: 'ko',
  i18n: {
    title: { en: 'English title', ja: '日本語のタイトル' },
    previewText: { en: 'Public preview', ja: '公開プレビュー' },
  },
  author: { id: 'author', displayName: 'Author', handle: 'author' },
  publishedAt: '2026-09-20T00:00:00.000Z',
} as unknown as SafePost;
function page(items: SafePost[] = [post]): HomePostsPage {
  return {
    items,
    nextCursor: null,
    fetchedAt: Date.parse('2026-09-22T00:00:00Z'),
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
}
const data: PostSeoRouteData = { scope, postId: post.id, page: page() };
const root = { lang: 'en', user: null };
const key = postDetailKey(scope, post.id);
function putPage(client: QueryClient, value: HomePostsPage) {
  client.setQueryData(key, { pages: [value], pageParams: [null] });
}

test('request-only metadata follows localized route policy without requiring a query cache', () => {
  const seo = getPostRouteSeo({ data, root, urlLanguage: 'en' });
  assert.equal(seo?.title, 'English title');
  assert.equal(seo?.canonicalUrl, 'https://www.boutlet.io/posts/post-1/en');
  assert.ok(seo?.jsonLd);
});

test('Japanese route metadata uses Japanese copy, locale and canonical URL', () => {
  const japaneseScope = { viewerId: null, language: 'ja' };
  const seo = getPostRouteSeo({
    data: { ...data, scope: japaneseScope },
    root: { lang: 'ja', user: null },
    urlLanguage: 'ja',
  });

  assert.equal(seo?.title, '日本語のタイトル');
  assert.equal(seo?.description, '公開プレビュー');
  assert.equal(seo?.ogLocale, 'ja_JP');
  assert.equal(seo?.canonicalUrl, 'https://www.boutlet.io/posts/post-1/ja');
});

test('live cache changes replace the loader snapshot and respect public-to-private transitions', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  putPage(client, page([{ ...post, i18n: null, title: 'Updated title', lang: 'EN' }]));
  assert.equal(getPostRouteSeo({ data, root, client })?.title, 'Updated title');
  putPage(client, page([{ ...post, visibility: 'PRIVATE' }]));
  assert.equal(getPostRouteSeo({ data, root, client })?.jsonLd, null);
  putPage(client, page([]));
  assert.equal(getPostRouteSeo({ data, root, client }), null);
});

test('unavailable and changed-session errors remove stale cached structured data', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  for (const error of [new PostDetailUnavailableError(), new ListScopeChangedError()]) {
    putPage(client, page());
    client.getQueryCache().find({ queryKey: key })!.setState({ error, status: 'error' });
    assert.equal(getPostRouteSeo({ data, root, client }), null);
  }
  putPage(client, page());
  client
    .getQueryCache()
    .find({ queryKey: key })!
    .setState({ error: new Error('Offline'), status: 'error' });
  assert.ok(getPostRouteSeo({ data, root, client })?.jsonLd);
});

test('scope changes and cache resets cannot revive the previous account metadata', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  assert.equal(getPostRouteSeo({ data, root: { lang: 'ko' }, client }), null);
  assert.equal(
    getPostRouteSeo({ data, root: { lang: 'en', user: { id: 'different' } }, client }),
    null,
  );
  setListSession(client, scope);
  putPage(client, page());
  resetListSession(client, false);
  assert.equal(getPostRouteSeo({ data, root, client }), null);
  setListSession(client, scope);
  assert.equal(getPostRouteSeo({ data: { ...data, generation: 0 }, root, client }), null);
});

test('explicit content URLs retain their identity while the neutral entry is self-canonical', () => {
  const japaneseUi = { ...data, scope: { ...scope, language: 'ja' } };
  const rootJa = { ...root, lang: 'ja' };
  assert.equal(
    getPostRouteSeo({ data: japaneseUi, root: rootJa, urlLanguage: 'en' })?.title,
    'English title',
  );
  assert.equal(
    getPostRouteSeo({ data: japaneseUi, root: rootJa, urlLanguage: 'en' })?.canonicalUrl,
    'https://www.boutlet.io/posts/post-1/en',
  );
  assert.equal(
    getPostRouteSeo({ data, root })?.canonicalUrl,
    'https://www.boutlet.io/posts/post-1',
  );
  assert.equal(
    getPostRouteSeo({ data, root, urlLanguage: 'ko' })?.canonicalUrl,
    'https://www.boutlet.io/posts/post-1/ko',
  );
});

test('a real non-UI source language retains its canonical route while the UI language remains English', () => {
  const spanishData = {
    ...data,
    page: page([{ ...post, lang: 'ES', i18n: null } as unknown as SafePost]),
  };
  const seo = getPostRouteSeo({ data: spanishData, root, urlLanguage: 'es' });
  assert.equal(seo?.canonicalUrl, 'https://www.boutlet.io/posts/post-1/es');
  assert.equal(seo?.locale, 'es');
  assert.deepEqual(
    seo?.alternateUrls.map(({ hrefLang }) => hrefLang),
    ['x-default', 'es'],
  );
});

test('a cached English body remains indexable with Korean UI scope and stable SEO metadata', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const koreanScope = { viewerId: null, language: 'ko' };
  const koreanData = { ...data, scope: koreanScope };
  setListSession(client, koreanScope);
  client.setQueryData(postDetailKey(koreanScope, post.id), {
    pages: [page()],
    pageParams: [null],
  });
  const seo = getPostRouteSeo({
    data: koreanData,
    root: { lang: 'ko', user: null },
    urlLanguage: 'en',
    client,
  });
  assert.equal(seo?.locale, 'en');
  assert.equal(seo?.title, 'English title');
  assert.equal(seo?.canonicalUrl, 'https://www.boutlet.io/posts/post-1/en');
  assert.ok(seo?.jsonLd);
});

test('base SSR and cached metadata retain the source when the global UI defaults to English', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  putPage(client, page());
  for (const cache of [undefined, client]) {
    const seo = getPostRouteSeo({ data, root, client: cache });
    assert.equal(seo?.title, '원문');
    assert.equal(seo?.description, '공개 미리보기');
    assert.equal(seo?.locale, 'ko');
    assert.equal(seo?.canonicalUrl, 'https://www.boutlet.io/posts/post-1');
    assert.ok(seo?.alternateUrls.some((entry) => entry.hrefLang === 'en'));
  }
});
