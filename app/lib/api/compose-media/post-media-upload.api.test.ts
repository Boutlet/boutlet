import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  POST_IMAGE_MAX_BYTES,
  uploadPostMedia,
  validatePostMediaFile,
} from './post-media-upload.api';

const image = () => new File(['image bytes'], 'same-name.png', { type: 'image/png' });
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('image upload registers the original, uploads without cookies, and verifies completion id', async (t) => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/presign'))
      return json({
        fileId: 'file-1',
        key: 'users/u/images/originals/1.png',
        uploadUrl: 'https://storage.test/signed',
        url: 'https://cdn.test/1.png',
      });
    if (String(url).endsWith('/complete'))
      return json({
        fileId: 'file-1',
        status: 'processing',
        url: 'https://cdn.test/1.png',
      });
    return new Response(null, { status: 200 });
  });
  const result = await uploadPostMedia({
    file: image(),
    signal: new AbortController().signal,
  });
  assert.equal(result.fileId, 'file-1');
  assert.equal(calls.length, 3);
  assert.equal(JSON.parse(String(calls[0].init?.body)).purpose, 'post_block_image');
  assert.equal(calls[1].init?.credentials, 'omit');
  assert.equal(calls[1].init?.method, 'PUT');
  assert.equal(calls[1].init?.body instanceof File, true);
  assert.equal(JSON.parse(String(calls[2].init?.body)).fileId, 'file-1');
});

test('protected block media retains paywall context in registration and completion', async (t) => {
  const bodies: Record<string, unknown>[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (init?.method === 'POST') bodies.push(JSON.parse(String(init.body)));
    if (String(url).endsWith('/presign'))
      return json({
        fileId: 'file-1',
        key: 'protected/image.png',
        uploadUrl: 'https://storage.test/signed',
      });
    if (String(url).endsWith('/complete'))
      return json({
        fileId: 'file-1',
        status: 'processing',
        url: 'https://cdn.test/image.png',
      });
    return new Response(null, { status: 200 });
  });
  await uploadPostMedia({
    file: image(),
    signal: new AbortController().signal,
    paywallKey: 'paid',
  });
  assert.equal(bodies.length, 2);
  for (const body of bodies) {
    assert.equal(body.paywallKey, 'paid');
    assert.equal(body.isProtected, true);
  }
});

test('invalid metadata or mismatched completion never enters the document', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).endsWith('/presign'))
      return json({
        fileId: 'file-1',
        key: 'image.png',
        uploadUrl: 'https://storage.test/signed',
      });
    if (String(url).endsWith('/complete'))
      return json({
        fileId: 'other-file',
        status: 'processing',
        url: 'https://cdn.test/image.png',
      });
    return new Response(null, { status: 200 });
  });
  await assert.rejects(
    uploadPostMedia({ file: image(), signal: new AbortController().signal }),
    /업로드 결과/,
  );
});

test('invalid MIME, oversized images and cancellation are rejected before transfer', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('must not fetch');
  });
  assert.throws(
    () =>
      validatePostMediaFile(
        new File(['not an image'], 'bad.html', { type: 'text/html' }),
      ),
    /이미지/,
  );
  assert.throws(
    () =>
      validatePostMediaFile(
        new File([new Uint8Array(POST_IMAGE_MAX_BYTES + 1)], 'big.png', {
          type: 'image/png',
        }),
      ),
    /5MB/,
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(uploadPostMedia({ file: image(), signal: controller.signal }), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.calls.length, 0);
});

test('an account change during storage transfer prevents completion with another session', async (t) => {
  let current = true;
  let completed = false;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).endsWith('/presign'))
      return json({
        fileId: 'file-1',
        key: 'image.png',
        uploadUrl: 'https://storage.test/signed',
      });
    if (String(url).endsWith('/complete')) {
      completed = true;
      return json({});
    }
    current = false;
    return new Response(null, { status: 200 });
  });
  await assert.rejects(
    uploadPostMedia({
      file: image(),
      signal: new AbortController().signal,
      assertCurrent: () => {
        if (!current) throw new Error('Session changed');
      },
    }),
    /Session changed/,
  );
  assert.equal(completed, false);
});
