export interface CryptoAsset {
  slug: string;
  symbol: string;
  name: string;
  types: string[];
  networks: string[];
  categories: string[];
  tags: string[];
  stats?: Stats | null;
  nameI18n?: I18N;
  description: string;
  descriptionI18n?: I18N;
  logo?: Logo;
  logoSvg?: string;
  links: Link[];
  miniChart24h: MiniChart24H[];
}

interface I18N {
  ja: string;
  ko: string;
}

interface Link {
  name: string;
  link: string;
}

interface Logo {
  tiny: string;
  large: string;
  small: string;
  medium: string;
  contentType: string;
}

interface MiniChart24H {
  pointAt: string;
  price: number;
  volumeQuote24h: number;
}

interface Stats {
  /** Timestamp of the aggregate USD quote, not a venue trade timestamp. */
  aggregatedAt?: string | null;
  quoteAsset: string;
  price: number;
  exchangeCount: number;
  validExchangeCount: number;
  outlierExchangeCount: number;
  price24hAgo: number;
  openPriceUtc: number;
  high24h: number;
  low24h: number;
  priceChange24h: number;
  priceChangePct24h: number;
  priceChangeDayUtc: number;
  priceChangePctDayUtc: number;
  priceChangePct7d: number;
  priceChangePct30d: number;
  volume24h: number;
  volumeQuote24h: number;
  volume30d: number;
  volumeQuote30d: number;
  circulatingSupply: number;
  totalSupply: number;
  maxSupply: number;
  marketCap: number;
  fdv: number;
  volume24hToMarketCap: number;
  priceSpreadPct: number;
  priceStdDev: number;
  confidenceScore: number;
  extra: Extra;
}

interface Extra {
  display: Display;
}

interface Display {
  quoteAsset: string;
  selectedPriceDecimals: number;
  selectedTickSize: number;
}
