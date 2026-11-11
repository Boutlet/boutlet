import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import { readPaywallAnchor } from '~/lib/posts/paywall-anchor';

function harness(hash = '#paywall-target') {
  let setup: () => void | (() => void) = () => undefined;
  let notify: () => void = () => undefined;
  let disconnected = false;
  let frame: (() => void) | undefined;
  let focuses = 0;
  let scrolls = 0;
  const target = {
    id: 'paywall-target',
    isConnected: true,
    focus: () => {
      focuses++;
    },
    scrollIntoView: () => {
      scrolls++;
    },
  };
  const elements: (typeof target)[] = [];
  const container = { querySelectorAll: () => elements };
  const exports = {} as typeof import('./use-post-paywall-anchor');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-post-paywall-anchor.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require(name: string) {
      if (name === 'react')
        return {
          useEffect: (fn: typeof setup) => {
            setup = fn;
          },
        };
      if (name === 'react-router')
        return { useLocation: () => ({ hash, key: 'one', pathname: '/posts/main' }) };
      if (name === '~/lib/posts/paywall-anchor') return { readPaywallAnchor };
      throw new Error(name);
    },
    MutationObserver: class {
      constructor(fn: typeof notify) {
        notify = fn;
      }
      observe() {}
      disconnect() {
        disconnected = true;
      }
    },
    requestAnimationFrame(fn: () => void) {
      frame = fn;
      return 1;
    },
    cancelAnimationFrame() {
      frame = undefined;
    },
  });
  exports.usePostPaywallAnchor({ current: container } as never, 'main');
  const cleanup = (setup as () => void | (() => void))();
  return {
    add() {
      elements.push(target);
      notify();
    },
    mutate() {
      notify();
    },
    flush() {
      frame?.();
      frame = undefined;
    },
    cleanup: () => {
      if (typeof cleanup === 'function') cleanup();
    },
    counts: () => ({ focuses, scrolls, disconnected }),
  };
}

test('late detail targets receive focus and one scroll, later payment updates cannot pull the reader back', () => {
  const page = harness();
  assert.equal(page.counts().scrolls, 0);
  page.add();
  page.flush();
  assert.deepEqual(page.counts(), { focuses: 1, scrolls: 1, disconnected: true });
  page.mutate();
  page.flush();
  assert.equal(page.counts().scrolls, 1);
  page.cleanup();
});

test('unrelated fragments and unmounts do not scroll', () => {
  const unrelated = harness('#comment');
  unrelated.add();
  unrelated.flush();
  assert.equal(unrelated.counts().scrolls, 0);
  const unmounted = harness();
  unmounted.add();
  unmounted.cleanup();
  unmounted.flush();
  assert.equal(unmounted.counts().scrolls, 0);
});
