import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import {
  getMetaMaskInstallUrl,
  hasNativeWalletBridge,
  isMetaMaskSession,
  isMobileWalletEnvironment,
  isWalletConnectUri,
  METAMASK_INSTALL_URL,
  type MobileWalletId,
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

function fakeNavigator(t: TestContext, value: unknown) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else Reflect.deleteProperty(globalThis, 'navigator');
  });
}

test('is safe on the server without window or navigator', (t) => {
  fakeWindow(t, undefined);
  fakeNavigator(t, undefined);
  assert.equal(isMobileWalletEnvironment(), false);
  assert.equal(getMetaMaskInstallUrl(), METAMASK_INSTALL_URL);
});

test('detects mobile browsers and chooses the matching official MetaMask store', (t) => {
  fakeWindow(t, undefined);
  fakeNavigator(t, undefined);
  for (const userAgent of [
    'iPhone',
    'iPad',
    'iPod',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0)',
  ]) {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userAgent, platform: 'iPhone', maxTouchPoints: 5 },
    });
    assert.equal(isMobileWalletEnvironment(), true, userAgent);
    assert.equal(getMetaMaskInstallUrl(), 'https://apps.apple.com/app/id1438144202');
  }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      userAgent: 'Mozilla/5.0 (Linux; Android 16)',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
    },
  });
  assert.equal(isMobileWalletEnvironment(), true);
  assert.equal(
    getMetaMaskInstallUrl(),
    'https://play.google.com/store/apps/details?id=io.metamask',
  );
});

test('recognizes desktop-mode iPad Safari without mistaking a Mac or other desktop for an iPad', (t) => {
  fakeWindow(t, undefined);
  fakeNavigator(t, undefined);
  const userAgent =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
  for (const [platform, maxTouchPoints, mobile] of [
    ['MacIntel', 5, true],
    ['MacIntel', 0, false],
    ['MacIntel', 1, false],
    ['Win32', 5, false],
    ['Linux x86_64', 0, false],
  ] as const) {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userAgent, platform, maxTouchPoints },
    });
    assert.equal(isMobileWalletEnvironment(), mobile, `${platform}/${maxTouchPoints}`);
    assert.equal(
      getMetaMaskInstallUrl(),
      mobile ? 'https://apps.apple.com/app/id1438144202' : METAMASK_INSTALL_URL,
    );
  }
});

test('uses the native bridge as a mobile signal even if browser platform metadata is unavailable', (t) => {
  fakeWindow(t, { ReactNativeWebView: { postMessage: () => {} } });
  fakeNavigator(t, undefined);
  assert.equal(isMobileWalletEnvironment(), true);
  assert.equal(getMetaMaskInstallUrl(), METAMASK_INSTALL_URL);
});

test('identifies only MetaMask peer names for supported wallet handoff UX', () => {
  assert.equal(isMetaMaskSession('MetaMask'), true);
  assert.equal(isMetaMaskSession('MetaMask Wallet'), true);
  assert.equal(isMetaMaskSession('METAMASK'), true);
  for (const peerName of [undefined, null, {}, 123, '', 'Trust Wallet', 'GIWA Wallet'])
    assert.equal(isMetaMaskSession(peerName), false);
});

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
  for (const wallet of ['metamask'] as const) {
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
  assert.throws(
    () => mobileWalletLink('trust' as MobileWalletId, true, uri),
    /Unsupported mobile wallet/,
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
    assert.equal(
      new URL(mobileWalletLink('metamask', true, undefined, request)).search,
      '',
    );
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
  openMobileWallet('metamask', uri);
  assert.deepEqual(opens, [
    [mobileWalletLink('metamask', false, uri), '_blank', 'noopener,noreferrer'],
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
