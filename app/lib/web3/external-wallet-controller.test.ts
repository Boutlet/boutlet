import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createConfig, http, WagmiProvider } from 'wagmi';
import { mainnet } from 'wagmi/chains';

import { ExternalWalletProvider } from '~/components/domain/user/wallets/external-wallet-provider';
import { UiLocaleProvider } from '~/lib/i18n';

import {
  createExternalWalletController,
  WalletConnectionCancelled,
  WalletConnectionPending,
} from './external-wallet-controller';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

type Connection = { address: string; connector: string };
const linked: Connection = { address: '0xowner', connector: 'walletConnect' };
const pairingUri = `wc:${'a'.repeat(64)}@2?relay-protocol=irn&symKey=${'b'.repeat(64)}`;

test('renders its child during SSR without accessing browser storage or rendering wallet prompts', (t) => {
  assert.equal(typeof window, 'undefined');
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SSR must not read browser localStorage');
    },
  });
  t.after(() => {
    if (originalStorage)
      Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const config = createConfig({
    ssr: true,
    storage: null,
    chains: [mainnet],
    connectors: [],
    transports: { [mainnet.id]: http('https://rpc.invalid.test') },
  });
  const content = createElement(
    ExternalWalletProvider,
    null,
    createElement('main', {}, 'SSR home remains available'),
  );
  const queries = createElement(
    QueryClientProvider,
    { client: new QueryClient() },
    content,
  );
  const wallet = createElement(WagmiProvider, { config }, queries);
  const locale = createElement(
    UiLocaleProvider,
    { language: 'en' } as Parameters<typeof UiLocaleProvider>[0],
    wallet,
  );
  const html = renderToString(locale);
  assert.ok(html.includes('<main>SSR home remains available</main>'));
  assert.doesNotMatch(html, /role="dialog"|wallet\/callback|MetaMask|Trust Wallet/);
});

function setup(defaultChoice?: () => string | undefined) {
  const pending = deferred<Connection>();
  const prompts: string[] = [];
  const disconnects: string[] = [];
  let displayUri: (uri: string) => void = () => {};
  let current: Connection | null = null;
  const controller = createExternalWalletController<Connection, string>({
    current: () => current,
    defaultChoice,
    connect: (choice, onUri) => {
      prompts.push(choice);
      displayUri = onUri;
      return pending.promise;
    },
    disconnect: async (choice) => {
      disconnects.push(choice);
    },
  });
  return {
    controller,
    pending,
    prompts,
    disconnects,
    display: (uri: string) => displayUri(uri),
    setCurrent: (connection: Connection | null) => {
      current = connection;
    },
  };
}

test('starts the default mobile connector immediately and publishes its URI without another selection', async () => {
  const harness = setup(() => 'walletConnect');
  const connection = harness.controller.ensureConnection();
  assert.deepEqual(harness.prompts, ['walletConnect']);
  assert.equal(harness.controller.getSnapshot().open, true);
  assert.equal(harness.controller.getSnapshot().busy, true);
  assert.equal(harness.controller.getSnapshot().uri, null);
  harness.display(pairingUri);
  assert.equal(harness.controller.getSnapshot().uri, pairingUri);
  harness.pending.resolve(linked);
  assert.equal(await connection, linked);
  assert.equal(harness.controller.getSnapshot().open, false);
});

test('automatic mobile choice shares one proposal across duplicate selections and connection consumers', async () => {
  const harness = setup(() => 'walletConnect');
  const first = harness.controller.ensureConnection();
  const second = harness.controller.ensureConnection();
  assert.equal(first, second);
  await harness.controller.choose('walletConnect');
  await harness.controller.choose('injected');
  assert.deepEqual(harness.prompts, ['walletConnect']);
  harness.pending.resolve(linked);
  assert.equal(await first, linked);
  assert.equal(await second, linked);
});

test('leaves desktop selection to the user when the default choice is unavailable', async () => {
  const harness = setup(() => undefined);
  const connection = harness.controller.ensureConnection();
  assert.deepEqual(harness.prompts, []);
  assert.equal(harness.controller.getSnapshot().busy, false);
  const choice = harness.controller.choose('injected');
  assert.deepEqual(harness.prompts, ['injected']);
  harness.pending.resolve({ ...linked, connector: 'injected' });
  assert.equal((await connection).connector, 'injected');
  await choice;
});

test('does not start a default connector when a current connection can be reused', async () => {
  let defaults = 0;
  const harness = setup(() => {
    defaults += 1;
    return 'walletConnect';
  });
  harness.setCurrent(linked);
  assert.equal(await harness.controller.ensureConnection(), linked);
  assert.equal(defaults, 0);
  assert.deepEqual(harness.prompts, []);
});

test('cancelling an automatic mobile proposal preserves the lock and disconnects a late approval', async () => {
  const harness = setup(() => 'walletConnect');
  const connection = harness.controller.ensureConnection();
  const cancelled = assert.rejects(connection, WalletConnectionCancelled);
  harness.display(pairingUri);
  harness.controller.cancel();
  await cancelled;
  assert.equal(harness.controller.getSnapshot().open, false);
  assert.equal(harness.controller.getSnapshot().busy, true);
  await assert.rejects(harness.controller.ensureConnection(), WalletConnectionPending);
  assert.equal(harness.controller.getSnapshot().uri, pairingUri);
  await harness.controller.choose('walletConnect');
  assert.deepEqual(harness.prompts, ['walletConnect']);
  harness.pending.resolve(linked);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(harness.disconnects, ['walletConnect']);
  assert.equal(harness.controller.getSnapshot().busy, false);
  assert.equal(harness.controller.getSnapshot().open, false);
  assert.equal(harness.controller.getSnapshot().uri, null);
});

test('a rejected cancelled automatic proposal releases the pending lock without a second failure', async () => {
  let automatic = true;
  const harness = setup(() => (automatic ? 'walletConnect' : undefined));
  const connection = harness.controller.ensureConnection();
  const cancelled = assert.rejects(connection, WalletConnectionCancelled);
  harness.controller.cancel();
  await cancelled;
  harness.pending.reject(new Error('Wallet rejected abandoned proposal'));
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(harness.controller.getSnapshot().busy, false);
  assert.equal(harness.controller.getSnapshot().error, null);
  automatic = false;
  const retry = harness.controller.ensureConnection();
  const retryFailure = assert.rejects(retry, WalletConnectionCancelled);
  assert.equal(harness.controller.getSnapshot().open, true);
  harness.controller.cancel();
  await retryFailure;
  assert.deepEqual(harness.prompts, ['walletConnect']);
});

test('uses an already connected wallet without opening a second prompt', async () => {
  const harness = setup();
  harness.setCurrent(linked);
  assert.equal(await harness.controller.ensureConnection(), linked);
  assert.equal(harness.controller.getSnapshot().open, false);
  assert.deepEqual(harness.prompts, []);
});

test('shares one pending connection between consumers and ignores duplicate connector selections', async () => {
  const harness = setup();
  const first = harness.controller.ensureConnection();
  const second = harness.controller.ensureConnection();
  assert.equal(first, second);
  const choice = harness.controller.choose('walletConnect');
  await harness.controller.choose('injected');
  assert.deepEqual(harness.prompts, ['walletConnect']);
  assert.equal(harness.controller.getSnapshot().busy, true);
  harness.pending.resolve(linked);
  assert.equal(await first, linked);
  assert.equal(await second, linked);
  await choice;
  assert.equal(harness.controller.getSnapshot().open, false);
});

test('publishes pairing URI updates only while the same attempt remains active', async () => {
  const harness = setup();
  const snapshots: Array<ReturnType<typeof harness.controller.getSnapshot>> = [];
  const unsubscribe = harness.controller.subscribe(() =>
    snapshots.push(harness.controller.getSnapshot()),
  );
  const connection = harness.controller.ensureConnection();
  const choice = harness.controller.choose('walletConnect');
  harness.display(pairingUri);
  assert.equal(harness.controller.getSnapshot().uri, pairingUri);
  harness.pending.resolve(linked);
  await connection;
  await choice;
  harness.display(`${pairingUri}&late=true`);
  assert.equal(harness.controller.getSnapshot().uri, null);
  assert.ok(snapshots.some((state) => state.uri === pairingUri && state.busy));
  unsubscribe();
  const count = snapshots.length;
  harness.controller.cancel();
  assert.equal(snapshots.length, count);
});

test('cancelling before wallet selection rejects consumers and allows a fresh selection', async () => {
  const harness = setup();
  const first = harness.controller.ensureConnection();
  const firstFailure = assert.rejects(first, WalletConnectionCancelled);
  harness.controller.cancel();
  await firstFailure;
  const retry = harness.controller.ensureConnection();
  assert.notEqual(first, retry);
  assert.equal(harness.controller.getSnapshot().open, true);
  const choice = harness.controller.choose('walletConnect');
  harness.pending.resolve(linked);
  assert.equal(await retry, linked);
  await choice;
});

test('cancelled published proposal remains locked and reopens its original pairing until the late approval is disconnected', async () => {
  const harness = setup();
  const connection = harness.controller.ensureConnection();
  const cancelled = assert.rejects(connection, WalletConnectionCancelled);
  const choice = harness.controller.choose('walletConnect');
  harness.display(pairingUri);
  harness.controller.cancel();
  await cancelled;
  assert.equal(harness.controller.getSnapshot().open, false);
  assert.equal(harness.controller.getSnapshot().busy, true);
  assert.equal(harness.controller.getSnapshot().uri, pairingUri);
  harness.display(`${pairingUri}&late=true`);
  assert.equal(harness.controller.getSnapshot().uri, pairingUri);
  await assert.rejects(harness.controller.ensureConnection(), WalletConnectionPending);
  assert.equal(harness.controller.getSnapshot().open, true);
  assert.equal(harness.controller.getSnapshot().uri, pairingUri);
  assert.ok(harness.controller.getSnapshot().error instanceof WalletConnectionPending);
  await harness.controller.choose('injected');
  assert.deepEqual(harness.prompts, ['walletConnect']);
  harness.pending.resolve(linked);
  await choice;
  assert.deepEqual(harness.disconnects, ['walletConnect']);
  assert.equal(harness.controller.getSnapshot().open, false);
  assert.equal(harness.controller.getSnapshot().busy, false);
  assert.equal(harness.controller.getSnapshot().uri, null);
  const retry = harness.controller.ensureConnection();
  const retryFailure = assert.rejects(retry, WalletConnectionCancelled);
  assert.equal(harness.controller.getSnapshot().open, true);
  harness.controller.cancel();
  await retryFailure;
});

test('a rejected cancelled proposal releases its lock and does not report a second consumer failure', async () => {
  const harness = setup();
  const connection = harness.controller.ensureConnection();
  const cancelled = assert.rejects(connection, WalletConnectionCancelled);
  const choice = harness.controller.choose('walletConnect');
  harness.controller.cancel();
  await cancelled;
  harness.pending.reject(new Error('Wallet rejected abandoned proposal'));
  await choice;
  assert.equal(harness.controller.getSnapshot().busy, false);
  assert.equal(harness.controller.getSnapshot().error, null);
  const retry = harness.controller.ensureConnection();
  const retryFailure = assert.rejects(retry, WalletConnectionCancelled);
  assert.equal(harness.controller.getSnapshot().open, true);
  harness.controller.cancel();
  await retryFailure;
});

test('wallet rejection preserves the original error and releases the connection owner for retry', async () => {
  const harness = setup();
  const error = new Error('User rejected pairing');
  const connection = harness.controller.ensureConnection();
  const rejection = assert.rejects(connection, (candidate) => candidate === error);
  const choice = harness.controller.choose('walletConnect');
  harness.pending.reject(error);
  await rejection;
  await choice;
  assert.equal(harness.controller.getSnapshot().error, error);
  harness.display(pairingUri);
  assert.equal(harness.controller.getSnapshot().uri, null);
  const retry = harness.controller.ensureConnection();
  assert.equal(harness.controller.getSnapshot().error, null);
  const retryFailure = assert.rejects(retry, WalletConnectionCancelled);
  harness.controller.cancel();
  await retryFailure;
});
