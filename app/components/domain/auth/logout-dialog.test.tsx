import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { ReactNode } from 'react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { logoutCopy } from './logout-copy';

const { outputText } = ts.transpileModule(
  readFileSync(new URL('./logout-dialog.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function fixture({
  redirectTo,
  performLogout = async () => {},
  performNavigation = async () => {},
}: {
  redirectTo?: string;
  performLogout?: () => Promise<void>;
  performNavigation?: () => Promise<void>;
} = {}) {
  const copy = logoutCopy('en');
  const events: string[] = [];
  const navigations: { to: string; options: { replace: boolean } }[] = [];
  const hooks: unknown[] = [];
  const client = {};
  let cursor = 0;
  let dialog: { onOpenChange: (open: boolean) => void } | undefined;
  let content: { initialFocus: unknown; finalFocus: unknown } | undefined;
  let buttons: {
    children: ReactNode;
    disabled?: boolean;
    onClick: () => void;
    ref?: unknown;
  }[] = [];
  const finalFocus = () => null;
  const passthrough = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  const mockReact = {
    ...React,
    useRef: (initial: unknown) => {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = { current: initial };
      return hooks[index];
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in hooks)) hooks[index] = initial;
      return [
        hooks[index],
        (value: unknown) => {
          hooks[index] = value;
        },
      ];
    },
  };
  const mocks: Record<string, unknown> = {
    react: mockReact,
    'react/jsx-runtime': jsxRuntime,
    'lucide-react': { LogOutIcon: () => <svg /> },
    '@tanstack/react-query': { useQueryClient: () => client },
    'react-router': {
      useNavigate: () => async (to: string, options: { replace: boolean }) => {
        events.push('navigate');
        navigations.push({ to, options });
        await performNavigation();
        events.push('navigate-complete');
      },
      useRevalidator: () => ({
        revalidate: async () => {
          events.push('revalidate');
        },
      }),
    },
    '~/components/ui/primitives/alert-dialog': {
      AlertDialog: (props: {
        children: ReactNode;
        onOpenChange: (open: boolean) => void;
      }) => {
        dialog = props;
        return <div>{props.children}</div>;
      },
      AlertDialogContent: (props: {
        children: ReactNode;
        initialFocus: unknown;
        finalFocus: unknown;
      }) => {
        content = props;
        return <div>{props.children}</div>;
      },
      AlertDialogDescription: passthrough,
      AlertDialogFooter: passthrough,
      AlertDialogHeader: passthrough,
      AlertDialogHeading: passthrough,
      AlertDialogIcon: passthrough,
      AlertDialogTitle: passthrough,
    },
    '~/components/ui/primitives/button': {
      Button: (props: (typeof buttons)[number]) => {
        buttons.push(props);
        return <button disabled={props.disabled}>{props.children}</button>;
      },
    },
    '~/components/ui/primitives/toast': {
      toast: {
        add: () => {
          events.push('toast');
        },
      },
    },
    '~/hooks/use-root-loader-data': { default: () => ({ lang: 'en' }) },
    '~/lib/auth/auth.api': {
      logout: async () => {
        events.push('logout');
        await performLogout();
        events.push('logout-complete');
      },
    },
    '~/lib/lists/list-session': {
      resetListSession: (queryClient: unknown) => {
        assert.equal(queryClient, client);
        events.push('reset');
      },
    },
    './logout-copy': { logoutCopy },
  };
  const module = { exports: {} as typeof import('./logout-dialog') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const render = () => {
    cursor = 0;
    buttons = [];
    return renderToStaticMarkup(
      <module.exports.LogoutDialog
        open
        onOpenChange={(next) => {
          events.push(next ? 'open' : 'close');
        }}
        redirectTo={redirectTo}
        finalFocus={finalFocus}
      />,
    );
  };
  render();
  return {
    events,
    navigations,
    render,
    confirm: () => buttons.find((button) => button.children === copy.logout)!.onClick(),
    cancel: () => buttons.find((button) => button.children === copy.cancel)!.onClick(),
    dismiss: () => dialog!.onOpenChange(false),
    get buttons() {
      return buttons;
    },
    get content() {
      return content!;
    },
    finalFocus,
    copy,
  };
}

test('cancel preserves the session and retains the dialog focus targets', () => {
  const f = fixture({ redirectTo: '/' });
  assert.equal(f.content.initialFocus, f.buttons[0].ref);
  assert.equal(f.content.finalFocus, f.finalFocus);
  f.cancel();
  assert.deepEqual(f.events, ['close']);
  assert.deepEqual(f.navigations, []);
});

test('default callers keep the existing reset, revalidate, close and toast flow', async () => {
  const f = fixture();
  f.confirm();
  await setImmediate();
  assert.deepEqual(f.events, [
    'logout',
    'logout-complete',
    'reset',
    'revalidate',
    'close',
    'toast',
  ]);
  assert.deepEqual(f.navigations, []);
});

test('logout with a redirect awaits public navigation before revalidating protected loaders', async () => {
  const navigation = deferred();
  const f = fixture({ redirectTo: '/', performNavigation: () => navigation.promise });
  f.confirm();
  await setImmediate();
  assert.deepEqual(f.events, ['logout', 'logout-complete', 'reset', 'navigate']);
  assert.deepEqual(f.navigations, [{ to: '/', options: { replace: true } }]);
  f.cancel();
  f.dismiss();
  assert.equal(f.events.includes('close'), false);
  navigation.resolve();
  await setImmediate();
  assert.deepEqual(f.events, [
    'logout',
    'logout-complete',
    'reset',
    'navigate',
    'navigate-complete',
    'revalidate',
    'close',
    'toast',
  ]);
});

test('pending logout blocks repeat submissions and dismissal until it finishes', async () => {
  const session = deferred();
  const f = fixture({ redirectTo: '/', performLogout: () => session.promise });
  f.confirm();
  f.confirm();
  f.render();
  assert.ok(f.buttons.every((button) => button.disabled));
  f.cancel();
  f.dismiss();
  assert.deepEqual(f.events, ['logout']);
  session.resolve();
  await setImmediate();
  assert.equal(f.events.filter((event) => event === 'logout').length, 1);
  assert.equal(f.events.filter((event) => event === 'close').length, 1);
  assert.equal(f.navigations.length, 1);
});

test('logout failure leaves the dialog open for retry without navigation or session reset', async () => {
  let failure = true;
  const f = fixture({
    redirectTo: '/',
    performLogout: async () => {
      if (failure) throw new Error('mock logout failure');
    },
  });
  f.confirm();
  await setImmediate();
  assert.deepEqual(f.events, ['logout']);
  const html = f.render();
  assert.match(html, /role="alert"/);
  assert.ok(html.includes(f.copy.failed));
  assert.ok(f.buttons.every((button) => !button.disabled));
  failure = false;
  f.confirm();
  await setImmediate();
  assert.equal(f.events.filter((event) => event === 'logout').length, 2);
  assert.deepEqual(f.events.slice(1), [
    'logout',
    'logout-complete',
    'reset',
    'navigate',
    'navigate-complete',
    'revalidate',
    'close',
    'toast',
  ]);
});

test('a failed redirect does not revalidate the protected route or dismiss the confirmation', async () => {
  const f = fixture({
    redirectTo: '/',
    performNavigation: async () => {
      throw new Error('mock navigation failure');
    },
  });
  f.confirm();
  await setImmediate();
  assert.deepEqual(f.events, ['logout', 'logout-complete', 'reset', 'navigate']);
  const html = f.render();
  assert.match(html, /role="alert"/);
  assert.ok(html.includes(f.copy.failed));
  assert.ok(f.buttons.every((button) => !button.disabled));
});
