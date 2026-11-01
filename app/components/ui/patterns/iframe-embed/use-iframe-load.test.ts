import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

type Hook = typeof import('./use-iframe-load').useIframeLoad;
type State = ReturnType<Hook>;
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function fixture({
  lazy = true,
  timeoutMs = 1000,
  src = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXc',
} = {}) {
  const ownerDocument = {} as Document;
  const targetRef = { current: { ownerDocument } as HTMLElement };
  const preconnections: { src: string; document: Document }[] = [];
  const states: unknown[] = [];
  const refs: { current: unknown }[] = [];
  const observations: {
    start: (signal: AbortSignal) => Promise<void> | void;
    controller: AbortController;
    options: { lazy: boolean; kind: string; warmup: () => void };
    stops: number;
  }[] = [];
  let cursor = 0,
    refCursor = 0,
    writes = 0;
  let effect:
    | { setup: () => void | (() => void); deps: unknown[]; cleanup?: () => void }
    | undefined;
  let pending = false;
  const exports = {} as { useIframeLoad: Hook };
  const source = ts.transpileModule(
    readFileSync(new URL('./use-iframe-load.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    window: {},
    setTimeout,
    clearTimeout,
    require: (name: string) => {
      if (name === 'react')
        return {
          useState: (initial: unknown) => {
            const index = cursor++;
            if (!(index in states)) states[index] = initial;
            return [
              states[index],
              (next: unknown) => {
                writes++;
                states[index] = typeof next === 'function' ? next(states[index]) : next;
              },
            ];
          },
          useRef: (initial: unknown) => {
            const index = refCursor++;
            if (!(index in refs)) refs[index] = { current: initial };
            return refs[index];
          },
          useEffect: (setup: () => void | (() => void), deps: unknown[]) => {
            if (!effect || deps.some((value, index) => value !== effect!.deps[index])) {
              effect = { setup, deps, cleanup: effect?.cleanup };
              pending = true;
            }
          },
        };
      if (name === './embed-loading')
        return {
          observeEmbedLoad: (
            _target: HTMLElement,
            start: (signal: AbortSignal) => Promise<void> | void,
            _browser: Window,
            options: { lazy: boolean; kind: string; warmup: () => void },
          ) => {
            const observation = {
              start,
              options,
              controller: new AbortController(),
              stops: 0,
            };
            observations.push(observation);
            return () => {
              observation.stops++;
              observation.controller.abort();
            };
          },
        };
      if (name === './iframe-preconnect')
        return {
          preconnectIframeSource: (src: string, document: Document) =>
            preconnections.push({ src, document }),
        };
      throw new Error(`Unexpected hook dependency ${name}`);
    },
  });
  let state: State;
  const render = (commit = true) => {
    cursor = 0;
    refCursor = 0;
    state = exports.useIframeLoad(targetRef, { lazy, timeoutMs, src });
    if (commit && pending) {
      pending = false;
      effect?.cleanup?.();
      effect!.cleanup = effect!.setup() || undefined;
    }
    return state;
  };
  return {
    render,
    observations,
    preconnections,
    ownerDocument,
    admit: () => {
      const current = observations.at(-1)!;
      const task = Promise.resolve(current.start(current.controller.signal));
      void task.catch(() => undefined);
      return task;
    },
    writes: () => writes,
    dispose: () => effect?.cleanup?.(),
  };
}

test('SSR and eager editor SSR remain placeholders; hydration requests iframe admission without pinning', () => {
  for (const lazy of [true, false]) {
    const h = fixture({ lazy });
    assert.equal(h.render(false).started, false);
    assert.equal(h.observations.length, 0);
    h.render();
    assert.equal(h.observations.length, 1);
    assert.equal(h.observations[0].options.kind, 'iframe');
    assert.equal(h.observations[0].options.lazy, lazy);
    h.dispose();
  }
});

test('the scheduler warm phase prepares the iframe origin without creating a viewer or reserving a slot', () => {
  const src = 'https://docs.google.com/document/d/document-id/preview';
  const h = fixture({ src });
  assert.equal(h.render(false).started, false);
  assert.equal(h.preconnections.length, 0, 'SSR cannot create connection hints');
  h.render();
  assert.equal(
    h.preconnections.length,
    0,
    'observation alone does not warm a distant viewer',
  );
  h.observations[0].options.warmup();
  assert.deepEqual(h.preconnections, [{ src, document: h.ownerDocument }]);
  assert.equal(h.render().started, false, 'warmup cannot attach the iframe src');
  assert.equal(h.observations.length, 1);
  h.dispose();
});

test('the queue promise stays pending until the real iframe load and state renders do not release its slot', async () => {
  const h = fixture();
  h.render();
  const task = h.admit();
  let settled = false;
  void task.then(() => {
    settled = true;
  });
  const loading = h.render();
  assert.equal(loading.started, true);
  assert.equal(loading.loaded, false);
  await flush();
  assert.equal(settled, false);
  assert.equal(h.observations.length, 1);
  assert.equal(h.observations[0].stops, 0);
  loading.onLoad();
  await task;
  const loaded = h.render();
  assert.equal(loaded.loaded, true);
  assert.equal(loaded.failed, false);
  h.dispose();
});

test('iframe errors release the slot and only explicit retry creates an eager new generation', async () => {
  const h = fixture();
  h.render();
  const first = h.admit();
  const oldFrame = h.render();
  oldFrame.onError();
  await assert.rejects(first, /could not be loaded/);
  const failed = h.render();
  assert.equal(failed.failed, true);
  assert.equal(failed.started, false);
  await flush();
  assert.equal(h.observations.length, 1);
  failed.retry();
  h.render();
  assert.equal(h.observations.length, 2);
  assert.equal(h.observations[1].options.lazy, false);
  const second = h.admit();
  const nextFrame = h.render();
  assert.notEqual(nextFrame.generation, oldFrame.generation);
  let settled = false;
  void second.then(() => {
    settled = true;
  });
  oldFrame.onLoad();
  oldFrame.onError();
  await flush();
  assert.equal(settled, false);
  nextFrame.onLoad();
  await second;
  assert.equal(h.render().loaded, true);
  h.dispose();
});

test('a finite load timeout shows failure and a late load cannot undo it', async () => {
  const h = fixture({ timeoutMs: 5 });
  h.render();
  const task = h.admit();
  const frame = h.render();
  await assert.rejects(task, /load timed out/);
  assert.equal(h.render().failed, true);
  frame.onLoad();
  assert.equal(h.render().failed, true);
  h.dispose();
});

test('unmount settles active work and late events or timeouts cannot update disposed state', async () => {
  const h = fixture({ timeoutMs: 5 });
  h.render();
  const task = h.admit();
  const frame = h.render();
  h.dispose();
  await task;
  const writes = h.writes();
  frame.onLoad();
  frame.onError();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(h.writes(), writes);
  assert.equal(h.observations[0].stops, 1);
});

test('disposing queued work never starts an iframe and guards late scheduler admission', async () => {
  const h = fixture();
  h.render();
  h.dispose();
  await h.admit();
  assert.equal(h.writes(), 0);
});
