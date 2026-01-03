import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { DataSource } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';

export interface TopAsset extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  dataSource: DataSource;
  assets: any[];
  createdAt: Date;
}

const topAssetSchema = new Schema<TopAsset>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  dataSource: { type: String, enum: Object.values(DataSource), required: true },
  assets: { type: Schema.Types.Mixed, default: [] },
  createdAt: { type: Date, default: Date.now },
});

const models = generateModel<TopAsset>([MongoDB.Warehouse], 'TopAsset', topAssetSchema);
const TopAssetModel = models.getModel;

export default TopAssetModel;
