import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  NSFW_BLOCKED_NOTICE,
  type NsfwResponseFile,
  projectNsfwFile,
  sanitizeNsfwPayload,
} from './nsfw-response';

// These fixtures also exercise Server's NSFW response contract.
const domain = 'https://cdn.boutlet.test';
const key = 'users/u/images/blocked.png';
const variantKey = 'users/u/images/derivatives/blocked/medium.webp';
const originalUrl = `${domain}/${key}`;
const variantUrl = `${domain}/${variantKey}`;
const fileRow: NsfwResponseFile = {
  id: 'blocked',
  key,
  nsfwStatus: 'BLOCKED',
  blurhash: 'blur',
  width: 800,
  height: 600,
  derivatives: [{ key: variantKey }],
};
const cache = () => ({
  version: 1,
  original: { key, url: originalUrl, blurhash: 'blur', width: 800 },
  imageVariants: { medium: { key: variantKey, url: variantUrl } },
});
const row = () => ({
  id: 'blocked',
  mimeType: 'image/png',
  publicUrl: originalUrl,
  renderCache: cache(),
});
const options = { cloudfrontDomain: domain, loadFiles: async () => [fileRow] };

it('projects BLOCKED without mutating canonical cache; keeps metadata and strips every address', () => {
  const input = {
    ...row(),
    nsfwStatus: 'BLOCKED',
    key,
    derivatives: [{ key: variantKey, publicUrl: variantUrl }],
    nsfwScanResult: { source: { key } },
  };
  const output = projectNsfwFile(input);
  assert.equal(output.publicUrl, null);
  assert.equal(output.key, null);
  assert.equal(output.renderCache.original.url, null);
  assert.equal(output.renderCache.original.blurhash, 'blur');
  assert.equal(output.derivatives[0].key, null);
  assert.equal(output.nsfwScanResult, null);
  assert.ok(!JSON.stringify(output).includes('users/u'));
  assert.equal(input.renderCache.original.url, originalUrl);
});

it('all non-BLOCKED statuses retain resource addresses', async () => {
  for (const nsfwStatus of ['PENDING', 'ALLOWED', 'REVIEW', 'FAILED', null]) {
    const file = { ...row(), nsfwStatus };
    assert.equal(projectNsfwFile(file), file);
    const output = await sanitizeNsfwPayload(file, {
      ...options,
      loadFiles: async () => [{ ...fileRow, nsfwStatus }],
    });
    assert.equal(output.publicUrl, originalUrl);
    assert.equal(output.renderCache.original.key, key);
    assert.equal(output.nsfwStatus, nsfwStatus);
  }
});

it('batch-resolves nested avatar, cover, thumbnail and historical snapshot caches once', async () => {
  let lookups = 0;
  const payload = {
    user: {
      currentAvatar: {
        renderCache: {
          original: { key, url: originalUrl },
          derivatives: { sm: { key: variantKey, url: variantUrl } },
        },
      },
    },
    channel: { coverFile: { renderCache: cache() } },
    post: { thumbnailFile: { renderCache: cache() } },
    notification: {
      templateData: { actor: { currentAvatar: { renderCache: cache() } } },
    },
    filesById: { blocked: row() },
  };
  const output = await sanitizeNsfwPayload(payload, {
    ...options,
    loadFiles: async (references) => {
      lookups += 1;
      assert.ok(references.keys.includes(key));
      assert.ok(references.keys.includes(variantKey));
      return [fileRow];
    },
  });
  assert.equal(lookups, 1);
  assert.ok(!JSON.stringify(output).includes('users/u'));
  assert.equal((output.user.currentAvatar as any).nsfwStatus, 'BLOCKED');
  assert.equal((output.user.currentAvatar as any).blurhash, 'blur');
  assert.equal(output.filesById.blocked.renderCache.original.blurhash, 'blur');
  assert.equal(payload.filesById.blocked.publicUrl, originalUrl);
});

it('uses a current blocked result even when an old snapshot says ALLOWED', async () => {
  const output = await sanitizeNsfwPayload({ ...row(), nsfwStatus: 'ALLOWED' }, options);
  assert.equal(output.nsfwStatus, 'BLOCKED');
  assert.equal(output.publicUrl, null);
});

it('keeps the live blurhash in a blocked cache even when the old snapshot has no preview metadata', async () => {
  const output = await sanitizeNsfwPayload(
    {
      id: 'blocked',
      renderCache: null,
    },
    options,
  );
  const projected = output as any;
  assert.equal(projected.renderCache.original.blurhash, 'blur');
  assert.equal(projected.renderCache.original.url, null);
  assert.equal(projected.renderCache.original.key, null);
  assert.equal(projected.renderCache.original.width, 800);
});

it('redacts exact URL fields and known blocked CDN links in html/markdown without touching external URLs', async () => {
  const safeUrl = 'https://external.test/picture.png';
  const payload = {
    imageUrl: `${originalUrl}?Signature=old`,
    html: `<img src="${variantUrl}">`,
    markdown: `![x](${originalUrl}) [safe](${safeUrl})`,
  };
  const output = await sanitizeNsfwPayload(payload, options);
  assert.equal(output.imageUrl, null);
  assert.ok(output.html.includes(NSFW_BLOCKED_NOTICE));
  assert.ok(output.markdown.includes(safeUrl));
  assert.ok(!JSON.stringify(output).includes('users/u'));
});

it('preserves opaque values and avoids lookups for payloads with no media references', async () => {
  const createdAt = new Date();
  class DecimalLike {
    toJSON() {
      return '1.25';
    }
  }
  const amount = new DecimalLike();
  const output = await sanitizeNsfwPayload(
    { id: 'post-not-file', createdAt, count: 2n, amount },
    {
      loadFiles: async () => {
        throw new Error('must not query');
      },
    },
  );
  assert.equal(output.createdAt, createdAt);
  assert.equal(output.amount, amount);
  assert.equal(output.count, 2n);
});

it('normalizes CDN hosts and protocol-relative image references without matching a lookalike host', async () => {
  const urls = [
    `https://CDN.BOUTLET.TEST/${key}`,
    `//cdn.boutlet.test/${key}`,
    `http://cdn.boutlet.test/${key}`,
  ];
  const lookalike = `https://cdn.boutlet.test.external.test/${key}`;
  let queries = 0;
  const output = await sanitizeNsfwPayload(
    {
      markdown: [...urls.map((url) => `![x](${url})`), lookalike].join('\n'),
      imageUrl: urls[1],
    },
    {
      ...options,
      loadFiles: async (refs) => {
        queries++;
        assert.deepEqual(refs.keys, [key]);
        return [fileRow];
      },
    },
  );
  assert.equal(queries, 1);
  for (const url of urls) assert.ok(!output.markdown.includes(url));
  assert.ok(output.markdown.includes(lookalike));
  assert.equal(output.imageUrl, null);
});

it('does not fail open when current moderation lookup fails', async () => {
  await assert.rejects(
    sanitizeNsfwPayload(row(), {
      ...options,
      loadFiles: async () => {
        throw new Error('database unavailable');
      },
    }),
    /database unavailable/,
  );
});

it('never exposes internal scan requests or errors, including allowed and failed files', async () => {
  for (const nsfwStatus of ['ALLOWED', 'PENDING', 'FAILED', 'BLOCKED']) {
    const output = await sanitizeNsfwPayload(
      {
        ...row(),
        nsfwStatus,
        nsfwScanResult: { request: { source: { key: 'private-internal-key' } } },
        nsfwScanError: 'Internal storage diagnostic',
      },
      { ...options, loadFiles: async () => [{ ...fileRow, nsfwStatus }] },
    );
    assert.equal(output.nsfwScanResult, null);
    assert.equal(output.nsfwScanError, null);
    assert.ok(!JSON.stringify(output).includes('private-internal-key'));
  }
});

it('sanitizes explicit BLOCKED objects even without a lookup reference', async () => {
  const output = await sanitizeNsfwPayload(
    { nsfwStatus: 'BLOCKED', url: 'https://other.test/image.png' },
    {
      loadFiles: async () => {
        throw new Error('no query');
      },
    },
  );
  assert.equal(output.url, null);
});

it('BLOCKED takes precedence for historical records sharing a storage key', async () => {
  const allowed = { ...fileRow, id: 'allowed', nsfwStatus: 'ALLOWED' };
  for (const rows of [
    [fileRow, allowed],
    [allowed, fileRow],
  ]) {
    const output = await sanitizeNsfwPayload(
      { imageUrl: variantUrl },
      { ...options, loadFiles: async () => rows },
    );
    assert.equal(output.imageUrl, null);
  }
});

it('resolves an avatar by fileId even when its cache has not been generated', async () => {
  const payload = {
    currentAvatar: { id: 'avatar-id', fileId: 'blocked', renderCache: null },
  };
  const output = await sanitizeNsfwPayload(payload, options);
  assert.equal(output.currentAvatar.id, 'avatar-id');
  assert.equal(output.currentAvatar.fileId, 'blocked');
  assert.equal((output.currentAvatar as any).nsfwStatus, 'BLOCKED');
  assert.equal(output.currentAvatar.renderCache.original.blurhash, 'blur');
});
