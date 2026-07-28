import type {
  PostCurationPoolStatus,
  PostCurationPositionStatus,
  UserKind,
} from '@prisma/client';
import type { Address, Hex, TypedDataDomain } from 'viem';

export type CurationPositionOrder = 'desc' | 'asc';

export type CurationPoolProjection = {
  id: string;
  postId: string;
  status: PostCurationPoolStatus;
  network: string;
  caip: string;
  chainId: number;
  vaultAddress: Address;
  routerAddress: Address | null;
  tokenAddress: Address | null;
  contractVersion: number;
  vaultEip712Version: string;
  tokenEip712Name: string;
  tokenEip712Version: string;
  tokenDecimals: number;
  postId32: Hex;
  creatorAddress: Address;
  firstStakeTxHash: Hex | null;
  registeredAt: string | null;
  failReason: string | null;
  totalPrincipalAtomic: string;
  totalWeightAtomic: string;
  activeStakerCount: number;
  curatorAccruedAtomic: string;
  curatorClaimedAtomic: string;
  lastSequence: number;
  lastStakedAt: string | null;
  lastIndexedBlock: string | null;
  lastIndexedBlockHash: Hex | null;
  lastReconciledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CurationIndexedPosition = {
  id: string;
  poolId: string;
  userId: string | null;
  userAccountId: string | null;
  authorizationId: string | null;
  curatorAddress: Address;
  amountAtomic: string;
  entryWeightAtomic: string;
  weightAtomic: string;
  pendingRewardsAtomic: string;
  claimedAtomic: string;
  sequence: number;
  status: PostCurationPositionStatus;
  withdrawalAvailableAt: string | null;
  stakeTxHash: Hex;
  exitRequestedTxHash: Hex | null;
  exitedTxHash: Hex | null;
  lastIndexedBlock: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PostCurationDetails = {
  enabled: boolean;
  disabledReason: string | null;
  post: {
    id: string;
    status: string;
    accessMode: string;
  };
  network: {
    network: string;
    caip: string;
    chainId: number;
  };
  contracts: {
    vaultAddress: Address;
    routerAddress: Address | null;
    tokenAddress: Address | null;
  };
  limits: {
    minStakeAtomic: string;
    maxStakePerPositionAtomic: string;
    withdrawalCooldownSeconds: string;
    tokenDecimals: number;
    paused: boolean;
  } | null;
  pool: CurationPoolProjection;
  chainPool: {
    creatorAddress: Address;
    registeredAt: string | null;
    lastSequence: string;
    activeStakerCount: string;
    totalPrincipalAtomic: string;
    totalWeightAtomic: string;
    accRewardPerWeight: string;
    rewardRemainder: string;
  } | null;
  account: {
    id: string;
    address: Address;
    balanceAtomic: string | null;
    allowanceAtomic: string | null;
    permitNonce: string | null;
    isContractAccount: boolean | null;
  } | null;
  position: {
    curatorAddress: Address | null;
    chain: {
      state: 'NONE' | 'ACTIVE' | 'WITHDRAWING' | 'UNKNOWN';
      amountAtomic: string;
      weightAtomic: string;
      rewardDebtAtomic: string;
      checkpointedRewardsAtomic: string;
      sequence: string;
      pendingRewardAtomic: string;
      withdrawalAvailableAt: string | null;
    } | null;
    indexed: CurationIndexedPosition | null;
  } | null;
  latestAuthorization: {
    id: string;
    amountAtomic: string;
    nonce: Hex;
    deadline: string;
    status: string;
    txHash: Hex | null;
    createdAt: string;
  } | null;
};

export type CurationPositionListItem = {
  id: string;
  poolId: string;
  userId: string | null;
  curatorAddress: Address;
  amountAtomic: string;
  entryWeightAtomic: string;
  weightAtomic: string;
  pendingRewardsAtomic: string;
  claimedAtomic: string;
  sequence: number;
  status: PostCurationPositionStatus;
  withdrawalAvailableAt: string | null;
  stakeTxHash: Hex;
  exitRequestedTxHash: Hex | null;
  exitedTxHash: Hex | null;
  lastIndexedBlock: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    kind: UserKind;
    displayName: string;
    handle: string;
    currentAvatar: {
      id: string;
      renderCache: unknown;
    } | null;
  } | null;
};

export type CurationPositionsResult = {
  cursor: string | null;
  items: CurationPositionListItem[];
};

type PermitTypedData = {
  domain: TypedDataDomain & {
    verifyingContract: Address;
  };
  types: {
    Permit: readonly { name: string; type: string }[];
  };
  primaryType: 'Permit';
  message: {
    owner: Address;
    spender: Address;
    value: string;
    nonce: string;
    deadline: string;
  };
};

export type StakeAuthorizationResult = {
  authorizationId: string;
  status: string;
  expiresAt: string;
  network: {
    network: string;
    caip: string;
    chainId: number;
  };
  contracts: {
    vaultAddress: Address;
    routerAddress: Address;
    tokenAddress: Address;
  };
  stakeAuthorization: {
    typedData: unknown;
    signature: Hex;
  };
  token: {
    decimals: number;
    balanceAtomic: string;
    allowanceAtomic: string;
    allowanceSufficient: boolean;
  };
  directStake: {
    available: boolean;
    to: Address;
    functionName: 'stake';
    data: Hex | null;
  };
  permit: {
    required: boolean;
    typedData: PermitTypedData;
  };
  stakeWithPermit: {
    to: Address;
    functionName: 'stakeWithPermit';
    args: {
      postId: Hex;
      creator: Address;
      amount: string;
      deadline: string;
      nonce: Hex;
      signature: Hex;
      permitDeadline: string;
    };
    note: string;
  };
};

export type CurationTransactionResult = {
  id: string;
  txHash: Hex;
  action: CurationTransactionAction;
  status: string;
};

export type CurationTransactionAction =
  | 'STAKE'
  | 'CLAIM'
  | 'REQUEST_EXIT'
  | 'FINALIZE_EXIT'
  | 'EMERGENCY_EXIT';

export type CurationActionPrepareResult = {
  operation: 'CLAIM' | 'UNSTAKE' | CurationTransactionAction;
  action: Exclude<CurationTransactionAction, 'STAKE'>;
  network: {
    network: string;
    caip: string;
    chainId: number;
  };
  transaction: {
    from: Address;
    to: Address;
    functionName: 'claim' | 'requestExit' | 'finalizeExit' | 'emergencyExit';
    args: {
      postId: Hex;
    };
    data: Hex;
  };
  simulation: {
    ok: true;
    positionState: 'NONE' | 'ACTIVE' | 'WITHDRAWING' | 'UNKNOWN';
    principalAtomic: string;
    pendingRewardAtomic: string;
    withdrawalAvailableAt: string | null;
  };
  claim: {
    rewardAtomic: string;
  } | null;
  unstake: {
    phase: 'REQUEST_EXIT' | 'FINALIZE_EXIT';
    principalAtomic: string;
    pendingRewardAtomic: string;
    withdrawalAvailableAt: string | null;
  } | null;
};
