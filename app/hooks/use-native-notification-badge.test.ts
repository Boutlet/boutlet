import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it, type TestContext } from 'node:test';
import { runInNewContext } from 'node:vm';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import ts from 'typescript';

import * as listSession from '~/lib/lists/list-session';
import * as mobileNavigation from '~/lib/native/mobile-navigation';
import { notificationUnreadCountKey } from '~/lib/notifications/notifications.types';

import { useNativeNotificationBadge } from './use-native-notification-badge';

type Effect = {
  setup: () => void | (() => void);
  cleanup?: () => void;
  deps: unknown[];
  layout: boolean;
};
type Memo = { value: unknown; deps: unknown[] };

/** Use the real cache/session/bridge with controllable React render and commit timing. */
function harness(t: TestContext, native = true) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const browser = Object.assign(new EventTarget(), {
    ReactNativeWebView: native
      ? { postMessage: (message: string) => messages.push(JSON.parse(message)) }
      : undefined,
  });
  const messages: { type: string; unreadCount: number }[] = [];
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  t.after(() => {
    client.clear();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  // Badge sharing must not cause an independent request.
  t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected badge network request');
  });

  const values: unknown[] = [];
  const effects: Effect[] = [];
  let valueIndex = 0;
  let effectIndex = 0;
  let pending: number[] = [];
  const changed = (before: unknown[], after: unknown[]) =>
    before.length !== after.length ||
    after.some((value, i) => !Object.is(value, before[i]));
  const register = (layout: boolean, setup: Effect['setup'], deps: unknown[]) => {
    const index = effectIndex++;
    const old = effects[index];
    if (!old || changed(old.deps, deps)) {
      effects[index] = { setup, deps, layout, cleanup: old?.cleanup };
      pending.push(index);
    }
  };
  const exports = {} as typeof import('./use-native-notification-badge');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-native-notification-badge.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    window: browser,
    require: (id: string) => {
      if (id === '@tanstack/react-query') return { useQueryClient: () => client };
      if (id === '~/lib/lists/list-session') return listSession;
      if (id === '~/lib/native/mobile-navigation') return mobileNavigation;
      if (id === '~/lib/notifications/notifications.types')
        return { notificationUnreadCountKey };
      if (id === 'react')
        return {
          useRef: (initial: unknown) => {
            const index = valueIndex++;
            if (!(index in values)) values[index] = { current: initial };
            return values[index];
          },
          useCallback: (callback: unknown, deps: unknown[]) => {
            const index = valueIndex++;
            const old = values[index] as Memo | undefined;
            if (!old || changed(old.deps, deps))
              values[index] = { value: callback, deps };
            return (values[index] as Memo).value;
          },
          useEffect: (setup: Effect['setup'], deps: unknown[]) =>
            register(false, setup, deps),
          useLayoutEffect: (setup: Effect['setup'], deps: unknown[]) =>
            register(true, setup, deps),
        };
      throw new Error(`Unexpected import ${id}`);
    },
  });
  const commitEffects = (layout: boolean) => {
    const indices = pending.filter((index) => effects[index].layout === layout);
    pending = pending.filter((index) => effects[index].layout !== layout);
    for (const index of indices) {
      const effect = effects[index];
      effect.cleanup?.();
      const cleanup = effect.setup();
      effect.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
    }
  };
  const commit = () => {
    commitEffects(true);
    commitEffects(false);
  };
  const render = (viewerId: string | null, data?: number, commitNow = true) => {
    valueIndex = 0;
    effectIndex = 0;
    exports.useNativeNotificationBadge(viewerId, data);
    if (commitNow) commit();
  };
  return {
    client,
    browser,
    messages,
    render,
    commit,
    layout: () => commitEffects(true),
    request: () =>
      browser.dispatchEvent(new Event(mobileNavigation.REQUEST_MOBILE_BAR_EVENT)),
    session: (viewerId: string | null) =>
      listSession.setListSession(client, { viewerId, language: 'ko' }),
    count: (viewerId: string, count: unknown) =>
      client.setQueryData(notificationUnreadCountKey(viewerId), count),
    unmount: () => {
      for (const effect of effects) effect.cleanup?.();
    },
  };
}

it('mirrors initial, SSE and read count cache changes without starting a request', (t) => {
  const app = harness(t);
  app.session('A');
  app.render('A');
  app.count('A', 4);
  app.render('A', 4);
  // SSE and selected/all-read responses write the same shared count query.
  app.count('A', 5);
  app.render('A', 5);
  app.count('A', 2);
  app.render('A', 2);
  app.count('A', 0);
  app.render('A', 0);
  assert.deepEqual(
    app.messages,
    [0, 4, 5, 2, 0].map((unreadCount) => ({
      type: 'boutlet:notification-badge',
      unreadCount,
    })),
  );
});

it('a native load request reads the latest query value before React commits it', (t) => {
  const app = harness(t);
  app.session('A');
  app.count('A', 3);
  app.render('A', 3);
  app.count('A', 7);
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 7);
  app.count('A', 0);
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 0);
});

it('reset clears immediately and cannot resurrect the old count during reset dispatch', (t) => {
  const app = harness(t);
  app.session('A');
  app.count('A', 8);
  app.render('A', 8);
  app.browser.addEventListener(
    listSession.LIST_SESSION_RESET_EVENT,
    () => {
      // resetListSession emits this event while A's session and cache still exist.
      assert.equal(app.client.getQueryData(notificationUnreadCountKey('A')), 8);
      app.request();
      assert.equal(app.messages.at(-1)?.unreadCount, 0);
    },
    { once: true },
  );
  listSession.resetListSession(app.client, false);
  assert.deepEqual(
    app.messages.map(({ unreadCount }) => unreadCount),
    [8, 0, 0],
  );
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 0);
  app.render(null);
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 0);
  // The same account can report its new generation after signing in again.
  app.session('A');
  app.count('A', 2);
  app.render('A', 2);
  assert.equal(app.messages.at(-1)?.unreadCount, 2);
});

it('an account change blocks old closures and late cache writes from the prior viewer', (t) => {
  const app = harness(t);
  app.session('A');
  app.count('A', 6);
  app.render('A', 6);
  app.render('B', undefined, false);
  // Committed viewer changes reach the old request listener before passive effects.
  app.layout();
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 0);
  app.session('B');
  app.count('B', 1);
  app.render('B', 1);
  app.count('A', 99);
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 1);
  app.render(null, 99);
  app.request();
  assert.equal(app.messages.at(-1)?.unreadCount, 0);
});

it('malformed cache data becomes zero and unmount clears and removes request listeners', (t) => {
  const app = harness(t);
  app.session('A');
  app.render('A');
  for (const invalid of [
    -1,
    1.1,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    '4',
    null,
  ]) {
    app.count('A', invalid);
    app.request();
    assert.equal(app.messages.at(-1)?.unreadCount, 0);
  }
  app.count('A', 3);
  app.request();
  app.unmount();
  assert.equal(app.messages.at(-1)?.unreadCount, 0);
  const length = app.messages.length;
  app.request();
  app.browser.dispatchEvent(new Event(listSession.LIST_SESSION_RESET_EVENT));
  assert.equal(app.messages.length, length);
});

it('ordinary browsers stay quiet and a bridge injected after mount can request the count', (t) => {
  const app = harness(t, false);
  app.session('A');
  app.count('A', 4);
  app.render('A', 4);
  app.request();
  assert.deepEqual(app.messages, []);
  app.browser.ReactNativeWebView = {
    postMessage: (message) => app.messages.push(JSON.parse(message)),
  };
  app.request();
  assert.deepEqual(app.messages, [
    { type: 'boutlet:notification-badge', unreadCount: 4 },
  ]);
});

it('server rendering does not send a badge or access a browser window', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const client = new QueryClient();
  function Probe() {
    useNativeNotificationBadge('A', 4);
    return null;
  }
  try {
    Reflect.deleteProperty(globalThis, 'window');
    assert.equal(
      renderToString(
        createElement(QueryClientProvider, { client }, createElement(Probe)),
      ),
      '',
    );
  } finally {
    client.clear();
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
