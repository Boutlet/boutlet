import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';

import { getPostLinkPreviewSourceUrl } from './post-link-preview-source';
import { getSocialPostPreviewSource } from './post-social-preview';

const block: LinkPreviewBlock = {
  id: 'share',
  type: 'linkPreview',
  linkPreviewId: 'lookup',
  url: 'https://threads.com/share/QLje76jNi/?xmt=tracking',
};
const record = {
  status: 'SUCCESS',
  url: 'https://www.threads.com/share/QLje76jNi/',
  normalizedUrl: 'https://www.threads.com/@hyunbbai.com.me/post/DeA7NvpFMP4?xmt=tracking',
};

describe('resolved Threads share resources', () => {
  it('uses the matching server record and removes share tracking from the actual post URL', () => {
    const resources = { lookup: record };
    assert.equal(
      getPostLinkPreviewSourceUrl(block, resources),
      'https://www.threads.com/@hyunbbai.com.me/post/DeA7NvpFMP4',
    );
    assert.equal(getSocialPostPreviewSource(block, resources)?.provider, 'threads');
    assert.equal(
      getSocialPostPreviewSource(block, resources)?.url,
      'https://www.threads.com/@hyunbbai.com.me/post/DeA7NvpFMP4',
    );
  });

  it('preserves original links when the record is absent, failed, blocked, or belongs to another share', () => {
    assert.equal(getPostLinkPreviewSourceUrl(block), block.url);
    for (const update of [
      { status: 'FAILED' },
      { status: 'BLOCKED' },
      { url: 'https://www.threads.com/share/OtherToken/' },
      { url: 'https://example.com/share/QLje76jNi/' },
    ]) {
      const resources = { lookup: { ...record, ...update } };
      assert.equal(getPostLinkPreviewSourceUrl(block, resources), block.url);
      assert.equal(getSocialPostPreviewSource(block, resources), null);
    }
  });

  it('rejects a cached destination outside supported Threads post paths', () => {
    for (const normalizedUrl of [
      'https://evil.example/@author/post/DeA7NvpFMP4',
      'javascript:alert(1)',
      'https://www.threads.com/share/QLje76jNi/',
      'https://www.threads.com/@author',
    ]) {
      assert.equal(
        getPostLinkPreviewSourceUrl(block, { lookup: { ...record, normalizedUrl } }),
        block.url,
      );
    }
  });

  it('does not reinterpret unrelated ordinary cards through a supplied lookup ID', () => {
    for (const url of [
      'https://example.com',
      'https://x.com/jack/status/20',
      'https://www.threads.com/@author/post/DeA7NvpFMP4',
    ]) {
      assert.equal(
        getPostLinkPreviewSourceUrl({ ...block, url }, { lookup: record }),
        url,
      );
    }
  });

  it('never builds a widget directly from the share token', () => {
    assert.equal(getSocialPostPreviewSource(block), null);
    assert.equal(
      getPostLinkPreviewSourceUrl(block, {
        lookup: { ...record, normalizedUrl: 'https://www.threads.com/share/QLje76jNi/' },
      }),
      block.url,
    );
  });
});
