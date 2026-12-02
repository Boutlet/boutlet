import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toMarketStorySummary } from './market-story.dto';

const publishedAt = new Date('2026-09-21T00:00:00.000Z');
const post = {
  id: 'market-story',
  title: 'Title',
  previewText: 'Public preview',
  lang: 'KO',
  relatedAssets: ['BTC'],
  publishedAt,
  i18n: {
    title: { ko: '제목', en: 'Title', invalid: { secret: 'private' } },
    previewText: { ko: '공개 미리보기', en: 'Public preview', invalid: ['private'] },
    content: { en: 'Private translated body' },
    document: { blocks: [{ text: 'Private translated document' }] },
  },
  accessMode: 'FREE',
  document: { markdown: 'Protected premium document' },
  author: { email: 'private@example.com' },
  paywalls: [{ structure: { text: 'Protected paywall' } }],
};

describe('market directory story DTO', () => {
  it('only sends public preview fields and plain localized titles/previews', () => {
    const result = toMarketStorySummary(post);
    assert.deepEqual(result, {
      id: post.id,
      title: 'Title',
      previewText: 'Public preview',
      lang: 'KO',
      relatedAssets: ['BTC'],
      publishedAt: publishedAt.toISOString(),
      i18n: {
        title: { ko: '제목', en: 'Title' },
        previewText: { ko: '공개 미리보기', en: 'Public preview' },
      },
    });
    assert.equal(JSON.stringify(result).toLowerCase().includes('private'), false);
    assert.equal('document' in result, false);
    assert.equal('paywalls' in result, false);
  });

  it('discards whole-post paid excerpts and translations while retaining titles', () => {
    const result = toMarketStorySummary({ ...post, accessMode: 'PREMIUM' });
    assert.equal(result.title, 'Title');
    assert.equal(result.previewText, null);
    assert.deepEqual(result.i18n, {
      title: { ko: '제목', en: 'Title' },
      previewText: {},
    });
  });

  it('keeps nullable public previews without substituting body content', () => {
    const result = toMarketStorySummary({
      ...post,
      title: null,
      previewText: null,
      i18n: null,
    });
    assert.equal(result.title, null);
    assert.equal(result.previewText, null);
    assert.equal(result.i18n, null);
  });

  it('discards malformed localization objects and non-string nested fields', () => {
    assert.equal(toMarketStorySummary({ ...post, i18n: ['body'] }).i18n, null);
    assert.deepEqual(
      toMarketStorySummary({ ...post, i18n: { title: ['body'], previewText: 42 } }).i18n,
      { title: {}, previewText: {} },
    );
  });
});
