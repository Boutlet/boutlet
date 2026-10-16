import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import type { NativeMobileOverlayGateOptions } from './use-native-mobile-overlay-gate';

type Effect = {
  setup: () => void | (() => void);
  cleanup?: () => void;
  deps: unknown[];
  layout: boolean;
};
type Lease = {
  id: string;
  hidden: Promise<boolean>;
  release: () => void;
  resolve: (hidden: boolean) => void;
  cancel: () => void;
  released: boolean;
  acknowledged: boolean;
};

/** Exercise the real hook's commit/effect ordering without a DOM-only runner. */
function harness(supported = true, options?: NativeMobileOverlayGateOptions) {
  const values: unknown[] = [];
  const effects: Effect[] = [];
  const leases: Lease[] = [];
  let valueIndex = 0;
  let effectIndex = 0;
  let dirty = false;
  let pending: number[] = [];
  let requested = false;
  let locationKey = 'home';
  let pathname = '/';
  let search = '';
  let shellKey = true;
  let cancellations = 0;
  let notifications = 0;
  let result: { open: boolean; onOpenChangeComplete: (open: boolean) => void };
  const register = (layout: boolean, setup: Effect['setup'], deps: unknown[]) => {
    const index = effectIndex++;
    const old = effects[index];
    if (!old || deps.some((value, i) => !Object.is(value, old.deps[i]))) {
      effects[index] = { setup, deps, layout, cleanup: old?.cleanup };
      pending.push(index);
    }
  };
  const exports = {} as typeof import('./use-native-mobile-overlay-gate');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-native-mobile-overlay-gate.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require: (id: string) => {
      if (id === 'react')
        return {
          useState: (initial: unknown) => {
            const index = valueIndex++;
            if (!(index in values)) values[index] = initial;
            return [
              values[index],
              (next: unknown) => {
                if (Object.is(values[index], next)) return;
                values[index] = next;
                dirty = true;
              },
            ];
          },
          useRef: (initial: unknown) => {
            const index = valueIndex++;
            if (!(index in values)) values[index] = { current: initial };
            return values[index];
          },
          useMemo: (factory: () => unknown) => {
            const index = valueIndex++;
            if (!(index in values)) values[index] = factory();
            return values[index];
          },
          useSyncExternalStore: (
            subscribe: (callback: () => void) => () => void,
            getSnapshot: () => unknown,
          ) => {
            register(
              true,
              () =>
                subscribe(() => {
                  dirty = true;
                }),
              [subscribe],
            );
            return getSnapshot();
          },
          useCallback: (callback: unknown) => callback,
          useEffect: (setup: Effect['setup'], deps: unknown[]) =>
            register(false, setup, deps),
          useLayoutEffect: (setup: Effect['setup'], deps: unknown[]) =>
            register(true, setup, deps),
        };
      if (id === 'react-router')
        return { useLocation: () => ({ key: locationKey, pathname, search }) };
      if (id === '~/lib/native/mobile-bar-overlay')
        return {
          hasNativeMobileBarOverlayProtocol: () => supported,
          acquireNativeMobileBarOverlayLease: (cancel: () => void) => {
            let resolve!: (hidden: boolean) => void;
            const lease: Lease = {
              id: `lease-${leases.length + 1}`,
              hidden: new Promise<boolean>((complete) => {
                resolve = complete;
              }),
              resolve: (hidden) => resolve(hidden),
              cancel,
              released: false,
              acknowledged: false,
              release: () => {
                if (lease.released) return;
                lease.released = true;
                resolve(false);
              },
            };
            leases.push(lease);
            return lease;
          },
        };
      throw new Error(`Unexpected import ${id}`);
    },
  });
  const render = () => {
    dirty = false;
    valueIndex = 0;
    effectIndex = 0;
    result = exports.useNativeMobileOverlayGate(
      requested,
      () => {
        cancellations++;
        requested = false;
        dirty = true;
      },
      shellKey,
      options,
    );
    return result;
  };
  const commit = () => {
    const indices = pending;
    pending = [];
    for (const layout of [true, false]) {
      for (const index of indices) {
        const effect = effects[index];
        if (effect.layout !== layout) continue;
        effect.cleanup?.();
        const cleanup = effect.setup();
        effect.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      }
    }
  };
  const flush = () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      if (dirty) render();
      commit();
      if (!dirty && !pending.length) return result;
    }
    throw new Error('Hook did not settle');
  };
  return {
    leases,
    get open() {
      return result.open;
    },
    get notifications() {
      return notifications;
    },
    get completion() {
      return result.onOpenChangeComplete;
    },
    get cancellations() {
      return cancellations;
    },
    set: (open: boolean, key = locationKey, commitNow = true) => {
      requested = open;
      locationKey = key;
      render();
      if (commitNow) flush();
      return result;
    },
    navigate: (next: { key: string; pathname: string; search?: string }) => {
      locationKey = next.key;
      pathname = next.pathname;
      search = next.search ?? '';
      render();
      flush();
    },
    flush,
    layout: () => {
      const layoutIndices = pending.filter((index) => effects[index].layout);
      pending = pending.filter((index) => !effects[index].layout);
      for (const index of layoutIndices) {
        const effect = effects[index];
        effect.cleanup?.();
        const cleanup = effect.setup();
        effect.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      }
    },
    shell: (key: boolean) => {
      shellKey = key;
      render();
      flush();
    },
    ack: async (lease = leases.at(-1)!) => {
      lease.acknowledged = true;
      lease.resolve(true);
      await Promise.resolve();
    },
    dismiss: (lease = leases.at(-1)!) => {
      if (!lease.acknowledged) lease.release();
      lease.cancel();
    },
    timeout: (lease = leases.at(-1)!) => {
      lease.release();
      lease.cancel();
    },
    complete: (open = false) => result.onOpenChangeComplete(open),
    unmount: () => {
      for (const effect of effects) effect.cleanup?.();
    },
    strictReplay: () => {
      for (const effect of effects) effect.cleanup?.();
      pending = effects.map((_, i) => i);
      commit();
      flush();
    },
  };
}

test('browser and legacy native shells open immediately without acquiring a lease', () => {
  const app = harness(false);
  app.set(true);
  assert.equal(app.open, true);
  assert.equal(app.leases.length, 0);
  app.set(false);
  assert.equal(app.open, false);
  app.unmount();
});

test('native shells remain closed until their own ACK and retain the lease after opening', async () => {
  const app = harness();
  app.set(true);
  assert.equal(app.open, false);
  assert.equal(app.leases.length, 1);
  await app.ack();
  app.flush();
  assert.equal(app.open, true);
  assert.equal(app.leases[0].released, false);
  app.unmount();
  assert.equal(app.leases[0].released, true);
});

test('closing before ACK releases immediately and late ACK cannot reopen a newer session', async () => {
  const app = harness();
  app.set(true);
  const first = app.leases[0];
  app.set(false);
  assert.equal(first.released, true);
  app.set(true);
  const second = app.leases[1];
  await app.ack(first);
  app.flush();
  assert.equal(app.open, false);
  await app.ack(second);
  app.flush();
  assert.equal(app.open, true);
  app.unmount();
});

test('a committed open keeps its lock until the actual closing animation completes', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  app.set(false);
  assert.equal(app.open, false);
  assert.equal(app.leases[0].released, false);
  app.complete();
  assert.equal(app.leases[0].released, true);
  app.flush();
  app.unmount();
});

test('reduced-motion completion can release before the passive closing effect runs', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  app.set(false, 'home', false);
  app.layout();
  app.complete();
  app.flush();
  assert.equal(app.leases[0].released, true);
  app.unmount();
});

test('reopening during closing keeps one lease and ignores stale close completion', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  app.set(false);
  const oldCompletion = app.completion;
  app.set(true);
  oldCompletion(false);
  assert.equal(app.open, true);
  assert.equal(app.leases.length, 1);
  assert.equal(app.leases[0].released, false);
  app.set(false);
  app.complete();
  assert.equal(app.leases[0].released, true);
  app.unmount();
});

test('route changes close and release even if an old ACK arrives afterwards', async () => {
  const app = harness();
  app.set(true);
  const first = app.leases[0];
  app.set(true, 'different-route');
  assert.equal(app.open, false);
  assert.equal(first.released, true);
  assert.equal(app.cancellations, 1);
  await app.ack(first);
  app.flush();
  assert.equal(app.open, false);
  assert.equal(app.leases.length, 1);
  app.unmount();
});

test('pathname-scoped filters stay open and retain their native lease during query changes', async () => {
  const app = harness(true, { navigationScope: 'pathname' });
  app.set(true);
  await app.ack();
  app.flush();
  app.navigate({ key: 'type-filter', pathname: '/', search: '?type=recruitment' });
  app.navigate({
    key: 'topic-filter',
    pathname: '/',
    search: '?type=recruitment&topic=crypto',
  });
  assert.equal(app.open, true);
  assert.equal(app.cancellations, 0);
  assert.equal(app.leases.length, 1);
  assert.equal(app.leases[0].released, false);
  app.set(false);
  assert.equal(app.leases[0].released, false);
  app.complete();
  assert.equal(app.leases[0].released, true);
  app.unmount();
});

test('pathname-scoped filters accept an ACK after a query change but close on a different page', async () => {
  const app = harness(true, { navigationScope: 'pathname' });
  app.set(true);
  const lease = app.leases[0];
  app.navigate({ key: 'type-filter', pathname: '/', search: '?type=signal' });
  assert.equal(lease.released, false);
  await app.ack(lease);
  app.flush();
  assert.equal(app.open, true);
  app.navigate({ key: 'channel', pathname: '/channels/ai-frontier' });
  assert.equal(app.open, false);
  assert.equal(app.cancellations, 1);
  assert.equal(lease.released, true);
  app.unmount();
});

test('pathname-scoped browser filters survive queries and close when leaving their page', () => {
  const app = harness(false, { navigationScope: 'pathname' });
  app.set(true);
  app.navigate({ key: 'topic-filter', pathname: '/', search: '?topic=ai' });
  assert.equal(app.open, true);
  assert.equal(app.cancellations, 0);
  assert.equal(app.leases.length, 0);
  app.navigate({ key: 'explore', pathname: '/explore' });
  assert.equal(app.open, false);
  assert.equal(app.cancellations, 1);
  app.unmount();
});

test('native Back and ACK timeout cancel the requested owner without opening it', async () => {
  for (const reason of ['dismiss', 'timeout'] as const) {
    const app = harness();
    app.set(true);
    app[reason]();
    app.flush();
    await app.ack();
    app.flush();
    assert.equal(app.open, false);
    assert.equal(app.cancellations, 1);
    assert.equal(app.leases[0].released, true);
    app.unmount();
  }
});

test('native Back on a committed open waits for the shell closing completion', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  app.dismiss();
  app.flush();
  assert.equal(app.open, false);
  assert.equal(app.cancellations, 1);
  assert.equal(app.leases[0].released, false);
  app.complete();
  assert.equal(app.leases[0].released, true);
  app.unmount();
});

test('ACK followed by close before any open commit releases without a shell completion', async () => {
  for (const close of ['controlled', 'dismiss'] as const) {
    const app = harness();
    app.set(true);
    await app.ack();
    if (close === 'controlled') app.set(false);
    else {
      app.dismiss();
      app.flush();
    }
    assert.equal(app.open, false);
    assert.equal(app.leases[0].released, true);
    app.unmount();
  }
});

test('Strict Mode remount gives a fresh lease and ignores old ACKs', async () => {
  const app = harness();
  app.set(true);
  const first = app.leases[0];
  app.strictReplay();
  assert.equal(first.released, true);
  assert.equal(app.leases.length, 2);
  await app.ack(first);
  app.flush();
  assert.equal(app.open, false);
  await app.ack();
  app.flush();
  assert.equal(app.open, true);
  app.unmount();
  assert.equal(app.leases[1].released, true);
});

test('rotation during closing releases when the old shell unmounts without a completion', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  app.set(false);
  assert.equal(app.leases[0].released, false);
  app.shell(false);
  assert.equal(app.leases[0].released, true);
  assert.equal(app.open, false);
  app.unmount();
});

test('rotation while open preserves the same lease and ignores an old shell completion', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  app.shell(false);
  app.complete();
  assert.equal(app.open, true);
  assert.equal(app.leases.length, 1);
  assert.equal(app.leases[0].released, false);
  app.set(false);
  app.complete();
  assert.equal(app.leases[0].released, true);
  app.unmount();
});

test('unmount releases immediately and ignores a later ACK without notifying its store', async () => {
  const app = harness();
  app.set(true);
  app.unmount();
  const notifications = app.notifications;
  await app.ack();
  assert.equal(app.leases[0].released, true);
  assert.equal(app.open, false);
  assert.equal(app.notifications, notifications);
});

test('Strict Mode replay of an open gate replaces ready state with a fresh waiting lease', async () => {
  const app = harness();
  app.set(true);
  await app.ack();
  app.flush();
  assert.equal(app.open, true);
  app.strictReplay();
  assert.equal(app.open, false);
  assert.equal(app.leases.length, 2);
  assert.equal(app.leases[0].released, true);
  await app.ack();
  app.flush();
  assert.equal(app.open, true);
  app.unmount();
});
