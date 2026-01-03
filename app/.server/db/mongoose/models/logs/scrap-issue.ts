import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../../mongoose';

export interface ScrapIssue extends Document<Schema.Types.ObjectId> {
  jobName?: string;
  message: string;
  error?: object;
  data?: any;
  createdAt: Date;
}

const scrapIssueSchema = new Schema<ScrapIssue>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  jobName: { type: String },
  message: { type: String, required: true },
  error: { type: Schema.Types.Mixed },
  data: { type: Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now },
});

const models = generateModel<ScrapIssue>(
  [MongoDB.Warehouse], // warehouse only
  'ScrapIssue',
  scrapIssueSchema,
);
const ScrapIssueModel = models.getModel;

export default ScrapIssueModel;
