import type { Address, TypedDataDomain } from 'viem';

export type LinkWalletStep =
  | 'idle'
  | 'disconnected'
  | 'connecting'
  | 'challenging'
  | 'signing'
  | 'verifying'
  | 'success';

/** POST /api/accounts/challenge 응답 — EIP-712 typedData 자체 */
export interface WalletChallengeResponse {
  domain: TypedDataDomain;
  types: {
    WalletLink: readonly { name: string; type: string }[];
  };
  primaryType: 'WalletLink';
  message: {
    statement: string;
    wallet: Address;
    userId: string;
    nonce: string;
    issuedAt: string;
    expiresAt: string;
  };
}

export interface LinkedAccount {
  id: string;
  address: Address;
  caip: string;
  isPrimary: boolean;
  verifiedAt: string;
  walletProvider?: string | null;
}

export type WalletLinkErrorCode =
  | 'NOT_CONNECTED'
  | 'ACCOUNT_MISMATCH'
  | 'REJECTED'
  | 'CHALLENGE_FAILED'
  | 'ADDRESS_ALREADY_LINKED'
  | 'VERIFY_FAILED'
  | 'CANCELLED'
  | 'REQUEST_PENDING'
  | 'SESSION_CHANGED'
  | 'INVALID_CHALLENGE'
  | 'SIGN_FAILED';

export class WalletLinkError extends Error {
  constructor(
    public code: WalletLinkErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'WalletLinkError';
  }
}
