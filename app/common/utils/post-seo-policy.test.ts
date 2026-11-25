import assert from 'node:assert/strict';
import { it } from 'node:test';

import { buildPostLocalizationSeoMetadata } from './post-localization-seo';
import { getPostSeoModifiedAt } from './post-seo-policy';

const published = '2026-10-01T00:00:00.000Z';
const edited = '2026-10-02T00:00:00.000Z';
const localized = '2026-10-03T00:00:00.000Z';
const now = Date.parse('2026-10-05T00:00:00.000Z');
const source = {
  lang: 'KO',
  accessMode: 'FREE',
  title: '원문 제목',
  previewText: '원문 미리보기',
  publishedAt: published,
  lastEditedAt: edited,
  document: {
    structure: {
      version: 1,
      blocks: [
        { id: 'p', type: 'paragraph', content: [{ type: 'text', text: '원문 내용' }] },
      ],
    },
  },
};
const translatedI18n = {
  localizationVersion: 2,
  title: { ko: '원문 제목', en: 'Title', ja: '題名' },
  previewText: { ko: '원문 미리보기', en: 'Preview', ja: '概要' },
};
const translatedDocument = {
  p: { content: { ko: '원문 내용', en: 'Body', ja: '本文' } },
};
function translated() {
  const localizationSeo = buildPostLocalizationSeoMetadata({
    post: source,
    nextI18n: translatedI18n,
    nextI18nByBlockId: translatedDocument,
    generatedLocales: ['en', 'ja'],
    now: Date.parse(localized),
  });
  assert.ok(localizationSeo);
  return {
    ...source,
    i18n: { ...translatedI18n, localizationSeo },
    document: { ...source.document, i18nByBlockId: translatedDocument },
  };
}

it('uses public source revisions rather than mutable counters or localization job times', () => {
  const value = {
    ...source,
    updatedAt: '2026-10-04T00:00:00Z',
    lastLocalizedAt: '2026-10-04T00:00:00Z',
  };
  for (const locale of ['ko', 'KO-kr', null, 'und'])
    assert.equal(getPostSeoModifiedAt(value, locale, { now }), edited);
});

it('includes only actual public paywall changes and scheduled unlocks in source dates', () => {
  const gates = {
    open: {
      scope: 'BLOCK',
      freeUnlockEnabled: true,
      freeUnlockAt: localized,
      updatedAt: '2026-10-04T00:00:00Z',
    },
    locked: {
      scope: 'BLOCK',
      freeUnlockEnabled: false,
      updatedAt: '2026-10-05T00:00:00Z',
    },
    future: {
      scope: 'BLOCK',
      freeUnlockEnabled: true,
      freeUnlockAt: '2026-10-06T00:00:00Z',
      updatedAt: '2026-10-05T00:00:00Z',
    },
  };
  assert.equal(
    getPostSeoModifiedAt(source, 'ko', { paywallsByKey: gates, now }),
    '2026-10-04T00:00:00.000Z',
  );
});

it('omits an unproven legacy translation date without changing source dates', () => {
  const post = {
    ...source,
    i18n: translatedI18n,
    document: { ...source.document, i18nByBlockId: translatedDocument },
    lastLocalizedAt: localized,
  };
  assert.equal(getPostSeoModifiedAt(post, 'en', { now }), undefined);
  assert.equal(getPostSeoModifiedAt(post, 'ko', { now }), edited);
});

it('uses verified visible translation times, independently of processing and formatting timestamps', () => {
  const post = translated();
  assert.equal(getPostSeoModifiedAt(post, 'en', { now }), localized);
  assert.equal(getPostSeoModifiedAt(post, 'ja', { now }), localized);
  const processed = {
    ...post,
    lastLocalizedAt: '2026-10-04T00:00:00Z',
    document: { ...post.document, updatedAt: '2026-10-04T00:00:00Z' },
  };
  assert.equal(getPostSeoModifiedAt(processed, 'en', { now }), localized);
  assert.equal(
    getPostSeoModifiedAt({ ...post, title: '수정된 원문 제목' }, 'en', { now }),
    undefined,
  );
});

it('changes only the language whose visible translation changed and keeps source publication stable', () => {
  const post = translated();
  const nextI18n = {
    ...post.i18n,
    title: { ...translatedI18n.title, en: 'Changed English title' },
  };
  const nextDate = '2026-10-04T00:00:00.000Z';
  const localizationSeo = buildPostLocalizationSeoMetadata({
    post,
    nextI18n,
    nextI18nByBlockId: translatedDocument,
    generatedLocales: ['en'],
    now: Date.parse(nextDate),
  });
  const next = { ...post, i18n: { ...nextI18n, localizationSeo } };
  assert.equal(getPostSeoModifiedAt(next, 'en', { now }), nextDate);
  assert.equal(getPostSeoModifiedAt(next, 'ja', { now }), localized);
  assert.equal(getPostSeoModifiedAt(next, 'ko', { now }), edited);
});

it('released paid body SEO fingerprints never borrow a public map with a colliding block ID', () => {
  const post = {
    lang: 'KO',
    accessMode: 'BLOCK_PAYWALL',
    i18n: { localizationVersion: 2 },
    document: {
      structure: { version: 1, blocks: [{ id: 'gate', type: 'paywall', key: 'paid' }] },
      i18nByBlockId: {},
    },
  };
  const paid = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: new Date(0),
    structure: {
      version: 1,
      blocks: [
        {
          id: 'shared',
          type: 'paragraph',
          content: [{ type: 'text', text: '공개된 유료 내용' }],
        },
      ],
    },
  };
  const build = (publicMap: unknown) =>
    buildPostLocalizationSeoMetadata({
      post,
      nextI18n: post.i18n,
      nextI18nByBlockId: publicMap,
      generatedLocales: ['en'],
      paywallsByKey: { paid },
      now,
    });
  assert.deepEqual(
    build({ shared: { content: { en: 'UNRELATED_PUBLIC_TRANSLATION' } } }),
    build({}),
  );
});
