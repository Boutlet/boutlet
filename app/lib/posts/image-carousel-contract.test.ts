import assert from 'node:assert/strict';
import { it } from 'node:test';

import { collectFileIdsFromStructure } from '~/.server/services/posts/utils/collect-file-ids';
import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { getPostTranslationSources } from '~/components/domain/post/post-item/utils/post-translation';
import { getPostPublicText } from '~/lib/seo/post-public-text';

const structure: PostDocumentV1 = {
  version: 1,
  blocks: [
    { id: 'single', type: 'image', fileId: 'same-file' },
    {
      id: 'gallery',
      type: 'imageCarousel',
      items: [
        {
          id: 'second',
          fileId: 'blocked-file',
          caption: [{ type: 'text', text: '두 번째' }],
        },
        {
          id: 'first',
          fileId: 'same-file',
          caption: [{ type: 'text', text: '첫 번째' }],
        },
      ],
    },
    { id: 'boundary', type: 'paywall', key: 'locked' },
  ],
};
const post = {
  lang: 'ko',
  document: {
    structure,
    i18nByBlockId: {
      gallery: {
        'item:first:caption': { en: 'First photo' },
        'item:second:caption': { en: 'Second photo' },
      },
    },
  },
} as unknown as SafePost;

it('fetches every carousel resource while deduplicating shared image references', () => {
  assert.deepEqual(collectFileIdsFromStructure(structure), ['same-file', 'blocked-file']);
});

it('uses stable slide IDs for caption translations after reordering', () => {
  const sources = getPostTranslationSources(post, 'en');
  assert.deepEqual(
    sources.sources.map(({ key }) => key),
    ['item:second:caption', 'item:first:caption'],
  );
  const text = getPostPublicText(post, 'en', {});
  assert.equal(text.text, 'Second photo\n\nFirst photo');
  assert.deepEqual(text.languages, ['en']);
  assert.equal(getPostPublicText(post, 'ko', {}).text, '두 번째\n\n첫 번째');
});
