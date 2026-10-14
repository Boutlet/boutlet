import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { type ReactElement, type ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { cn } from 'tailwind-variants';
import ts from 'typescript';

import { createUiTranslator } from '~/lib/i18n/translate';

type ButtonProps = {
  to?: string;
  label?: string;
  fallbackTo?: string;
  fallbackLabel?: string;
  navigationPending?: boolean;
  onNavigationStart?: () => void;
};
type Click = ReturnType<typeof click>;

function Link({ to, children }: { to: string; children?: ReactNode }) {
  return <a href={to}>{children}</a>;
}

function click(overrides: Record<string, unknown> = {}) {
  return {
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    ...overrides,
  };
}

function fixture(canGoBack: boolean) {
  const destinations: (string | number)[] = [];
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./post-back-button.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  );
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: {
      useLayoutEffect: () => undefined,
      useRef: (current: unknown) => ({ current }),
      useState: () => [canGoBack, () => undefined],
    },
    'react-router': {
      Link,
      useLocation: () => ({ key: 'connection-entry' }),
      useNavigate: () => async (destination: string | number) => {
        destinations.push(destination);
      },
    },
    'lucide-react': { ArrowLeft: () => <svg /> },
    'tailwind-variants': { cn },
    '~/components/ui/primitives/button': { Button: 'button' },
    '~/lib/i18n': { useUiTranslation: () => createUiTranslator('ko') },
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const { PostBackButton } = module.exports as {
    PostBackButton: (props: ButtonProps) => ReactElement<{
      children: ReactNode;
      render?: ReactElement<{ to: string }>;
      nativeButton: boolean;
      onClick: (event: Click) => Promise<void>;
      'aria-disabled'?: boolean;
    }>;
  };
  return { destinations, render: PostBackButton };
}

test('an explicit source link uses the requested destination and label regardless of browser history', async () => {
  for (const canGoBack of [false, true]) {
    const view = fixture(canGoBack);
    let starts = 0;
    const button = view.render({
      to: '/posts/source',
      label: '원본 포스트',
      onNavigationStart: () => starts++,
    });
    assert.equal(button.props.nativeButton, false);
    assert.equal(button.props.render?.props.to, '/posts/source');
    assert.match(renderToStaticMarkup(button.props.children), /원본 포스트/);
    const event = click();
    await button.props.onClick(event);
    assert.equal(event.defaultPrevented, true);
    assert.deepEqual(view.destinations, ['/posts/source']);
    assert.equal(starts, 1);
  }
});

test('source links preserve modified clicks and suppress duplicate navigation while pending', async () => {
  for (const override of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ]) {
    const view = fixture(true);
    let starts = 0;
    const button = view.render({
      to: '/posts/source',
      onNavigationStart: () => starts++,
    });
    const event = click(override);
    await button.props.onClick(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(starts, 0);
    assert.deepEqual(view.destinations, []);
  }
  const view = fixture(true);
  const button = view.render({ to: '/posts/source', navigationPending: true });
  const event = click();
  await button.props.onClick(event);
  assert.equal(button.props['aria-disabled'], true);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(view.destinations, []);
});

test('ordinary post back still uses browser history and falls back to home on a direct visit', async () => {
  for (const canGoBack of [false, true]) {
    const view = fixture(canGoBack);
    const button = view.render({});
    assert.equal(button.props.nativeButton, true);
    assert.equal(button.props.render, undefined);
    const ui = createUiTranslator('ko');
    assert.ok(
      renderToStaticMarkup(button.props.children).includes(
        ui(canGoBack ? 'posts.back_7badb' : 'posts.home_13a46'),
      ),
    );
    await button.props.onClick(click());
    assert.deepEqual(view.destinations, [canGoBack ? -1 : '/']);
  }
});

test('a source fallback keeps history back when available and opens the source only on direct entry', async () => {
  for (const canGoBack of [false, true]) {
    const view = fixture(canGoBack);
    const button = view.render({
      fallbackTo: '/posts/source',
      fallbackLabel: '원본 포스트',
    });
    const text = renderToStaticMarkup(button.props.children);
    assert.ok(text.includes(canGoBack ? '뒤로가기' : '원본 포스트'));
    assert.equal(button.props.render?.props.to, canGoBack ? undefined : '/posts/source');
    await button.props.onClick(click());
    assert.deepEqual(view.destinations, [canGoBack ? -1 : '/posts/source']);
  }
});
