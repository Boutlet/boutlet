import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import { notificationsKey, notificationUnreadCountKey } from './notifications.types';

const resetEvent = 'boutlet:list-session-reset';
type Snapshot = number | null;
type Store = {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => Snapshot;
  getServerSnapshot: () => Snapshot;
  cleanup?: () => void;
};
type QueryOptions = {
  queryKey: readonly unknown[];
  enabled: boolean;
  initialData?: () => number | undefined;
};

/** Run the real hook while controlling the parent effect and subscription checkpoints. */
function hookHarness({
  viewerId,
  generation = 0,
  server = false,
}: { viewerId?: string | null; generation?: number; server?: boolean } = {}) {
  const cache = new Map<string, unknown>();
  const cacheSubscribers = new Set<() => void>();
  const windowListeners = new Map<string, Set<() => void>>();
  const microtasks: (() => void)[] = [];
  const observedSnapshots: Snapshot[] = [];
  const callbackSlots: { callback: unknown; deps: unknown[] }[] = [];
  const refSlots: { current: unknown }[] = [];
  const pendingEffects: (() => void)[] = [];
  let sessionState: {
    session: { viewerId: string | null; language: string } | undefined;
    generation: number;
  } = {
    session: viewerId === undefined ? undefined : { viewerId, language: 'ko' },
    generation,
  };
  let callbackIndex = 0;
  let refIndex = 0;
  let pendingStore: Store | undefined;
  let subscribedStore: Store | undefined;
  let snapshot: Snapshot = null;
  let dirty = false;
  let hookViewer: string | null = null;
  let hookOptions: { enabled?: boolean } | undefined;
  let queryOptions!: QueryOptions;
  const exports = {} as typeof import('./use-notification-unread-count');
  let result!: ReturnType<typeof exports.useNotificationUnreadCount>;
  const key = (queryKey: readonly unknown[]) => JSON.stringify(queryKey);
  const publishCache = () => cacheSubscribers.forEach((subscriber) => subscriber());
  const client = {
    getQueryData: (queryKey: readonly unknown[]) => cache.get(key(queryKey)),
    getQueryState: () => ({ dataUpdatedAt: 100 }),
    getQueryCache: () => ({
      subscribe: (subscriber: () => void) => {
        cacheSubscribers.add(subscriber);
        return () => cacheSubscribers.delete(subscriber);
      },
    }),
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./use-notification-unread-count.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    AbortSignal,
    DOMException,
    queueMicrotask: (callback: () => void) => microtasks.push(callback),
    window: server
      ? undefined
      : {
          addEventListener: (event: string, listener: () => void) => {
            const listeners = windowListeners.get(event) ?? new Set<() => void>();
            listeners.add(listener);
            windowListeners.set(event, listeners);
          },
          removeEventListener: (event: string, listener: () => void) => {
            windowListeners.get(event)?.delete(listener);
          },
        },
    require: (id: string) => {
      switch (id) {
        case 'react':
          return {
            useRef: (initial: unknown) => {
              const index = refIndex++;
              if (!(index in refSlots)) refSlots[index] = { current: initial };
              return refSlots[index];
            },
            useEffect: (effect: () => void) => pendingEffects.push(effect),
            useCallback: (callback: unknown, deps: unknown[]) => {
              const index = callbackIndex++;
              const previous = callbackSlots[index];
              if (
                !previous ||
                deps.length !== previous.deps.length ||
                deps.some((value, i) => !Object.is(value, previous.deps[i]))
              )
                callbackSlots[index] = { callback, deps };
              return callbackSlots[index].callback;
            },
            useSyncExternalStore: (
              subscribe: Store['subscribe'],
              getSnapshot: Store['getSnapshot'],
              getServerSnapshot: Store['getServerSnapshot'],
            ) => {
              pendingStore = { subscribe, getSnapshot, getServerSnapshot };
              snapshot = server ? getServerSnapshot() : getSnapshot();
              return snapshot;
            },
          };
        case '@tanstack/react-query':
          return {
            useQueryClient: () => client,
            useQuery: (options: QueryOptions) => {
              queryOptions = options;
              const cached = cache.get(key(options.queryKey));
              const data = cached === undefined ? options.initialData?.() : cached;
              return {
                data,
                status: data === undefined ? 'pending' : 'success',
                isPending: data === undefined,
                isFetching: false,
              };
            },
          };
        case '~/lib/lists/list-session':
          return {
            getListSession: () => sessionState,
            LIST_SESSION_RESET_EVENT: resetEvent,
          };
        case './notifications.types':
          return { notificationsKey, notificationUnreadCountKey };
        case './notifications.api':
          return {
            fetchNotificationUnreadCount: () =>
              assert.fail('The hook harness must not fetch'),
          };
        default:
          throw new Error(`Unexpected import: ${id}`);
      }
    },
  });
  const render = (
    nextViewer = hookViewer,
    nextOptions: { enabled?: boolean } | undefined = hookOptions,
  ) => {
    hookViewer = nextViewer;
    hookOptions = nextOptions;
    callbackIndex = 0;
    refIndex = 0;
    dirty = false;
    result = exports.useNotificationUnreadCount(hookViewer, hookOptions);
    return result;
  };
  const commit = () => {
    if (server || !pendingStore) return;
    if (subscribedStore?.subscribe === pendingStore.subscribe) {
      subscribedStore.getSnapshot = pendingStore.getSnapshot;
    } else {
      subscribedStore?.cleanup?.();
      const store = pendingStore;
      subscribedStore = store;
      store.cleanup = store.subscribe(() => {
        const next = store.getSnapshot();
        observedSnapshots.push(next);
        if (!Object.is(next, snapshot)) dirty = true;
      });
    }
    pendingEffects.splice(0).forEach((effect) => effect());
  };
  const flush = () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const queued = microtasks.splice(0);
      queued.forEach((callback) => callback());
      if (dirty) render();
      commit();
      if (!microtasks.length && !dirty) return;
    }
    throw new Error('Hook subscription did not settle');
  };
  return {
    render,
    commit,
    flush,
    observedSnapshots,
    publishCache,
    setSession: (
      nextViewer: string | null | undefined,
      nextGeneration = sessionState.generation,
    ) => {
      sessionState = {
        session:
          nextViewer === undefined ? undefined : { viewerId: nextViewer, language: 'ko' },
        generation: nextGeneration,
      };
    },
    setCount: (countViewer: string, count: number) => {
      cache.set(key(notificationUnreadCountKey(countViewer)), count);
      publishCache();
    },
    removeCache: () => {
      cache.clear();
      publishCache();
    },
    dispatchReset: () =>
      windowListeners.get(resetEvent)?.forEach((listener) => listener()),
    unmount: () => subscribedStore?.cleanup?.(),
    get result() {
      return result;
    },
    get queryOptions() {
      return queryOptions;
    },
    get pendingMicrotasks() {
      return microtasks.length;
    },
    get cacheSubscriberCount() {
      return cacheSubscribers.size;
    },
    get resetListenerCount() {
      return windowListeners.get(resetEvent)?.size ?? 0;
    },
    serverSnapshot: () => pendingStore?.getServerSnapshot(),
  };
}

it('a menu observes the current viewer count, including zero, without enabling a fetch', () => {
  const harness = hookHarness({ viewerId: 'A' });
  harness.setCount('A', 5);
  assert.equal(harness.render('A').data, 5);
  assert.equal(harness.queryOptions.enabled, false);
  harness.commit();
  harness.flush();
  harness.setCount('A', 0);
  assert.equal(harness.render().data, 0);
  assert.equal(harness.queryOptions.enabled, false);
  harness.unmount();
});

it('the owner stays unknown until the subscription microtask sees the parent session', () => {
  const harness = hookHarness();
  harness.setCount('A', 4);
  assert.equal(harness.render('A', { enabled: true }).data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
  harness.commit();
  assert.ok(harness.pendingMicrotasks > 0);
  harness.setSession('A', 2);
  harness.flush();
  assert.ok(harness.observedSnapshots.length > 0);
  assert.ok(harness.observedSnapshots.every((snapshot) => snapshot === 2));
  assert.equal(harness.queryOptions.enabled, true);
  assert.equal(harness.result.data, 4);
  harness.unmount();
});

it('SSR snapshots stay unknown even when this viewer already has a cached count', () => {
  const harness = hookHarness({ viewerId: 'A', generation: 3, server: true });
  harness.setCount('A', 7);
  assert.equal(harness.render('A', { enabled: true }).data, undefined);
  assert.equal(harness.serverSnapshot(), null);
  assert.equal(harness.queryOptions.enabled, false);
  harness.commit();
  assert.equal(harness.cacheSubscriberCount, 0);
  assert.equal(harness.resetListenerCount, 0);
});

it('reset and cache removal hide an idle count after deferred notifications', () => {
  const harness = hookHarness({ viewerId: 'A', generation: 3 });
  harness.setCount('A', 8);
  assert.equal(harness.render('A', { enabled: true }).data, 8);
  harness.commit();
  harness.flush();
  harness.observedSnapshots.length = 0;
  harness.dispatchReset();
  assert.deepEqual(harness.observedSnapshots, []);
  assert.equal(harness.pendingMicrotasks, 1);
  harness.setSession(undefined, 4);
  harness.removeCache();
  assert.deepEqual(harness.observedSnapshots, []);
  assert.ok(harness.pendingMicrotasks >= 2);
  harness.flush();
  assert.equal(harness.result.data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
  assert.ok(harness.observedSnapshots.length >= 2);
  assert.ok(harness.observedSnapshots.every((snapshot) => snapshot === null));
  harness.unmount();
});

it('query-cache events defer external-store updates until after the publishing render', () => {
  const harness = hookHarness({ viewerId: 'A', generation: 1 });
  harness.setCount('A', 6);
  harness.render('A');
  harness.commit();
  harness.flush();
  harness.observedSnapshots.length = 0;
  harness.setSession(undefined, 2);
  // Another observer may build or update its query during render. Its cache event
  // must not synchronously notify this menu's external-store subscription.
  harness.publishCache();
  assert.deepEqual(harness.observedSnapshots, []);
  assert.ok(harness.pendingMicrotasks > 0);
  harness.flush();
  assert.ok(harness.observedSnapshots.length > 0);
  assert.ok(harness.observedSnapshots.every((snapshot) => snapshot === null));
  assert.equal(harness.result.data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
  harness.unmount();
});

it('reset still hides a stale observer value if cache removal has not completed', () => {
  const harness = hookHarness({ viewerId: 'A', generation: 1 });
  harness.setCount('A', 6);
  harness.render('A');
  harness.commit();
  harness.flush();
  harness.dispatchReset();
  harness.setSession(undefined, 2);
  harness.flush();
  assert.equal(harness.result.data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
  harness.unmount();
});

it('viewer B never renders viewer A data and enables only when the B session is ready', () => {
  const harness = hookHarness({ viewerId: 'A', generation: 1 });
  harness.setCount('A', 9);
  harness.setCount('B', 2);
  harness.render('A', { enabled: true });
  harness.commit();
  harness.flush();
  assert.equal(harness.render('B', { enabled: true }).data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
  assert.deepEqual(harness.queryOptions.queryKey, notificationUnreadCountKey('B'));
  harness.commit();
  harness.setSession('B', 2);
  harness.flush();
  assert.equal(harness.result.data, 2);
  assert.equal(harness.queryOptions.enabled, true);
  harness.unmount();
});

it('a same-viewer root revalidation restores the owner after a silent session update', () => {
  const harness = hookHarness({ viewerId: 'A', generation: 1 });
  harness.setCount('A', 6);
  harness.render('A', { enabled: true });
  harness.commit();
  harness.flush();
  harness.dispatchReset();
  harness.setSession(undefined, 2);
  harness.removeCache();
  harness.flush();
  assert.equal(harness.result.data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
  harness.observedSnapshots.length = 0;
  // The child render/effect occurs before the parent restores the same session.
  harness.render('A', { enabled: true });
  harness.commit();
  assert.equal(harness.cacheSubscriberCount, 1);
  harness.setSession('A', 2);
  assert.deepEqual(harness.observedSnapshots, []);
  harness.flush();
  assert.equal(harness.queryOptions.enabled, true);
  assert.equal(harness.result.data, undefined);
  assert.ok(harness.observedSnapshots.every((snapshot) => snapshot === 2));
  harness.setCount('A', 0);
  assert.equal(harness.render().data, 0);
  harness.unmount();
});

it('an anonymous viewer does not inherit authenticated counts', () => {
  const harness = hookHarness({ viewerId: 'A' });
  harness.setCount('A', 9);
  assert.equal(harness.render(null, { enabled: true }).data, undefined);
  assert.equal(harness.queryOptions.enabled, false);
});

it('unmount removes both the query-cache and window reset subscriptions', () => {
  const harness = hookHarness({ viewerId: 'A' });
  harness.render('A');
  harness.commit();
  harness.flush();
  assert.equal(harness.cacheSubscriberCount, 1);
  assert.equal(harness.resetListenerCount, 1);
  harness.unmount();
  assert.equal(harness.cacheSubscriberCount, 0);
  assert.equal(harness.resetListenerCount, 0);
  harness.observedSnapshots.length = 0;
  harness.dispatchReset();
  harness.publishCache();
  assert.equal(harness.pendingMicrotasks, 0);
  assert.deepEqual(harness.observedSnapshots, []);
});
