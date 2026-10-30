import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import { createUserActivityReporter } from '~/lib/users/user-activity';

type Effect = {
  setup: () => void | (() => void);
  deps: unknown[];
  layout: boolean;
  cleanup?: () => void;
};
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function harness() {
  let time = 1_000_000;
  const browser = new EventTarget();
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  let location = { pathname: '/', search: '', hash: '', key: 'first' };
  const calls: { viewerId: string; signal: AbortSignal }[] = [];
  const states: unknown[] = [];
  const effects: Effect[] = [];
  let stateIndex = 0;
  let effectIndex = 0;
  let pending: number[] = [];
  const register = (layout: boolean, setup: Effect['setup'], deps: unknown[]) => {
    const index = effectIndex++;
    const previous = effects[index];
    if (
      !previous ||
      previous.deps.length !== deps.length ||
      deps.some((value, i) => !Object.is(value, previous.deps[i]))
    ) {
      effects[index] = { setup, deps, layout, cleanup: previous?.cleanup };
      pending.push(index);
    }
  };
  const exports = {} as typeof import('./use-user-activity');
  const code = ts.transpileModule(
    readFileSync(new URL('./use-user-activity.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    },
  ).outputText;
  runInNewContext(code, {
    exports,
    document,
    window: browser,
    require: (name: string) => {
      if (name === 'react')
        return {
          useState: (initialize: () => unknown) => {
            const index = stateIndex++;
            if (!(index in states)) states[index] = initialize();
            return [states[index]];
          },
          useEffect: (setup: Effect['setup'], deps: unknown[]) =>
            register(false, setup, deps),
          useLayoutEffect: (setup: Effect['setup'], deps: unknown[]) =>
            register(true, setup, deps),
        };
      if (name === 'react-router') return { useLocation: () => location };
      if (name === '~/lib/users/user-activity')
        return {
          createUserActivityReporter: () =>
            createUserActivityReporter({
              now: () => time,
              isVisible: () => document.visibilityState === 'visible',
              send: async (viewerId, signal) => {
                calls.push({ viewerId, signal });
                return true;
              },
            }),
        };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const commit = (layout: boolean) => {
    const selected = pending.filter((index) => effects[index].layout === layout);
    pending = pending.filter((index) => effects[index].layout !== layout);
    for (const index of selected) {
      const effect = effects[index];
      effect.cleanup?.();
      effect.cleanup = effect.setup() || undefined;
    }
  };
  const render = (viewerId: string | null, next = location, commitNow = true) => {
    location = next;
    stateIndex = 0;
    effectIndex = 0;
    exports.useUserActivity(viewerId);
    if (commitNow) {
      commit(true);
      commit(false);
    }
  };
  return {
    calls,
    render,
    location: () => location,
    layout: () => commit(true),
    passive: () => commit(false),
    advance: (delta: number) => {
      time += delta;
    },
    visibility: (state: string) => {
      document.visibilityState = state;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    focus: () => browser.dispatchEvent(new Event('focus')),
    pageshow: () => browser.dispatchEvent(new Event('pageshow')),
    unmount: () => {
      for (const effect of effects) effect.cleanup?.();
    },
  };
}

test('root observation has no request during SSR, then records only an authenticated visible hydration', async () => {
  const h = harness();
  h.render('A', undefined, false);
  await flush();
  assert.equal(h.calls.length, 0);
  h.layout();
  h.passive();
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].viewerId, 'A');
  h.unmount();
  const anonymous = harness();
  anonymous.render(null);
  anonymous.focus();
  anonymous.pageshow();
  await flush();
  assert.equal(anonymous.calls.length, 0);
  anonymous.unmount();
});

test('cache-only committed path and query changes count, while hash, polling renders and pending navigation do not', async () => {
  const h = harness();
  h.render('A');
  await flush();
  h.advance(60_000);
  // A pending loader changes no committed location.
  h.render('A');
  await flush();
  assert.equal(h.calls.length, 1);
  h.render('A', { pathname: '/explore', search: '', hash: '', key: 'cached' });
  await flush();
  assert.equal(h.calls.length, 2);
  h.advance(60_000);
  h.render('A', { ...h.location(), search: '?type=BOUT', key: 'filter' });
  await flush();
  assert.equal(h.calls.length, 3);
  h.advance(60_000);
  h.render('A', { ...h.location(), hash: '#comments', key: 'anchor' });
  await flush();
  h.render('A');
  await flush();
  assert.equal(h.calls.length, 3);
  // Advancing time alone never schedules a heartbeat or retry request.
  h.advance(600_000);
  await flush();
  assert.equal(h.calls.length, 3);
  h.unmount();
});

test('hidden navigation waits for foreground return and duplicate visibility/focus/pageshow signals coalesce', async () => {
  const h = harness();
  h.visibility('hidden');
  h.render('A');
  await flush();
  h.render('A', { pathname: '/channels', search: '', hash: '', key: 'hidden' });
  h.focus();
  h.pageshow();
  await flush();
  assert.equal(h.calls.length, 0);
  h.visibility('visible');
  h.focus();
  h.pageshow();
  await flush();
  assert.equal(h.calls.length, 1);
  h.advance(60_000);
  h.pageshow();
  h.focus();
  await flush();
  assert.equal(h.calls.length, 2);
  h.unmount();
});

test('account layout commit disables stale listeners before passive effects and unmount removes every observer', async () => {
  const h = harness();
  h.render('A');
  await flush();
  h.render('B', undefined, false);
  h.layout();
  h.focus();
  h.passive();
  await flush();
  assert.deepEqual(
    h.calls.map((call) => call.viewerId),
    ['A', 'B'],
  );
  h.render(null, undefined, false);
  h.layout();
  h.focus();
  h.pageshow();
  h.passive();
  await flush();
  assert.equal(h.calls.length, 2);
  h.render('B');
  await flush();
  assert.equal(h.calls.length, 3);
  h.unmount();
  h.advance(60_000);
  h.focus();
  h.pageshow();
  h.visibility('visible');
  await flush();
  assert.equal(h.calls.length, 3);
});
