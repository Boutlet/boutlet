import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Address, decodeFunctionData, keccak256, toBytes } from 'viem';

import type {
  SupportAction,
  SupportPreparation,
} from '../api/curation/unified-curation.api';
import {
  parseSupportAmount,
  SUPPORT_ABI,
  supportCall,
  validateSupportPreparation,
} from './support-curation';
const vault = '0x1111111111111111111111111111111111111111' as Address;
const token = '0x2222222222222222222222222222222222222222' as Address;
const address = '0x3333333333333333333333333333333333333333' as Address;
const context = {
  poolId: 'pool',
  chainId: 91342,
  vaultAddress: vault,
  postKey: keccak256(toBytes('post')),
  asset: { address: token, symbol: 'BOUT', decimals: 18 },
};
const expected = {
  ...context,
  postId: 'post',
  accountId: 'account',
  address,
  action: 'STAKE' as const,
  amountAtomic: '100',
};
function preparation(): SupportPreparation {
  return {
    ...context,
    prepareId: 'prepare',
    account: { id: 'account', address },
    action: 'STAKE',
    amountAtomic: '100',
    expiresAt: new Date(2000).toISOString(),
    transaction: { from: address, to: vault, data: supportCall('STAKE', context, '100') },
  };
}
describe('support curation wallet safety', () => {
  it('converts exact decimal amounts without rounding', () => {
    assert.equal(parseSupportAmount('1.000001', 6), '1000001');
    assert.equal(parseSupportAmount('0.000000000000000001', 18), '1');
    for (const value of ['0', '-1', '1e3', '1.0000001', 'NaN', ''])
      assert.throws(() => parseSupportAmount(value, 6));
    assert.throws(() => parseSupportAmount((2n ** 256n).toString(), 0));
  });
  it('encodes stake and partial exit locally', () => {
    for (const [action, name] of [
      ['STAKE', 'stake'],
      ['REQUEST_EXIT', 'requestExit'],
      ['CANCEL_EXIT', 'cancelExit'],
      ['FINALIZE_EXIT', 'finalizeExit'],
    ] as const) {
      const decoded = decodeFunctionData({
        abi: SUPPORT_ABI,
        data: supportCall(action, context, '100'),
      });
      assert.equal(decoded.functionName, name);
      assert.equal(decoded.args?.[0], context.postKey);
      if (action === 'STAKE' || action === 'REQUEST_EXIT')
        assert.equal(decoded.args?.[1], 100n);
    }
    assert.throws(() => supportCall('UNKNOWN' as SupportAction, context));
  });
  it('accepts the exact intended operation before expiry', () => {
    assert.doesNotThrow(() => validateSupportPreparation(preparation(), expected, 1000));
  });
  it('rejects changed account, network, asset, pool, amount and arbitrary calldata', () => {
    const mutations: ((p: SupportPreparation) => void)[] = [
      (p) => {
        p.chainId = 1;
      },
      (p) => {
        p.poolId = 'another';
      },
      (p) => {
        p.vaultAddress = token;
      },
      (p) => {
        p.asset = { ...p.asset, address: vault };
      },
      (p) => {
        p.asset = { ...p.asset, decimals: 6 };
      },
      (p) => {
        p.account = { ...p.account, id: 'other' };
      },
      (p) => {
        p.account = { ...p.account, address: token };
      },
      (p) => {
        p.amountAtomic = '101';
      },
      (p) => {
        p.action = 'FINALIZE_EXIT';
      },
      (p) => {
        p.postKey = keccak256(toBytes('other'));
      },
      (p) => {
        p.transaction = { ...p.transaction, to: token };
      },
      (p) => {
        p.transaction = { ...p.transaction, from: token };
      },
      (p) => {
        p.transaction = { ...p.transaction, data: supportCall('STAKE', context, '101') };
      },
      (p) => {
        p.expiresAt = 'invalid';
      },
    ];
    for (const mutate of mutations) {
      const p = preparation();
      mutate(p);
      assert.throws(() => validateSupportPreparation(p, expected, 1000));
    }
    assert.throws(() => validateSupportPreparation(preparation(), expected, 2000));
  });
});
