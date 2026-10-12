import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
  nativeAuthCapabilities,
  parseNativeAuthRequest,
  parseNativeAuthResult,
  sendNativeAuth,
} from './auth-bridge';

const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'window', original);
  else Reflect.deleteProperty(globalThis, 'window');
});
function install(values: object, topFrame = true) {
  const window = { ...values, top: null as unknown };
  window.top = topFrame ? window : {};
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window });
}
const origin = 'https://www.boutlet.io';

test('auth capabilities require an explicit versioned native helper in the main frame', () => {
  assert.deepEqual(nativeAuthCapabilities(), {
    available: false,
    googleAvailable: false,
  });
  install({ ReactNativeWebView: { postMessage() {} } });
  assert.equal(nativeAuthCapabilities().available, false);
  install({
    __BOUTLET_AUTH_PROTOCOL__: 1,
    __BOUTLET_AUTH_PROVIDERS__: ['google'],
    __BOUTLET_AUTH__: () => true,
  });
  assert.deepEqual(nativeAuthCapabilities(), { available: true, googleAvailable: true });
  install({
    __BOUTLET_AUTH_PROTOCOL__: 1,
    __BOUTLET_AUTH_PROVIDERS__: [],
    __BOUTLET_AUTH__: () => true,
  });
  assert.deepEqual(nativeAuthCapabilities(), { available: true, googleAvailable: false });
  install(
    {
      __BOUTLET_AUTH_PROTOCOL__: 1,
      __BOUTLET_AUTH_PROVIDERS__: ['google'],
      __BOUTLET_AUTH__: () => true,
    },
    false,
  );
  assert.equal(nativeAuthCapabilities().available, false);
  install({ __BOUTLET_AUTH_PROTOCOL__: 2, __BOUTLET_AUTH__: () => true });
  assert.equal(nativeAuthCapabilities().available, false);
});

test('auth messages use the token-closing helper and expose unavailable transport', () => {
  const messages: object[] = [];
  install({
    __BOUTLET_AUTH_PROTOCOL__: 1,
    __BOUTLET_AUTH__: (message: object) => {
      messages.push(message);
      return true;
    },
  });
  assert.equal(sendNativeAuth({ type: 'boutlet:auth:ready', ready: true }), true);
  assert.deepEqual(messages, [{ type: 'boutlet:auth:ready', ready: true }]);
  install({ __BOUTLET_AUTH_PROTOCOL__: 1, __BOUTLET_AUTH__: () => false });
  assert.equal(sendNativeAuth({}), false);
  install({
    __BOUTLET_AUTH_PROTOCOL__: 1,
    __BOUTLET_AUTH__: () => {
      throw new Error();
    },
  });
  assert.equal(sendNativeAuth({}), false);
});

test('prepare accepts only supported providers, proof and safe application return paths', () => {
  const input = {
    id: 'auth-1',
    action: 'prepare',
    payload: {
      provider: 'google',
      challenge: 'a'.repeat(64),
      returnPath: '/explorer?q=Jin#users',
    },
  };
  assert.deepEqual(parseNativeAuthRequest(input, origin), input);
  const defaultPath = parseNativeAuthRequest(
    { ...input, payload: { ...input.payload, returnPath: undefined } },
    origin,
  );
  assert.equal(defaultPath?.action === 'prepare' && defaultPath.payload.returnPath, '/');
  for (const returnPath of [
    '//evil.test/',
    '/\\evil.test/',
    '/auth/google',
    '/api/users',
    'javascript:alert(1)',
    'https://evil.test/',
    '/'.repeat(2049),
  ])
    assert.equal(
      parseNativeAuthRequest(
        { ...input, payload: { ...input.payload, returnPath } },
        origin,
      ),
      null,
    );
  for (const payload of [
    { ...input.payload, provider: 'unknown' },
    { ...input.payload, challenge: 'x' },
    [],
  ])
    assert.equal(parseNativeAuthRequest({ ...input, payload }, origin), null);
});

test('completion rejects malformed IDs and proof without forwarding credential fields', () => {
  const payload = {
    transactionId: 'a'.repeat(43),
    verifier: 'b'.repeat(64),
    code: 'c'.repeat(43),
  };
  assert.deepEqual(
    parseNativeAuthRequest(
      {
        id: 'auth-2',
        action: 'complete',
        payload: { ...payload, idToken: 'never-forward' },
      },
      origin,
    ),
    { id: 'auth-2', action: 'complete', payload },
  );
  for (const change of [
    { transactionId: 'short' },
    { code: 'short' },
    { verifier: 'short' },
    { verifier: 'a'.repeat(129) },
  ])
    assert.equal(
      parseNativeAuthRequest(
        { id: 'auth-2', action: 'complete', payload: { ...payload, ...change } },
        origin,
      ),
      null,
    );
  assert.equal(
    parseNativeAuthRequest({ id: 'bad id', action: 'complete', payload }, origin),
    null,
  );
  assert.equal(
    parseNativeAuthResult({ requestId: 'login-1', status: 'cancelled' })?.status,
    'cancelled',
  );
  assert.equal(parseNativeAuthResult({ requestId: 'login-1', status: 'busy' }), null);
});
