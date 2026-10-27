import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import {
  getPaywallSaleState,
  type PaywallSaleFields,
} from '~/lib/posts/paywall-sale-status';

class Surface {
  listeners = new Map<string, Set<() => void>>();
  addEventListener(name: string, listener: () => void) {
    const listeners = this.listeners.get(name) ?? new Set();
    listeners.add(listener);
    this.listeners.set(name, listeners);
  }
  removeEventListener(name: string, listener: () => void) {
    this.listeners.get(name)?.delete(listener);
  }
  emit(name: string) {
    for (const listener of [...(this.listeners.get(name) ?? [])]) listener();
  }
  count(name: string) {
    return this.listeners.get(name)?.size ?? 0;
  }
}

/** Execute the production hook, with React's state/effect dependency semantics
 * and a deterministic browser clock. No timer delay or hook body is copied here. */
function harness(sale: PaywallSaleFields, initialNow: number) {
  let now = initialNow;
  let clockState: number | undefined;
  let dirty = false;
  let effect: { deps: unknown[]; cleanup?: () => void } | undefined;
  let pending: (() => void | (() => void)) | undefined;
  let sequence = 0;
  const timers = new Map<number, { due: number; delay: number; callback: () => void }>();
  const window = new Surface();
  const document = Object.assign(new Surface(), { visibilityState: 'visible' });
  const exports = {} as typeof import('./use-paywall-sale-state');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-paywall-sale-state.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require: (id: string) => {
      if (id === '~/lib/posts/paywall-sale-status') return { getPaywallSaleState };
      if (id === 'react')
        return {
          useState: (initial: () => number) => {
            clockState ??= initial();
            return [
              clockState,
              (next: number) => {
                if (!Object.is(clockState, next)) {
                  clockState = next;
                  dirty = true;
                }
              },
            ];
          },
          useEffect: (setup: () => void | (() => void), deps: unknown[]) => {
            if (
              !effect ||
              deps.some((value, index) => !Object.is(value, effect!.deps[index]))
            ) {
              effect?.cleanup?.();
              effect = { deps };
              pending = setup;
            }
          },
        };
      throw new Error(`Unexpected import ${id}`);
    },
    Date: { now: () => now },
    window,
    document,
    setTimeout: (callback: () => void, delay: number) => {
      const id = ++sequence;
      timers.set(id, { due: now + delay, delay, callback });
      return id;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });
  let state: ReturnType<typeof getPaywallSaleState>;
  const render = () => {
    dirty = false;
    state = exports.usePaywallSaleState(sale);
    const setup = pending;
    pending = undefined;
    if (setup) effect!.cleanup = setup() || undefined;
  };
  render();
  return {
    timers,
    window,
    document,
    state: () => state,
    jump: (time: number) => {
      now = time;
    },
    flush: () => {
      if (dirty) render();
    },
    advanceTo: (time: number) => {
      while (true) {
        const next = [...timers.entries()]
          .filter(([, timer]) => timer.due <= time)
          .sort((a, b) => a[1].due - b[1].due)[0];
        if (!next) break;
        now = next[1].due;
        timers.delete(next[0]);
        next[1].callback();
        if (dirty) render();
      }
      now = time;
    },
    unmount: () => effect?.cleanup?.(),
  };
}

test('a deadline beyond the browser timer limit re-arms its next chunk and closes without focus', () => {
  const now = Date.parse('2026-10-27T00:00:00Z');
  const end = now + 32 * 86_400_000;
  const h = harness({ saleEndsAt: new Date(end).toISOString() }, now);
  assert.equal(h.state().state, 'selling');
  assert.equal([...h.timers.values()][0].delay, 2_147_483_647);
  h.advanceTo(now + 2_147_483_647);
  assert.equal(h.state().state, 'selling');
  assert.equal(h.timers.size, 1, 'The remaining deadline must have another timer');
  assert.equal([...h.timers.values()][0].due, end + 1);
  h.advanceTo(end + 1);
  assert.equal(h.state().state, 'ended');
  assert.equal(h.timers.size, 0);
  assert.equal(h.window.count('focus'), 1);
  h.unmount();
});

test('visible-tab reconciliation opens free publication and cleans up timers and browser listeners', () => {
  const now = Date.parse('2026-10-27T00:00:00Z');
  const deadline = new Date(now + 10_000).toISOString();
  const h = harness(
    { saleEndsAt: deadline, freeUnlockEnabled: true, freeUnlockAt: deadline },
    now,
  );
  h.document.visibilityState = 'hidden';
  h.jump(now + 20_000);
  h.document.emit('visibilitychange');
  h.flush();
  assert.equal(h.state().state, 'selling');
  h.document.visibilityState = 'visible';
  h.document.emit('visibilitychange');
  h.flush();
  assert.equal(h.state().state, 'public');
  assert.equal(h.timers.size, 0);
  assert.equal(h.window.count('focus'), 1);
  assert.equal(h.document.count('visibilitychange'), 1);
  h.unmount();
  assert.equal(h.timers.size, 0);
  assert.equal(h.window.count('focus'), 0);
  assert.equal(h.document.count('visibilitychange'), 0);
});
