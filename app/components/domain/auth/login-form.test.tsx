import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { AuthError } from '~/lib/auth/auth.api';
import { throwIfAborted } from '~/lib/fetch';

import { loginCopy } from './login-copy';
import type { LoginForm } from './login-form';

type FormProps = Parameters<typeof LoginForm>[0];
type ButtonProps = {
  children: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
};
const { outputText } = ts.transpileModule(
  readFileSync(new URL('./login-form.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

/** Keep the form's hook state across renders while recording its real button handlers. */
function fixture(
  onNativeGoogle?: FormProps['onNativeGoogle'],
  allowOAuth = true,
  language = 'en',
  appleOptions: Pick<FormProps, 'allowApple' | 'onNativeApple'> = {},
) {
  const state: unknown[] = [];
  let index = 0;
  let buttons: ButtonProps[] = [];
  const nativeReturns: string[] = [];
  const nativeAppleReturns: string[] = [];
  const browserCalls: unknown[][] = [];
  const busyChanges: boolean[] = [];
  const navigations: string[] = [];
  const authenticated: string[] = [];
  const cleanup: (() => void)[] = [];
  const api = {
    sendEmailCode: async () => {
      throw new Error('Unexpected email request');
    },
    verifyEmailCode: async () => {
      throw new Error('Unexpected email verification');
    },
    startOAuth: async (...args: unknown[]) => {
      browserCalls.push(args);
      return 'https://accounts.google.com/o/oauth2/v2/auth?fixture=true';
    },
  } as unknown as FormProps['api'];
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: {
      useState: (initial: unknown) => {
        const slot = index++;
        if (!(slot in state))
          state[slot] = typeof initial === 'function' ? initial() : initial;
        return [state[slot], (value: unknown) => (state[slot] = value)];
      },
      useRef: (initial: unknown) => {
        const slot = index++;
        if (!(slot in state)) state[slot] = { current: initial };
        return state[slot];
      },
      useId: () => `fixture-${index++}`,
      useEffect: (effect: () => (() => void) | undefined, dependencies: unknown[]) => {
        const slot = index++;
        if (!(slot in state)) {
          state[slot] = true;
          if (dependencies.length === 0) {
            const dispose = effect();
            if (dispose) cleanup.push(dispose);
          }
        }
      },
    },
    'lucide-react': { Mail: () => <svg /> },
    '~/components/svg/oauth/google-color.svg?react': { default: () => <svg /> },
    '~/components/ui/primitives/button': {
      Button: (props: ButtonProps) => {
        buttons.push(props);
        return <button disabled={props.disabled}>{props.children}</button>;
      },
    },
    '~/components/ui/primitives/input': {
      Input: () => <input />,
    },
    '~/components/ui/primitives/otp-field': {
      OTPField: () => <div data-otp="true" />,
      OTPFieldInput: () => null,
    },
    '~/lib/auth/auth.api': { AuthError, ...api },
    '~/lib/fetch': { throwIfAborted },
    './login-copy': { loginCopy },
    './apple-logo': { AppleLogo: () => <span aria-hidden="true">Apple logo</span> },
  };
  const module = { exports: {} as typeof import('./login-form') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        pathname: '/explorer',
        search: '?q=Boutlet',
        hash: '#users',
        href: 'https://www.boutlet.io/explorer?q=Boutlet#users',
        assign: (redirect: string) => navigations.push(redirect),
      },
    },
  });
  const render = () => {
    index = 0;
    buttons = [];
    const tree = module.exports.LoginForm({
      language,
      allowOAuth,
      allowApple: appleOptions.allowApple,
      onNativeApple: appleOptions.onNativeApple
        ? async (returnPath, signal) => {
            nativeAppleReturns.push(returnPath);
            await appleOptions.onNativeApple(returnPath, signal);
          }
        : undefined,
      onNativeGoogle: onNativeGoogle
        ? async (returnPath, signal) => {
            nativeReturns.push(returnPath);
            await onNativeGoogle(returnPath, signal);
          }
        : undefined,
      onBusyChange: (busy) => busyChanges.push(busy),
      onAuthenticated: async (redirect) => {
        authenticated.push(redirect);
      },
      api,
    });
    return renderToStaticMarkup(tree);
  };
  const providerButton = (label: string) => {
    const button = buttons.find((props) =>
      Array.isArray(props.children) ? props.children.includes(label) : false,
    );
    assert.ok(button);
    return button;
  };
  const dispose = () => {
    cleanup.forEach((close) => close());
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  };
  return {
    render,
    google: () => providerButton(loginCopy(language).google),
    apple: () => providerButton(loginCopy(language).apple),
    dispose,
    nativeReturns,
    nativeAppleReturns,
    browserCalls,
    busyChanges,
    navigations,
    authenticated,
  };
}

test('native Google remains busy until its result, blocks duplicate taps, and permits cancellation retry', async () => {
  let settle: () => void;
  const f = fixture(async () => new Promise<void>((resolve) => (settle = resolve)));
  try {
    f.render();
    const click = f.google().onClick;
    click();
    click();
    assert.deepEqual(f.nativeReturns, ['/explorer?q=Boutlet#users']);
    f.render();
    assert.equal(f.google().disabled, true);
    assert.equal(f.google().loading, true);
    settle(); // Native cancellation resolves without authenticating or navigating.
    await setImmediate();
    f.render();
    assert.equal(f.google().disabled, false);
    f.google().onClick();
    settle();
    await setImmediate();
    assert.equal(f.nativeReturns.length, 2);
    assert.deepEqual(f.busyChanges, [true, false, true, false]);
    assert.deepEqual(f.browserCalls, []);
    assert.deepEqual(f.navigations, []);
    assert.deepEqual(f.authenticated, []);
  } finally {
    f.dispose();
  }
});

test('native transport errors allow retry and never invoke browser OAuth', async () => {
  const f = fixture(async () => {
    throw new AuthError('AUTH_REQUEST_TIMEOUT');
  });
  try {
    f.render();
    f.google().onClick();
    await setImmediate();
    assert.match(f.render(), /That took longer than expected/);
    assert.equal(f.google().disabled, false);
    f.google().onClick();
    await setImmediate();
    assert.equal(f.nativeReturns.length, 2);
    assert.deepEqual(f.browserCalls, []);
    assert.deepEqual(f.navigations, []);
  } finally {
    f.dispose();
  }
});

test('closing native login aborts the pending bridge request', async () => {
  let signal: AbortSignal;
  const f = fixture(async (_returnPath, requestSignal) => {
    signal = requestSignal;
    await new Promise<void>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  });
  f.render();
  f.google().onClick();
  assert.equal(signal.aborted, false);
  f.dispose();
  await setImmediate();
  assert.equal(signal.aborted, true);
  assert.deepEqual(f.browserCalls, []);
});

test('an existing email account conflict gives its linked-method guidance in every language', async () => {
  for (const language of ['en', 'ja', 'ko']) {
    const f = fixture(
      async () => {
        throw new AuthError('AUTH_ACCOUNT_LINK_REQUIRED');
      },
      true,
      language,
    );
    try {
      f.render();
      f.google().onClick();
      await setImmediate();
      assert.ok(f.render().includes(loginCopy(language).linkedMethodRequired));
      assert.deepEqual(f.browserCalls, []);
    } finally {
      f.dispose();
    }
  }
});

test('browser Google preserves its existing OAuth redirect flow', async () => {
  const f = fixture();
  try {
    f.render();
    f.google().onClick();
    await setImmediate();
    assert.equal(f.browserCalls.length, 1);
    assert.equal(f.browserCalls[0][0], 'google');
    assert.equal(f.browserCalls[0][1], 'https://www.boutlet.io/explorer?q=Boutlet#users');
    assert.deepEqual(f.navigations, [
      'https://accounts.google.com/o/oauth2/v2/auth?fixture=true',
    ]);
    assert.deepEqual(f.nativeReturns, []);
  } finally {
    f.dispose();
  }
});

test('disabled OAuth preserves email login without showing Google or its divider', () => {
  const f = fixture(async () => {}, false);
  try {
    const html = f.render();
    assert.doesNotMatch(html, /Continue with Google|Or continue with email/);
    assert.match(html, /Send verification code/);
  } finally {
    f.dispose();
  }
});

test('Apple uses native authentication and blocks both provider buttons until cancellation resolves', async () => {
  let settle: () => void;
  const f = fixture(async () => {}, true, 'en', {
    allowApple: true,
    onNativeApple: async () => new Promise<void>((resolve) => (settle = resolve)),
  });
  try {
    f.render();
    f.apple().onClick();
    f.google().onClick();
    assert.deepEqual(f.nativeAppleReturns, ['/explorer?q=Boutlet#users']);
    assert.deepEqual(f.nativeReturns, []);
    f.render();
    assert.equal(f.apple().loading, true);
    assert.equal(f.google().disabled, true);
    settle();
    await setImmediate();
    f.render();
    assert.equal(f.apple().disabled, false);
    f.apple().onClick();
    settle();
    await setImmediate();
    assert.equal(f.nativeAppleReturns.length, 2);
    assert.deepEqual(f.browserCalls, []);
    assert.deepEqual(f.navigations, []);
    assert.deepEqual(f.authenticated, []);
  } finally {
    f.dispose();
  }
});

test('Apple is hidden without its native handler and never falls back to browser OAuth', () => {
  const f = fixture(undefined, false, 'en', { allowApple: true });
  try {
    assert.ok(!f.render().includes(loginCopy('en').apple));
    assert.deepEqual(f.browserCalls, []);
  } finally {
    f.dispose();
  }
});

test('Apple public email errors are localized and allow a native retry', async () => {
  for (const language of ['en', 'ja', 'ko']) {
    const f = fixture(undefined, false, language, {
      allowApple: true,
      onNativeApple: async () => {
        throw new AuthError('APPLE_PUBLIC_EMAIL_REQUIRED');
      },
    });
    try {
      f.render();
      f.apple().onClick();
      await setImmediate();
      const html = f.render();
      const escaped = renderToStaticMarkup(
        <span>{loginCopy(language).applePublicEmailRequired}</span>,
      );
      assert.ok(html.includes(escaped.slice(6, -7)));
      assert.equal(f.apple().disabled, false);
      f.apple().onClick();
      await setImmediate();
      assert.equal(f.nativeAppleReturns.length, 2);
      assert.deepEqual(f.browserCalls, []);
    } finally {
      f.dispose();
    }
  }
});
