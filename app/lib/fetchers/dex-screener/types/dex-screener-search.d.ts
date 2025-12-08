export interface DexScreenerSearchResult {
  schemaVersion: string;
  pairs: DexScreenerPair[];
}

export interface DexScreenerPair {
  chainId: string;
  dexId: string;
  url: string;
  pairAddress: string;
  baseToken: EToken;
  quoteToken: EToken;
  priceNative: string;
  priceUsd: string;
  txns: Txns;
  volume: PriceChange;
  priceChange: PriceChange;
  liquidity: Liquidity;
  fdv: number;
  marketCap: number;
  pairCreatedAt?: number;
  labels?: string[];
  info?: Info;
}

interface EToken {
  address: string;
  name: string;
  symbol: string;
}

interface Info {
  imageUrl: string;
  openGraph: string;
  websites: Website[];
  socials: Social[];
  header?: string;
}

interface Social {
  url: string;
  type: string;
}

interface Website {
  url: string;
  label: string;
}

interface Liquidity {
  usd: number;
  base: number;
  quote: number;
}

interface PriceChange {
  m5?: number;
  h1?: number;
  h6?: number;
  h24?: number;
}

interface Txns {
  m5: H1;
  h1: H1;
  h6: H1;
  h24: H1;
}

interface H1 {
  buys: number;
  sells: number;
}
