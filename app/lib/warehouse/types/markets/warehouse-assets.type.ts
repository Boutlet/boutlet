// ? deprecated
export interface CryptoAsset_ {
  asset: Asset;
  priceScale: number;
  lastPrice: number;
  lastPriceChange: number;
  lastPriceChangePercent: number;
  volumeUsd24h: number;
  volume24hChangePercent: number;
  performance1w: number;
  performance1m: number;
  performance3m: number;
  performance6m: number;
  performance1y: number;
  performanceYtd: number;
  volatility1d: number;
  circulatingSupply: number;
  marketCapUsd: number;
  volume24hToMarketCap: number;
  tvlUsd: number;
  marketCapToTvl: number;
  nvt: number;
  velocity: number;
  totalAddressesWithBalance: number;
  addressesActive24h: number;
  addressesNew24h: number;
  txsCount24h: number;
  txsVolumeUsd24h: number;
  sentiment: number;
  galaxyScore: number;
  socialDominance: number;
  socialVolume24h: number;
  mentionsOnX24h: number;
  recommendAll1h: number;
  recommendMa1h: number;
  recommendOther1h: number;
  techRating1d: string;
  maRating1d: string;
  osRating1d: string;
  rsi: number;
  momentum: number;
  awesomeOscillator: number;
  cci20: number;
  stochasticOscillatorK: number;
  stochasticOscillatorD: number;
  macd: number;
  macdSignal: number;
  bollingerBand1dUpper: number;
  bollingerBand1dBasis: number;
  bollingerBand1dLower: number;
  pivotClassicMiddle: number;
  pivotClassicR1: number;
  pivotClassicR2: number;
  pivotClassicS1: number;
  pivotClassicS2: number;
  pivotFibonacciMiddle: number;
  pivotFibonacciR1: number;
  pivotFibonacciR2: number;
  pivotFibonacciS1: number;
  pivotFibonacciS2: number;
  pivotDemarkMiddle: number;
  pivotDemarkR1: number;
  pivotDemarkS1: number;
  pivotWoodieMiddle: number;
  pivotWoodieR1: number;
  pivotWoodieS1: number;
  pivotCamarillaMiddle: number;
  pivotCamarillaR1: number;
  pivotCamarillaS1: number;
  volumeListingUsd24h: number;
}

interface Asset {
  slug: string;
  symbol: string;
  name: string;
  types: string[];
  networks: string[];
  contracts: Contract[];
  categories: string[];
  tags: string[];
  avatar: Avatar;
  links: Link[];
  visibility: boolean;
  nameKo: string;
  nameJa: string;
  avatarSvg?: string;
  description: string;
  descriptionKo: string;
  descriptionJa: string;
  maxSupply?: number;
}

interface Avatar {
  contentType: string;
  tiny: string;
  small: string;
  medium: string;
  large: string;
}

interface Contract {
  network: string;
  address: string;
  extensions: any[];
  decimals?: number;
}

interface Link {
  name: string;
  link: string;
}
