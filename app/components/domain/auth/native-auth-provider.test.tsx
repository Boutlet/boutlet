import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';

import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import ts from 'typescript';

import { AuthError } from '~/lib/auth/auth.api';
import * as bridge from '~/lib/native/auth-bridge';
import { NativeAuthController } from '~/lib/native/auth-controller';

import { loginCopy } from './login-copy';

function fixture({
  native = true,
  boutletApp = true,
  appleAvailable = false,
  revoked = false,
} = {}) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const browser = new EventTarget() as EventTarget & Record<string, unknown>;
  const sent: any[] = [];
  const completions: unknown[] = [];
  const revocations: unknown[] = [];
  let closed = 0;
  let resets = 0;
  let revalidations = 0;
  browser.top = browser;
  browser.location = { origin: 'https://www.boutlet.io' };
  const enableNative = () => {
    browser.__BOUTLET_AUTH_PROTOCOL__ = 1;
    browser.__BOUTLET_AUTH_PROVIDERS__ = ['google', ...(appleAvailable ? ['apple'] : [])];
    browser.__BOUTLET_AUTH__ = (message: object) => {
      sent.push(message);
      return true;
    };
  };
  if (native) enableNative();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  const effects: (() => (() => void) | void)[] = [];
  const mockReact = {
    ...React,
    useState: (init: () => unknown) => [init(), () => {}],
    useEffect: (effect: () => (() => void) | void) => effects.push(effect),
  };
  const mocks: Record<string, unknown> = {
    react: mockReact,
    'react/jsx-runtime': jsxRuntime,
    '@tanstack/react-query': { useQueryClient: () => ({}) },
    'react-router': {
      useRevalidator: () => ({
        revalidate: async () => {
          revalidations++;
        },
      }),
    },
    '~/lib/auth/auth.api': { AuthError },
    '~/lib/auth/mobile-auth.api': {
      mobileAuthApi: {
        prepare: async () => ({ transactionId: 't'.repeat(43), nonce: 'a'.repeat(64) }),
        complete: async (payload: unknown) => {
          completions.push(payload);
          return { redirect: '/posts/p' };
        },
        revokeAppleSession: async (payload: unknown) => {
          revocations.push(payload);
          return { revoked };
        },
      },
    },
    '~/lib/lists/list-session': {
      resetListSession: () => {
        resets++;
        browser.dispatchEvent(new Event('boutlet:list-session-reset'));
      },
    },
    '~/lib/native/auth-bridge': bridge,
    '~/lib/native/auth-controller': { NativeAuthController },
    '~/lib/native/push-bridge': { createPushGeneration: () => 'uuid' },
    '~/stores/use-login-dialog-store': {
      closeLoginDialog: () => {
        closed++;
      },
    },
    './login-copy': { loginCopy },
  };
  const source = readFileSync(
    new URL('./native-auth-provider.tsx', import.meta.url),
    'utf8',
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const module = { exports: {} as typeof import('./native-auth-provider') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const element = module.exports.NativeAuthProvider({
    boutletApp,
    language: 'ko',
    children: null,
  });
  const controller = element.props.value as NativeAuthController;
  const cleanup = effects
    .map((effect) => effect())
    .filter((value): value is () => void => typeof value === 'function');
  const unmount = () => cleanup.forEach((dispose) => dispose());
  return {
    browser,
    sent,
    completions,
    revocations,
    controller,
    enableNative,
    unmount,
    get closed() {
      return closed;
    },
    get resets() {
      return resets;
    },
    get revalidations() {
      return revalidations;
    },
    dispose() {
      unmount();
      if (previous) Object.defineProperty(globalThis, 'window', previous);
      else Reflect.deleteProperty(globalThis, 'window');
    },
  };
}
const complete = {
  id: 'auth-1',
  action: 'complete',
  payload: {
    transactionId: 't'.repeat(43),
    verifier: 'b'.repeat(64),
    code: 'c'.repeat(43),
  },
};

test('provider restores native readiness after hydration and later native capability injection', () => {
  for (const native of [true, false]) {
    const f = fixture({ native });
    try {
      assert.equal(f.controller.getSnapshot().googleAvailable, native);
      f.enableNative();
      f.browser.dispatchEvent(new Event(bridge.AUTH_AVAILABLE_EVENT));
      assert.equal(f.controller.getSnapshot().googleAvailable, true);
      f.browser.dispatchEvent(new Event(bridge.AUTH_SYNC_EVENT));
      assert.equal(
        f.sent.filter((message) => message.type === 'boutlet:auth:ready' && message.ready)
          .length,
        native ? 3 : 2,
      );
    } finally {
      f.dispose();
    }
  }
});

test('successful cookie completion survives session reset and dialog close, then replies to native', async () => {
  const f = fixture();
  try {
    f.browser.dispatchEvent(
      new CustomEvent(bridge.AUTH_REQUEST_EVENT, { detail: complete }),
    );
    await setImmediate();
    assert.equal(f.completions.length, 1);
    assert.equal(f.resets, 1);
    assert.equal(f.closed, 1);
    assert.deepEqual(f.sent.at(-1), {
      type: 'boutlet:auth:response',
      id: 'auth-1',
      data: { redirect: '/posts/p' },
    });
    assert.equal(f.controller.getSnapshot().available, true);
    f.unmount();
    f.browser.dispatchEvent(
      new CustomEvent(bridge.AUTH_REQUEST_EVENT, {
        detail: { ...complete, id: 'auth-2' },
      }),
    );
    await setImmediate();
    assert.equal(f.completions.length, 1);
  } finally {
    f.dispose();
  }
});

test('ordinary browsers and older apps do not activate authentication or execute native requests', async () => {
  for (const options of [{ boutletApp: false }, { native: false }]) {
    const f = fixture(options);
    try {
      f.browser.dispatchEvent(
        new CustomEvent(bridge.AUTH_REQUEST_EVENT, { detail: complete }),
      );
      await setImmediate();
      assert.equal(f.controller.getSnapshot().googleAvailable, false);
      assert.equal(f.completions.length, 0);
      assert.equal(f.sent.length, 0);
    } finally {
      f.dispose();
    }
  }
});

test('Apple capability is explicit and revocation revalidates only a matching revoked session', async () => {
  for (const revoked of [false, true]) {
    const f = fixture({ appleAvailable: true, revoked });
    try {
      assert.equal(f.controller.getSnapshot().appleAvailable, true);
      const detail = {
        id: 'revoke-1',
        action: 'apple-revoked',
        payload: { identifier: '000123.abcdef.456' },
      };
      f.browser.dispatchEvent(new CustomEvent(bridge.AUTH_REQUEST_EVENT, { detail }));
      await setImmediate();
      assert.deepEqual(f.revocations, [detail.payload]);
      assert.equal(f.resets, revoked ? 1 : 0);
      assert.equal(f.closed, revoked ? 1 : 0);
      assert.equal(f.revalidations, revoked ? 1 : 0);
      assert.deepEqual(f.sent.at(-1), {
        type: 'boutlet:auth:response',
        id: detail.id,
        data: { revoked },
      });
    } finally {
      f.dispose();
    }
  }
});
