import assert from 'node:assert/strict';
import test from 'node:test';

import type { PaymentRequirements } from '@x402/core/types';
import { custom, decodeFunctionData, type Hex, keccak256, parseAbi, toHex } from 'viem';
import { giwaSepolia } from 'viem/chains';

import { BoutletExactEvmScheme } from './boutlet-exact-evm-scheme';

const payer = `0x${'1'.repeat(40)}` as const;
const router = `0x${'2'.repeat(40)}` as const;
const token = `0x${'3'.repeat(40)}` as const;
const nonce = `0x${'4'.repeat(64)}` as Hex;
const signature = `0x${'5'.repeat(130)}` as Hex;
const v1Abi = parseAbi([
  'function settlementNonce(bytes32 postId, bytes32 paywallKey, bytes32 purchaseId, address creator, address payer, uint256 value, uint256 validAfter, uint256 validBefore) view returns (bytes32)',
]);
const v2Abi = parseAbi([
  'function settlementNonce(bytes32 postId, bytes32 paywallKey, bytes32 purchaseId, bytes32 checkoutId, address creator, address payer, uint256 value, uint256 validAfter, uint256 validBefore) view returns (bytes32)',
]);
function fixture(expiresAt?: unknown, routerVersion: 1 | 2 = 1) {
  const calls = { nonce: [] as (readonly unknown[])[], signed: [] as any[] };
  const transport = custom(
    {
      request: async ({ method, params }: any) => {
        if (method === 'eth_getBlockByNumber')
          return {
            number: '0x1',
            timestamp: '0x3e8',
            hash: `0x${'6'.repeat(64)}`,
            transactions: [],
          };
        if (method === 'eth_call') {
          const decoded = decodeFunctionData({
            abi: routerVersion === 2 ? v2Abi : v1Abi,
            data: params[0].data,
          });
          calls.nonce = [...calls.nonce, decoded.args ?? []];
          return nonce;
        }
        throw new Error(`Unexpected RPC request: ${method}`);
      },
    },
    { retryCount: 0 },
  );
  const signer = {
    address: payer,
    signTypedData: async (args: any) => {
      calls.signed.push(args);
      return signature;
    },
  };
  const scheme = new BoutletExactEvmScheme(signer, giwaSepolia, transport);
  const requirement: PaymentRequirements = {
    scheme: 'boutlet-exact',
    network: `eip155:${giwaSepolia.id}`,
    amount: '1000000',
    asset: token,
    payTo: router,
    maxTimeoutSeconds: 300,
    extra: {
      authorizationType: 'ReceiveWithAuthorization',
      nonceScheme:
        routerVersion === 2 ? 'boutlet-settlement-v2' : 'boutlet-settlement-v1',
      ...(routerVersion === 2 ? { routerVersion, checkoutId: 'checkout' } : {}),
      postId: 'post',
      paywallKey: 'paid',
      purchaseId: 'purchase',
      creator: payer,
      name: 'Test USDC',
      version: '2',
      ...(expiresAt !== undefined ? { authorizationExpiresAt: expiresAt } : {}),
    },
  };
  return { calls, pay: () => scheme.createPaymentPayload(2, requirement) };
}

test('absolute sale cutoff binds the same validBefore in router nonce, typed signature and authorization', async () => {
  const f = fixture('1030');
  const payload = await f.pay();
  assert.equal(f.calls.nonce.length, 1);
  assert.equal(f.calls.signed.length, 1);
  assert.equal(f.calls.nonce[0][7], 1030n);
  assert.equal(f.calls.signed[0].message.validBefore, 1030n);
  assert.equal((payload.payload as any).authorization.validBefore, '1030');
  assert.equal((payload.payload as any).authorization.nonce, nonce);
});

test('no cap and a later cap preserve the existing maximum authorization window', async () => {
  for (const cap of [undefined, '9999']) {
    const f = fixture(cap);
    const payload = await f.pay();
    assert.equal(f.calls.nonce[0][7], 1290n);
    assert.equal(f.calls.signed[0].message.validBefore, 1290n);
    assert.equal((payload.payload as any).authorization.validBefore, '1290');
  }
});

test('malformed, zero and expired caps fail before nonce construction or wallet signing', async () => {
  for (const cap of ['', null, 1234, 'not-a-time', '-1', '1.5', '0', '999', '1000']) {
    const f = fixture(cap);
    await assert.rejects(
      f.pay(),
      /Invalid payment authorization expiry|Payment authorization has expired/,
    );
    assert.equal(f.calls.nonce.length, 0, String(cap));
    assert.equal(f.calls.signed.length, 0, String(cap));
  }
});

test('V3 checkout signs the token-specific router nonce bound to checkoutId', async () => {
  const f = fixture('1030', 2);
  const payload = await f.pay();
  assert.equal(f.calls.nonce.length, 1);
  assert.equal(f.calls.nonce[0].length, 9);
  assert.equal(f.calls.nonce[0][3], keccak256(toHex('checkout')));
  assert.equal(f.calls.nonce[0][8], 1030n);
  assert.equal((payload.payload as any).authorization.to, router);
  assert.equal(f.calls.signed[0].domain.verifyingContract, token);
});
