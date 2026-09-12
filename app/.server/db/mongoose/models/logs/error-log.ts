import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import {
  ERROR_LOG_INDEXES,
  errorLogExpiresAt,
  type ErrorLogKind,
  type ErrorLogSource,
} from '../../../../services/logs/error-log.core';
import { generateModel, MongoDB } from '../../mongoose';
export type {
  ErrorLogKind,
  ErrorLogSource,
} from '../../../../services/logs/error-log.core';

export interface ErrorLog extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  message: string;
  source?: ErrorLogSource;
  kind?: ErrorLogKind;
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
  expiresAt: Date;
}

const errorLogSchema = new Schema<ErrorLog>(
  {
    _id: { type: Schema.Types.ObjectId, auto: true },
    message: { type: String, required: true },
    source: { type: String },
    kind: { type: String },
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
    expiresAt: {
      type: Date,
      default() {
        return errorLogExpiresAt(this.createdAt ?? new Date());
      },
    },
  },
  { bufferCommands: false, autoIndex: false, autoCreate: false },
);

// Managed by the server migration; neither application removes shared indexes.
for (const { key, ...options } of ERROR_LOG_INDEXES) errorLogSchema.index(key, options);

const models = generateModel<ErrorLog>([MongoDB.BOUTLET], 'ErrorLog', errorLogSchema);
export const ErrorLogModel = models.getModel;

export default ErrorLogModel;
