import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../../mongoose';

export interface ScrapStore extends Document<Schema.Types.ObjectId> {
  name: string;
  state: any;
  data?: any;
  error: any[];
  createdAt: Date;
  updatedAt: Date;
}

const scrapStoreSchema = new Schema<ScrapStore>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  name: { type: String, required: true, unique: true },
  state: { type: Schema.Types.Mixed, required: true },
  data: { type: Schema.Types.Mixed },
  error: { type: Schema.Types.Mixed, default: [] },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<ScrapStore>(
  [MongoDB.Warehouse], // warehouse only
  'ScrapStore',
  scrapStoreSchema,
);
const ScrapStoreModel = models.getModel;

export default ScrapStoreModel;
