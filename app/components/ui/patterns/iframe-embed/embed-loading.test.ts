import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  claimListScrollRestoration,
  releaseListScrollRestoration,
} from '~/lib/lists/list-restoration-state';

import {
  embedLoadDistance,
  getEmbedScrollRoot,
  observeEmbedLoad,
  observeEmbedProximity,
} from './embed-loading';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
async function flush() {
  for (let index = 0; index < 8; index++) await Promise.resolve();
}

function fixture({ mobile = false, saveData = false, observer = true } = {}) {
  const root = {
    id: 'root',
    clientHeight: 600,
    parentElement: null,
  } as unknown as HTMLElement;
  const listeners = new Map<string, Set<() => void>>();
  const resizes: (() => void)[] = [];
  const records: {
    callback: IntersectionObserverCallback;
    options: IntersectionObserverInit;
    targets: Set<Element>;
    disconnected: boolean;
  }[] = [];
  const document = {
    visibilityState: 'visible',
    addEventListener(name: string, callback: () => void) {
      const callbacks = listeners.get(name) ?? new Set();
      callbacks.add(callback);
      listeners.set(name, callbacks);
    },
    removeEventListener(name: string, callback: () => void) {
      listeners.get(name)?.delete(callback);
    },
  };
  const browser = {
    innerHeight: 900,
    innerWidth: mobile ? 390 : 1200,
    navigator: { connection: { saveData } },
    document,
    getComputedStyle: (target: { overflowY?: string }) => ({
      overflowY: target.overflowY ?? 'visible',
    }),
    addEventListener() {},
    removeEventListener() {},
    ResizeObserver: class {
      constructor(callback: () => void) {
        resizes.push(callback);
      }
      observe() {}
      disconnect() {}
    },
    IntersectionObserver: observer
      ? class {
          record: (typeof records)[number];
          constructor(
            callback: IntersectionObserverCallback,
            options: IntersectionObserverInit,
          ) {
            this.record = { callback, options, targets: new Set(), disconnected: false };
            records.push(this.record);
          }
          observe(target: Element) {
            this.record.targets.add(target);
          }
          unobserve(target: Element) {
            this.record.targets.delete(target);
          }
          disconnect() {
            this.record.disconnected = true;
          }
        }
      : undefined,
  } as unknown as Window;
  const target = (parent = root) => ({ parentElement: parent }) as unknown as HTMLElement;
  const emit = (element: HTMLElement, margin: number, intersects = true, top = 700) => {
    for (const record of records.filter(
      (value) =>
        !value.disconnected &&
        value.targets.has(element) &&
        value.options.rootMargin === `${margin}px 0px`,
    )) {
      record.callback(
        [
          {
            target: element,
            isIntersecting: intersects,
            rootBounds: { top: -margin, bottom: root.clientHeight + margin },
            boundingClientRect: { top, bottom: top + 100 },
          },
        ] as unknown as IntersectionObserverEntry[],
        {} as IntersectionObserver,
      );
    }
  };
  return {
    root,
    browser,
    document,
    records,
    target,
    emit,
    visibility(value: string) {
      document.visibilityState = value;
      for (const callback of listeners.get('visibilitychange') ?? []) callback();
    },
    resize(height: number) {
      Object.assign(root, { clientHeight: height });
      for (const callback of resizes) callback();
    },
  };
}

test('distances use the actual scrollport height for the two loading stages', () => {
  assert.equal(embedLoadDistance(600, 'social', true), 1800);
  assert.equal(embedLoadDistance(600, 'social'), 1200);
  assert.equal(embedLoadDistance(600, 'iframe', true), 1800);
  assert.equal(embedLoadDistance(600, 'iframe'), 1200);
  assert.equal(embedLoadDistance(0, 'social'), 1600);
});

test('nested scroll roots take precedence over #root; window remains the standalone fallback', () => {
  const f = fixture();
  const pane = {
    parentElement: f.root,
    clientHeight: 250,
    overflowY: 'auto',
  } as unknown as HTMLElement;
  assert.equal(getEmbedScrollRoot(f.target(pane), f.browser), pane);
  assert.equal(getEmbedScrollRoot(f.target(), f.browser), f.root);
  assert.equal(
    getEmbedScrollRoot({ parentElement: null } as HTMLElement, f.browser),
    null,
  );
});

test('proximity observers are shared across widgets and retention listeners and rebuilt on root resize', () => {
  const f = fixture();
  const targets = [f.target(), f.target(), f.target()];
  const states: boolean[] = [];
  const stops = targets.flatMap((target) => [
    observeEmbedProximity(target, (state) => states.push(state.near), f.browser),
    observeEmbedProximity(target, () => undefined, f.browser),
  ]);
  assert.equal(f.records.length, 3);
  assert.ok(f.records.every((record) => record.options.root === f.root));
  f.emit(targets[0], 1200);
  assert.equal(states.at(-1), true);
  f.resize(400);
  assert.equal(f.records.length, 6);
  assert.deepEqual(
    f.records.slice(3).map((record) => record.options.rootMargin),
    ['1200px 0px', '800px 0px', '0px 0px'],
  );
  stops.forEach((stop) => stop());
  assert.ok(f.records.every((record) => record.disconnected));
  f.records[0].callback(
    [
      { target: targets[0], isIntersecting: true },
    ] as unknown as IntersectionObserverEntry[],
    {} as IntersectionObserver,
  );
});

for (const kind of ['social', 'iframe'] as const) {
  test(`${kind} warming starts at three screens without reserving a render slot; actual creation waits for two screens`, async () => {
    const f = fixture();
    const source = f.target();
    const sdk = deferred();
    let warm = 0,
      starts = 0,
      ordinary = 0;
    const stop = observeEmbedLoad(
      source,
      () => {
        starts++;
      },
      f.browser,
      {
        kind,
        warmup: () => {
          warm++;
          return sdk.promise;
        },
      },
    );
    f.emit(source, 1800);
    assert.equal(warm, 1);
    assert.equal(starts, 0);
    f.emit(source, 1200);
    const others = Array.from({ length: 3 }, () => {
      const element = f.target();
      const cleanup = observeEmbedLoad(
        element,
        () => {
          ordinary++;
        },
        f.browser,
        { kind: 'iframe' },
      );
      f.emit(element, 1200);
      return cleanup;
    });
    await flush();
    assert.equal(ordinary, 3);
    assert.equal(starts, 0);
    sdk.resolve();
    await flush();
    assert.equal(starts, 1);
    f.emit(source, 1200);
    await flush();
    assert.equal(starts, 1);
    stop();
    others.forEach((cleanup) => cleanup());
  });
}

test('leaving the near range before SDK readiness discards admission and can resume later', async () => {
  const f = fixture();
  const source = f.target();
  const sdk = deferred();
  let starts = 0,
    warms = 0;
  const stop = observeEmbedLoad(
    source,
    () => {
      starts++;
    },
    f.browser,
    {
      warmup: () => {
        warms++;
        return sdk.promise;
      },
    },
  );
  f.emit(source, 1200);
  f.emit(source, 1200, false);
  sdk.resolve();
  await flush();
  assert.equal(starts, 0);
  f.emit(source, 1200);
  await flush();
  assert.equal(starts, 1);
  assert.equal(warms, 1);
  stop();
});

for (const [mobile, saveData, limit] of [
  [false, false, 3],
  [true, false, 2],
  [false, true, 1],
] as const) {
  test(`render admission is bounded to ${limit} with mobile=${mobile}, Save-Data=${saveData}`, async () => {
    const f = fixture({ mobile, saveData });
    const tasks = Array.from({ length: 6 }, deferred);
    const starts: number[] = [];
    const targets = tasks.map(() => f.target());
    const stops = targets.map((target, index) => {
      const stop = observeEmbedLoad(
        target,
        () => {
          starts.push(index);
          return tasks[index].promise;
        },
        f.browser,
      );
      f.emit(target, 1200, true, 700 + index * 10);
      return stop;
    });
    await flush();
    assert.equal(starts.length, limit);
    // A visible widget takes the next slot before earlier queued, farther items.
    f.emit(targets[5], 0, true, 100);
    tasks[0].resolve();
    await flush();
    assert.equal(starts[limit], 5);
    stops.forEach((stop) => stop());
    tasks.forEach((task) => task.resolve());
    await flush();
  });
}

test('offscreen queued work is discarded; running work does not restart when it leaves', async () => {
  const f = fixture();
  const tasks = Array.from({ length: 4 }, deferred);
  const starts: number[] = [];
  const targets = tasks.map(() => f.target());
  const stops = targets.map((target, index) => {
    const stop = observeEmbedLoad(
      target,
      () => {
        starts.push(index);
        return tasks[index].promise;
      },
      f.browser,
    );
    f.emit(target, 1200);
    return stop;
  });
  await flush();
  assert.deepEqual(starts, [0, 1, 2]);
  f.emit(targets[3], 1200, false);
  f.emit(targets[0], 1200, false);
  tasks[0].resolve();
  await flush();
  assert.deepEqual(starts, [0, 1, 2]);
  f.emit(targets[0], 1200);
  f.emit(targets[3], 1200);
  await flush();
  assert.deepEqual(starts, [0, 1, 2, 3]);
  stops.forEach((stop) => stop());
  tasks.forEach((task) => task.resolve());
  await flush();
});

test('document hiding and history restoration pause speculative work, but visible widgets can load during restore', async () => {
  const f = fixture();
  const source = f.target();
  const owner = {};
  let starts = 0,
    warms = 0;
  claimListScrollRestoration(f.root, owner, true);
  const stop = observeEmbedLoad(
    source,
    () => {
      starts++;
    },
    f.browser,
    {
      warmup: () => {
        warms++;
      },
    },
  );
  f.emit(source, 1800);
  f.emit(source, 1200);
  await flush();
  assert.equal(warms, 0);
  f.visibility('hidden');
  f.emit(source, 0, true, 100);
  await flush();
  assert.equal(starts, 0);
  f.visibility('visible');
  await flush();
  assert.equal(starts, 1);
  stop();
  releaseListScrollRestoration(f.root, owner);
  const second = f.target();
  let resumed = 0;
  claimListScrollRestoration(f.root, owner, true);
  const end = observeEmbedLoad(
    second,
    () => {
      resumed++;
    },
    f.browser,
  );
  f.emit(second, 1200);
  await flush();
  assert.equal(resumed, 0);
  releaseListScrollRestoration(f.root, owner);
  await flush();
  assert.equal(resumed, 1);
  end();
});

test('unmounts reject late SDK work and abort in-flight generations without reporting a visible failure', async () => {
  const f = fixture();
  const source = f.target();
  const sdk = deferred();
  let starts = 0,
    failures = 0;
  const stop = observeEmbedLoad(
    source,
    () => {
      starts++;
    },
    f.browser,
    {
      warmup: () => sdk.promise,
      onError: () => {
        failures++;
      },
    },
  );
  f.emit(source, 1200);
  stop();
  sdk.resolve();
  await flush();
  assert.equal(starts, 0);
  const running = f.target();
  const task = deferred();
  let signal: AbortSignal | undefined;
  const cancel = observeEmbedLoad(
    running,
    (value) => {
      signal = value;
      return task.promise;
    },
    f.browser,
    {
      onError: () => {
        failures++;
      },
    },
  );
  f.emit(running, 1200);
  await flush();
  cancel();
  assert.equal(signal?.aborted, true);
  task.reject(new Error('late'));
  await flush();
  assert.equal(failures, 0);
});

test('warmup and render failures settle once, without automatically retrying unavailable widgets', async () => {
  for (const failWarmup of [true, false]) {
    const f = fixture();
    const source = f.target();
    let failures = 0,
      starts = 0;
    const stop = observeEmbedLoad(
      source,
      () => {
        starts++;
        throw new Error('render');
      },
      f.browser,
      {
        ...(failWarmup && { warmup: () => Promise.reject(new Error('sdk')) }),
        onError: () => {
          failures++;
        },
      },
    );
    f.emit(source, 1800);
    await flush();
    assert.equal(failures, 0);
    f.emit(source, 1200);
    await flush();
    assert.equal(failures, 1);
    f.emit(source, 1200);
    await flush();
    assert.equal(failures, 1);
    assert.equal(starts, failWarmup ? 0 : 1);
    stop();
  }
});

test('missing observer support and explicit eager policy still pass through render admission', async () => {
  for (const observer of [true, false]) {
    const f = fixture({ observer });
    let starts = 0;
    const stop = observeEmbedLoad(
      f.target(),
      () => {
        starts++;
      },
      f.browser,
      { lazy: false },
    );
    await flush();
    assert.equal(starts, 1);
    stop();
  }
});

test('a provider that never settles cannot keep the entire render queue blocked', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture({ saveData: true });
  const hanging = deferred();
  const first = f.target();
  const second = f.target();
  let signal: AbortSignal | undefined;
  let failures = 0;
  let nextStarts = 0;
  const stopFirst = observeEmbedLoad(
    first,
    (value) => {
      signal = value;
      return hanging.promise;
    },
    f.browser,
    { onError: () => failures++ },
  );
  const stopSecond = observeEmbedLoad(
    second,
    () => {
      nextStarts++;
    },
    f.browser,
  );
  f.emit(first, 1200);
  f.emit(second, 1200);
  await flush();
  assert.equal(nextStarts, 0);
  context.mock.timers.tick(25_000);
  await flush();
  assert.equal(signal?.aborted, true);
  assert.equal(failures, 1);
  assert.equal(nextStarts, 1);
  hanging.resolve();
  await flush();
  assert.equal(failures, 1);
  stopFirst();
  stopSecond();
});
