import { Schema } from 'mongoose';

import { CollectibleType } from '~/common/constants';
import { Network } from '~/common/network';

import { generateModel, MongoDB } from '../mongoose';
import type { CollectibleContent } from './child-schemas/collectible-content';
import collectibleContentSchema from './child-schemas/collectible-content';
import type { CollectibleMarket } from './child-schemas/collectible-market';
import collectibleMarketSchema from './child-schemas/collectible-market';
import type { CollectibleTrait } from './child-schemas/collectible-trait';
import collectibleTraitSchema from './child-schemas/collectible-trait';
import type { Contract } from './child-schemas/contract';
import contractSchema from './child-schemas/contract';
import type { Collection } from './collection';

interface ICollectible {
  _id: Schema.Types.ObjectId;
  collection: Schema.Types.ObjectId | Collection;
  type: CollectibleType;
  network: Network;
  contract?: Contract;
  itemId: string;
  itemNumber?: number;
  name: string;
  description?: string;
  categories: string[];
  tags: string[];
  contents: CollectibleContent[];
  traits: CollectibleTrait[];
  metadata?: any;
  creator?: string;
  owner?: string;
  nsfw: boolean;
  markets: CollectibleMarket[];
  trendingScore: number;
  likeCount: number;
  trendedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Collectible extends Document, ICollectible {
  save: () => Promise<ICollectible>;
}

// MeiliSearch 인터페이스
export interface SearchableCollectible {
  _id: string;
  id: number; // ObjectId의 숫자형
  collection?: string; // Collection ObjectId
  type?: CollectibleType;
  network?: Network;
  contract?: string; // contract address
  itemId?: string;
  itemNumber?: number;
  name?: string;
  categories?: string[];
  tags?: string[];
  trendingScore?: number;
  likeCount?: number;
  trendedAt?: number;
  bestListPriceUsd?: number;
  lastSalePriceUsd?: number;
  lastSaleAt?: number;
}

const collectibleSchema = new Schema<Collectible>(
  {
    _id: { type: Schema.Types.ObjectId, auto: true },
    collection: { type: Schema.Types.ObjectId, ref: 'Collection', required: true },
    type: { type: String, enum: Object.values(CollectibleType), required: true },
    network: { type: String, enum: Object.values(Network), required: true },
    contract: { type: contractSchema },
    itemId: { type: String, required: true },
    itemNumber: { type: Number },
    name: { type: String, required: true },
    description: { type: String },
    metadata: { type: Schema.Types.Mixed },
    creator: { type: String },
    categories: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    contents: { type: [collectibleContentSchema], default: [] },
    traits: { type: [collectibleTraitSchema], default: [] },
    owner: { type: String },
    nsfw: { type: Boolean, default: false },
    markets: { type: [collectibleMarketSchema], default: [] },
    trendingScore: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },
    trendedAt: { type: Date, default: new Date(0) },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { suppressReservedKeysWarning: true },
);

collectibleSchema.index({ collection: 1 });
collectibleSchema.index({ trendedAt: -1, trendingScore: -1, _id: 1 });

const models = generateModel<Collectible>(
  [MongoDB.Warehouse],
  'Collectible',
  collectibleSchema,
);
const CollectibleModel = models.getModel;

export default CollectibleModel;
