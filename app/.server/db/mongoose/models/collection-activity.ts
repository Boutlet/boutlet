import { Schema } from 'mongoose';

import { Network } from '~/common/network';

import { generateModel, MongoDB } from '../mongoose';
import type { Contract } from './child-schemas/contract';
import contractSchema from './child-schemas/contract';
import type { Collection } from './collection';

export enum CollectionActivityType {
  SALE = 'sale',
  TRANSFER = 'transfer',
  MINT = 'mint',
  BURN = 'burn',
}

interface ICollectionActivity {
  _id: Schema.Types.ObjectId;
  collection: Schema.Types.ObjectId | Collection;
  network?: Network;
  contract?: Contract;
  itemId: string;
  itemNumber?: number;
  type: CollectionActivityType;
  tx?: string; // 트랜잭션 ID 또는 해시
  sender: string;
  receiver: string;
  amount: number;
  exchange?: string;
  quote?: string;
  price?: number;
  fee?: number;
  time: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CollectionActivity extends Document, ICollectionActivity {
  save: () => Promise<CollectionActivity>;
}

const collectionActivitySchema = new Schema<CollectionActivity>(
  {
    _id: { type: Schema.Types.ObjectId, auto: true },
    collection: { type: Schema.Types.ObjectId, ref: 'Collection', required: true },
    network: { type: String, enum: Object.values(Network) },
    contract: { type: contractSchema },
    itemId: { type: String, required: true },
    itemNumber: { type: Number },
    type: {
      type: String,
      enum: Object.values(CollectionActivityType),
      required: true,
    },
    tx: { type: String },
    sender: { type: String, required: true },
    receiver: { type: String, required: true },
    amount: { type: Number, default: 1 }, // NFT, 인스크립션은 기본 1개씩 거래
    exchange: { type: String },
    quote: { type: String },
    price: { type: Number },
    fee: { type: Number },
    time: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { suppressReservedKeysWarning: true },
);

const models = generateModel<CollectionActivity>(
  [MongoDB.Warehouse],
  'CollectionActivity',
  collectionActivitySchema,
);
const CollectionActivityModel = models.getModel;

export default CollectionActivityModel;
