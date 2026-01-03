import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { Network } from '~/common/network';

import { generateModel, MongoDB } from '../mongoose';
import type { Contract } from './child-schemas/contract';
import contractSchema from './child-schemas/contract';

export interface CollectionBoard extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  type:
    | 'whitelist'
    | 'blacklist'
    | 'regulation'
    | 'indexing-collection'
    | 'indexing-collectibles';
  slug: string;
  name: string;
  networks: Network[];
  contracts: Contract[];
  categories: string[];
  tags: string[];
  enabled: boolean;
  trendingBaseScore: number;
  trendingCollectionWeight: number;
  trendingCollectibleWeight: number;
  createdAt: Date;
  updatedAt: Date;
}

const collectionBoardSchema = new Schema<CollectionBoard>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  type: {
    type: String,
    enum: [
      'whitelist',
      'blacklist',
      'regulation',
      'indexing-collection',
      'indexing-collectibles',
    ],
    required: true,
  },
  slug: { type: String, required: true },
  name: { type: String, required: true },
  networks: { type: [String], enum: Object.values(Network), default: [] },
  contracts: { type: [contractSchema], default: [] },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  enabled: { type: Boolean, default: true },
  trendingBaseScore: { type: Number, default: 0 },
  trendingCollectionWeight: { type: Number, default: 1 },
  trendingCollectibleWeight: { type: Number, default: 1 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<CollectionBoard>(
  [MongoDB.Warehouse],
  'CollectionBoard',
  collectionBoardSchema,
);
const CollectionBoardModel = models.getModel;

export default CollectionBoardModel;
