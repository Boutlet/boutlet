import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test, type TestContext } from 'node:test';

import type { Address, EIP1193Provider, Hex } from 'viem';
import { createConfig, http } from 'wagmi';
import { connect } from 'wagmi/actions';
import { mainnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';

import type { WalletChallengeResponse } from '~/hooks/use-web3/types/link-wallet.types';
import { WalletLinkError } from '~/hooks/use-web3/types/link-wallet.types';

import { createWalletLinkWagmiAdapter } from './wallet-link-wagmi';

const address = '0x1234567890123456789012345678901234567890' as Address;
const signature = `0x${'11'.repeat(65)}` as Hex;
const data: WalletChallengeResponse = {
  domain: { name: 'Boutlet', version: '1', chainId: 1 },
  types: {
    WalletLink: [
      { name: 'statement', type: 'string' },
      { name: 'wallet', type: 'address' },
      { name: 'userId', type: 'string' },
      { name: 'nonce', type: 'string' },
      { name: 'issuedAt', type: 'string' },
      { name: 'expiresAt', type: 'string' },
    ],
  },
  primaryType: 'WalletLink',
  message: {
    statement: 'Ownership verification only',
    wallet: address,
    userId: 'viewer',
    nonce: 'nonce',
    issuedAt: '2026-10-05T00:00:00.000Z',
    expiresAt: '2026-10-05T00:05:00.000Z',
  },
};
function setup(
  t: TestContext,
  options: { connectorId?: string; connectorName?: string; isMetaMask?: boolean } = {},
) {
  const calls: { method: string; params?: readonly unknown[] }[] = [];
  const events = new EventEmitter();
  let sign: () => Promise<Hex> = async () => signature;
  const provider = {
    isMetaMask: options.isMetaMask ?? true,
    on: events.on.bind(events),
    removeListener: events.removeListener.bind(events),
    async request(args: { method: string; params?: readonly unknown[] }) {
      calls.push(args);
      switch (args.method) {
        case 'eth_accounts':
        case 'eth_requestAccounts':
          return [address];
        case 'eth_chainId':
          return '0x1';
        case 'wallet_requestPermissions':
          return [
            {
              parentCapability: 'eth_accounts',
              caveats: [{ type: 'restrictReturnedAccounts', value: [address] }],
            },
          ];
        case 'eth_signTypedData_v4':
          return sign();
        default:
          throw new Error(`Unexpected RPC ${args.method}`);
      }
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { ethereum: provider },
  });
  t.after(() => {
    events.removeAllListeners();
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const config = createConfig({
    chains: [mainnet],
    transports: { [mainnet.id]: http() },
    storage: null,
    multiInjectedProviderDiscovery: false,
    connectors: [
      injected({
        target: {
          id: options.connectorId ?? 'metaMask',
          name: options.connectorName ?? 'MetaMask',
          provider: () => provider as unknown as EIP1193Provider,
        },
      }),
    ],
  });
  return {
    calls,
    config,
    setSign(next: typeof sign) {
      sign = next;
    },
  };
}

test('the MetaMask adapter connects and signs the server EIP-712 data without any transaction or network switch', async (t) => {
  const fixture = setup(t);
  const adapter = createWalletLinkWagmiAdapter(fixture.config);
  const connection = await adapter.connect();
  assert.equal(connection.address, address);
  assert.equal(connection.chainId, 1);
  assert.equal(connection.walletProvider, 'metamask');
  assert.equal(await adapter.sign(connection, data), signature);
  const signed = fixture.calls.find((call) => call.method === 'eth_signTypedData_v4');
  assert.equal(signed?.params?.[0], address);
  const typed = JSON.parse(String(signed?.params?.[1]));
  assert.deepEqual(typed.message, data.message);
  assert.equal(typed.primaryType, 'WalletLink');
  assert.equal(typed.domain.name, 'Boutlet');
  assert.ok(
    !fixture.calls.some((call) =>
      /Transaction|switchEthereumChain|addEthereumChain/.test(call.method),
    ),
  );
  const requests = fixture.calls.filter(
    (call) => call.method === 'wallet_requestPermissions',
  ).length;
  assert.deepEqual(await adapter.connect(), connection);
  assert.equal(
    fixture.calls.filter((call) => call.method === 'wallet_requestPermissions').length,
    requests,
  );
});

test('a wallet prompt remains locked across adapters until it settles, even if its owning dialog closes', async (t) => {
  const fixture = setup(t);
  const first = createWalletLinkWagmiAdapter(fixture.config);
  const connection = await first.connect();
  let finish!: (result: Hex) => void;
  fixture.setSign(
    () =>
      new Promise<Hex>((resolve) => {
        finish = resolve;
      }),
  );
  const prompt = first.sign(connection, data);
  await new Promise<void>((resolve) => setImmediate(resolve));
  const reopened = createWalletLinkWagmiAdapter(fixture.config);
  const busy = (cause: unknown) =>
    cause instanceof WalletLinkError && cause.code === 'REQUEST_PENDING';
  await assert.rejects(reopened.connect(), busy);
  await assert.rejects(reopened.sign(connection, data), busy);
  assert.equal(
    fixture.calls.filter((call) => call.method === 'eth_signTypedData_v4').length,
    1,
  );
  finish(signature);
  await prompt;
  assert.deepEqual(await reopened.connect(), connection);
});

test('a stale connector snapshot cannot sign through a different provider', async (t) => {
  const fixture = setup(t);
  const adapter = createWalletLinkWagmiAdapter(fixture.config);
  const connection = await adapter.connect();
  assert.throws(
    () => adapter.sign({ ...connection, connectorUid: 'different-provider' }, data),
    /connection changed/,
  );
  assert.equal(
    fixture.calls.filter((call) => call.method === 'eth_signTypedData_v4').length,
    0,
  );
});

test('an already connected generic injected MetaMask is identified from its actual provider', async (t) => {
  const fixture = setup(t, { connectorId: 'injected', connectorName: 'Injected' });
  await connect(fixture.config, { connector: fixture.config.connectors[0] });
  const adapter = createWalletLinkWagmiAdapter(fixture.config);
  const connection = await adapter.connect();
  assert.equal(connection.walletProvider, 'metamask');
  assert.equal(connection.connectorUid, fixture.config.connectors[0].uid);
  assert.equal(adapter.getConnection()?.walletProvider, undefined);
  assert.equal(await adapter.sign(connection, data), signature);
});

test('a generic connector called MetaMask is not accepted without a MetaMask provider', async (t) => {
  const fixture = setup(t, {
    connectorId: 'injected',
    connectorName: 'MetaMask',
    isMetaMask: false,
  });
  await connect(fixture.config, { connector: fixture.config.connectors[0] });
  const adapter = createWalletLinkWagmiAdapter(fixture.config);
  await assert.rejects(adapter.connect());
  assert.equal(
    fixture.calls.filter((call) => call.method === 'eth_signTypedData_v4').length,
    0,
  );
});

test('changing the connection during provider confirmation cannot label or sign the new wallet', async (t) => {
  const fixture = setup(t);
  await connect(fixture.config, { connector: fixture.config.connectors[0] });
  let finish!: (provider: { isMetaMask: true }) => void;
  t.mock.method(
    fixture.config.connectors[0],
    'getProvider',
    () => new Promise<{ isMetaMask: true }>((resolve) => (finish = resolve)),
  );
  const adapter = createWalletLinkWagmiAdapter(fixture.config);
  const task = adapter.connect();
  fixture.config.setState((state) => ({
    ...state,
    status: 'disconnected',
    current: null,
  }));
  finish({ isMetaMask: true });
  await assert.rejects(
    task,
    (cause: unknown) =>
      cause instanceof WalletLinkError && cause.code === 'ACCOUNT_MISMATCH',
  );
  assert.equal(
    fixture.calls.filter((call) => call.method === 'eth_signTypedData_v4').length,
    0,
  );
});
