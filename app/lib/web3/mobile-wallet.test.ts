import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import {
  hasNativeWalletBridge,
  isWalletConnectUri,
  mobileWalletLink,
  openMobileWallet,
  walletReturnUrl,
} from './mobile-wallet';

const topic = 'a'.repeat(64);
const key = 'b'.repeat(64);
const uri = `wc:${topic}@2?relay-protocol=irn&symKey=${key}`;

function fakeWindow(t: TestContext, value: unknown) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });
}

test('accepts bounded WalletConnect v2 pairing data and rejects malformed or ambiguous keys', () => {
  assert.equal(isWalletConnectUri(uri), true);
  assert.equal(isWalletConnectUri(`${uri}&expiryTimestamp=1900000000`), true);
  for (const candidate of [
    null,
    {},
    '',
    'https://evil.test',
    uri.replace('@2?', '@1?'),
    uri.replace(topic, 'short'),
    uri.replace(key, 'invalid'),
    `wc:${topic}@2?relay-protocol=irn`,
    `wc:${topic}@2?symKey=${key}`,
    `${uri}&symKey=${key}`,
    `${uri}&relay-protocol=irn`,
    `${uri}#fragment`,
    `${uri}&padding=${'x'.repeat(4096)}`,
  ])
    assert.equal(isWalletConnectUri(candidate), false, JSON.stringify(candidate));
});

test('encodes pairing data inside the supported native and universal wallet handoff links', () => {
  for (const wallet of ['metamask', 'trust'] as const) {
    for (const native of [true, false]) {
      const result = new URL(mobileWalletLink(wallet, native, uri));
      assert.equal(result.protocol, native ? `${wallet}:` : 'https:');
      assert.equal(result.searchParams.get('uri'), uri);
      assert.deepEqual([...result.searchParams.keys()], ['uri']);
      assert.equal(result.hash, '');
      assert.equal(result.username, '');
      assert.equal(result.password, '');
      assert.equal(native ? result.host : result.pathname, native ? 'wc' : '/wc');
    }
  }
  assert.throws(
    () => mobileWalletLink('metamask', true, 'javascript:alert(1)'),
    /Invalid WalletConnect URI/,
  );
});

test('uses only a bounded numeric request id and hexadecimal session topic when reopening', () => {
  const result = new URL(
    mobileWalletLink('metamask', true, undefined, { id: 123, topic }),
  );
  assert.equal(result.searchParams.get('requestId'), '123');
  assert.equal(result.searchParams.get('sessionTopic'), topic);
  assert.deepEqual([...result.searchParams.keys()].sort(), ['requestId', 'sessionTopic']);
  for (const request of [
    { id: -1, topic },
    { id: Number.MAX_SAFE_INTEGER + 1, topic },
    { id: 1.5, topic },
    { id: 1, topic: 'https://evil.test' },
  ])
    assert.equal(new URL(mobileWalletLink('trust', true, undefined, request)).search, '');
});

test('sends the native handoff synchronously and keeps the WebView document intact', (t) => {
  const handoffs: string[] = [];
  fakeWindow(t, {
    ReactNativeWebView: { postMessage: () => assert.fail('Raw bridge must not be used') },
    __BOUTLET_OPEN_WALLET__: (url: string) => handoffs.push(url),
    open: () => assert.fail('Native handoff must use the existing bridge'),
    set location(_value: unknown) {
      assert.fail('Pairing must not replace the WebView page');
    },
  });
  assert.equal(hasNativeWalletBridge(), true);
  openMobileWallet('metamask', uri);
  assert.equal(handoffs.length, 1, 'handoff must preserve the caller click gesture');
  assert.equal(handoffs[0], mobileWalletLink('metamask', true, uri));
});

test('rejects native handoff if the trusted top-frame helper is unavailable', (t) => {
  fakeWindow(t, {
    ReactNativeWebView: { postMessage: () => assert.fail('Unverified bridge call') },
    open: () => assert.fail('Native handoff must not open a browser fallback'),
  });
  assert.throws(() => openMobileWallet('metamask', uri), /Wallet handoff is not ready/);
});

test('opens mobile browser universal links synchronously in a separate tab without an opener', (t) => {
  const opens: unknown[][] = [];
  fakeWindow(t, {
    open: (...args: unknown[]) => {
      opens.push(args);
      return null;
    },
    set location(_value: unknown) {
      assert.fail('Pairing must retain the live browser relay session');
    },
  });
  assert.equal(hasNativeWalletBridge(), false);
  openMobileWallet('trust', uri);
  assert.deepEqual(opens, [
    [mobileWalletLink('trust', false, uri), '_blank', 'noopener,noreferrer'],
  ]);
});

test('does not send malformed pairing data to a native bridge', (t) => {
  fakeWindow(t, {
    ReactNativeWebView: { postMessage: () => assert.fail('Invalid URI was sent') },
  });
  assert.throws(
    () => openMobileWallet('metamask', `${uri}&symKey=${key}`),
    /Invalid WalletConnect URI/,
  );
});

test('does not identify an absent or invalid postMessage property as the native bridge', (t) => {
  fakeWindow(t, { ReactNativeWebView: { postMessage: 'untrusted' } });
  assert.equal(hasNativeWalletBridge(), false);
});

test('uses only a native wallet callback path and falls back on malformed or web return targets', () => {
  const fallback = 'boutlet://wallet/callback';
  assert.equal(walletReturnUrl(), fallback);
  assert.equal(walletReturnUrl(fallback), fallback);
  assert.equal(
    walletReturnUrl('boutlet-staging://wallet/callback'),
    'boutlet-staging://wallet/callback',
  );
  for (const candidate of [
    '',
    'invalid',
    'https://wallet/callback',
    'http://wallet/callback',
    'javascript://wallet/callback',
    'data://wallet/callback',
    'file://wallet/callback',
    'intent://wallet/callback',
    'boutlet://other/callback',
    'boutlet://wallet/other',
    'boutlet://wallet/callback?approved=true',
    'boutlet://wallet/callback#approved',
    'boutlet://user@wallet/callback',
    'boutlet://wallet:8080/callback',
  ])
    assert.equal(walletReturnUrl(candidate), fallback, candidate);
});
