import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

import {
  createPostFeedSizeEstimator,
  POST_FEED_ESTIMATE_MAX,
  POST_FEED_ESTIMATE_MIN,
} from './post-feed-size-estimate';

const resources: HomePostsResources = {
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};
function post(id: string, values: Partial<SafePost> = {}): SafePost {
  return {
    id,
    type: 'NOTE',
    lang: 'en',
    title: null,
    previewText: '',
    document: { structure: { version: 1, blocks: [] } },
    ...values,
  } as unknown as SafePost;
}
function document(blocks: PostBlock[]) {
  return { structure: { version: 1, blocks } } as unknown as SafePost['document'];
}
function paragraph(text: string): PostBlock {
  return { id: 'text', type: 'paragraph', content: [{ type: 'text', text }] };
}

it('distinguishes short notes, clamped text, article thumbnails and media metadata', () => {
  const short = post('short', { document: document([paragraph('A short note')]) });
  const long = post('long', {
    document: document([paragraph('Long text '.repeat(200))]),
  });
  const article = post('article', {
    type: 'ARTICLE',
    title: 'Article title',
    previewText: 'Article description',
    thumbnailFile: {
      renderCache: { preview: { url: '/cover.jpg' } },
    } as unknown as SafePost['thumbnailFile'],
  });
  const media = post('media', {
    document: document([{ id: 'image', type: 'image', fileId: 'image' }]),
  });
  const mediaResources = {
    ...resources,
    filesById: {
      image: {
        id: 'image',
        renderCache: { original: { url: '/image.jpg', width: 600, height: 900 } },
      },
    },
  } as unknown as HomePostsResources;
  const estimate = createPostFeedSizeEstimator(
    [short, long, article, media],
    mediaResources,
    'en',
    new Set(),
  );
  assert.ok(estimate(short, 0, 320) < estimate(long, 1, 320));
  assert.ok(estimate(article, 2, 320) > estimate(short, 0, 320));
  assert.ok(estimate(media, 3, 320) > estimate(long, 1, 320));
  assert.ok(estimate(article, 2, 640) > estimate(article, 2, 320));
  assert.ok(estimate(media, 3, 400) > estimate(media, 3, 280));
  // Text wraps at column width while the seven-line feed clamp remains bounded.
  const wrapping = post('wrap', {
    document: document([
      paragraph('A medium length note that wraps more in narrow columns. '.repeat(2)),
    ]),
  });
  const estimateWrapping = createPostFeedSizeEstimator(
    [wrapping],
    resources,
    'en',
    new Set(),
  );
  assert.ok(estimateWrapping(wrapping, 0, 280) > estimateWrapping(wrapping, 0, 700));
});

it('keeps role articles expandable and includes pins and link-preview image metadata', () => {
  const base = post('base', { document: document([paragraph('Text')]) });
  const role = post('role', {
    type: 'ARTICLE',
    boutContext: { role: 'BOUT' } as unknown as SafePost['boutContext'],
    document: document([paragraph('Text')]),
  });
  const link = post('link', {
    document: document([
      {
        id: 'link',
        type: 'linkPreview',
        url: 'https://example.com',
        image: { url: '/preview.jpg', width: 600, height: 300 },
      },
    ]),
  });
  const estimate = createPostFeedSizeEstimator(
    [base, role, link],
    resources,
    'en',
    new Set(['role']),
  );
  assert.equal(estimate(role, 1, 320) - estimate(base, 0, 320), 72);
  assert.ok(estimate(link, 2, 320) > estimate(base, 0, 320));
});

it('bounds malformed dimensions and unusually large documents without scanning them on scroll', () => {
  let reads = 0;
  const blocks = Array.from({ length: 13 }, () => paragraph('Large note '.repeat(1000)));
  Object.defineProperty(blocks, 12, {
    get() {
      throw new Error('Only the visible document prefix should be read');
    },
  });
  const item = post('large', { document: document(blocks) });
  const first = blocks[0];
  Object.defineProperty(first, 'content', {
    get() {
      reads++;
      return [{ type: 'text', text: 'Long paragraph '.repeat(1000) }];
    },
  });
  const estimate = createPostFeedSizeEstimator([item], resources, 'en', new Set());
  assert.equal(reads, 1);
  for (const width of [0, NaN, Infinity, -1, 1, 320, 700, 1e9]) {
    const height = estimate(item, 0, width);
    assert.ok(Number.isFinite(height));
    assert.ok(height >= POST_FEED_ESTIMATE_MIN && height <= POST_FEED_ESTIMATE_MAX);
  }
  assert.equal(reads, 1);
  const tall = post('tall', {
    document: document([
      { id: 'embed', type: 'embed', provider: 'custom', width: 1, height: Infinity },
    ]),
  });
  assert.ok(
    createPostFeedSizeEstimator([tall], resources, 'en', new Set())(tall, 0, 320) <=
      POST_FEED_ESTIMATE_MAX,
  );
});

it('recomputes localized preview and refreshed thumbnail metadata on a data revision', () => {
  const item = post('localized', {
    type: 'ARTICLE',
    title: 'Short',
    i18n: { title: { ko: '긴 한국어 제목 '.repeat(20) } },
    thumbnailFileId: 'cover',
  });
  const english = createPostFeedSizeEstimator([item], resources, 'en', new Set());
  const korean = createPostFeedSizeEstimator([item], resources, 'ko', new Set());
  const refreshed = createPostFeedSizeEstimator(
    [item],
    {
      ...resources,
      filesById: { cover: { renderCache: { preview: { url: '/fresh.jpg' } } } },
    } as unknown as HomePostsResources,
    'en',
    new Set(),
  );
  assert.ok(korean(item, 0, 320) > english(item, 0, 320));
  assert.ok(refreshed(item, 0, 320) > english(item, 0, 320));
});
