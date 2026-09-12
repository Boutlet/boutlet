import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../../mongoose';

export type ErrorLogSource =
  | 'server'
  | 'react-router-server'
  | 'react-router-client'
  | 'loader-fallback'
  | 'proxy-visitor';

export interface ErrorLog extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  message: string;
  source?: ErrorLogSource;
  operation?: string;
  eventId?: string;
  requestId?: string;
  method?: string;
  path?: string;
  status?: number;
  userAgent?: string;
  acceptLanguage?: string;
  language?: string;
  platform?: string;
  appVersion?: string;
  viewport?: { width: number; height: number };
  release?: string;
  componentStack?: string;
  cause?: string;
  code?: string;
  name?: string;
  stack?: string;
  createdAt: Date;
}

const errorLogSchema = new Schema<ErrorLog>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  message: { type: String, required: true },
  source: { type: String },
  operation: { type: String },
  eventId: { type: String },
  requestId: { type: String },
  method: { type: String },
  path: { type: String },
  status: { type: Number },
  userAgent: { type: String },
  acceptLanguage: { type: String },
  language: { type: String },
  platform: { type: String },
  appVersion: { type: String },
  viewport: {
    type: new Schema({ width: Number, height: Number }, { _id: false }),
    required: false,
  },
  release: { type: String },
  componentStack: { type: String },
  cause: { type: String },
  code: { type: String },
  name: { type: String },
  stack: { type: String },
  createdAt: { type: Date, default: Date.now },
});

const models = generateModel<ErrorLog>([MongoDB.BOUTLET], 'ErrorLog', errorLogSchema);
const ErrorLogModel = models.getModel;

export default ErrorLogModel;
