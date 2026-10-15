import assert from 'node:assert/strict';
import { test } from 'node:test';

import { projectPostPreviewI18n } from './post-preview-i18n';

const source = {
  lang: 'KO',
  title: '원문 제목',
  previewText: '원문 요약',
  i18n: {
    localizationVersion: 2,
    title: { ko: '원문 제목', en: ' English title ', ja: '日本語のタイトル' },
    previewText: { ko: '원문 요약', en: 'English preview', ja: '日本語の概要' },
    contentText: { en: 'PRIVATE_FULL_BODY' },
    document: { en: 'PRIVATE_DOCUMENT' },
  },
};

test('shallow preview payloads include only supported title and preview translations', () => {
  const result = projectPostPreviewI18n(source);
  assert.equal(result?.title?.en, 'English title');
  assert.equal(result?.title?.ja, '日本語のタイトル');
  assert.equal(result?.title?.ko, source.title);
  assert.equal(result?.previewText?.en, 'English preview');
  assert.deepEqual(Object.keys(result!).sort(), ['previewText', 'title']);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
});

test('public paid-post previews can retain a title without gated preview translations', () => {
  const result = projectPostPreviewI18n(source, { includePreviewText: false });
  assert.equal(result?.title?.en, 'English title');
  assert.equal(result?.previewText, undefined);
  assert.doesNotMatch(JSON.stringify(result), /English preview|PRIVATE/);
});

test('edited or obsolete translations fall back until a fresh translation is saved', () => {
  const edited = { ...source, lastEditedAt: '2026-10-15T10:00:00Z' };
  for (const lastLocalizedAt of [null, '2026-10-14T10:00:00Z']) {
    assert.equal(projectPostPreviewI18n({ ...edited, lastLocalizedAt }), undefined);
  }
  assert.equal(
    projectPostPreviewI18n({
      ...edited,
      lastLocalizedAt: '2026-10-15T11:00:00Z',
    })?.title?.en,
    'English title',
  );
  assert.equal(
    projectPostPreviewI18n({
      ...source,
      i18n: { ...source.i18n, localizationVersion: 1 },
    }),
    undefined,
  );
});

test('a changed or removed source field cannot reuse an old translated field', () => {
  const changed = projectPostPreviewI18n({ ...source, title: '수정한 제목' });
  assert.equal(changed?.title, undefined);
  assert.equal(changed?.previewText?.en, 'English preview');
  assert.equal(
    projectPostPreviewI18n({ ...source, title: null, previewText: '' }),
    undefined,
  );
});

test('legacy partial translations work while malformed values and extra locales are omitted', () => {
  assert.deepEqual(
    projectPostPreviewI18n({
      ...source,
      i18n: { title: { en: 'English', ja: ['invalid'], ko: ' ', fr: 'Extra locale' } },
    }),
    { title: { en: 'English' } },
  );
  for (const i18n of [null, [], { title: 'invalid' }, {}]) {
    assert.equal(projectPostPreviewI18n({ ...source, i18n }), undefined);
  }
});
