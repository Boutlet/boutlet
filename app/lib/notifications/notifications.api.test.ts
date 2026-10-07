import assert from 'node:assert/strict';
import { it } from 'node:test';

import { fetchNotificationPage, readNotifications } from './notifications.api';

it('selected reads send the observed versions and preserve the legacy ID field', async (context) => {
  let captured: { url: string; init: RequestInit };
  context.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    captured = { url, init };
    return Response.json({ updated: true, unreadCount: 1 });
  });
  const result = await readNotifications(
    { observations: [{ id: 'group', version: 2 }] },
    new AbortController().signal,
  );
  assert.equal(captured.url, '/api/notifications/read');
  assert.deepEqual(JSON.parse(String(captured.init.body)), {
    notificationIds: ['group'],
    observations: [{ id: 'group', version: 2 }],
  });
  assert.equal(result.unreadCount, 1);
});

it('all reads send the server snapshot cutoff captured before the request', async (context) => {
  let captured: { url: string; init: RequestInit };
  context.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    captured = { url, init };
    return Response.json({ updated: true, unreadCount: 0 });
  });
  await readNotifications(
    { before: '2026-10-07T03:00:00.000Z' },
    new AbortController().signal,
  );
  assert.equal(captured.url, '/api/notifications/read/all');
  assert.deepEqual(JSON.parse(String(captured.init.body)), {
    before: '2026-10-07T03:00:00.000Z',
  });
});

it('the notification page retains its authoritative count and observation time in one response', async (context) => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return Response.json({
      items: [],
      cursor: null,
      unreadCount: 4,
      snapshotAsOf: '2026-10-07T03:00:00.000Z',
    });
  });
  const page = await fetchNotificationPage(null, new AbortController().signal);
  assert.equal(calls, 1);
  assert.equal(page.unreadCount, 4);
  assert.equal(page.snapshotAsOf, '2026-10-07T03:00:00.000Z');
});

it('older list responses fall back to the unread count endpoint without inventing a badge increment', async (context) => {
  const calls: string[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return Response.json(url.includes('/unread/count') ? 3 : { items: [], cursor: null });
  });
  const page = await fetchNotificationPage(null, new AbortController().signal);
  assert.equal(page.unreadCount, 3);
  assert.equal(calls.length, 2);
});
