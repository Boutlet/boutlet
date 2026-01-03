import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../../mongoose';

export interface ScrapHistory extends Document<Schema.Types.ObjectId> {
  name: string;
  state: any;
  error: any[];
  createdAt: Date;
}

const scrapHistorySchema = new Schema<ScrapHistory>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  name: { type: String, required: true },
  state: { type: Schema.Types.Mixed, required: true },
  error: { type: Schema.Types.Mixed, default: [] },
  createdAt: { type: Date, default: Date.now },
});

const models = generateModel<ScrapHistory>(
  [MongoDB.Warehouse], // warehouse only
  'ScrapHistory',
  scrapHistorySchema,
);
const ScrapHistoryModel = models.getModel;

export default ScrapHistoryModel;
