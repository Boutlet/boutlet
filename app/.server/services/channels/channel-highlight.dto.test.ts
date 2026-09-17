import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toChannelHighlightPost } from './channel-highlight.dto';

const post = {
  id: 'highlight-post',
  title: 'Title',
  previewText: 'Public preview',
  commentCount: 4,
  reactionCount: 9,
  viewCount: 103,
  i18n: {
    title: { ko: '제목', en: 'Title', invalid: { private: 'hidden' } },
    previewText: { ko: '요약', en: 'Preview', invalid: null },
    document: { markdown: 'Do not send private document content' },
  },
  document: { markdown: 'Full post document' },
  author: { email: 'private@example.com' },
  resources: { protectedUrl: 'https://example.com/private' },
};

describe('channel directory highlight DTO', () => {
  it('sends only preview fields, engagement counts and localized display strings', () => {
    const result = toChannelHighlightPost(post as any);
    assert.deepEqual(result, {
      id: 'highlight-post',
      title: 'Title',
      previewText: 'Public preview',
      commentCount: 4,
      reactionCount: 9,
      viewCount: 103,
      i18n: {
        title: { ko: '제목', en: 'Title' },
        previewText: { ko: '요약', en: 'Preview' },
      },
    });
    assert.equal(JSON.stringify(result).includes('private'), false);
  });

  it('keeps nullable titles/previews and zero counts without inventing a title', () => {
    const result = toChannelHighlightPost({
      ...post,
      title: null,
      previewText: null,
      commentCount: 0,
      reactionCount: 0,
      viewCount: 0,
      i18n: null,
    });
    assert.equal(result.title, null);
    assert.equal(result.previewText, null);
    assert.equal(result.i18n, null);
    assert.equal(result.commentCount + result.reactionCount + result.viewCount, 0);
  });

  it('ignores malformed localized fields rather than sending arbitrary JSON', () => {
    const result = toChannelHighlightPost({
      ...post,
      i18n: { title: ['invalid'], previewText: 123 },
    });
    assert.deepEqual(result.i18n, { title: {}, previewText: {} });
  });
});
