export type ListingSourceType = 'internalPaywall' | 'externalBazaar';
export type ListingStatus = 'active' | 'hidden' | 'soldout' | 'archived';
export type ListingEndReason =
  | 'none'
  | 'soldout'
  | 'endedByTime'
  | 'pausedBySeller'
  | 'archived';

export interface SearchableListing {
  /** Meilisearch primaryKey (Prisma Listing.id) */
  id: string;

  /** core */
  sourceType: ListingSourceType;
  status: ListingStatus;
  endReason?: ListingEndReason;

  /** listing identity / dedupe keys */
  socialId?: string; // 내부용
  socialDocId?: string; // 내부용 (mongo)
  paywallKey?: string; // 내부용
  paywallContentDocId?: string; // 내부용
  resourceUrl?: string; // 외부용 (x402)
  discoveredFrom?: string; // 외부용 facilitator_url

  /** display */
  title?: string;
  description?: string;

  /** seller (user 없을 수 있으니 스냅샷 중심) */
  sellerUserId?: string;
  sellerName?: string;
  sellerHandle?: string; // 있으면 매우 유용 (검색/필터)
  sellerWallet?: string; // 0x...
  sellerUrl?: string;

  /** pricing - 검색/필터/정렬용으로 정규화 */
  token?: string; // 'USDC' 등 (external은 심볼이 없을 수 있어도 일단 string)
  network?: string; // 'base', 'ethereum'
  chain?: string; // 'eip155:8453'
  payTo?: string; // 0x...

  /**
   * priceAmount는 decimal string이라 정렬이 어려움 → 숫자 정렬용 필드 분리 추천
   * - USDC/USDT 6 decimals 가정하면 micro 단위(BigInt string)로 저장
   * - 외부 listing도 가능하면 decimals 추정해서 동일 스케일로 맞추기
   */
  priceAmount?: string; // 원본 string 유지
  priceMicros?: number; // 정렬/범위 필터 (가능할 때만)
  priceUsd?: number; // USD 환산 금액 (가능할 때만)
  priceKrw?: number; // KRW 환산 금액 (가능할 때만)
  priceJpy?: number; // JPY 환산 금액 (가능할 때만)
  currency?: string; // UI용: 'USDC' 등 (token과 동일하게 써도 됨)

  /** inventory / schedule */
  maxSupply?: number | null;
  soldCount?: number;
  remainingCount?: number | null; // maxSupply 있을 때 계산해서 저장하면 편함
  saleStartsAt?: number | null; // unix ms
  saleEndsAt?: number | null; // unix ms
  isOnSale?: boolean; // now 기준 계산 결과(인덱싱 시점)
  isLimited?: boolean; // maxSupply != null

  /** media */
  thumbnailUrl?: string;
  thumbnailKey?: string;

  /** trending */
  trendingScore?: number; // sort: desc
  trendingUpdatedAt?: number; // unix ms (디버그/보정)
  trendedAt?: number; // unix ms (트렌딩 선정 시각)

  /** ranking / sorting signals */
  createdAt: number; // unix ms
  updatedAt: number; // unix ms
  discoveredAt?: number; // unix ms
  lastUpdatedAt?: number; // unix ms

  /** optional: 검색 품질용 텍스트 힌트 */
  categories: string[];
  tags: string[];
}
