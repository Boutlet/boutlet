import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import type { ReactNode } from 'react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { loginCopy } from './login-copy';
import type { LoginForm } from './login-form';

const { outputText } = ts.transpileModule(
  readFileSync(new URL('./login-dialog.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

function fixture({
  boutletApp = true,
  mobileGoogleLoginEnabled = true,
  googleAvailable = true,
  mobileAppleLoginEnabled = true,
  appleAvailable = false,
  mode = 'login',
} = {}) {
  let form: Parameters<typeof LoginForm>[0] | undefined;
  const startGoogle = async () => {};
  const startApple = async () => {};
  const events: string[] = [];
  const passthrough = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  const mocks: Record<string, unknown> = {
    react: React,
    'react/jsx-runtime': jsxRuntime,
    '@tanstack/react-query': {
      useQueryClient: () => ({
        cancelQueries: async () => {
          events.push('cancel-all');
        },
        clear: () => {
          events.push('clear-all');
        },
      }),
    },
    'react-router': {
      useNavigate: () => async (path: string) => {
        events.push(`navigate:${path}`);
      },
      useRevalidator: () => ({
        revalidate: async () => {
          events.push('revalidate');
        },
      }),
    },
    '~/components/svg/logo.svg?react': { default: () => <svg /> },
    '~/components/ui/primitives/dialog': {
      Dialog: passthrough,
      DialogContent: passthrough,
      DialogDescription: passthrough,
      DialogTitle: passthrough,
    },
    '~/components/ui/primitives/toast': { toast: { add: () => {} } },
    '~/hooks/use-root-loader-data': {
      default: () => ({
        lang: 'en',
        boutletApp,
        mobileGoogleLoginEnabled,
        mobileAppleLoginEnabled,
      }),
    },
    '~/lib/auth/auth.api': { authReturnPath: (path: string) => path },
    '~/lib/lists/list-session': {
      resetListSession: () => {
        events.push('reset-lists');
      },
    },
    '~/stores/use-login-dialog-store': {
      closeLoginDialog: () => {
        events.push('close');
      },
      useLoginDialogStore: () => ({ open: true, mode, sequence: 1, trigger: null }),
    },
    './login-copy': { loginCopy },
    './native-auth-provider': {
      useNativeAuth: () => ({ googleAvailable, appleAvailable, startGoogle, startApple }),
    },
    './login-form': {
      LoginForm: (props: Parameters<typeof LoginForm>[0]) => {
        form = props;
        return (
          <>
            {props.allowOAuth && <button>Google</button>}
            {props.allowApple && <button>Apple</button>}
            <button>Email</button>
          </>
        );
      },
    },
  };
  const module = { exports: {} as typeof import('./login-dialog') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const render = () => renderToStaticMarkup(<module.exports.LoginDialog />);
  const html = render();
  assert.ok(form);
  return {
    html,
    form,
    startGoogle,
    startApple,
    events,
  };
}

test('compatible apps expose Google only when the WebApp rollout switch is on', () => {
  const enabled = fixture();
  assert.match(enabled.html, />Google</);
  assert.equal(enabled.form.onNativeGoogle, enabled.startGoogle);
  for (const options of [
    { mobileGoogleLoginEnabled: false },
    { googleAvailable: false },
    { mobileGoogleLoginEnabled: false, googleAvailable: false },
  ]) {
    const hidden = fixture(options);
    assert.doesNotMatch(hidden.html, />Google</);
    assert.match(hidden.html, />Email</);
    // A capability loss must never turn a native request into browser OAuth.
    assert.equal(hidden.form.onNativeGoogle, hidden.startGoogle);
  }
});

test('browser Google login remains independent of the mobile rollout and capability', () => {
  const browser = fixture({
    boutletApp: false,
    mobileGoogleLoginEnabled: false,
    googleAvailable: false,
  });
  assert.match(browser.html, />Google</);
  assert.equal(browser.form.onNativeGoogle, undefined);
});

test('Apple is limited to capable native apps and has an independent Web rollout switch', () => {
  const enabled = fixture({ appleAvailable: true, mobileGoogleLoginEnabled: false });
  assert.match(enabled.html, />Apple</);
  assert.doesNotMatch(enabled.html, />Google</);
  assert.equal(enabled.form.onNativeApple, enabled.startApple);
  for (const options of [
    { appleAvailable: false },
    { appleAvailable: true, mobileAppleLoginEnabled: false },
    { appleAvailable: true, boutletApp: false },
  ]) {
    const hidden = fixture(options);
    assert.doesNotMatch(hidden.html, />Apple</);
    assert.match(hidden.html, />Google</);
    assert.match(hidden.html, />Email</);
    assert.equal(
      hidden.form.onNativeApple,
      options.boutletApp === false ? undefined : hidden.startApple,
    );
  }
});

test('successful identity switching cancels and removes all private caches before navigation and root revalidation', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        origin: 'https://www.boutlet.io',
        pathname: '/explorer',
        search: '',
        hash: '',
      },
    },
  });
  try {
    const switched = fixture({ mode: 'switch-account' });
    await switched.form.onAuthenticated('/');
    assert.deepEqual(switched.events, [
      'reset-lists',
      'cancel-all',
      'clear-all',
      'navigate:/',
      'revalidate',
      'close',
    ]);
    const normal = fixture();
    await normal.form.onAuthenticated('/posts/post');
    assert.deepEqual(normal.events, ['reset-lists', 'revalidate', 'close']);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
