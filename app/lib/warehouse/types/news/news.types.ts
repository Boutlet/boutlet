export interface News {
  id: string;
  type: string;
  lang: string;
  categories: string[];
  tags: any[];
  visibility: boolean;
  isTranslated: boolean;
  status: string;
  updatedAt: string;
  title: string;
  titleEn?: string;
  titleJa: string;
  preview: string;
  content: string;
  markdown: any[];
  ref: Ref;
  provider: Provider;
  externalPost: ExternalPost;
  publishedAt: string;
  titleKo?: string;
  thumbnail?: Thumbnail;
}

interface ExternalPost {
  source: string;
  link: string;
  baseUrl: string;
}

interface Provider {
  slug: string;
  name: string;
  type: string;
  categories: string[];
  tags: string[];
  supportedLanguages: any[];
  createdAt: string;
  updatedAt: string;
  nameKo: string;
  nameJa: string;
  baseUrl: string;
  logoSvg: string;
  logoDarkSvg: string;
}

interface Ref {
  markets: string[];
  exchanges: string[];
  symbols: string[];
  urgency: number;
  keywords: string[];
  articleType: string;
  lengthType: string;
  summary: string;
  summaryEn?: string;
  summaryJa: string;
  crypto: Crypto[];
  summaryKo?: string;
}

interface Crypto {
  slug: string;
  symbol: string;
  name: string;
  types: string[];
  networks: string[];
  categories: string[];
  tags: string[];
  stats: Stats;
  nameI18n: NameI18N;
  logo: Logo;
  logoSvg: string;
}

interface Logo {
  tiny: string;
  large: string;
  small: string;
  medium: string;
  contentType: string;
}

interface NameI18N {
  ja: string;
  ko: string;
}

interface Stats {
  quoteAsset?: string;
  price?: number;
  exchangeCount?: number;
  validExchangeCount?: number;
  outlierExchangeCount?: number;
  price24hAgo?: number;
  openPriceUtc?: number;
  high24h?: number;
  low24h?: number;
  priceChange24h?: number;
  priceChangePct24h?: number;
  priceChangeDayUtc?: number;
  priceChangePctDayUtc?: number;
  priceChangePct7d?: number;
  priceChangePct30d?: number;
  volume24h?: number;
  volumeQuote24h?: number;
  volume30d?: number;
  volumeQuote30d?: number;
  circulatingSupply?: number;
  totalSupply?: number;
  maxSupply?: number;
  marketCap?: number;
  fdv?: number;
  volume24hToMarketCap?: number;
  priceSpreadPct?: number;
  priceStdDev?: number;
  confidenceScore?: number;
  extra?: Extra;
}

interface Extra {
  display: Display;
}

interface Display {
  quoteAsset: string;
  selectedPriceDecimals: number;
  selectedTickSize: number;
}

interface Thumbnail {
  isPublic: boolean;
  contentType: string;
  hash: string;
  originalKey: string;
  originalUrl: string;
  smallKey: string;
  smallUrl: string;
}
