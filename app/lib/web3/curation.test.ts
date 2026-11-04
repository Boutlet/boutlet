import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decodeFunctionData, zeroAddress } from 'viem';

import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { CURATION_REVENUE_POLICY } from '~/lib/curation-revenue-policy';

import {
  CURATION_VAULT_V3_ABI,
  curationReserveStatus,
  curationWeightShare,
  encodeCurationActionCall,
  publicCurationRewardRows,
  readCurationOnchainState,
} from './curation';

const vaultAddress = '0xc75ab962f420b4a4d5c2bc9d52d5b568fb6043c1';
const tokenAddress = '0xcb186a74921d821210d60edee0423bd11e90c3ec';
const boutAddress = '0x72b318486e36a8df827881f930ae6efb77404fba';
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

describe('V3 curation', () => {
  it('reads token-specific rewards after exit without an active position', async () => {
    const original = details();
    const v3: PostCurationDetails = {
      ...original,
      revenuePolicy: CURATION_REVENUE_POLICY,
      pool: { ...original.pool, contractVersion: 3, tokenAddress: null },
      contracts: { ...original.contracts, tokenAddress: null },
      stakeAssets: [
        {
          symbol: 'BOUT',
          address: boutAddress,
          decimals: 18,
          permit: true,
          eip712Name: 'BOUT',
          eip712Version: '1',
          minStakeAtomic: '1000000000000000000',
          maxStakeAtomic: '100000000000000000000',
        },
      ],
      rewardAssets: [
        { symbol: 'tUSDC', address: tokenAddress, decimals: 6 },
        { symbol: 'BOUT', address: boutAddress, decimals: 18 },
      ],
    };
    const observed: bigint[] = [];
    const client = {
      async getBlock() {
        return { number: 456n, timestamp: 1_800_000_000n };
      },
      async multicall(args: {
        blockNumber: bigint;
        contracts: readonly { functionName: string }[];
      }) {
        observed.push(args.blockNumber);
        if (args.contracts[0]?.functionName === 'pools')
          return [
            [creatorAddress, zeroAddress, 0n, 0n, 0n, 0n, 0n],
            false,
            3600n,
            zeroAddress,
            [true, 1_000_000_000_000_000_000n, 100_000_000_000_000_000_000n],
            [0n, 0n],
            2n,
            604800n,
            [0n, 0n, 0n, 1_000_000n, 0n, 0n],
            [500_000_000_000_000_000n, 0n, 0n, 500_000_000_000_000_000n, 0n, 0n],
          ];
        return [[0n, 0n, 0n, 0n, 0], 8n, 25n, 2_000_000_000_000_000_000n, 0n, 4n];
      },
    };
    const state = await readCurationOnchainState(client, v3, {
      stakeTokenAddress: boutAddress,
    });
    assert.deepEqual(observed, [456n, 456n]);
    assert.equal(state.pool.stakeTokenAddress, null);
    assert.equal(state.pool.creatorAddress.toLowerCase(), creatorAddress);
    assert.equal(state.rewardPools[1].queuedReserveAtomic, 500_000_000_000_000_000n);
    assert.equal(state.limits.minStakeAtomic, 1_000_000_000_000_000_000n);
    assert.equal(state.position?.state, 'NONE');
    assert.deepEqual(
      state.position?.rewards.map((reward) => reward.pendingAtomic),
      [8n, 25n],
    );
  });

  it('shows a paid-but-unlocked reserve publicly, and rejects an old policy', async () => {
    const v3 = details();
    v3.pool.contractVersion = 3;
    v3.pool.tokenAddress = null;
    v3.contracts.tokenAddress = null;
    v3.account = null;
    v3.revenuePolicy = CURATION_REVENUE_POLICY;
    v3.rewardAssets = [{ symbol: 'BOUT', address: boutAddress, decimals: 18 }];
    const client = {
      async getBlock() {
        return { number: 789n, timestamp: 1_800_000_000n };
      },
      async multicall(args: { contracts: readonly { functionName: string }[] }) {
        assert.deepEqual(
          args.contracts.map((call) => call.functionName),
          [
            'pools',
            'paused',
            'withdrawalCooldown',
            'stakeTokenOf',
            'postStakeBounds',
            'REVENUE_POLICY',
            'RESERVE_RELEASE_DURATION',
            'previewRewardPool',
          ],
        );
        return [
          [creatorAddress, zeroAddress, 0n, 0n, 0n, 0n, 0n],
          false,
          3600n,
          zeroAddress,
          [0n, 0n],
          2n,
          604800n,
          [700_000_000_000_000_000n, 0n, 0n, 700_000_000_000_000_000n, 0n, 0n],
        ];
      },
    };
    const state = await readCurationOnchainState(client, v3);
    assert.equal(state.account, null);
    assert.equal(state.pool.stakeTokenAddress, null);
    assert.equal(state.rewardPools[0].queuedReserveAtomic, 700_000_000_000_000_000n);
    assert.equal(curationReserveStatus(state.rewardPools[0], 0n), 'WAITING_FOR_STAKE');
    assert.equal(curationWeightShare(7n, 10n), '70.00%');
    assert.equal(curationWeightShare(0n, 10n), null);
    assert.equal(
      curationReserveStatus(
        { ...state.rewardPools[0], queuedReserveAtomic: 0n, streamRemainingAtomic: 7n },
        0n,
      ),
      'PAUSED',
    );
    assert.equal(
      curationReserveStatus(
        { ...state.rewardPools[0], queuedReserveAtomic: 0n, streamRemainingAtomic: 7n },
        1n,
      ),
      'ACTIVE',
    );
    const live = publicCurationRewardRows(v3, state);
    assert.equal(live[0].source, 'LIVE_CHAIN');
    assert.equal(live[0].queuedReserveAtomic, 700_000_000_000_000_000n);
    v3.rewardPools = [
      {
        tokenAddress: boutAddress,
        tokenSymbol: 'BOUT',
        tokenDecimals: 18,
        queuedReserveAtomic: '7',
        streamRemainingAtomic: '3',
        remainingActiveSeconds: 604800,
        totalFundedAtomic: '10',
        totalAllocatedAtomic: '0',
        totalClaimedAtomic: '0',
        source: 'INDEXED_DB',
      },
    ];
    const snapshot = publicCurationRewardRows(v3, null);
    assert.equal(snapshot[0].source, 'INDEXED_DB');
    assert.equal(snapshot[0].queuedReserveAtomic, 7n);
    assert.equal(snapshot[0].status, 'PAUSED');
    assert.equal(publicCurationRewardRows(v3, state)[0].source, 'LIVE_CHAIN');
    v3.rewardPools[0].queuedReserveAtomic = '1e18';
    assert.deepEqual(publicCurationRewardRows(v3, null), []);
    v3.revenuePolicy = null;
    assert.equal(
      (await readCurationOnchainState(client, v3)).pool.stakeTokenAddress,
      null,
    );
    v3.revenuePolicy = {
      ...CURATION_REVENUE_POLICY,
      platformBps: 0,
    } as unknown as PostCurationDetails['revenuePolicy'];
    await assert.rejects(
      readCurationOnchainState(client, v3),
      /Unsupported curation revenue policy/,
    );
    v3.revenuePolicy = null;
    const oldClient = {
      ...client,
      async multicall(args: { contracts: readonly { functionName: string }[] }) {
        const results = await client.multicall(args);
        results[5] = 1n;
        return results;
      },
    };
    await assert.rejects(
      readCurationOnchainState(oldClient, v3),
      /Unsupported on-chain curation revenue policy/,
    );
  });

  it('encodes a token-scoped claim while preserving a principal-only exit', () => {
    const claim = decodeFunctionData({
      abi: CURATION_VAULT_V3_ABI,
      data: encodeCurationActionCall('CLAIM', postId, {
        contractVersion: 3,
        rewardTokenAddress: boutAddress,
      }),
    });
    assert.equal(claim.functionName, 'claim');
    assert.deepEqual([claim.args[0], claim.args[1].toLowerCase()], [postId, boutAddress]);
    const exit = decodeFunctionData({
      abi: CURATION_VAULT_V3_ABI,
      data: encodeCurationActionCall('FINALIZE_EXIT', postId, { contractVersion: 3 }),
    });
    assert.equal(exit.functionName, 'finalizeExit');
    assert.deepEqual(exit.args, [postId]);
  });
});
