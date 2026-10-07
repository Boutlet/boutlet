import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

/** Exercise loader composition without request-context DB/env imports. */
function fixture({ signedIn = true, fail = false } = {}) {
  const calls: unknown[] = [];
  const page = {
    items: [
      {
        id: 'group',
        bundleVersion: 3,
        readVersion: 1,
        lastActivityAt: new Date('2026-10-07T03:01:00.000Z'),
      },
    ],
    cursor: 'activity-cursor',
    unreadCount: 7,
    snapshotAsOf: '2026-10-07T03:02:00.000Z',
  };
  const dictionary = { page: { title: '알림' } };
  const mocks: Record<string, any> = {
    'react-router': { data: (value: unknown, init: unknown) => ({ data: value, init }) },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        getUser: async () => (signedIn ? { id: 'viewer' } : null),
        localize: async () => ({ notifications: dictionary }),
        getLanguage: () => 'ko',
      }),
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_options: unknown, handler: unknown) => handler,
      reportControllerError: async (_error: unknown, metadata: unknown) => {
        calls.push(metadata);
      },
    },
    '~/.server/services/notifications/notifications-list.service': {
      searchNotificationsList: async (args: unknown) => {
        calls.push(args);
        if (fail) throw new Error('List unavailable');
        return page;
      },
    },
    '~/lib/utils': { toSafeJson: (value: unknown) => JSON.parse(JSON.stringify(value)) },
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./notifications.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as any };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unmocked import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return { api: module.exports, calls, page, dictionary };
}

it('SSR loader uses one list snapshot for rows, count and the all-read server cutoff', async () => {
  const f = fixture();
  const result = await f.api.notificationsLoader({ context: {}, request: {} });
  assert.deepEqual(f.calls, [{ recipientId: 'viewer', limit: 20 }]);
  assert.equal(result.data.viewerId, 'viewer');
  assert.equal(result.data.initialPage.unreadCount, f.page.unreadCount);
  assert.equal(result.data.initialPage.snapshotAsOf, f.page.snapshotAsOf);
  assert.equal(
    result.data.initialPage.items[0].lastActivityAt,
    '2026-10-07T03:01:00.000Z',
  );
  assert.equal(result.data.initialPage.items[0].bundleVersion, 3);
  assert.equal(result.data.initialPage.items[0].readVersion, 1);
  assert.deepEqual(result.data.t, f.dictionary);
  assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
});

it('signed-out SSR does not fetch or expose a notification snapshot', async () => {
  const f = fixture({ signedIn: false });
  const result = await f.api.notificationsLoader({ context: {}, request: {} });
  assert.deepEqual(f.calls, []);
  assert.equal(result.data.initialPage, null);
  assert.equal(result.data.viewerId, null);
});

it('a list failure leaves the client to retry and reports the list operation', async () => {
  const f = fixture({ fail: true });
  const result = await f.api.notificationsLoader({ context: {}, request: {} });
  assert.equal(result.data.initialPage, null);
  assert.equal(
    (f.calls[1] as { operation: string }).operation,
    'notificationsLoader.list',
  );
});
