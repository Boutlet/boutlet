import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import type { SafeNotification } from '../../common/types/data.types';
import { useNotificationCalendar } from '../../routes/pages/notifications/use-notification-calendar';
import { groupNotificationsByDate } from './notification-date-groups';
import { notificationItems } from './notifications-cache';

const item = (id: string, createdAt: string, values: Partial<SafeNotification> = {}) =>
  ({ id, createdAt, status: 'UNREAD', ...values }) as SafeNotification;
const groupIds = (items: SafeNotification[], now: string, timeZone?: string) =>
  groupNotificationsByDate(items, Date.parse(now), timeZone).map((group) => ({
    key: group.key,
    ids: group.items.map((notification) => notification.id),
  }));

it('uses the latest activity timestamp, then bundle timestamp, then creation timestamp', () => {
  const items = [
    item('activity', '2026-10-08T12:00:00Z', {
      lastActivityAt: '2026-10-10T11:00:00Z',
      lastBundledAt: '2026-10-09T11:00:00Z',
    }),
    item('bundle', '2026-10-08T12:00:00Z', {
      lastActivityAt: null,
      lastBundledAt: '2026-10-09T11:00:00Z',
    }),
    item('creation', '2026-10-08T12:00:00Z', {
      lastActivityAt: null,
      lastBundledAt: null,
    }),
  ];
  assert.deepEqual(groupIds(items, '2026-10-10T12:00:00Z'), [
    { key: 'today', ids: ['activity'] },
    { key: 'yesterday', ids: ['bundle'] },
    { key: 'earlier', ids: ['creation'] },
  ]);
});

it('uses the viewer calendar at local midnight instead of UTC dates or a 24-hour age', () => {
  const items = [
    item('today', '2026-10-10T15:01:00Z'),
    item('yesterday', '2026-10-10T14:59:00Z'),
    item('earlier', '2026-10-09T14:59:00Z'),
  ];
  assert.deepEqual(groupIds(items, '2026-10-10T15:30:00Z', 'Asia/Seoul'), [
    { key: 'today', ids: ['today'] },
    { key: 'yesterday', ids: ['yesterday'] },
    { key: 'earlier', ids: ['earlier'] },
  ]);
  assert.deepEqual(groupIds(items, '2026-10-10T15:30:00Z'), [
    { key: 'today', ids: ['today', 'yesterday'] },
    { key: 'yesterday', ids: ['earlier'] },
  ]);
});

it('keeps yesterday across the 23-hour spring DST day', () => {
  assert.deepEqual(
    groupIds(
      [
        item('today', '2026-03-09T04:01:00Z'),
        item('yesterday', '2026-03-08T05:45:00Z'),
        item('earlier', '2026-03-07T05:45:00Z'),
      ],
      '2026-03-09T04:30:00Z',
      'America/New_York',
    ),
    [
      { key: 'today', ids: ['today'] },
      { key: 'yesterday', ids: ['yesterday'] },
      { key: 'earlier', ids: ['earlier'] },
    ],
  );
});

it('keeps yesterday across the 25-hour autumn DST day', () => {
  assert.deepEqual(
    groupIds(
      [
        item('today', '2026-11-02T05:01:00Z'),
        item('yesterday', '2026-11-01T04:15:00Z'),
        item('earlier', '2026-10-31T04:15:00Z'),
      ],
      '2026-11-02T05:30:00Z',
      'America/New_York',
    ),
    [
      { key: 'today', ids: ['today'] },
      { key: 'yesterday', ids: ['yesterday'] },
      { key: 'earlier', ids: ['earlier'] },
    ],
  );
});

it('groups yesterday across a local year rollover', () => {
  assert.deepEqual(
    groupIds(
      [
        item('new-year', '2026-12-31T15:00:00Z'),
        item('last-year', '2026-12-31T14:59:00Z'),
        item('older', '2026-12-30T14:59:00Z'),
      ],
      '2026-12-31T15:01:00Z',
      'Asia/Tokyo',
    ),
    [
      { key: 'today', ids: ['new-year'] },
      { key: 'yesterday', ids: ['last-year'] },
      { key: 'earlier', ids: ['older'] },
    ],
  );
});

it('preserves deduplicated pagination IDs, input order and notification objects', () => {
  const stale = item('bundle', '2026-10-08T00:00:00Z', {
    bundleVersion: 1,
    lastActivityAt: '2026-10-09T00:00:00Z',
  });
  const latest = {
    ...stale,
    bundleVersion: 2,
    lastActivityAt: '2026-10-10T02:00:00Z',
  };
  const sorted = notificationItems([
    {
      items: [
        stale,
        item('older', '2026-10-08T12:00:00Z'),
        item('yesterday', '2026-10-09T02:00:00Z'),
      ],
    },
    { items: [latest, item('today', '2026-10-10T01:00:00Z')] },
  ]);
  const before = sorted.slice();
  const groups = groupNotificationsByDate(sorted, Date.parse('2026-10-10T12:00:00Z'));
  assert.deepEqual(
    groups.flatMap((group) => group.items.map((notification) => notification.id)),
    ['bundle', 'today', 'yesterday', 'older'],
  );
  assert.equal(groups[0].items[0], sorted[0]);
  assert.equal(groups[0].items[0].bundleVersion, 2);
  assert.equal(groups[0].items[0].lastActivityAt, latest.lastActivityAt);
  assert.deepEqual(sorted, before);
  assert.ok(
    groups.flatMap((group) => group.items).every((value, i) => value === sorted[i]),
  );
});

it('uses one group per key and preserves arbitrary input order within each group', () => {
  const items = [
    item('yesterday-first', '2026-10-09T02:00:00Z'),
    item('today-first', '2026-10-10T02:00:00Z'),
    item('yesterday-second', '2026-10-09T01:00:00Z'),
    item('today-second', '2026-10-10T01:00:00Z'),
  ];
  assert.deepEqual(groupIds(items, '2026-10-10T12:00:00Z'), [
    { key: 'today', ids: ['today-first', 'today-second'] },
    { key: 'yesterday', ids: ['yesterday-first', 'yesterday-second'] },
  ]);
  assert.deepEqual(groupNotificationsByDate([], 0), []);
});

it('puts invalid activity dates in earlier and safely falls back from an invalid zone', () => {
  const items = [
    item('today', '2026-10-10T02:00:00Z'),
    item('invalid-creation', 'not-a-date'),
    item('invalid-activity', '2026-10-10T02:00:00Z', {
      lastActivityAt: 'invalid',
    }),
  ];
  assert.deepEqual(groupIds(items, '2026-10-10T12:00:00Z', 'invalid-zone'), [
    { key: 'today', ids: ['today'] },
    { key: 'earlier', ids: ['invalid-creation', 'invalid-activity'] },
  ]);
  assert.deepEqual(
    groupNotificationsByDate(items, NaN).map((group) => group.key),
    ['earlier'],
  );
});

it('renders a stable UTC server calendar using the loader snapshot or zero fallback', () => {
  function Calendar({ snapshotAsOf }: { snapshotAsOf?: string }) {
    const { now, timeZone } = useNotificationCalendar(snapshotAsOf);
    return createElement('time', { 'data-now': now, 'data-zone': timeZone });
  }
  const snapshotAsOf = '2026-10-10T12:00:13.400Z';
  assert.equal(
    renderToStaticMarkup(createElement(Calendar, { snapshotAsOf })),
    `<time data-now="${Date.parse(snapshotAsOf)}" data-zone="UTC"></time>`,
  );
  for (const value of [undefined, 'invalid'])
    assert.equal(
      renderToStaticMarkup(createElement(Calendar, { snapshotAsOf: value })),
      '<time data-now="0" data-zone="UTC"></time>',
    );
});

/** Exercise the production subscription with deterministic time and browser events. */
function calendarHarness() {
  let now = Date.parse('2026-10-10T14:59:35Z');
  let timeZone = 'Asia/Seoul';
  const timers = new Map<number, { callback: () => void; delay: number }>();
  const visibility = new Set<() => void>();
  let timerId = 0;
  let store: {
    subscribe: (listener: () => void) => () => void;
    getSnapshot: () => { now: number; timeZone: string };
    getServerSnapshot: () => { now: number; timeZone: string };
  };
  const document = {
    hidden: false,
    addEventListener: (event: string, listener: () => void) => {
      assert.equal(event, 'visibilitychange');
      visibility.add(listener);
    },
    removeEventListener: (event: string, listener: () => void) => {
      assert.equal(event, 'visibilitychange');
      visibility.delete(listener);
    },
  };
  const exports =
    {} as typeof import('../../routes/pages/notifications/use-notification-calendar');
  const source = ts.transpileModule(
    readFileSync(
      new URL(
        '../../routes/pages/notifications/use-notification-calendar.ts',
        import.meta.url,
      ),
      'utf8',
    ),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    document,
    Date: class extends Date {
      static now() {
        return now;
      }
    },
    Intl: {
      DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }),
    },
    window: {
      setInterval: (callback: () => void, delay: number) => {
        const id = ++timerId;
        timers.set(id, { callback, delay });
        return id;
      },
      clearInterval: (id: number) => timers.delete(id),
    },
    require: (id: string) => {
      assert.equal(id, 'react');
      return {
        useMemo: (factory: () => unknown) => factory(),
        useCallback: (callback: unknown) => callback,
        useSyncExternalStore: (subscribe, getSnapshot, getServerSnapshot) => {
          store = { subscribe, getSnapshot, getServerSnapshot };
          return getSnapshot();
        },
      };
    },
  });
  exports.useNotificationCalendar('2026-10-10T12:00:00Z');
  return {
    store,
    document,
    timers,
    visibility,
    setTime: (value: string) => (now = Date.parse(value)),
    setZone: (value: string) => (timeZone = value),
  };
}

it('caches browser snapshots within a minute, then refreshes the local day on its timer', () => {
  const harness = calendarHarness();
  const first = harness.store.getSnapshot();
  assert.equal(first.timeZone, 'Asia/Seoul');
  assert.equal(first.now, Date.parse('2026-10-10T14:59:00Z'));
  assert.equal(harness.store.getSnapshot(), first);
  assert.equal(harness.store.getServerSnapshot(), harness.store.getServerSnapshot());
  assert.equal(harness.store.getServerSnapshot().timeZone, 'UTC');
  assert.equal(harness.store.getServerSnapshot().now, Date.parse('2026-10-10T12:00:00Z'));
  let updates = 0;
  const cleanup = harness.store.subscribe(() => updates++);
  assert.equal(harness.timers.size, 1);
  const timer = [...harness.timers.values()][0];
  assert.equal(timer.delay, 60_000);
  harness.setTime('2026-10-10T15:00:35Z');
  timer.callback();
  assert.equal(updates, 1);
  const next = harness.store.getSnapshot();
  assert.notEqual(next, first);
  assert.equal(next.now, Date.parse('2026-10-10T15:00:00Z'));
  assert.equal(
    groupNotificationsByDate(
      [item('previous-day', '2026-10-10T14:59:00Z')],
      next.now,
      next.timeZone,
    )[0].key,
    'yesterday',
  );
  cleanup();
  assert.equal(harness.timers.size, 0);
  assert.equal(harness.visibility.size, 0);
});

it('refreshes time and zone when a background tab becomes visible', () => {
  const harness = calendarHarness();
  let updates = 0;
  const cleanup = harness.store.subscribe(() => updates++);
  harness.document.hidden = true;
  harness.visibility.forEach((listener) => listener());
  assert.equal(updates, 0);
  harness.setTime('2026-10-11T15:00:01Z');
  harness.setZone('Asia/Tokyo');
  harness.document.hidden = false;
  harness.visibility.forEach((listener) => listener());
  assert.equal(updates, 1);
  assert.equal(harness.store.getSnapshot().now, Date.parse('2026-10-11T15:00:00Z'));
  assert.equal(harness.store.getSnapshot().timeZone, 'Asia/Tokyo');
  cleanup();
});
