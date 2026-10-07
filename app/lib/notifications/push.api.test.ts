import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PUSH_NOTIFICATION_KINDS, pushApi } from './push.api';

test('preference writes authenticate with WebView cookies and guard the viewer without changing in-app settings', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/notifications/preferences');
    assert.equal(options?.method, 'PATCH');
    assert.equal(options?.credentials, 'include');
    assert.equal(options?.redirect, 'error');
    assert.deepEqual(JSON.parse(String(options?.body)), {
      expectedUserId: 'viewer',
      mobilePushEnabled: true,
    });
    assert.equal(new Headers(options?.headers).get('Authorization'), null);
    return Response.json({
      items: PUSH_NOTIFICATION_KINDS.map((kind) => ({
        kind,
        inAppEnabled: true,
        mobilePushEnabled: true,
      })),
    });
  };
  assert.equal(
    (await pushApi.setPreference('viewer', true, new AbortController().signal)).length,
    7,
  );
});

test('unexpected HTML/invalid response and logout-aborted responses cannot be accepted as registration', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.fetch = async () => new Response('<html>login</html>');
  await assert.rejects(
    pushApi.preferences(new AbortController().signal),
    /PUSH_REQUEST_FAILED/,
  );
  globalThis.fetch = async () => Response.json({ items: [] });
  await assert.rejects(
    pushApi.preferences(new AbortController().signal),
    /PUSH_INVALID_RESPONSE/,
  );
  const request = new AbortController();
  globalThis.fetch = async () => {
    request.abort();
    return Response.json({
      items: PUSH_NOTIFICATION_KINDS.map((kind) => ({
        kind,
        inAppEnabled: true,
        mobilePushEnabled: true,
      })),
    });
  };
  await assert.rejects(pushApi.preferences(request.signal), /abort/i);
});
