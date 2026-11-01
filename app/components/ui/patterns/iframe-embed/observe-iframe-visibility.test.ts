import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

type ControllerCall = {
  target: HTMLElement;
  start: (signal: AbortSignal) => unknown;
  browser: Window;
  options: { lazy: boolean; kind: string };
};

function fixture() {
  const calls: ControllerCall[] = [];
  const state = { cleanups: 0 };
  const cleanup = () => {
    state.cleanups++;
  };
  const module = { exports: {} as typeof import('./observe-iframe-visibility') };
  const source = ts.transpileModule(
    readFileSync(new URL('./observe-iframe-visibility.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    },
  ).outputText;
  runInNewContext(source, {
    module,
    exports: module.exports,
    require: (id: string) => {
      assert.equal(id, './embed-loading');
      return {
        observeEmbedLoad: (
          target: HTMLElement,
          start: (signal: AbortSignal) => unknown,
          browser: Window,
          options: ControllerCall['options'],
        ) => {
          calls.push({ target, start, browser, options });
          return cleanup;
        },
      };
    },
  });
  return { observe: module.exports.observeIframeVisibility, calls, cleanup, state };
}

test('legacy iframe callers delegate the target and browser to the common iframe preload policy', () => {
  const f = fixture();
  const target = {} as HTMLElement;
  const browser = {} as Window;
  let starts = 0;
  const stop = f.observe(
    target,
    () => {
      starts++;
    },
    browser,
  );
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].target, target);
  assert.equal(f.calls[0].browser, browser);
  assert.equal(f.calls[0].options.kind, 'iframe');
  assert.equal(f.calls[0].options.lazy, true);
  assert.equal(starts, 0, 'the shared policy decides when the viewer starts');
  assert.equal(stop, f.cleanup);
  stop();
  assert.equal(f.state.cleanups, 1);
});

test('the existing fourth argument controls lazy loading without adding independent observers', () => {
  for (const lazy of [true, false]) {
    const f = fixture();
    const browser = {
      IntersectionObserver: class {
        constructor() {
          throw new Error('the compatibility wrapper must not observe separately');
        }
      },
    } as unknown as Window;
    f.observe({} as HTMLElement, () => undefined, browser, lazy);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].options.lazy, lazy);
    assert.equal(f.calls[0].options.kind, 'iframe');
  }
});

test('the controller signal does not change the legacy zero-argument callback contract', () => {
  const f = fixture();
  const argumentsReceived: unknown[][] = [];
  f.observe(
    {} as HTMLElement,
    (...args: unknown[]) => {
      argumentsReceived.push(args);
    },
    {} as Window,
  );
  f.calls[0].start(new AbortController().signal);
  assert.deepEqual(argumentsReceived, [[]]);
});

test('a promise returned by a legacy callback remains visible to the shared scheduler', async () => {
  const f = fixture();
  const result = Promise.resolve('viewer mounted');
  f.observe({} as HTMLElement, () => result, {} as Window);
  assert.equal(f.calls[0].start(new AbortController().signal), result);
  assert.equal(await result, 'viewer mounted');
});

test('viewer startup errors remain owned by the common controller error policy', () => {
  const f = fixture();
  const failure = new Error('viewer startup failed');
  f.observe(
    {} as HTMLElement,
    () => {
      throw failure;
    },
    {} as Window,
  );
  assert.throws(
    () => f.calls[0].start(new AbortController().signal),
    (error) => error === failure,
  );
});
