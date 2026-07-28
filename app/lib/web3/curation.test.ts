import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';

import { readCurationOnchainState } from './curation';

const vaultAddress = '0xc75ab962f420b4a4d5c2bc9d52d5b568fb6043c1';
const tokenAddress = '0xcb186a74921d821210d60edee0423bd11e90c3ec';
const creatorAddress = '0xf72b318486e36a8df827881f930ae6efb77404fb';
const curatorAddress = '0x44eb56e4e00e2b42630d1ca37279d01525e6ec83';
const postId = `0x${'12'.repeat(32)}` as const;

function details(): PostCurationDetails {
  return {
    enabled: true,
    disabledReason: null,
    source: 'INDEXED_DB',
    requiresClientOnchainReads: true,
    post: { id: 'post-id', status: 'PUBLISHED', accessMode: 'PREMIUM' },
    network: {
      network: 'GIWA_SEPOLIA',
      caip: 'eip155:91342',
      chainId: 91342,
    },
    contracts: {
      vaultAddress,
      routerAddress: creatorAddress,
      tokenAddress,
    },
    limits: null,
    pool: {
      id: 'pool-id',
      postId: 'post-id',
      status: 'REGISTERED',
      network: 'GIWA_SEPOLIA',
      caip: 'eip155:91342',
      chainId: 91342,
      vaultAddress,
      routerAddress: creatorAddress,
      tokenAddress,
      contractVersion: 2,
      vaultEip712Version: '2',
      tokenEip712Name: 'USD Coin',
      tokenEip712Version: '2',
      tokenDecimals: 6,
      postId32: postId,
      creatorAddress,
      firstStakeTxHash: null,
      registeredAt: null,
      failReason: null,
      totalPrincipalAtomic: '0',
      totalWeightAtomic: '0',
      activeStakerCount: 0,
      curatorAccruedAtomic: '0',
      curatorClaimedAtomic: '0',
      lastSequence: 0,
      lastStakedAt: null,
      lastIndexedBlock: null,
      lastIndexedBlockHash: null,
      lastReconciledAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    chainPool: null,
    account: {
      id: 'account-id',
      address: curatorAddress,
      balanceAtomic: null,
      allowanceAtomic: null,
      permitNonce: null,
      isContractAccount: null,
    },
    position: null,
    latestAuthorization: null,
  };
}

describe('readCurationOnchainState', () => {
  it('reads pool, token and position values at one pinned block', async () => {
    const observedBlockNumbers: bigint[] = [];
    const client = {
      async getBlock() {
        return { number: 123n, timestamp: 1_800_000_000n };
      },
      async multicall(args: {
        blockNumber: bigint;
        contracts: readonly { functionName: string }[];
      }) {
        observedBlockNumbers.push(args.blockNumber);
        if (args.contracts[0]?.functionName === 'pools') {
          return [
            [creatorAddress, 100n, 3n, 2n, 1_000_000n, 1_500_000n, 2_000_000n, 0n],
            false,
            10_000n,
            1_000_000n,
            3_600n,
          ];
        }
        return [[100_000n, 150_000n, 1n, 2n, 3n, 0n, 1], 25_000n, 500_000n, 200_000n, 7n];
      },
    };

    const state = await readCurationOnchainState(client, details());

    assert.deepEqual(observedBlockNumbers, [123n, 123n]);
    assert.equal(state.pool.totalPrincipalAtomic, 1_000_000n);
    assert.equal(state.limits.minStakeAtomic, 10_000n);
    assert.equal(state.account?.allowanceAtomic, 200_000n);
    assert.equal(state.account?.permitNonce, 7n);
    assert.equal(state.position?.state, 'ACTIVE');
    assert.equal(state.position?.pendingRewardAtomic, 25_000n);
  });
});
