import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { DataSource } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';
import type { Asset } from './asset';

export interface AssetStat extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  asset: Asset;
  dataSource: DataSource;
  // CMC
  cmcRank?: number;
  cmcSymbol?: string;
  quote?: string;
  price?: number;
  price1hChangePercent?: number;
  price24hChangePercent?: number;
  price7dChangePercent?: number;
  price30dChangePercent?: number;
  price60dChangePercent?: number;
  price90dChangePercent?: number;
  price1yChangePercent?: number;
  ytdPriceChangePercent?: number;
  volume24h?: number;
  marketCap?: number;
  dominance?: number;
  turnover?: number;
  // TV
  tvRank?: number;
  tvName?: string;
  tvSymbol?: string;
  tvLogoId?: string;
  priceScale?: number;
  lastPrice?: number;
  lastPriceChange?: number;
  lastPriceChangePercent?: number;
  volumeUsd24h?: number;
  volume24hChangePercent?: number;
  performance1w?: number;
  performance1m?: number;
  performance3m?: number;
  performance6m?: number;
  performance1y?: number;
  performanceYtd?: number;
  volatility1d?: number;
  circulatingSupply?: number;
  marketCapUsd?: number;
  volume24hToMarketCap?: number;
  tvlUsd?: number;
  marketCapToTvl?: number;
  nvt?: number;
  velocity?: number;
  totalAddressesWithBalance?: number;
  addressesActive24h?: number;
  addressesNew24h?: number;
  txsCount24h?: number;
  txsVolumeUsd24h?: number;
  sentiment?: number;
  galaxyScore?: number;
  socialDominance?: number;
  socialVolume24h?: number;
  mentionsOnX24h?: number;
  // technical indicators
  recommendAll1h?: number;
  recommendMa1h?: number;
  recommendOther1h?: number;
  techRating1d?: string;
  maRating1d?: string;
  osRating1d?: string;
  rsi?: number;
  momentum?: number;
  awesomeOscillator?: number;
  cci20?: number;
  stochasticOscillatorK?: number;
  stochasticOscillatorD?: number;
  macd?: number;
  macdSignal?: number;
  bollingerBand1dUpper?: number;
  bollingerBand1dBasis?: number;
  bollingerBand1dLower?: number;
  // pivot points
  pivotClassicMiddle?: number;
  pivotClassicR1?: number;
  pivotClassicR2?: number;
  pivotClassicS1?: number;
  pivotClassicS2?: number;
  pivotFibonacciMiddle?: number;
  pivotFibonacciR1?: number;
  pivotFibonacciR2?: number;
  pivotFibonacciS1?: number;
  pivotFibonacciS2?: number;
  pivotDemarkMiddle?: number;
  pivotDemarkR1?: number;
  pivotDemarkS1?: number;
  pivotWoodieMiddle?: number;
  pivotWoodieR1?: number;
  pivotWoodieS1?: number;
  pivotCamarillaMiddle?: number;
  pivotCamarillaR1?: number;
  pivotCamarillaS1?: number;
  // 티커 거래량 USD
  volumeListingUsd24h?: number;
  // Date
  createdAt: Date;
  updatedAt: Date;
}

const assetStatSchema = new Schema<AssetStat>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  asset: { type: Schema.Types.ObjectId, ref: 'Asset', required: true },
  dataSource: { type: String, enum: Object.values(DataSource), required: true },
  // CMC
  cmcRank: { type: Number },
  cmcSymbol: { type: String },
  quote: { type: String },
  price: { type: Number },
  price1hChangePercent: { type: Number },
  price24hChangePercent: { type: Number },
  price7dChangePercent: { type: Number },
  price30dChangePercent: { type: Number },
  price60dChangePercent: { type: Number },
  price90dChangePercent: { type: Number },
  price1yChangePercent: { type: Number },
  ytdPriceChangePercent: { type: Number },
  volume24h: { type: Number },
  marketCap: { type: Number },
  dominance: { type: Number },
  turnover: { type: Number },
  // TV
  tvRank: { type: Number },
  tvName: { type: String },
  tvSymbol: { type: String },
  tvLogoId: { type: String },
  priceScale: { type: Number },
  lastPrice: { type: Number },
  lastPriceChange: { type: Number },
  lastPriceChangePercent: { type: Number },
  volumeUsd24h: { type: Number },
  volume24hChangePercent: { type: Number },
  performance1w: { type: Number },
  performance1m: { type: Number },
  performance3m: { type: Number },
  performance6m: { type: Number },
  performance1y: { type: Number },
  performanceYtd: { type: Number },
  volatility1d: { type: Number },
  circulatingSupply: { type: Number },
  marketCapUsd: { type: Number },
  volume24hToMarketCap: { type: Number },
  tvlUsd: { type: Number },
  marketCapToTvl: { type: Number },
  nvt: { type: Number },
  velocity: { type: Number },
  totalAddressesWithBalance: { type: Number },
  addressesActive24h: { type: Number },
  addressesNew24h: { type: Number },
  txsCount24h: { type: Number },
  txsVolumeUsd24h: { type: Number },
  sentiment: { type: Number },
  galaxyScore: { type: Number },
  socialDominance: { type: Number },
  socialVolume24h: { type: Number },
  mentionsOnX24h: { type: Number },
  // technical indicators
  recommendAll1h: { type: Number },
  recommendMa1h: { type: Number },
  recommendOther1h: { type: Number },
  techRating1d: { type: String },
  maRating1d: { type: String },
  osRating1d: { type: String },
  rsi: { type: Number },
  momentum: { type: Number },
  awesomeOscillator: { type: Number },
  cci20: { type: Number },
  stochasticOscillatorK: { type: Number },
  stochasticOscillatorD: { type: Number },
  macd: { type: Number },
  macdSignal: { type: Number },
  bollingerBand1dUpper: { type: Number },
  bollingerBand1dBasis: { type: Number },
  bollingerBand1dLower: { type: Number },
  pivotClassicMiddle: { type: Number },
  pivotClassicR1: { type: Number },
  pivotClassicR2: { type: Number },
  pivotClassicS1: { type: Number },
  pivotClassicS2: { type: Number },
  pivotFibonacciMiddle: { type: Number },
  pivotFibonacciR1: { type: Number },
  pivotFibonacciR2: { type: Number },
  pivotFibonacciS1: { type: Number },
  pivotFibonacciS2: { type: Number },
  pivotDemarkMiddle: { type: Number },
  pivotDemarkR1: { type: Number },
  pivotDemarkS1: { type: Number },
  pivotWoodieMiddle: { type: Number },
  pivotWoodieR1: { type: Number },
  pivotWoodieS1: { type: Number },
  pivotCamarillaMiddle: { type: Number },
  pivotCamarillaR1: { type: Number },
  pivotCamarillaS1: { type: Number },
  // 티커 거래량 USD
  volumeListingUsd24h: { type: Number },
  // Date
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

assetStatSchema.index({ asset: 1, dataSource: 1 });
assetStatSchema.index({ volumeListingUsd24h: -1, dataSource: -1, asset: 1 });

const models = generateModel<AssetStat>(
  [MongoDB.Warehouse],
  'AssetStat',
  assetStatSchema,
);
const AssetStatModel = models.getModel;

export default AssetStatModel;
