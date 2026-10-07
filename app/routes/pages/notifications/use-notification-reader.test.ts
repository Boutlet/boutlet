import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import type { NotificationReadObservation } from '~/lib/notifications/notifications.types';

type Effect = {
  setup: () => void | (() => void);
  cleanup?: () => void;
  deps: unknown[];
};

/** Run the real dwell/observer lifecycle with deterministic intersection and time. */
function readerHarness() {
  const refs: unknown[] = [];
  const effects: Effect[] = [];
  const timers = new Map<number, { at: number; callback: () => void }>();
  const batches: NotificationReadObservation[][] = [];
  const observers: FakeObserver[] = [];
  const doc = {
    hidden: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  let refIndex = 0;
  let effectIndex = 0;
  let timerId = 0;
  let now = 0;
  let changed: number[] = [];
  class FakeObserver {
    elements = new Set<HTMLElement>();
    constructor(private callback: (entries: unknown[]) => void) {
      observers.push(this);
    }
    observe(element: HTMLElement) {
      this.elements.add(element);
    }
    unobserve(element: HTMLElement) {
      this.elements.delete(element);
    }
    disconnect() {
      this.elements.clear();
    }
    intersect(element: HTMLElement, ratio = 1) {
      if (this.elements.has(element))
        this.callback([
          {
            target: element,
            isIntersecting: ratio > 0,
            intersectionRatio: ratio,
          },
        ]);
    }
  }
  const exports = {} as typeof import('./use-notification-reader');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-notification-reader.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    document: doc,
    IntersectionObserver: FakeObserver,
    setTimeout: (callback: () => void, delay: number) => {
      const id = ++timerId;
      timers.set(id, { callback, at: now + delay });
      return id;
    },
    clearTimeout: (id: number) => timers.delete(id),
    require: (id: string) => {
      if (id !== 'react') throw new Error(`Unexpected import: ${id}`);
      return {
        useRef: (initial: unknown) => {
          const index = refIndex++;
          if (!(index in refs)) refs[index] = { current: initial };
          return refs[index];
        },
        useCallback: (callback: unknown) => callback,
        useEffect: (setup: Effect['setup'], deps: unknown[]) => {
          const index = effectIndex++;
          const previous = effects[index];
          if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
            effects[index] = { setup, deps, cleanup: previous?.cleanup };
            changed.push(index);
          }
        },
      };
    },
  });
  const onRead = async (observations: NotificationReadObservation[]) => {
    // Clone across the VM boundary so assertions use the host's array prototype.
    batches.push(JSON.parse(JSON.stringify(observations)));
  };
  const render = (observations: NotificationReadObservation[]) => {
    refIndex = 0;
    effectIndex = 0;
    const observe = exports.useNotificationReader(observations, onRead, null);
    const pending = changed;
    changed = [];
    for (const index of pending) {
      effects[index].cleanup?.();
      effects[index].cleanup = effects[index].setup() || undefined;
    }
    return observe;
  };
  const advance = (duration: number) => {
    const until = now + duration;
    while (true) {
      const next = [...timers]
        .filter(([, timer]) => timer.at <= until)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].callback();
    }
    now = until;
  };
  return { render, advance, batches, observers, doc };
}

it('the same ID can be observed and read again after its bundle version grows', () => {
  const harness = readerHarness();
  const element = {} as HTMLLIElement;
  harness.render([{ id: 'group', version: 2 }])('group')(element);
  harness.observers.at(-1).intersect(element);
  harness.advance(660);
  assert.deepEqual(harness.batches, [[{ id: 'group', version: 2 }]]);
  harness.render([]);
  harness.render([{ id: 'group', version: 3 }]);
  harness.observers.at(-1).intersect(element);
  harness.advance(660);
  assert.deepEqual(harness.batches, [
    [{ id: 'group', version: 2 }],
    [{ id: 'group', version: 3 }],
  ]);
});

it('an updated version restarts the dwell timer instead of acknowledging an unseen new event', () => {
  const harness = readerHarness();
  const element = {} as HTMLLIElement;
  harness.render([{ id: 'group', version: 2 }])('group')(element);
  harness.observers.at(-1).intersect(element);
  harness.advance(500);
  harness.render([{ id: 'group', version: 3 }]);
  harness.observers.at(-1).intersect(element);
  harness.advance(160);
  assert.equal(harness.batches.length, 0);
  harness.advance(500);
  assert.deepEqual(harness.batches, [[{ id: 'group', version: 3 }]]);
});

it('items below the visible threshold or removed during the dwell are not read', () => {
  const harness = readerHarness();
  const element = {} as HTMLLIElement;
  const observe = harness.render([{ id: 'group', version: 2 }]);
  observe('group')(element);
  harness.observers.at(-1).intersect(element, 0.4);
  harness.advance(1000);
  assert.equal(harness.batches.length, 0);
  harness.observers.at(-1).intersect(element);
  harness.advance(500);
  observe('group')(null);
  harness.advance(1000);
  assert.equal(harness.batches.length, 0);
});
