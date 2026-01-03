import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { DataSource, Timeframe } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';

export interface TopCollection extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  dataSource: DataSource;
  timeframe: Timeframe;
  collections: any[];
  createdAt: Date;
}

const topCollectionSchema = new Schema<TopCollection>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  dataSource: { type: String, enum: Object.values(DataSource), required: true },
  timeframe: { type: String, enum: Object.values(Timeframe), required: true },
  collections: { type: Schema.Types.Mixed, default: [] },
  createdAt: { type: Date, default: Date.now },
});

const models = generateModel<TopCollection>(
  [MongoDB.Warehouse],
  'TopCollection',
  topCollectionSchema,
);
const TopCollectionModel = models.getModel;

export default TopCollectionModel;
