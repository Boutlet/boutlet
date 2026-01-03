import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../mongoose';
import type { Asset } from './asset';

export interface AssetReference extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  asset: Asset;
  symbol: string;
  dataSource: string;
  lang: 'en' | 'ko';
  title?: string;
  content?: string;
  categories: string[];
  tags: string[];
  publishedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const assetStatSchema = new Schema<AssetReference>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  asset: { type: Schema.Types.ObjectId, ref: 'Asset', required: true },
  symbol: { type: String, required: true },
  dataSource: { type: String, required: true },
  lang: { type: String, enum: ['en', 'ko'], required: true },
  title: { type: String },
  content: { type: String },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  publishedAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<AssetReference>(
  [MongoDB.Warehouse],
  'AssetReference',
  assetStatSchema,
);
const AssetReferenceModel = models.getModel;

export default AssetReferenceModel;
