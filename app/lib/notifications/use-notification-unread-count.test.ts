import assert from 'node:assert/strict';
import { it, type TestContext } from 'node:test';

import { QueryClient, QueryObserver } from '@tanstack/react-query';

import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';

import { fetchNotificationUnreadCount } from './notifications.api';
import { notificationsKey, notificationUnreadCountKey } from './notifications.types';
import {
  notificationUnreadCountOptions,
  refreshNotificationUnreadCount,
} from './use-notification-unread-count';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
function fixture(t: TestContext) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  setListSession(client, { viewerId: 'A', language: 'ko' });
  t.after(() => client.clear());
  const requests: ReturnType<typeof deferred<Response>>[] = [];
  t.mock.method(globalThis, 'fetch', () => {
    const request = deferred<Response>();
    requests.push(request);
    // Ignore abort deliberately: a late HTTP response must still be unable to publish.
    return request.promise;
  });
  const observe = (viewerId = 'A', enabled = true) => {
    const observer = new QueryObserver(client, {
      ...notificationUnreadCountOptions(client, viewerId),
      enabled,
    });
    const unsubscribe = observer.subscribe(() => {});
    t.after(unsubscribe);
    return observer;
  };
  return { client, requests, observe };
}

it('one owner and two disabled menus share initial/native requests and authoritative cache writes', async (t) => {
  const { client, requests, observe } = fixture(t);
  const owner = observe();
  const desktop = observe('A', false);
  const drawer = observe('A', false);
  assert.equal(owner.getCurrentResult().data, undefined);
  assert.equal(desktop.getCurrentResult().data, undefined);
  const native = new AbortController();
  const first = refreshNotificationUnreadCount(client, 'A', native.signal);
  const second = refreshNotificationUnreadCount(client, 'A', native.signal);
  assert.equal(requests.length, 1);
  requests[0].resolve(Response.json(3));
  await Promise.all([first, second]);
  assert.equal(owner.getCurrentResult().data, 3);
  assert.equal(desktop.getCurrentResult().data, 3);
  assert.equal(drawer.getCurrentResult().data, 3);
  client.setQueryData(notificationUnreadCountKey('A'), 0);
  assert.equal(desktop.getCurrentResult().data, 0);
  assert.equal(drawer.getCurrentResult().data, 0);
});

for (const initialCount of [undefined, 5]) {
  it(`SSE wins over a late shared native HTTP response (previous count ${initialCount})`, async (t) => {
    const { client, requests, observe } = fixture(t);
    const key = notificationUnreadCountKey('A');
    if (initialCount !== undefined) client.setQueryData(key, initialCount);
    const menu = observe('A', false);
    const pending = refreshNotificationUnreadCount(
      client,
      'A',
      new AbortController().signal,
    ).catch(() => {});
    assert.equal(requests.length, 1);
    // Match the global stream's synchronous cancel-then-set sequence.
    void client.cancelQueries({ queryKey: key });
    client.setQueryData(key, 2);
    requests[0].resolve(Response.json(1));
    await pending;
    await flush();
    assert.equal(client.getQueryData(key), 2);
    assert.equal(menu.getCurrentResult().data, 2);
  });
}

it('a bulk read count of zero survives a late native refresh response', async (t) => {
  const { client, requests, observe } = fixture(t);
  const key = notificationUnreadCountKey('A');
  client.setQueryData(key, 4);
  const owner = observe();
  const pending = refreshNotificationUnreadCount(
    client,
    'A',
    new AbortController().signal,
  ).catch(() => {});
  void client.cancelQueries({ queryKey: key });
  client.setQueryData(key, 0);
  requests[0].resolve(Response.json(4));
  await pending;
  await flush();
  assert.equal(owner.getCurrentResult().data, 0);
  assert.equal(client.getQueryData(key), 0);
});

it('logout removes A and a late A response cannot populate B or recreate A', async (t) => {
  const { client, requests, observe } = fixture(t);
  observe();
  resetListSession(client, false);
  assert.equal(client.getQueryData(notificationUnreadCountKey('A')), undefined);
  setListSession(client, { viewerId: 'B', language: 'ko' });
  const replacement = observe('B');
  assert.equal(replacement.getCurrentResult().data, undefined);
  assert.equal(requests.length, 2);
  requests[0].resolve(Response.json(9));
  requests[1].resolve(Response.json(0));
  await flush();
  assert.equal(client.getQueryData(notificationUnreadCountKey('A')), undefined);
  assert.equal(replacement.getCurrentResult().data, 0);
});

it('a reset followed by the same viewer uses a fresh query and ignores the prior generation', async (t) => {
  const { client, requests, observe } = fixture(t);
  const key = notificationUnreadCountKey('A');
  client.setQueryData(key, 4);
  const pending = refreshNotificationUnreadCount(
    client,
    'A',
    new AbortController().signal,
  ).catch(() => {});
  const generation = getListSession(client).generation;
  resetListSession(client, false);
  assert.equal(client.getQueryData(key), undefined);
  setListSession(client, { viewerId: 'A', language: 'ko' });
  assert.ok(getListSession(client).generation > generation);
  const replacement = observe();
  assert.equal(replacement.getCurrentResult().data, undefined);
  requests[0].resolve(Response.json(8));
  requests[1].resolve(Response.json(1));
  await pending;
  await flush();
  assert.equal(replacement.getCurrentResult().data, 1);
  assert.equal(client.getQueryData(key), 1);
});

it('the query function rechecks session generation before publishing even without query cancellation', async (t) => {
  const { client, requests } = fixture(t);
  const fetching = client.fetchQuery(notificationUnreadCountOptions(client, 'A'));
  const rejected = assert.rejects(fetching, { name: 'AbortError' });
  getListSession(client).generation++;
  requests[0].resolve(Response.json(8));
  await rejected;
  assert.equal(client.getQueryData(notificationUnreadCountKey('A')), undefined);
});

it('an aborted native refresh cancels its shared request and retains the last legitimate count', async (t) => {
  const { client, requests } = fixture(t);
  const key = notificationUnreadCountKey('A');
  client.setQueryData(key, 3);
  const native = new AbortController();
  const pending = refreshNotificationUnreadCount(client, 'A', native.signal).catch(
    () => {},
  );
  native.abort();
  requests[0].resolve(Response.json(99));
  await pending;
  await flush();
  assert.equal(client.getQueryData(key), 3);
  await refreshNotificationUnreadCount(client, 'A', native.signal);
  assert.equal(requests.length, 1);
});

it('aborting an older native refresh cannot cancel a replacement query after an SSE write', async (t) => {
  const { client, requests } = fixture(t);
  const key = notificationUnreadCountKey('A');
  const native = new AbortController();
  const older = refreshNotificationUnreadCount(client, 'A', native.signal).catch(
    () => {},
  );
  void client.cancelQueries({ queryKey: key });
  client.setQueryData(key, 2);
  const replacement = client.fetchQuery({
    ...notificationUnreadCountOptions(client, 'A'),
    staleTime: 0,
  });
  native.abort();
  requests[0].resolve(Response.json(99));
  requests[1].resolve(Response.json(5));
  await Promise.all([older, replacement]);
  assert.equal(client.getQueryData(key), 5);
});

it('legacy active invalidation followed immediately by fetchQuery uses one request', async (t) => {
  const { client, requests, observe } = fixture(t);
  const key = notificationUnreadCountKey('A');
  client.setQueryData(key, 2);
  observe();
  const invalidating = client.invalidateQueries({ queryKey: key });
  const legacy = client.fetchQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchNotificationUnreadCount(signal),
  });
  assert.equal(requests.length, 1);
  requests[0].resolve(Response.json(4));
  await Promise.all([invalidating, legacy]);
  assert.equal(client.getQueryData(key), 4);
});

it('a current first-page snapshot can seed an empty count without overwriting an existing SSE count', async (t) => {
  const { client, requests, observe } = fixture(t);
  const list = {
    pages: [{ items: [], cursor: null, unreadCount: 4 }],
    pageParams: [null],
  };
  client.setQueryData(notificationsKey('A'), list);
  const owner = observe();
  assert.equal(owner.getCurrentResult().data, 4);
  assert.equal(requests.length, 0);
  client.setQueryData(notificationUnreadCountKey('A'), 5);
  const menu = observe('A', false);
  assert.equal(menu.getCurrentResult().data, 5);
  setListSession(client, { viewerId: 'B', language: 'ko' });
  assert.equal(notificationUnreadCountOptions(client, 'A').initialData(), undefined);
});

it('failed initial data remains unknown while a same-viewer refresh error preserves a known zero', async (t) => {
  const { client, requests } = fixture(t);
  const options = notificationUnreadCountOptions(client, 'A');
  const initial = client.fetchQuery(options);
  const invalid = assert.rejects(initial, /Invalid unread count/);
  requests[0].resolve(Response.json(-1));
  await invalid;
  assert.equal(client.getQueryData(options.queryKey), undefined);
  client.setQueryData(options.queryKey, 0);
  const refreshing = refreshNotificationUnreadCount(
    client,
    'A',
    new AbortController().signal,
  );
  const rejected = assert.rejects(refreshing, /Invalid unread count/);
  requests[1].resolve(Response.json(-1));
  await rejected;
  assert.equal(client.getQueryData(options.queryKey), 0);
});
