import assert from 'node:assert/strict';
import test from 'node:test';

import { postInlineSourceHash } from '~/common/utils/post-localization';

import { getLocalizedPostPath } from './post-localized-path';

const text = (value: string) => [{ type: 'text', text: value }];
const post = {
  id: 'post/id',
  lang: 'KO',
  accessMode: 'FREE',
  title: '원문 제목',
  previewText: '원문 미리보기',
  i18n: {
    localizationVersion: 2,
    title: { ko: '원문 제목', en: 'English title' },
    previewText: { ko: '원문 미리보기', en: 'English preview' },
  },
  document: {
    structure: {
      version: 1,
      blocks: [{ id: 'body', type: 'paragraph', content: text('원문 본문') }],
    },
    i18nByBlockId: { body: { content: { ko: '원문 본문', en: 'English body' } } },
  },
};
const neutralPath = '/posts/post%2Fid';

test('feed links select only a supported complete translation in the preferred UI language', () => {
  const original = JSON.stringify(post);
  for (const language of ['en', 'EN', 'en-US'])
    assert.equal(getLocalizedPostPath(post, language), `${neutralPath}/en`);
  for (const language of [
    'ko',
    'ko-KR',
    'ja',
    'es',
    'OTHER',
    'en/../../',
    null,
    undefined,
  ])
    assert.equal(getLocalizedPostPath(post, language), neutralPath);
  assert.equal(JSON.stringify(post), original);
});

test('explicit original-view navigation stays neutral despite available translations', () => {
  assert.equal(getLocalizedPostPath(post, null), neutralPath);
});

test('partially translated body or metadata cannot produce a localized feed link', () => {
  assert.equal(
    getLocalizedPostPath(
      { ...post, document: { ...post.document, i18nByBlockId: {} } },
      'en',
    ),
    neutralPath,
  );
  assert.equal(
    getLocalizedPostPath({ ...post, i18n: { title: post.i18n.title } }, 'en'),
    neutralPath,
  );
});

test('stale translations and source snapshots keep source navigation', () => {
  for (const stale of [
    { ...post, lastEditedAt: '2026-10-07', lastLocalizedAt: '2026-10-06' },
    { ...post, i18n: { ...post.i18n, localizationVersion: 1 } },
    { ...post, title: '수정된 제목' },
  ])
    assert.equal(getLocalizedPostPath(stale, 'en'), neutralPath);
});

test('validated rich translations can be linked, while stale source hashes cannot', () => {
  const source = post.document.structure.blocks[0].content;
  const payload = {
    version: 1,
    nodes: text('English rich body'),
    sourceHash: postInlineSourceHash(source),
  };
  const richPost = {
    ...post,
    document: {
      ...post.document,
      i18nByBlockId: { body: { '$inline:content': { en: payload } } },
    },
  };
  assert.equal(getLocalizedPostPath(richPost, 'en'), `${neutralPath}/en`);
  assert.equal(
    getLocalizedPostPath(
      {
        ...richPost,
        document: {
          ...richPost.document,
          i18nByBlockId: {
            body: { '$inline:content': { en: { ...payload, sourceHash: 'stale' } } },
          },
        },
      },
      'en',
    ),
    neutralPath,
  );
});

test('media-only content never acquires a language suffix from its stored source language', () => {
  const mediaPost = {
    id: 'media/post',
    lang: 'EN',
    document: {
      structure: { version: 1, blocks: [{ id: 'image', type: 'image', fileId: 'file' }] },
    },
  };
  for (const language of ['en', 'ja', 'ko'])
    assert.equal(getLocalizedPostPath(mediaPost, language), '/posts/media%2Fpost');
});

test('paid feed links validate public translations without requiring inaccessible paid prose', () => {
  const premium = {
    ...post,
    accessMode: 'PREMIUM',
    document: { ...post.document, i18nByBlockId: {} },
  };
  const lockedPaywall = { scope: 'POST', freeUnlockEnabled: false };
  assert.equal(getLocalizedPostPath(premium, 'en'), `${neutralPath}/en`);
  assert.equal(
    getLocalizedPostPath(premium, 'en', { paywallsByKey: { paid: lockedPaywall } }),
    `${neutralPath}/en`,
  );
  assert.equal(
    getLocalizedPostPath(premium, 'en', {
      now: 2,
      paywallsByKey: {
        paid: { scope: 'POST', freeUnlockEnabled: true, freeUnlockAt: new Date(1) },
      },
    }),
    neutralPath,
    'a publicly unlocked document now requires its body translation',
  );
});

test('publicly unlocked block paywall prose also requires complete translations', () => {
  const gated = {
    ...post,
    accessMode: 'BLOCK_PAYWALL',
    document: {
      ...post.document,
      structure: {
        ...post.document.structure,
        blocks: [
          ...post.document.structure.blocks,
          { id: 'gate', type: 'paywall', key: 'paid' },
        ],
      },
    },
  };
  const paid = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: new Date(1),
    structure: {
      version: 1,
      blocks: [{ id: 'paid-body', type: 'paragraph', content: text('공개된 유료 본문') }],
    },
  };
  assert.equal(
    getLocalizedPostPath(gated, 'en', { now: 2, paywallsByKey: { paid } }),
    neutralPath,
  );
  assert.equal(
    getLocalizedPostPath(gated, 'en', {
      now: 2,
      paywallsByKey: {
        paid: {
          ...paid,
          i18nByBlockId: { 'paid-body': { content: { en: 'Unlocked prose' } } },
        },
      },
    }),
    `${neutralPath}/en`,
  );
});
