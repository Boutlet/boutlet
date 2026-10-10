import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { type InfiniteData, QueryClient } from '@tanstack/react-query';
import { Children, type ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import ko from '~/.server/locales/ko/notifications';
import type { SafeNotification } from '~/common/types/data.types';
import { groupNotificationsByDate } from '~/lib/notifications/notification-date-groups';
import {
  type NotificationPage,
  type NotificationReadObservation,
  type NotificationReadResult,
  type NotificationReadSnapshot,
  notificationsKey,
  notificationUnreadCountKey,
} from '~/lib/notifications/notifications.types';
import * as cache from '~/lib/notifications/notifications-cache';

const t = ko.notifications;
const now = '2026-10-11T00:00:00.000Z';
const notification = (status: 'READ' | 'UNREAD' = 'UNREAD', id = 'one') =>
  ({ id, status, createdAt: '2026-10-10T00:00:00.000Z' }) as SafeNotification;
const page = (items: SafeNotification[], unreadCount?: number): NotificationPage => ({
  items,
  cursor: null,
  snapshotAsOf: now,
  ...(unreadCount !== undefined && { unreadCount }),
});
type ButtonProps = {
  children: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  onClick?: () => void;
};

const { outputText } = ts.transpileModule(
  readFileSync(new URL('./components/notification-list.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

/** Execute the real list, retaining its highlight state across cache/read updates. */
function fixture(initialPage: NotificationPage | null, native: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  const queryKey = notificationsKey('viewer');
  if (initialPage)
    client.setQueryData<InfiniteData<NotificationPage>>(queryKey, {
      pages: [initialPage],
      pageParams: [null],
    });
  const hooks: unknown[] = [];
  const effects: (() => void)[] = [];
  const buttons: ButtonProps[] = [];
  const reads: NotificationReadSnapshot[] = [];
  const toasts: { title: string }[] = [];
  const queryState = { isPending: !initialPage, isError: false };
  let cursor = 0;
  let reader: (observations: NotificationReadObservation[]) => Promise<void>;
  let readResult: Promise<NotificationReadResult> = Promise.resolve({
    updated: true,
    unreadCount: 0,
    snapshotAsOf: now,
  });
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: {
      useMemo: (factory: () => unknown) => factory(),
      useCallback: (callback: unknown) => callback,
      useEffect: (effect: () => void) => effects.push(effect),
      useRef: (initial: unknown) => {
        const index = cursor++;
        if (!(index in hooks)) hooks[index] = { current: initial };
        return hooks[index];
      },
      useState: (initial: unknown) => {
        const index = cursor++;
        if (!(index in hooks))
          hooks[index] = typeof initial === 'function' ? initial() : initial;
        return [
          hooks[index],
          (value: unknown) => {
            hooks[index] = typeof value === 'function' ? value(hooks[index]) : value;
          },
        ];
      },
    },
    '@tanstack/react-query': {
      useQueryClient: () => client,
      useInfiniteQuery: () => ({
        ...queryState,
        data: client.getQueryData(queryKey),
        hasNextPage: false,
        isFetching: false,
        isFetchNextPageError: false,
      }),
    },
    'lucide-react': { CheckCheck: () => <svg aria-hidden="true" /> },
    '~/components/domain/native-shell-provider': {
      useNativeShell: () => ({ available: native }),
    },
    '~/components/domain/notifications/notification-item': {
      NotificationItem: ({ highlighted }: { highlighted: boolean }) => (
        <li data-highlighted={highlighted} />
      ),
    },
    '~/components/icons': { NotificationIcon: () => null },
    '~/components/ui/primitives/button': {
      Button: (props: ButtonProps) => {
        buttons.push(props);
        const isReadAll = Children.toArray(props.children).includes(t.page.readAll);
        return (
          <button
            data-read-all={isReadAll || undefined}
            disabled={props.disabled || props.loading}
            aria-busy={props.loading || undefined}
          >
            {props.children}
          </button>
        );
      },
    },
    '~/components/ui/primitives/skeleton': { Skeleton: () => null },
    '~/components/ui/primitives/toast': {
      toast: { add: (value: { title: string }) => toasts.push(value) },
    },
    '~/lib/lists/list-session': {
      getListSession: () => ({ session: { viewerId: 'viewer' }, generation: 1 }),
    },
    '~/lib/notifications/notification-date-groups': { groupNotificationsByDate },
    '~/lib/notifications/notifications.api': {
      readNotifications: (snapshot: NotificationReadSnapshot) => {
        reads.push(snapshot);
        return readResult;
      },
    },
    '~/lib/notifications/notifications.types': {
      notificationsKey,
      notificationUnreadCountKey,
    },
    '~/lib/notifications/notifications-cache': cache,
    '~/stores/use-root-scroll-store': { useRootScrollStore: () => null },
    '../use-notification-calendar': {
      useNotificationCalendar: () => ({ now: new Date(now), timeZone: 'UTC' }),
    },
    '../use-notification-reader': {
      useNotificationReader: (_: unknown, onRead: typeof reader) => {
        reader = onRead;
        return () => () => {};
      },
    },
  };
  const module = { exports: {} as typeof import('./components/notification-list') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const render = () => {
    cursor = 0;
    buttons.length = 0;
    effects.length = 0;
    const html = renderToStaticMarkup(
      module.exports.NotificationList({
        viewerId: 'viewer',
        initialPage,
        language: 'ko',
        t,
        settingsButton: <button aria-label="Push settings" />,
      }),
    );
    effects.forEach((effect) => effect());
    assert.match(html, /aria-label="Push settings"/);
    return html;
  };
  return {
    client,
    queryKey,
    queryState,
    reads,
    toasts,
    render,
    get readAll() {
      return buttons.find((props) =>
        Children.toArray(props.children).includes(t.page.readAll),
      );
    },
    observe: (observations: NotificationReadObservation[]) => reader(observations),
    setReadResult: (value: Promise<NotificationReadResult>) => {
      readResult = value;
    },
  };
}
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

for (const native of [false, true]) {
  const surface = native ? 'app' : 'web';
  test(`${surface}: initial loading, data-less errors, empty and fully read lists omit read-all from the DOM`, () => {
    for (const initialPage of [null, page([], 0), page([notification('READ')], 0)]) {
      const f = fixture(initialPage, native);
      assert.doesNotMatch(f.render(), /data-read-all/);
      if (!initialPage) {
        f.queryState.isPending = false;
        f.queryState.isError = true;
        assert.doesNotMatch(f.render(), /data-read-all/);
      }
      f.client.clear();
    }
  });

  test(`${surface}: unread rows or a count beyond the loaded page retain read-all, including a cached refetch error`, () => {
    for (const initialPage of [page([notification()]), page([notification('READ')], 3)]) {
      const f = fixture(initialPage, native);
      assert.match(f.render(), /data-read-all="true"/);
      f.queryState.isError = true;
      assert.match(f.render(), /data-read-all="true"/);
      f.client.clear();
    }
  });

  test(`${surface}: automatic reads preserve visit highlights until bulk success, and a realtime update restores read-all`, async () => {
    const f = fixture(page([notification()], 1), native);
    assert.match(f.render(), /data-read-all="true"/);
    await f.observe([{ id: 'one', version: 1 }]);
    assert.equal(
      f.client.getQueryData<InfiniteData<NotificationPage>>(f.queryKey)?.pages[0]
        .unreadCount,
      0,
    );
    assert.match(f.render(), /data-highlighted="true"/);
    assert.ok(f.readAll);
    f.readAll.onClick?.();
    await settle();
    const readHtml = f.render();
    assert.doesNotMatch(readHtml, /data-read-all/);
    assert.match(readHtml, /data-highlighted="false"/);
    assert.deepEqual(f.reads, [
      { observations: [{ id: 'one', version: 1 }] },
      { before: now },
    ]);
    f.client.setQueryData<InfiniteData<NotificationPage>>(f.queryKey, (data) =>
      cache.applyNotificationUpserts(data, [notification('UNREAD', 'two')], 1, now),
    );
    assert.match(f.render(), /data-read-all="true"/);
    f.client.clear();
  });

  test(`${surface}: bulk read stays busy in flight and failed requests preserve the action and highlight`, async () => {
    const f = fixture(page([notification()], 1), native);
    let reject!: (error: Error) => void;
    f.setReadResult(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
    f.render();
    f.readAll?.onClick?.();
    await settle();
    assert.match(f.render(), /data-read-all="true"[^>]*aria-busy="true"/);
    reject(new Error('Read failed'));
    await settle();
    const html = f.render();
    assert.match(html, /data-read-all="true"/);
    assert.match(html, /data-highlighted="true"/);
    assert.equal(f.readAll?.loading, false);
    assert.equal(f.toasts.at(-1)?.title, t.page.readError);
    f.client.clear();
  });
}
