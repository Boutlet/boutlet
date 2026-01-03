import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../mongoose';

export interface TgChannel extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  link: string; // tg 채널 링크
  name: string;
  label?: string;
  lang: 'ko' | 'en';
  avatar?: string;
  categories: string[];
  tags: string[];
  subscribers: number;
  createdAt: Date;
  updatedAt: Date;
}

const tgChannelSchema = new Schema<TgChannel>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  link: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  label: { type: String },
  lang: { type: String, enum: ['ko', 'en'], required: true },
  avatar: { type: String },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  subscribers: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<TgChannel>(
  [MongoDB.Warehouse],
  'TgChannel',
  tgChannelSchema,
);
const TgChannelModel = models.getModel;

export default TgChannelModel;
