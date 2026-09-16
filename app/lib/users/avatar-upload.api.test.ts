import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AVATAR_MAX_BYTES, uploadAvatar, validateAvatarFile } from './avatar-upload.api';

const file = new File(['original image bytes'], 'avatar.png', { type: 'image/png' });
const crop = { x: 12.6, y: 4.3, width: 120.2, height: 120.2 };
const presign = {
  fileId: 'file-1',
  key: 'avatars/test/file.png',
  uploadUrl: 'https://storage.example/upload?signed=1',
};
const avatar = {
  id: 'avatar-1',
  userId: 'user-1',
  fileId: 'file-1',
  status: 'READY',
  renderCache: {
    version: 1,
    derivatives: { md: { url: 'https://cdn.example/avatar.jpg' } },
  },
};
const args = () => ({
  userId: 'user-1',
  file,
  crop,
  signal: new AbortController().signal,
});

function successfulResponse(url: string | URL | Request) {
  if (String(url).endsWith('/presign')) return Response.json(presign);
  if (String(url).endsWith('/complete')) return Response.json({ avatar });
  return new Response(null, { status: 200 });
}

test('uploads original bytes without cookies and completes the server crop for the same owner', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string | URL | Request, _init?: RequestInit) => successfulResponse(url),
  );
  assert.deepEqual(await uploadAvatar(args()), avatar);
  const calls = fetch.mock.calls;
  assert.equal(calls.length, 3);
  assert.equal(calls[0].arguments[0], '/api/upload/avatar/presign');
  assert.equal(calls[0].arguments[1]?.credentials, 'include');
  assert.equal(calls[0].arguments[1]?.method, 'POST');
  assert.deepEqual(JSON.parse(String(calls[0].arguments[1]?.body)), {
    contentType: 'image/png',
    size: file.size,
    extension: 'png',
    originalName: 'avatar.png',
    targetUserId: 'user-1',
  });
  assert.equal(calls[1].arguments[0], presign.uploadUrl);
  assert.equal(calls[1].arguments[1]?.credentials, 'omit');
  assert.equal(calls[1].arguments[1]?.method, 'PUT');
  assert.equal(calls[1].arguments[1]?.body, file);
  assert.equal(
    new Headers(calls[1].arguments[1]?.headers).get('Content-Type'),
    'image/png',
  );
  assert.equal(calls[2].arguments[0], '/api/upload/avatar/complete');
  assert.equal(calls[2].arguments[1]?.credentials, 'include');
  assert.deepEqual(JSON.parse(String(calls[2].arguments[1]?.body)), {
    fileId: presign.fileId,
    key: presign.key,
    contentType: 'image/png',
    targetUserId: 'user-1',
    crop: { x: 13, y: 4, width: 120, height: 120 },
  });
});

test('rejects unsupported, empty, oversized images and invalid crops before requesting an upload', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  assert.equal(validateAvatarFile(file), null);
  const exactLimit = new File([new Uint8Array(AVATAR_MAX_BYTES)], 'large.jpg', {
    type: 'image/jpeg',
  });
  assert.equal(validateAvatarFile(exactLimit), null);
  for (const invalid of [
    new File(['svg'], 'image.svg', { type: 'image/svg+xml' }),
    new File([], 'empty.png', { type: 'image/png' }),
    new File([exactLimit, 'x'], 'large.jpg', { type: 'image/jpeg' }),
  ]) {
    await assert.rejects(uploadAvatar({ ...args(), file: invalid }));
  }
  for (const badCrop of [
    { ...crop, x: -1 },
    { ...crop, width: NaN },
    { ...crop, height: 0 },
  ]) {
    await assert.rejects(uploadAvatar({ ...args(), crop: badCrop }), /자르기 영역/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('rejects malformed presign data before sending any file bytes', async (t) => {
  let invalid: unknown = {};
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(invalid));
  for (invalid of [
    {},
    { ...presign, key: '' },
    { ...presign, uploadUrl: 'javascript:alert(1)' },
    { ...presign, uploadUrl: 'https://user:password@storage.example/upload' },
  ]) {
    await assert.rejects(uploadAvatar(args()), /업로드 주소/);
  }
  assert.equal(fetch.mock.callCount(), 4);
});

test('does not complete failed storage uploads or report API failures as success', async (t) => {
  let failure = 'storage';
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string | URL | Request) => {
      if (failure === 'presign') return Response.json({}, { status: 401 });
      if (String(url) === presign.uploadUrl && failure === 'storage')
        return new Response(null, { status: 500 });
      if (String(url).endsWith('/complete') && failure === 'complete')
        return Response.json({}, { status: 500 });
      return successfulResponse(url);
    },
  );
  await assert.rejects(uploadAvatar(args()), /이미지 업로드에 실패/);
  assert.equal(fetch.mock.callCount(), 2);
  failure = 'presign';
  await assert.rejects(uploadAvatar(args()), /로그인/);
  assert.equal(fetch.mock.callCount(), 3);
  failure = 'complete';
  await assert.rejects(uploadAvatar(args()), /이미지를 처리하지/);
});

test('rejects completed avatars from a different owner, file, or unfinished processing', async (t) => {
  let changed = {};
  t.mock.method(globalThis, 'fetch', async (url: string | URL | Request) =>
    String(url).endsWith('/complete')
      ? Response.json({ avatar: { ...avatar, ...changed } })
      : successfulResponse(url),
  );
  for (changed of [
    { userId: 'someone-else' },
    { fileId: 'different-file' },
    { status: 'PENDING' },
    { renderCache: null },
  ]) {
    await assert.rejects(uploadAvatar(args()), /완료된 아바타 정보/);
  }
});

test('aborts before upload and between every stage without starting a later request', async (t) => {
  let controller = new AbortController();
  let abortAt = 0;
  let step = 0;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string | URL | Request) => {
      step += 1;
      if (step === abortAt) controller.abort();
      return successfulResponse(url);
    },
  );
  controller.abort();
  await assert.rejects(uploadAvatar({ ...args(), signal: controller.signal }), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.callCount(), 0);
  for (abortAt of [1, 2, 3]) {
    controller = new AbortController();
    step = 0;
    await assert.rejects(uploadAvatar({ ...args(), signal: controller.signal }), {
      name: 'AbortError',
    });
    assert.equal(step, abortAt);
  }
});
