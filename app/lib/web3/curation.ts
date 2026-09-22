import {
  type Address,
  encodeFunctionData,
  getAddress,
  type Hex,
  parseAbi,
  zeroAddress,
} from 'viem';
import { giwaSepolia } from 'wagmi/chains';

import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { uiText } from '~/lib/i18n';

export const CURATION_VAULT_ABI = parseAbi([
  'function paused() view returns (bool)',
  'function minStake() view returns (uint256)',
  'function maxStakePerPosition() view returns (uint256)',
  'function withdrawalCooldown() view returns (uint64)',
  'function pools(bytes32 postId) view returns (address creator, uint64 registeredAt, uint64 lastSequence, uint64 activeStakerCount, uint256 totalPrincipal, uint256 totalWeight, uint256 accRewardPerWeight, uint256 rewardRemainder)',
  'function positions(bytes32 postId, address curator) view returns (uint256 amount, uint256 weight, uint256 rewardDebt, uint256 pendingRewards, uint64 sequence, uint64 withdrawalAvailableAt, uint8 state)',
  'function pendingReward(bytes32 postId, address curator) view returns (uint256)',
  'function stake(bytes32 postId, address creator, uint256 amount, uint256 deadline, bytes32 nonce, bytes signature)',
  'function stakeWithPermit(bytes32 postId, address creator, uint256 amount, uint256 deadline, bytes32 nonce, bytes signature, uint256 permitDeadline, uint8 v, bytes32 r, bytes32 s)',
  'function claim(bytes32 postId)',
  'function requestExit(bytes32 postId)',
  'function finalizeExit(bytes32 postId)',
  'function emergencyExit(bytes32 postId)',
]);

export const CURATION_TOKEN_ABI = parseAbi([
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function nonces(address owner) view returns (uint256)',
]);

export type CurationPositionState = 'NONE' | 'ACTIVE' | 'WITHDRAWING' | 'UNKNOWN';

export type CurationTransactionAction =
  | 'CLAIM'
  | 'REQUEST_EXIT'
  | 'FINALIZE_EXIT'
  | 'EMERGENCY_EXIT';

export type CurationContractContext = {
  chainId: typeof giwaSepolia.id;
  vaultAddress: Address;
  tokenAddress: Address;
  postId: Hex;
  creatorAddress: Address;
  curatorAddress: Address | null;
};

export type CurationOnchainState = {
  blockNumber: bigint;
  blockTimestampSeconds: bigint;
  pool: {
    creatorAddress: Address;
    registeredAtSeconds: bigint;
    lastSequence: bigint;
    activeStakerCount: bigint;
    totalPrincipalAtomic: bigint;
    totalWeightAtomic: bigint;
    accRewardPerWeight: bigint;
    rewardRemainder: bigint;
  };
  limits: {
    minStakeAtomic: bigint;
    maxStakePerPositionAtomic: bigint;
    withdrawalCooldownSeconds: bigint;
    tokenDecimals: number;
    paused: boolean;
  };
  account: {
    address: Address;
    balanceAtomic: bigint;
    allowanceAtomic: bigint;
    permitNonce: bigint;
  } | null;
  position: {
    state: CurationPositionState;
    amountAtomic: bigint;
    weightAtomic: bigint;
    rewardDebtAtomic: bigint;
    checkpointedRewardsAtomic: bigint;
    sequence: bigint;
    pendingRewardAtomic: bigint;
    withdrawalAvailableAtSeconds: bigint;
  } | null;
};

type ContractCall = {
  account?: Address;
  address: Address;
  abi: readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
};

type CurationRpcClient = {
  getBlock(args: {
    blockTag: 'latest';
  }): Promise<{ number: bigint | null; timestamp: bigint }>;
  multicall(args: {
    allowFailure: false;
    blockNumber: bigint;
    contracts: readonly ContractCall[];
  }): Promise<readonly unknown[]>;
  simulateContract(args: ContractCall): Promise<unknown>;
};

type PoolResult = readonly [
  creatorAddress: Address,
  registeredAtSeconds: bigint,
  lastSequence: bigint,
  activeStakerCount: bigint,
  totalPrincipalAtomic: bigint,
  totalWeightAtomic: bigint,
  accRewardPerWeight: bigint,
  rewardRemainder: bigint,
];

type PositionResult = readonly [
  amountAtomic: bigint,
  weightAtomic: bigint,
  rewardDebtAtomic: bigint,
  pendingRewardsAtomic: bigint,
  sequence: bigint,
  withdrawalAvailableAtSeconds: bigint,
  state: number,
];

function curationRpcClient(client: unknown) {
  return client as CurationRpcClient;
}

const POSITION_STATES = ['NONE', 'ACTIVE', 'WITHDRAWING'] as const;

function requireHex32(value: string, field: string): Hex {
  if (!/^0x[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error(`Invalid bytes32 value for ${field}`);
  }
  return value as Hex;
}

function requireAddress(value: string | null, field: string): Address {
  if (!value) throw new Error(`Missing address for ${field}`);
  try {
    return getAddress(value);
  } catch {
    throw new Error(`Invalid EVM address for ${field}`);
  }
}

export function getCurationContractContext(
  details: PostCurationDetails,
): CurationContractContext {
  if (details.network.chainId !== giwaSepolia.id) {
    throw new Error(`Unsupported curation chain: ${details.network.chainId}`);
  }

  return {
    chainId: giwaSepolia.id,
    vaultAddress: requireAddress(
      details.contracts.vaultAddress,
      'contracts.vaultAddress',
    ),
    tokenAddress: requireAddress(
      details.contracts.tokenAddress,
      'contracts.tokenAddress',
    ),
    postId: requireHex32(details.pool.postId32, 'pool.postId32'),
    creatorAddress: requireAddress(details.pool.creatorAddress, 'pool.creatorAddress'),
    curatorAddress: details.account
      ? requireAddress(details.account.address, 'account.address')
      : null,
  };
}

export function assertCurationPoolCreator(
  state: CurationOnchainState,
  expectedCreator: Address,
) {
  if (
    state.pool.creatorAddress !== zeroAddress &&
    state.pool.creatorAddress.toLowerCase() !== expectedCreator.toLowerCase()
  ) {
    throw new Error(uiText('wallet.theCurationPoolSOnChainCreatorDoesnTMatch_a85fe'));
  }
}

export async function readCurationOnchainState(
  client: unknown,
  details: PostCurationDetails,
): Promise<CurationOnchainState> {
  const rpcClient = curationRpcClient(client);
  const context = getCurationContractContext(details);
  const block = await rpcClient.getBlock({ blockTag: 'latest' });
  if (block.number == null) {
    throw new Error(uiText('wallet.weCouldnTCheckTheLatestOnChainBlock_efaaa'));
  }

  const poolStatePromise = rpcClient.multicall({
    allowFailure: false,
    blockNumber: block.number,
    contracts: [
      {
        address: context.vaultAddress,
        abi: CURATION_VAULT_ABI,
        functionName: 'pools',
        args: [context.postId],
      },
      {
        address: context.vaultAddress,
        abi: CURATION_VAULT_ABI,
        functionName: 'paused',
      },
      {
        address: context.vaultAddress,
        abi: CURATION_VAULT_ABI,
        functionName: 'minStake',
      },
      {
        address: context.vaultAddress,
        abi: CURATION_VAULT_ABI,
        functionName: 'maxStakePerPosition',
      },
      {
        address: context.vaultAddress,
        abi: CURATION_VAULT_ABI,
        functionName: 'withdrawalCooldown',
      },
    ],
  });

  const accountStatePromise = context.curatorAddress
    ? rpcClient.multicall({
        allowFailure: false,
        blockNumber: block.number,
        contracts: [
          {
            address: context.vaultAddress,
            abi: CURATION_VAULT_ABI,
            functionName: 'positions',
            args: [context.postId, context.curatorAddress],
          },
          {
            address: context.vaultAddress,
            abi: CURATION_VAULT_ABI,
            functionName: 'pendingReward',
            args: [context.postId, context.curatorAddress],
          },
          {
            address: context.tokenAddress,
            abi: CURATION_TOKEN_ABI,
            functionName: 'balanceOf',
            args: [context.curatorAddress],
          },
          {
            address: context.tokenAddress,
            abi: CURATION_TOKEN_ABI,
            functionName: 'allowance',
            args: [context.curatorAddress, context.vaultAddress],
          },
          {
            address: context.tokenAddress,
            abi: CURATION_TOKEN_ABI,
            functionName: 'nonces',
            args: [context.curatorAddress],
          },
        ],
      })
    : Promise.resolve(null);

  const [poolResults, rawAccountState] = await Promise.all([
    poolStatePromise,
    accountStatePromise,
  ]);
  const [pool, paused, minStake, maxStake, withdrawalCooldown] = poolResults as readonly [
    PoolResult,
    boolean,
    bigint,
    bigint,
    bigint,
  ];
  const accountState = rawAccountState as
    | readonly [PositionResult, bigint, bigint, bigint, bigint]
    | null;

  const position = accountState?.[0] ?? null;
  const positionState = position
    ? (POSITION_STATES[Number(position[6])] ?? 'UNKNOWN')
    : null;

  return {
    blockNumber: block.number,
    blockTimestampSeconds: block.timestamp,
    pool: {
      creatorAddress: pool[0],
      registeredAtSeconds: pool[1],
      lastSequence: pool[2],
      activeStakerCount: pool[3],
      totalPrincipalAtomic: pool[4],
      totalWeightAtomic: pool[5],
      accRewardPerWeight: pool[6],
      rewardRemainder: pool[7],
    },
    limits: {
      minStakeAtomic: minStake,
      maxStakePerPositionAtomic: maxStake,
      withdrawalCooldownSeconds: withdrawalCooldown,
      tokenDecimals: details.pool.tokenDecimals,
      paused,
    },
    account:
      context.curatorAddress && accountState
        ? {
            address: context.curatorAddress,
            balanceAtomic: accountState[2],
            allowanceAtomic: accountState[3],
            permitNonce: accountState[4],
          }
        : null,
    position:
      position && positionState
        ? {
            amountAtomic: position[0],
            weightAtomic: position[1],
            rewardDebtAtomic: position[2],
            checkpointedRewardsAtomic: position[3],
            sequence: position[4],
            withdrawalAvailableAtSeconds: position[5],
            state: positionState,
            pendingRewardAtomic: accountState![1],
          }
        : null,
  };
}

export function timestampSecondsToIso(seconds: bigint) {
  return seconds === 0n ? null : new Date(Number(seconds) * 1000).toISOString();
}

export function encodeCurationActionCall(action: CurationTransactionAction, postId: Hex) {
  switch (action) {
    case 'CLAIM':
      return encodeFunctionData({
        abi: CURATION_VAULT_ABI,
        functionName: 'claim',
        args: [postId],
      });
    case 'REQUEST_EXIT':
      return encodeFunctionData({
        abi: CURATION_VAULT_ABI,
        functionName: 'requestExit',
        args: [postId],
      });
    case 'FINALIZE_EXIT':
      return encodeFunctionData({
        abi: CURATION_VAULT_ABI,
        functionName: 'finalizeExit',
        args: [postId],
      });
    case 'EMERGENCY_EXIT':
      return encodeFunctionData({
        abi: CURATION_VAULT_ABI,
        functionName: 'emergencyExit',
        args: [postId],
      });
  }
}

export async function simulateCurationAction(
  client: unknown,
  args: {
    action: CurationTransactionAction;
    account: Address;
    postId: Hex;
    vaultAddress: Address;
  },
) {
  const rpcClient = curationRpcClient(client);
  const base = {
    address: args.vaultAddress,
    abi: CURATION_VAULT_ABI,
    account: args.account,
    args: [args.postId],
  } as const;

  switch (args.action) {
    case 'CLAIM':
      return rpcClient.simulateContract({
        ...base,
        functionName: 'claim',
      });
    case 'REQUEST_EXIT':
      return rpcClient.simulateContract({
        ...base,
        functionName: 'requestExit',
      });
    case 'FINALIZE_EXIT':
      return rpcClient.simulateContract({
        ...base,
        functionName: 'finalizeExit',
      });
    case 'EMERGENCY_EXIT':
      return rpcClient.simulateContract({
        ...base,
        functionName: 'emergencyExit',
      });
  }
}

export function simulateCurationStake(
  client: unknown,
  args: {
    account: Address;
    vaultAddress: Address;
    functionName: 'stake' | 'stakeWithPermit';
    functionArgs: readonly unknown[];
  },
) {
  return curationRpcClient(client).simulateContract({
    account: args.account,
    address: args.vaultAddress,
    abi: CURATION_VAULT_ABI,
    functionName: args.functionName,
    args: args.functionArgs,
  });
}
