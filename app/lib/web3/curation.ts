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

export const CURATION_VAULT_V3_ABI = parseAbi([
  'function paused() view returns (bool)',
  'function withdrawalCooldown() view returns (uint64)',
  'function pools(bytes32 postId) view returns (address creator, address stakeToken, uint64 registeredAt, uint64 lastSequence, uint64 activeStakerCount, uint256 totalPrincipal, uint256 totalWeight)',
  'function stakeTokenOf(bytes32 postId) view returns (address)',
  'function stakeAssetConfigs(address token) view returns (bool enabled, uint256 minStake, uint256 maxStakePerPosition)',
  'function postStakeBounds(bytes32 postId) view returns (uint256 minStake, uint256 maxStakePerPosition)',
  'function positions(bytes32 postId, address curator) view returns (uint256 amount, uint256 weight, uint64 sequence, uint64 withdrawalAvailableAt, uint8 state)',
  'function pendingReward(bytes32 postId, address curator, address rewardToken) view returns (uint256)',
  'function stake(bytes32 postId, address creator, address stakeToken, uint256 amount, uint256 deadline, bytes32 nonce, bytes signature)',
  'function stakeWithPermit(bytes32 postId, address creator, address stakeToken, uint256 amount, uint256 deadline, bytes32 nonce, bytes signature, uint256 permitDeadline, uint8 v, bytes32 r, bytes32 s)',
  'function claim(bytes32 postId, address rewardToken)',
  'function requestExit(bytes32 postId)',
  'function finalizeExit(bytes32 postId)',
  'function emergencyExit(bytes32 postId)',
]);

export const CURATION_TOKEN_ABI = parseAbi([
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function nonces(address owner) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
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
  tokenAddress: Address | null;
  postId: Hex;
  creatorAddress: Address;
  curatorAddress: Address | null;
  contractVersion: number;
};

export type CurationOnchainState = {
  blockNumber: bigint;
  blockTimestampSeconds: bigint;
  pool: {
    creatorAddress: Address;
    stakeTokenAddress: Address | null;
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
    stakeTokenEnabled: boolean;
    paused: boolean;
  };
  account: {
    address: Address;
    balanceAtomic: bigint;
    allowanceAtomic: bigint;
    permitNonce: bigint | null;
  } | null;
  position: {
    state: CurationPositionState;
    amountAtomic: bigint;
    weightAtomic: bigint;
    rewardDebtAtomic: bigint;
    checkpointedRewardsAtomic: bigint;
    sequence: bigint;
    pendingRewardAtomic: bigint;
    rewards: { tokenAddress: Address; pendingAtomic: bigint }[];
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

type PoolV2Result = readonly [
  Address,
  bigint,
  bigint,
  bigint,
  bigint,
  bigint,
  bigint,
  bigint,
];
type PoolV3Result = readonly [Address, Address, bigint, bigint, bigint, bigint, bigint];
type PositionV2Result = readonly [bigint, bigint, bigint, bigint, bigint, bigint, number];
type PositionV3Result = readonly [bigint, bigint, bigint, bigint, number];
const POSITION_STATES = ['NONE', 'ACTIVE', 'WITHDRAWING'] as const;

function curationRpcClient(client: unknown) {
  return client as CurationRpcClient;
}

function requireHex32(value: string, field: string): Hex {
  if (!/^0x[0-9a-fA-F]{64}$/.test(value))
    throw new Error(`Invalid bytes32 value for ${field}`);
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

function optionalAddress(value: string | null): Address | null {
  return value && value.toLowerCase() !== zeroAddress
    ? requireAddress(value, 'tokenAddress')
    : null;
}

export function getCurationContractContext(
  details: PostCurationDetails,
  stakeTokenAddress?: string,
): CurationContractContext {
  if (details.network.chainId !== giwaSepolia.id) {
    throw new Error(`Unsupported curation chain: ${details.network.chainId}`);
  }
  const contractVersion = details.pool.contractVersion;
  const locked = optionalAddress(details.contracts.tokenAddress);
  const selected = optionalAddress(stakeTokenAddress ?? null);
  if (locked && selected && locked.toLowerCase() !== selected.toLowerCase()) {
    throw new Error('This post now uses a different stake token. Refresh and try again.');
  }
  const tokenAddress = selected ?? locked;
  if (contractVersion < 3 && !tokenAddress)
    throw new Error('Missing curation token address');
  return {
    chainId: giwaSepolia.id,
    vaultAddress: requireAddress(
      details.contracts.vaultAddress,
      'contracts.vaultAddress',
    ),
    tokenAddress,
    postId: requireHex32(details.pool.postId32, 'pool.postId32'),
    creatorAddress: requireAddress(details.pool.creatorAddress, 'pool.creatorAddress'),
    curatorAddress: details.account
      ? requireAddress(details.account.address, 'account.address')
      : null,
    contractVersion,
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
  options: { stakeTokenAddress?: Address } = {},
): Promise<CurationOnchainState> {
  const rpcClient = curationRpcClient(client);
  const context = getCurationContractContext(details, options.stakeTokenAddress);
  const isV3 = context.contractVersion >= 3;
  const abi = isV3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI;
  const block = await rpcClient.getBlock({ blockTag: 'latest' });
  if (block.number == null)
    throw new Error(uiText('wallet.weCouldnTCheckTheLatestOnChainBlock_efaaa'));
  const vaultCall = (functionName: string, args?: readonly unknown[]): ContractCall => ({
    address: context.vaultAddress,
    abi,
    functionName,
    args,
  });
  const poolCalls = isV3
    ? [
        vaultCall('pools', [context.postId]),
        vaultCall('paused'),
        vaultCall('withdrawalCooldown'),
        vaultCall('stakeTokenOf', [context.postId]),
        ...(context.tokenAddress
          ? [vaultCall('stakeAssetConfigs', [context.tokenAddress])]
          : []),
        vaultCall('postStakeBounds', [context.postId]),
      ]
    : [
        vaultCall('pools', [context.postId]),
        vaultCall('paused'),
        vaultCall('minStake'),
        vaultCall('maxStakePerPosition'),
        vaultCall('withdrawalCooldown'),
      ];
  const rewardTokens = isV3
    ? [
        ...new Set([
          ...(details.rewardAssets ?? []).map((reward) => reward.address.toLowerCase()),
          ...(details.position?.rewards ?? []).map((reward) =>
            reward.tokenAddress.toLowerCase(),
          ),
        ]),
      ].map((address) => requireAddress(address, 'reward token'))
    : context.tokenAddress
      ? [context.tokenAddress]
      : [];
  const permitSupported = isV3
    ? details.stakeAssets?.find(
        (asset) => asset.address.toLowerCase() === context.tokenAddress?.toLowerCase(),
      )?.permit === true
    : true;
  const accountCalls = context.curatorAddress
    ? [
        vaultCall('positions', [context.postId, context.curatorAddress]),
        ...rewardTokens.map((token) =>
          vaultCall(
            'pendingReward',
            isV3
              ? [context.postId, context.curatorAddress, token]
              : [context.postId, context.curatorAddress],
          ),
        ),
        ...(context.tokenAddress
          ? [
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
              ...(permitSupported
                ? [
                    {
                      address: context.tokenAddress,
                      abi: CURATION_TOKEN_ABI,
                      functionName: 'nonces',
                      args: [context.curatorAddress],
                    },
                  ]
                : []),
            ]
          : []),
      ]
    : [];
  const [poolResults, accountResults] = await Promise.all([
    rpcClient.multicall({
      allowFailure: false,
      blockNumber: block.number,
      contracts: poolCalls,
    }),
    accountCalls.length
      ? rpcClient.multicall({
          allowFailure: false,
          blockNumber: block.number,
          contracts: accountCalls,
        })
      : Promise.resolve(null),
  ]);
  const rawPool = poolResults[0];
  const poolV3 = isV3 ? (rawPool as PoolV3Result) : null;
  const poolV2 = isV3 ? null : (rawPool as PoolV2Result);
  const onchainStakeToken = isV3
    ? optionalAddress(poolResults[3] as Address)
    : context.tokenAddress;
  const selectedConfig =
    isV3 && context.tokenAddress
      ? (poolResults[4] as readonly [boolean, bigint, bigint])
      : null;
  const postBounds = isV3
    ? (poolResults[context.tokenAddress ? 5 : 4] as readonly [bigint, bigint])
    : null;
  const effectiveBounds = onchainStakeToken ? postBounds : null;
  const rewardCount = rewardTokens.length;
  const position = accountResults?.[0] as PositionV2Result | PositionV3Result | undefined;
  const rewards = rewardTokens.map((tokenAddress, index) => ({
    tokenAddress,
    pendingAtomic: (accountResults?.[1 + index] as bigint) ?? 0n,
  }));
  const accountOffset = 1 + rewardCount;
  const positionState = position
    ? (POSITION_STATES[Number(position[isV3 ? 4 : 6])] ?? 'UNKNOWN')
    : null;
  const tokenMeta = details.stakeAssets?.find(
    (asset) => asset.address.toLowerCase() === context.tokenAddress?.toLowerCase(),
  );
  return {
    blockNumber: block.number,
    blockTimestampSeconds: block.timestamp,
    pool: {
      creatorAddress: (poolV3?.[0] ?? poolV2?.[0]) as Address,
      stakeTokenAddress: onchainStakeToken,
      registeredAtSeconds: poolV3?.[2] ?? poolV2?.[1] ?? 0n,
      lastSequence: poolV3?.[3] ?? poolV2?.[2] ?? 0n,
      activeStakerCount: poolV3?.[4] ?? poolV2?.[3] ?? 0n,
      totalPrincipalAtomic: poolV3?.[5] ?? poolV2?.[4] ?? 0n,
      totalWeightAtomic: poolV3?.[6] ?? poolV2?.[5] ?? 0n,
      accRewardPerWeight: poolV2?.[6] ?? 0n,
      rewardRemainder: poolV2?.[7] ?? 0n,
    },
    limits: {
      minStakeAtomic: isV3
        ? effectiveBounds?.[0] || selectedConfig?.[1] || 0n
        : (poolResults[2] as bigint),
      maxStakePerPositionAtomic: isV3
        ? effectiveBounds?.[1] || selectedConfig?.[2] || 0n
        : (poolResults[3] as bigint),
      withdrawalCooldownSeconds: isV3
        ? (poolResults[2] as bigint)
        : (poolResults[4] as bigint),
      tokenDecimals: tokenMeta?.decimals ?? details.pool.tokenDecimals,
      stakeTokenEnabled: selectedConfig?.[0] ?? true,
      paused: poolResults[1] as boolean,
    },
    account:
      context.curatorAddress && accountResults
        ? {
            address: context.curatorAddress,
            balanceAtomic: context.tokenAddress
              ? (accountResults[accountOffset] as bigint)
              : 0n,
            allowanceAtomic: context.tokenAddress
              ? (accountResults[accountOffset + 1] as bigint)
              : 0n,
            permitNonce:
              context.tokenAddress && permitSupported
                ? (accountResults[accountOffset + 2] as bigint)
                : null,
          }
        : null,
    position:
      position && positionState
        ? {
            state: positionState,
            amountAtomic: position[0],
            weightAtomic: position[1],
            rewardDebtAtomic: isV3 ? 0n : (position as PositionV2Result)[2],
            checkpointedRewardsAtomic: isV3 ? 0n : (position as PositionV2Result)[3],
            sequence: position[isV3 ? 2 : 4] as bigint,
            withdrawalAvailableAtSeconds: position[isV3 ? 3 : 5] as bigint,
            pendingRewardAtomic: isV3 ? 0n : (rewards[0]?.pendingAtomic ?? 0n),
            rewards,
          }
        : null,
  };
}

export function timestampSecondsToIso(seconds: bigint) {
  return seconds === 0n ? null : new Date(Number(seconds) * 1000).toISOString();
}

export function encodeCurationActionCall(
  action: CurationTransactionAction,
  postId: Hex,
  options: { contractVersion?: number; rewardTokenAddress?: Address } = {},
) {
  const isV3 = (options.contractVersion ?? 2) >= 3;
  const abi = isV3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI;
  switch (action) {
    case 'CLAIM':
      if (isV3 && !options.rewardTokenAddress)
        throw new Error('Select a reward token to claim');
      return encodeFunctionData({
        abi,
        functionName: 'claim',
        args: isV3 ? [postId, options.rewardTokenAddress!] : [postId],
      });
    case 'REQUEST_EXIT':
      return encodeFunctionData({ abi, functionName: 'requestExit', args: [postId] });
    case 'FINALIZE_EXIT':
      return encodeFunctionData({ abi, functionName: 'finalizeExit', args: [postId] });
    case 'EMERGENCY_EXIT':
      return encodeFunctionData({ abi, functionName: 'emergencyExit', args: [postId] });
  }
}

export async function simulateCurationAction(
  client: unknown,
  args: {
    action: CurationTransactionAction;
    account: Address;
    postId: Hex;
    vaultAddress: Address;
    contractVersion?: number;
    rewardTokenAddress?: Address;
  },
) {
  const isV3 = (args.contractVersion ?? 2) >= 3;
  const abi = isV3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI;
  const functionName =
    args.action === 'CLAIM'
      ? 'claim'
      : args.action === 'REQUEST_EXIT'
        ? 'requestExit'
        : args.action === 'FINALIZE_EXIT'
          ? 'finalizeExit'
          : 'emergencyExit';
  if (isV3 && args.action === 'CLAIM' && !args.rewardTokenAddress) {
    throw new Error('Select a reward token to claim');
  }
  return curationRpcClient(client).simulateContract({
    address: args.vaultAddress,
    abi,
    account: args.account,
    functionName,
    args:
      isV3 && args.action === 'CLAIM'
        ? [args.postId, args.rewardTokenAddress]
        : [args.postId],
  });
}

export function simulateCurationStake(
  client: unknown,
  args: {
    account: Address;
    vaultAddress: Address;
    functionName: 'stake' | 'stakeWithPermit';
    functionArgs: readonly unknown[];
    contractVersion?: number;
  },
) {
  return curationRpcClient(client).simulateContract({
    account: args.account,
    address: args.vaultAddress,
    abi: (args.contractVersion ?? 2) >= 3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI,
    functionName: args.functionName,
    args: args.functionArgs,
  });
}
