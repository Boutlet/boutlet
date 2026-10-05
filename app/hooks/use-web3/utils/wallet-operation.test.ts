import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import type { Address, Hex } from 'viem';
import { createConfig, http } from 'wagmi';
import { connect } from 'wagmi/actions';
import { mainnet } from 'wagmi/chains';
import { mock } from 'wagmi/connectors';

import { buildX402EvmSigner } from './build-x402-signer';
import {
  assertOperationWallet,
  getOperationWalletClient,
  requestOperationWallet,
} from './wallet-operation';

const address = '0x1234567890123456789012345678901234567890' as Address;
const other = '0x2234567890123456789012345678901234567890' as Address;
const signature = `0x${'11'.repeat(65)}` as Hex;
const typedData = {
  domain: { name: 'Token', version: '1', chainId: 1 },
  types: { Authorization: [{ name: 'from', type: 'address' }] },
  primaryType: 'Authorization',
  message: { from: address },
};

async function fixture(t: TestContext) {
  const calls: { method: string; params?: readonly unknown[] }[] = [];
  let accounts: readonly Address[] = [address];
  const config = createConfig({
    chains: [mainnet],
    transports: { [mainnet.id]: http() },
    storage: null,
    multiInjectedProviderDiscovery: false,
    connectors: [mock({ accounts: [address] })],
  });
  const connector = config.connectors[0];
  t.mock.method(connector, 'getProvider', async () => ({
    async request(args: { method: string; params?: readonly unknown[] }) {
      calls.push(args);
      if (args.method === 'eth_chainId') return '0x1';
      if (args.method === 'eth_accounts' || args.method === 'eth_requestAccounts')
        return accounts;
      if (args.method === 'eth_signTypedData_v4') return signature;
      throw new Error(`Unexpected RPC ${args.method}`);
    },
  }));
  await connect(config, { connector });
  return {
    calls,
    config,
    wallet: { address, connector },
    changeAccount() {
      accounts = [other];
      connector.onAccountsChanged([other]);
    },
  };
}

test('an active connector signs x402 without any injected browser provider', async (t) => {
  const f = await fixture(t);
  const client = await getOperationWalletClient(f.config, f.wallet, mainnet.id);
  let opened = 0;
  let closed = 0;
  const signer = buildX402EvmSigner(client, address, {
    assertCurrent: () => assertOperationWallet(f.config, f.wallet, mainnet.id),
    request: (task) =>
      requestOperationWallet(
        f.config,
        f.wallet,
        () => {
          opened++;
          return () => {
            closed++;
          };
        },
        task,
        mainnet.id,
      ),
  });
  assert.equal(await signer.signTypedData(typedData), signature);
  assert.equal(opened, 1);
  assert.equal(closed, 1);
  const signed = f.calls.find((call) => call.method === 'eth_signTypedData_v4');
  assert.equal(signed?.params?.[0], address);
  assert.equal(Number(JSON.parse(String(signed?.params?.[1])).domain.chainId), 1);
});

test('an account changed during preparation never receives the old payment signature prompt', async (t) => {
  const f = await fixture(t);
  const client = await getOperationWalletClient(f.config, f.wallet, mainnet.id);
  const signer = buildX402EvmSigner(client, address, {
    assertCurrent: () => assertOperationWallet(f.config, f.wallet, mainnet.id),
    request: (task) => task(),
  });
  f.changeAccount();
  await assert.rejects(signer.signTypedData(typedData), /connection changed/);
  assert.ok(!f.calls.some((call) => call.method === 'eth_signTypedData_v4'));
});

test('wrong network, connector, or disconnected snapshots cannot request the wallet', async (t) => {
  const f = await fixture(t);
  assert.throws(
    () => assertOperationWallet(f.config, f.wallet, 8453),
    /connection changed/,
  );
  assert.throws(
    () =>
      assertOperationWallet(f.config, {
        ...f.wallet,
        connector: { ...f.wallet.connector, uid: 'different' },
      }),
    /connection changed/,
  );
  f.config.setState((state) => ({
    ...state,
    status: 'disconnected',
    current: null,
  }));
  await assert.rejects(
    getOperationWalletClient(f.config, f.wallet, 1),
    /connection changed/,
  );
});

test('an outstanding wallet prompt stays locked until rejection and closes its confirmation UI', async (t) => {
  const f = await fixture(t);
  let reject!: (reason: Error) => void;
  let closed = 0;
  const pending = requestOperationWallet(
    f.config,
    f.wallet,
    () => () => {
      closed++;
    },
    () =>
      new Promise<never>((_resolve, rejectRequest) => {
        reject = rejectRequest;
      }),
    1,
  );
  await Promise.resolve();
  await assert.rejects(
    requestOperationWallet(
      f.config,
      f.wallet,
      () => () => {},
      async () => 'second',
      1,
    ),
    /already pending/,
  );
  reject(new Error('User rejected request'));
  await assert.rejects(pending, /User rejected/);
  assert.equal(closed, 1);
  assert.equal(
    await requestOperationWallet(
      f.config,
      f.wallet,
      () => () => {},
      async () => 'retry',
      1,
    ),
    'retry',
  );
});

test('a transaction hash remains available for reporting when the account changes after broadcast', async (t) => {
  const f = await fixture(t);
  const hash = `0x${'22'.repeat(32)}` as Hex;
  const result = await requestOperationWallet(
    f.config,
    f.wallet,
    () => () => {},
    async () => {
      f.changeAccount();
      return hash;
    },
    1,
  );
  assert.equal(result, hash);
});
