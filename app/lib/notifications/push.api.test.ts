import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PUSH_CATEGORY_KINDS, PUSH_NOTIFICATION_KINDS, pushApi } from './push.api';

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
    PUSH_NOTIFICATION_KINDS.length,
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

test('each category sends its complete group in one authenticated write and preserves returned settings', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  for (const category of [
    'comments',
    'mentions',
    'channels',
    'recruitments',
    'rewards',
  ] as const) {
    const kinds = [...PUSH_CATEGORY_KINDS[category]];
    const items = PUSH_NOTIFICATION_KINDS.map((kind, index) => ({
      kind,
      inAppEnabled: index % 2 === 0,
      mobilePushEnabled: !kinds.some((selected) => selected === kind),
    }));
    globalThis.fetch = async (url, options) => {
      assert.equal(url, '/api/notifications/preferences');
      assert.equal(options?.method, 'PATCH');
      assert.equal(options?.credentials, 'include');
      assert.equal(options?.redirect, 'error');
      assert.deepEqual(JSON.parse(String(options?.body)), {
        expectedUserId: 'viewer',
        kinds,
        mobilePushEnabled: false,
      });
      return Response.json({ items });
    };
    assert.deepEqual(
      await pushApi.setCategoryPreference(
        'viewer',
        category,
        false,
        new AbortController().signal,
      ),
      items,
    );
  }
});

test('unknown categories and malformed grouped responses cannot be saved', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return Response.json({ items: [] });
  };
  await assert.rejects(
    pushApi.setCategoryPreference(
      'viewer',
      'unknown' as 'comments',
      true,
      new AbortController().signal,
    ),
    /PUSH_INVALID_CATEGORY/,
  );
  assert.equal(requests, 0);
  await assert.rejects(
    pushApi.setCategoryPreference(
      'viewer',
      'mentions',
      true,
      new AbortController().signal,
    ),
    /PUSH_INVALID_RESPONSE/,
  );
});

test('rolling deployments accept legacy preferences and future kinds without manufacturing settings', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const rows = (kinds: readonly string[]) =>
    kinds.map((kind) => ({ kind, inAppEnabled: true, mobilePushEnabled: false }));
  const legacy = rows(PUSH_NOTIFICATION_KINDS.slice(0, 7));
  globalThis.fetch = async () => Response.json({ items: legacy });
  assert.deepEqual(await pushApi.preferences(new AbortController().signal), legacy);
  globalThis.fetch = async () =>
    Response.json({
      items: [...rows(PUSH_NOTIFICATION_KINDS), ...rows(['FUTURE_KIND'])],
    });
  assert.equal(
    (await pushApi.preferences(new AbortController().signal)).length,
    PUSH_NOTIFICATION_KINDS.length,
  );
  for (const invalid of [
    [...legacy, ...rows(['BOUT_PUBLISHED'])],
    [...legacy, legacy[0]],
    legacy.slice(1),
  ]) {
    globalThis.fetch = async () => Response.json({ items: invalid });
    await assert.rejects(
      pushApi.preferences(new AbortController().signal),
      /PUSH_INVALID_RESPONSE/,
    );
  }
});
