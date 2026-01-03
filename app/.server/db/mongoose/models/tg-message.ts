import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { ArticleType } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';
import type { TgChannel } from './tg-channel';

export interface TgMessage extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  channel?: TgChannel;
  messageId: number; // tg message id
  out?: boolean;
  mentioned?: boolean;
  mediaUnread?: boolean;
  silent?: boolean;
  post?: boolean;
  fromScheduled?: boolean;
  legacy?: boolean;
  editHide?: boolean;
  pinned?: boolean;
  fromId?: any;
  peerId?: any;
  fwdFrom?: any;
  viaBotId?: any;
  replyTo?: any;
  date: Date;
  message: string;
  media?: any;
  replyMarkup?: any;
  entities?: any[];
  views?: number;
  forwards?: number;
  replies?: any;
  editDate?: Date;
  postAuthor?: string;
  groupedId?: string;
  restrictionReason?: any[];
  // AI 분류
  articleType?: ArticleType;
  categories?: string[];
  relatedSymbols?: string[];
  // 메타
  createdAt: Date;
  updatedAt: Date;
}

const tgMessageSchema = new Schema<TgMessage>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  channel: { type: Schema.Types.ObjectId, ref: 'TgChannel' },
  messageId: { type: Number, required: true },
  out: { type: Boolean },
  mentioned: { type: Boolean },
  mediaUnread: { type: Boolean },
  silent: { type: Boolean },
  post: { type: Boolean },
  fromScheduled: { type: Boolean },
  legacy: { type: Boolean },
  editHide: { type: Boolean },
  pinned: { type: Boolean },
  fromId: { type: Schema.Types.Mixed },
  peerId: { type: Schema.Types.Mixed },
  fwdFrom: { type: Schema.Types.Mixed },
  viaBotId: { type: Schema.Types.Mixed },
  replyTo: { type: Schema.Types.Mixed },
  date: { type: Date, required: true },
  message: { type: String, default: '' },
  media: { type: Schema.Types.Mixed },
  replyMarkup: { type: Schema.Types.Mixed },
  entities: { type: [], default: [] },
  views: { type: Number },
  forwards: { type: Number },
  replies: { type: Schema.Types.Mixed },
  editDate: { type: Date },
  postAuthor: { type: String },
  groupedId: { type: String },
  restrictionReason: { type: [], default: [] },
  // AI 분류
  articleType: { type: String, enum: Object.values(ArticleType) },
  categories: { type: [String] },
  relatedSymbols: { type: [String] },
  // 메타
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<TgMessage>(
  [MongoDB.Warehouse],
  'TgMessage',
  tgMessageSchema,
);
const TgMessageModel = models.getModel;

export default TgMessageModel;
