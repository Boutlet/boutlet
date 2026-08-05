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
  source: 'INDEXED_DB';
  requiresClientOnchainReads: boolean;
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
  limits: null;
  pool: CurationPoolProjection;
  chainPool: null;
  account: {
    id: string;
    address: Address;
    balanceAtomic: null;
    allowanceAtomic: null;
    permitNonce: null;
    isContractAccount: null;
  } | null;
  position: {
    curatorAddress: Address | null;
    chain: null;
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

export type CurationPermitTypedData = {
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

type CurationPermitTemplate = Omit<CurationPermitTypedData, 'message'> & {
  message: Omit<CurationPermitTypedData['message'], 'nonce'> & {
    nonce: null;
  };
};

export type StakeAuthorizationResult = {
  source: 'DATABASE_AND_SERVER_SIGNATURE';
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
    typedData: {
      domain: TypedDataDomain & {
        verifyingContract: Address;
      };
      types: {
        Stake: readonly { name: string; type: string }[];
      };
      primaryType: 'Stake';
      message: {
        postId: Hex;
        creator: Address;
        curator: Address;
        amount: string;
        deadline: string;
        nonce: Hex;
      };
    };
    signature: Hex;
  };
  token: {
    decimals: number;
    eip712Name: string;
    eip712Version: string;
    balanceAtomic: null;
    allowanceAtomic: null;
    allowanceSufficient: null;
    permitNonce: null;
  };
  directStake: {
    availability: 'CLIENT_DETERMINED';
    available: null;
    to: Address;
    functionName: 'stake';
    data: Hex;
  };
  permit: {
    requirement: 'CLIENT_DETERMINED';
    required: null;
    typedData: null;
    template: CurationPermitTemplate;
    note: string;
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
  requiresClientOnchainReads: string[];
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

export type CurationTransactionStatus = 'REPORTED' | 'CONFIRMED' | 'REVERTED' | 'REORGED';

export type CurationStakeAuthorizationStatus =
  | 'ISSUED'
  | 'SUBMITTED'
  | 'CONFIRMED'
  | 'EXPIRED'
  | 'REVERTED'
  | 'CANCELED'
  | 'REORGED';

export type CurationTransactionUserAccount = {
  id: string;
  userId: string;
  caip: string;
  address: Address;
  kind: 'EOA' | 'SMART_ACCOUNT';
  isPrimary: boolean;
  label: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
  extra: unknown;
};

export type CurationStakeAuthorization = {
  id: string;
  poolId: string;
  userId: string | null;
  userAccountId: string | null;
  chainId: number;
  vaultAddress: Address;
  curatorAddress: Address;
  creatorAddress: Address;
  postId32: Hex;
  amountAtomic: string;
  nonce: Hex;
  deadline: string;
  signature: Hex;
  eip712Version: string;
  idempotencyKey: string;
  status: CurationStakeAuthorizationStatus;
  txHash: Hex | null;
  failureReason: string | null;
  submittedAt: string | null;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CurationTransactionListItem = {
  id: string;
  poolId: string;
  userId: string | null;
  userAccountId: string | null;
  authorizationId: string | null;
  chainId: number;
  vaultAddress: Address;
  curatorAddress: Address;
  txHash: Hex;
  action: CurationTransactionAction;
  status: CurationTransactionStatus;
  failureReason: string | null;
  blockNumber: string | null;
  blockHash: Hex | null;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
  userAccount: CurationTransactionUserAccount | null;
  authorization: CurationStakeAuthorization | null;
};

export type CurationTransactionsResult = {
  cursor: string | null;
  items: CurationTransactionListItem[];
};

export type UserCurationTab = 'positions' | 'transactions';

export type UserCurationListResult =
  | ({ tab: 'positions' } & CurationPositionsResult)
  | ({ tab: 'transactions' } & CurationTransactionsResult);

export type CurationActionPrepareResult = {
  source: 'CLIENT_ONCHAIN';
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
    blockNumber: string;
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
