import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import ts from 'typescript';

test('feed and market toolbars preserve hook order while resizing and disable desktop floating inside the native shell', () => {
  for (const [path, name] of [
    ['../../components/domain/post/post-feed-toolbar.tsx', 'PostFeedToolbar'],
    ['../../routes/pages/home/components/home-feed-toolbar.tsx', 'HomeFeedToolbar'],
    ['../../routes/pages/markets/components/market-toolbar.tsx', 'MarketToolbar'],
  ]) {
    let desktop = false;
    let available = false;
    const hookOrder: string[] = [];
    const floating: boolean[] = [];
    const jsx = (type: unknown, props: unknown) => ({ type, props });
    const mocks: Record<string, unknown> = {
      'react/jsx-runtime': { jsx, jsxs: jsx },
      'tailwind-variants': {
        cn: (...classes: unknown[]) => classes.filter(Boolean).join(' '),
      },
      '~/components/domain/native-shell-provider': {
        useNativeShell: () => {
          hookOrder.push('native');
          return { available };
        },
      },
      '~/hooks/use-media-query': {
        useDesktopQuery: () => {
          hookOrder.push('media');
          return desktop;
        },
      },
      '~/hooks/use-scroll-reveal-toolbar': {
        useScrollRevealToolbar: (options: { enabled: boolean }) => {
          hookOrder.push('reveal');
          floating.push(options.enabled);
          return { mode: options.enabled ? 'visible' : 'inline' };
        },
      },
      '~/lib/i18n': {
        useUiTranslation: () => {
          hookOrder.push('locale');
          return (key: string) => key;
        },
      },
    };
    const module = { exports: {} as Record<string, (props: unknown) => unknown> };
    const source = ts.transpileModule(
      readFileSync(new URL(path!, import.meta.url), 'utf8'),
      {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText;
    new Function('require', 'module', 'exports', source)(
      (id: string) => mocks[id] ?? {},
      module,
      module.exports,
    );
    let previousOrder: string[] | undefined;
    for (const state of [
      { desktop: false, available: false, floating: false },
      { desktop: true, available: false, floating: true },
      { desktop: true, available: true, floating: false },
      { desktop: false, available: true, floating: false },
      { desktop: true, available: true, floating: false },
    ]) {
      desktop = state.desktop;
      available = state.available;
      hookOrder.length = 0;
      module.exports[name!]!({ layout: 'list', label: 'feed', onLayoutChange() {} });
      assert.equal(floating.at(-1), state.floating, name);
      if (previousOrder) assert.deepEqual(hookOrder, previousOrder, name);
      previousOrder = [...hookOrder];
      assert.ok(hookOrder.includes('native'), name);
    }
  }
});
