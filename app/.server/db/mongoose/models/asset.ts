import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { AssetType } from '~/common/constants';
import { Network } from '~/common/network';

import { generateModel, MongoDB } from '../mongoose';
import type { Contract } from './child-schemas/contract';
import contractSchema from './child-schemas/contract';
import type { ExternalLink } from './child-schemas/external-link';
import externalLinkSchema from './child-schemas/external-link';
import type { SymbolImage } from './child-schemas/symbol-image';
import symbolImageSchema from './child-schemas/symbol-image';

export interface Asset extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  slug: string;
  symbol: string;
  name: string; // en
  nameKo?: string;
  nameJa?: string;
  types: AssetType[];
  networks: Network[];
  contracts: Contract[];
  categories: string[];
  tags: string[];
  avatar: SymbolImage;
  avatarSvg?: string;
  banner?: string;
  links: ExternalLink[];
  description?: string; // en
  descriptionKo?: string;
  descriptionJa?: string;
  maxSupply?: number; // 최대 공급량
  visibility: boolean;
  assistant: boolean;
  etf?: boolean; // ETF 여부
  trendingScore: number;
  likeCount: number;
  trendedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// MeiliSearch 인터페이스
export interface SearchableAsset {
  _id: string;
  id?: number; // ObjectId의 숫자형
  slug?: string;
  symbol?: string;
  name?: string;
  nameKo?: string;
  nameJa?: string;
  types?: AssetType[];
  networks?: Network[];
  contracts?: string[]; // contract addresses
  categories?: string[];
  tags?: string[];
  lastPrice?: number;
  volumeListingUsd24h?: number;
  volumeUsd24h?: number;
  volume24hToMarketCap?: number;
  marketCapUsd?: number;
  volatility1d?: number;
  performance1w?: number;
  lastPriceChangePercent?: number;
  tvlUsd?: number;
  marketCapToTvl?: number;
  totalAddressesWithBalance?: number;
  addressesActive24h?: number;
  addressesNew24h?: number;
  txsCount24h?: number;
  txsVolumeUsd24h?: number;
  nvt?: number;
  socialVolume24h?: number;
  visibility?: boolean;
  assistant?: boolean;
  trendingScore?: number;
  likeCount?: number;
  trendedAt?: number;
}

const assetSchema = new Schema<Asset>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  slug: { type: String, required: true, unique: true },
  symbol: { type: String, required: true },
  name: { type: String, required: true },
  nameKo: { type: String },
  nameJa: { type: String },
  types: { type: [String], enum: Object.values(AssetType), required: true },
  networks: { type: [String], enum: Object.values(Network), default: [] },
  contracts: { type: [contractSchema], default: [] },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  avatar: { type: symbolImageSchema, required: true },
  avatarSvg: { type: String },
  banner: { type: String },
  links: { type: [externalLinkSchema], default: [] },
  description: { type: String },
  descriptionKo: { type: String },
  descriptionJa: { type: String },
  maxSupply: { type: Number },
  visibility: { type: Boolean, default: false },
  assistant: { type: Boolean, default: false },
  etf: { type: Boolean },
  trendingScore: { type: Number, default: 0 },
  likeCount: { type: Number, default: 0 },
  trendedAt: { type: Date, default: new Date(0) },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

assetSchema.index({ visibility: -1 });
assetSchema.index({ assistant: -1 });

const models = generateModel<Asset>([MongoDB.Warehouse], 'Asset', assetSchema);
const AssetModel = models.getModel;

export default AssetModel;
