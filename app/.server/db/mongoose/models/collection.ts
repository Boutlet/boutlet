import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import type { DataSource } from '~/common/constants';
import { CollectibleType } from '~/common/constants';
import { Network } from '~/common/network';

import { generateModel, MongoDB } from '../mongoose';
import type { CollectionStat } from './child-schemas/collection-stat';
import collectionStatSchema from './child-schemas/collection-stat';
import type { Contract } from './child-schemas/contract';
import contractSchema from './child-schemas/contract';
import type { ExternalLink } from './child-schemas/external-link';
import externalLinkSchema from './child-schemas/external-link';

export interface Collection extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  slug: string;
  types: CollectibleType[];
  networks: Network[];
  contracts: Contract[];
  name: string;
  description: string;
  totalSupply: number;
  categories: string[];
  tags: string[];
  avatar?: string;
  banner?: string;
  creators?: string[];
  links: ExternalLink[];
  stats: CollectionStat[];
  visibility: boolean;
  trendingScore: number;
  likeCount: number;
  trendedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// MeiliSearch 인터페이스
export interface SearchableCollection {
  _id: string;
  id: number; // ObjectId의 숫자형
  slug?: string;
  types?: CollectibleType[];
  networks?: Network[];
  contracts?: string[]; // contract addresses
  name?: string;
  categories?: string[];
  tags?: string[];
  visibility?: boolean;
  trendingScore?: number;
  likeCount?: number;
  trendedAt?: number;
  statDataSource?: DataSource;
  quote?: string;
  floorPriceUsd?: number;
  volume24hUsd?: number;
  volume7dUsd?: number;
  volume30dUsd?: number;
  sales24h?: number;
  sales7d?: number;
  sales30d?: number;
}

const collectionSchema = new Schema<Collection>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  slug: { type: String, required: true, unique: true },
  types: { type: [String], enum: Object.values(CollectibleType), required: true },
  networks: { type: [String], enum: Object.values(Network), required: true },
  contracts: { type: [contractSchema], default: [] },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  totalSupply: { type: Number, default: 0 },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  visibility: { type: Boolean, default: false },
  avatar: { type: String },
  banner: { type: String },
  creators: { type: [String] },
  links: { type: [externalLinkSchema], default: [] },
  stats: { type: [collectionStatSchema], default: [] },
  trendingScore: { type: Number, default: 0 },
  likeCount: { type: Number, default: 0 },
  trendedAt: { type: Date, default: new Date(0) },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

collectionSchema.index({ visibility: -1 });
collectionSchema.index({ visibility: -1, trendedAt: -1, trendingScore: -1, _id: 1 });

const models = generateModel<Collection>(
  [MongoDB.Warehouse],
  'Collection',
  collectionSchema,
);
const CollectionModel = models.getModel;

export default CollectionModel;
