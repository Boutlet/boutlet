export type PostPaywallPurchaseStatus =
  | 'COMPLETED'
  | 'FAILED'
  | 'REFUNDED'
  | 'CANCELED'
  | 'PENDING'
  | 'EXPIRED';

export type PaywallPurchasePost = {
  id: string;
  authorId: string | null;
  channelId: string | null;
  type: 'NOTE' | 'ARTICLE' | 'THREAD' | 'REPOST' | 'EXTERNAL' | 'PORTFOLIO';
  accessMode: 'FREE' | 'BLOCK_PAYWALL' | 'PREMIUM';
  title: string | null;
  previewText: string | null;
};

export type PaywallPurchase = {
  id: string;
  userId: string | null;
  paywallId: string;
  optionId: string;
  postId: string | null;
  paywallKey: string | null;
  postId32: string | null;
  paywallKey32: string | null;
  purchaseId32: string | null;
  curationPoolId: string | null;
  network: string;
  caip: string;
  chainId: number | null;
  tokenSymbol: string;
  tokenAddress: string | null;
  tokenDecimals: number;
  priceDisplay: string;
  priceAtomic: string;
  payTo: string;
  router: string | null;
  beneficiary: string | null;
  settlementMethod: string | null;
  x402Version: number;
  scheme: string;
  authorizationType: string;
  nonceScheme: string;
  eip712Name: string;
  eip712Version: string;
  payerAddress: string | null;
  nonce: string | null;
  validAfter: string | null;
  validBefore: string | null;
  challengeExpiresAt: string | null;
  txHash: string | null;
  settledAt: string | null;
  failReason: string | null;
  creatorAmountAtomic: string | null;
  curatorAmountAtomic: string | null;
  treasuryAmountAtomic: string | null;
  curationActive: boolean | null;
  status: PostPaywallPurchaseStatus;
  createdAt: string;
  updatedAt: string;
  extra: unknown;
  paywall: {
    id: string;
    scope: 'BLOCK' | 'POST';
    title: string | null;
    description: string | null;
    preview: unknown;
    post: PaywallPurchasePost;
  };
};

export interface PaywallPurchasesListArgs {
  network?: string;
  tokenSymbol?: string;
  tokenAddress?: string;
  payTo?: string;
  beneficiary?: string;
  scheme?: string;
  status?: PostPaywallPurchaseStatus;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export interface PaywallPurchasesListResult {
  cursor: string | null;
  items: PaywallPurchase[];
}
