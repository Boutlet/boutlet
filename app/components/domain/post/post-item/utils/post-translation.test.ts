import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import {
  getPostContentTranslation,
  readBlockI18nText,
} from '~/components/domain/post/renderer/utils/post-document-i18n';
import {
  inlineNodesSourceHash,
  resolveInlineI18n,
} from '~/components/domain/post/renderer/utils/post-inline-i18n';

import { getPostTranslationSources, hasPostPreviewTranslation } from './post-translation';

const post = {
  lang: 'ko',
  i18n: { title: { en: 'English title' }, previewText: { en: ' ' } },
  document: {
    structure: {
      version: 1,
      blocks: [
        { id: 'body', type: 'paragraph', content: [{ type: 'text', text: '원문' }] },
        { id: 'code', type: 'code', language: 'text', code: 'const x = 1' },
        { id: 'paywall', type: 'paywall', key: 'locked', scope: 'SECTION' },
      ],
    },
    i18nByBlockId: {
      body: { content: { en: 'Translation' } },
      hidden: { content: { en: 'Behind the paywall' } },
      code: { content: { en: 'Not translated by the renderer' } },
    },
  },
} as unknown as SafePost;

it('uses only nonempty preview translations in the requested non-original language', () => {
  assert.equal(hasPostPreviewTranslation(post, 'en-US'), true);
  assert.equal(hasPostPreviewTranslation(post, 'en-US', false), false);
  assert.equal(hasPostPreviewTranslation(post, 'ko-KR'), false);
  assert.equal(hasPostPreviewTranslation(post, 'ja'), false);
});

it('checks only translated fields that the displayed accessible document can render', () => {
  const source = getPostTranslationSources(post, 'en');
  assert.deepEqual(
    source.sources.map(({ blockId, key }) => [blockId, key]),
    [['body', 'content']],
  );
  assert.equal(
    readBlockI18nText(source.byBlockId, 'body', 'content', source.locale!),
    'Translation',
  );
  assert.deepEqual(getPostTranslationSources(post, 'ko').sources, []);
});

it('bypasses block translations without mutating the post when original text is selected', async () => {
  const before = JSON.stringify(post);
  const translation = getPostContentTranslation(post, 'en', true);
  assert.equal(translation.locale, null);
  const field = getPostTranslationSources(post, 'en').sources[0];
  assert.deepEqual(
    await resolveInlineI18n({
      ...field,
      i18nByBlockId: translation.byBlockId,
      locale: translation.locale,
    }),
    {},
  );
  assert.equal(JSON.stringify(post), before);
});

it('can detect valid rich-only translations and rejects stale rich translations', async () => {
  const field = getPostTranslationSources(post, 'en').sources[0];
  const sourceHash = await inlineNodesSourceHash(field.sourceNodes);
  const translatedNodes = [{ type: 'text' as const, text: 'Rich translation' }];
  for (const hash of [sourceHash, 'stale-hash']) {
    const item = {
      ...post,
      document: {
        ...post.document!,
        i18nByBlockId: {
          body: {
            '$inline:content': {
              en: { version: 1, sourceHash: hash, nodes: translatedNodes },
            },
          },
        },
      },
    } as SafePost;
    const source = getPostTranslationSources(item, 'en');
    const result = await resolveInlineI18n({
      ...source.sources[0],
      i18nByBlockId: source.byBlockId,
      locale: source.locale,
    });
    assert.deepEqual(
      result.localizedNodes,
      hash === sourceHash ? translatedNodes : undefined,
    );
  }
});

it('does not count stored carousel captions that are hidden by the current UI', () => {
  const item = {
    ...post,
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'gallery',
            type: 'imageCarousel',
            items: [
              {
                id: 'one',
                fileId: 'file',
                caption: [{ type: 'text', text: '원문 캡션' }],
              },
            ],
          },
        ],
      },
      i18nByBlockId: { gallery: { 'item:one:caption': { en: 'Hidden caption' } } },
    },
  } as unknown as SafePost;
  assert.deepEqual(getPostTranslationSources(item, 'en').sources, []);
});
