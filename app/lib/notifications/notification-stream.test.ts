import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import { StreamTopic } from '../../common/stream-topics';
import type { SafeNotification } from '../../common/types/data.types';
import { ACTIVITY_NOTIFICATION_KINDS } from './notification-domain';
import { parseNotificationStream } from './notification-stream';
import { notificationsKey, notificationUnreadCountKey } from './notifications.types';
import {
  applyNotificationUpserts,
  notificationItems,
  notificationVersion,
} from './notifications-cache';

const notification = (version = 2) =>
  ({
    id: 'group',
    recipientId: 'viewer',
    status: 'UNREAD',
    bundleCount: version,
    bundleVersion: version,
    readVersion: 1,
    createdAt: '2026-10-07T03:00:00.000Z',
    lastActivityAt: '2026-10-07T03:01:00.000Z',
  }) as unknown as SafeNotification;

function streamHarness() {
  const cache = new Map<string, unknown>();
  const invalidations: unknown[] = [];
  const counts: number[] = [];
  const activityRefreshes: string[] = [];
  let receive: (message: { data: unknown }) => void;
  let pending: Promise<unknown> | undefined;
  let subscribedUrl = '';
  const session = {
    session: { viewerId: 'viewer', language: 'en' },
    generation: 0,
  };
  const key = (value: unknown) => JSON.stringify(value);
  const client = {
    getQueryData: (queryKey: unknown) => cache.get(key(queryKey)),
    setQueryData: (queryKey: unknown, value: unknown) => {
      const next = typeof value === 'function' ? value(cache.get(key(queryKey))) : value;
      if (next !== undefined) cache.set(key(queryKey), next);
    },
    cancelQueries: async () => {},
    invalidateQueries: async ({ queryKey }: { queryKey: unknown }) => {
      invalidations.push(queryKey);
    },
    getQueryCache: () => ({
      find: () => (pending ? { promise: pending } : undefined),
    }),
    fetchQuery: async ({
      queryKey,
      queryFn,
    }: {
      queryKey: unknown;
      queryFn: (args: { signal: AbortSignal }) => Promise<number>;
    }) => {
      const result = await queryFn({ signal: new AbortController().signal });
      client.setQueryData(queryKey, result);
      return result;
    },
  };
  const exports =
    {} as typeof import('../../hooks/use-notifications/use-notification-stream');
  const source = ts.transpileModule(
    readFileSync(
      new URL(
        '../../hooks/use-notifications/use-notification-stream.ts',
        import.meta.url,
      ),
      'utf8',
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require: (id: string) => {
      switch (id) {
        case '~/lib/activity/activity-notification-refresh':
          return {
            refreshActivityFromNotification: (_: unknown, viewer: string) =>
              activityRefreshes.push(viewer),
          };
        case '~/lib/notifications/notification-domain':
          return { ACTIVITY_NOTIFICATION_KINDS };
        case 'react':
          return {
            useCallback: (callback: unknown) => callback,
            useRef: (current: unknown) => ({ current }),
          };
        case '@tanstack/react-query':
          return { useQueryClient: () => client };
        case '~/common/stream-topics':
          return { StreamTopic };
        case '~/hooks/use-sse':
          return {
            useSSE: (url: string, callback: typeof receive) => {
              subscribedUrl = url;
              receive = callback;
            },
          };
        case '~/lib/lists/list-session':
          return { getListSession: () => session };
        case '~/lib/notifications/notification-stream':
          return { parseNotificationStream };
        case '~/lib/notifications/notifications-cache':
          return { applyNotificationUpserts, notificationVersion, notificationItems };
        case '~/lib/notifications/notifications.types':
          return { notificationsKey, notificationUnreadCountKey };
        case '~/lib/notifications/notifications.api':
          return {
            fetchNotificationUnreadCount: async () => {
              counts.push(1);
              return 3;
            },
          };
        default:
          throw new Error(`Unexpected import: ${id}`);
      }
    },
  });
  exports.useNotificationStream('viewer');
  const send = (
    unreadCount?: number,
    snapshotAsOf = '2026-10-07T03:02:00.000Z',
    version = 2,
    kind = 'POST_COMMENTED',
  ) =>
    receive({
      data: {
        topic: 'notifications',
        data: {
          kind: 'notification',
          bucket: { recipientId: 'viewer' },
          ops: [{ op: 'upsert', notification: { ...notification(version), kind } }],
          unreadCount,
          snapshotAsOf,
        },
      },
    });
  return {
    client,
    send,
    session,
    counts,
    activityRefreshes,
    invalidations,
    subscribedUrl,
    setPending: (value: Promise<unknown>) => {
      pending = value;
    },
  };
}

it('the global SSE hook replaces bundles and uses a server count without replay increments', () => {
  const harness = streamHarness();
  harness.client.setQueryData(notificationsKey('viewer'), {
    pages: [{ items: [notification()], cursor: null, unreadCount: 1 }],
    pageParams: [null],
  });
  harness.send(1, '2026-10-07T03:02:00.000Z', 3);
  harness.send(1, '2026-10-07T03:02:00.000Z', 3);
  const page = (
    harness.client.getQueryData(notificationsKey('viewer')) as {
      pages: { items: SafeNotification[]; unreadCount: number }[];
    }
  ).pages[0];
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].bundleVersion, 3);
  assert.equal(page.unreadCount, 1);
  assert.equal(harness.client.getQueryData(notificationUnreadCountKey('viewer')), 1);
  assert.equal(harness.subscribedUrl, '/stream/sub?topics=notifications');
});

it('a stale SSE snapshot cannot replace a newer count even without a cached list', () => {
  const harness = streamHarness();
  harness.send(0, '2026-10-07T03:04:00.000Z');
  harness.send(1, '2026-10-07T03:02:00.000Z');
  assert.equal(harness.client.getQueryData(notificationUnreadCountKey('viewer')), 0);
});

it('legacy SSE count fallback invalidates the list and fetches the authoritative count', async () => {
  const harness = streamHarness();
  harness.send();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(harness.counts.length, 1);
  assert.ok(
    harness.invalidations.some(
      (key) => JSON.stringify(key) === JSON.stringify(notificationsKey('viewer')),
    ),
  );
  assert.equal(harness.client.getQueryData(notificationUnreadCountKey('viewer')), 3);
});

it('an SSE update during the initial list request schedules a fresh snapshot after it settles', async () => {
  const harness = streamHarness();
  let settle: (value: unknown) => void;
  harness.setPending(
    new Promise((resolve) => {
      settle = resolve;
    }),
  );
  harness.send(1);
  assert.equal(harness.invalidations.length, 0);
  settle({});
  await Promise.resolve();
  assert.ok(
    harness.invalidations.some(
      (key) => JSON.stringify(key) === JSON.stringify(notificationsKey('viewer')),
    ),
  );
});

it('late notifications from the previous viewer cannot mutate the new viewer session', () => {
  const harness = streamHarness();
  harness.session.session.viewerId = 'other';
  harness.session.generation++;
  harness.send(1);
  assert.equal(
    harness.client.getQueryData(notificationUnreadCountKey('viewer')),
    undefined,
  );
  assert.equal(harness.invalidations.length, 0);
});

it('new result and reward versions refresh activity once without replay or cross-account invalidation', () => {
  const harness = streamHarness();
  harness.send(1, '2026-11-03T03:00:00Z', 2, 'SUBMISSION_RESULT_PUBLISHED');
  harness.send(1, '2026-11-03T03:00:00Z', 2, 'SUBMISSION_RESULT_PUBLISHED');
  assert.deepEqual(harness.activityRefreshes, ['viewer']);
  harness.send(1, '2026-11-03T03:01:00Z', 3, 'REWARD_FINALIZED');
  assert.deepEqual(harness.activityRefreshes, ['viewer', 'viewer']);
  harness.session.session.viewerId = 'other';
  harness.send(1, '2026-11-03T03:02:00Z', 4, 'REWARD_FINALIZED');
  assert.equal(harness.activityRefreshes.length, 2);
});
