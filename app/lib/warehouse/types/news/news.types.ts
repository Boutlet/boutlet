/** Warehouse /v1/socials/news PostgreSQL article DTO (list and detail). */
export interface NewsArticle {
  id: string;
  lang: 'en' | 'ko' | 'ja';
  authorName?: string | null;
  title: string;
  titleEn?: string | null;
  titleKo?: string | null;
  titleJa?: string | null;
  preview?: string | null;
  content?: string | null;
  /** Only the detail endpoint selects structure. */
  structure?: Record<string, unknown> | null;
  thumbnail?: Record<string, unknown> | null;
  sourceItemId?: string | null;
  sourceBaseUrl?: string | null;
  sourceLink?: string | null;
  exchanges: string[];
  symbols: string[];
  markets: string[];
  urgency?: number | null;
  keywords: string[];
  categories: string[];
  articleType?: 'factual' | 'opinion' | 'editorial' | 'advertorial' | null;
  lengthType?: 'short' | 'long' | null;
  summary?: string | null;
  summaryEn?: string | null;
  summaryKo?: string | null;
  summaryJa?: string | null;
  visibility: boolean;
  isTranslated: boolean;
  status: 'draft' | 'published' | 'archived';
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
  provider: NewsProvider;
  crypto: NewsCrypto[];
}

/** Existing consumers use the same flat article contract. */
export type News = NewsArticle;

export interface NewsProvider {
  id: string;
  slug: string;
  name: string;
  nameKo?: string | null;
  nameJa?: string | null;
  baseUrl?: string | null;
  categories: string[];
  tags: string[];
  logoSvg?: string | null;
  logoDarkSvg?: string | null;
}

export interface NewsCrypto {
  slug: string;
  symbol: string;
  name: string;
  types: string[];
  networks: string[];
  categories: string[];
  tags: string[];
  nameI18n?: Record<string, unknown> | null;
  logo?: Record<string, unknown> | null;
  logoSvg?: string | null;
  stats: NewsCryptoStats | null;
}

export interface NewsCryptoStats {
  quoteAsset: string;
  price: number;
  exchangeCount: number;
  validExchangeCount: number;
  outlierExchangeCount: number;
  aggregatedAt?: string | null;
  price24hAgo?: number | null;
  openPriceUtc?: number | null;
  high24h?: number | null;
  low24h?: number | null;
  priceChange24h?: number | null;
  priceChangePct24h?: number | null;
  priceChangeDayUtc?: number | null;
  priceChangePctDayUtc?: number | null;
  priceChangePct7d?: number | null;
  priceChangePct30d?: number | null;
  volume24h?: number | null;
  volumeQuote24h?: number | null;
  volume30d?: number | null;
  volumeQuote30d?: number | null;
  circulatingSupply?: number | null;
  totalSupply?: number | null;
  maxSupply?: number | null;
  marketCap?: number | null;
  fdv?: number | null;
  volume24hToMarketCap?: number | null;
  priceSpreadPct?: number | null;
  priceStdDev?: number | null;
  confidenceScore?: number | null;
  extra?: {
    display?: {
      quoteAsset?: string;
      selectedPriceDecimals?: number;
      selectedTickSize?: number;
    };
  } | null;
}
