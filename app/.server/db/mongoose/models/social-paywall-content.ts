import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { generateModel, MongoDB } from '../mongoose';
import type { SocialStructure } from './child-schemas/social-structure/social-structure';
import socialStructureSchema from './child-schemas/social-structure/social-structure';

export interface SocialPaywallContent extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  ownerId?: string; // PostgreSQL User ID
  socialDocId: Schema.Types.ObjectId; // 어떤 Social의 paywall인지
  key: string; // paywall block key (unique with socialId)
  markdown?: string[]; // 유료 마크다운 원문(선택)
  structure: SocialStructure; // 유료 구조(블록 배열)
  hash?: string; // 유료 내용 해시(선택)
  listedAt?: Date; // 상점 등록 시각
  createdAt: Date;
  updatedAt: Date;
}

const socialPaywallContentSchema = new Schema<SocialPaywallContent>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  ownerId: { type: String },
  socialDocId: { type: Schema.Types.ObjectId, required: true },
  key: { type: String, required: true },
  markdown: { type: [String] },
  structure: { type: socialStructureSchema, required: true },
  hash: { type: String },
  listedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<SocialPaywallContent>(
  [MongoDB.Social],
  'SocialPaywallContent',
  socialPaywallContentSchema,
);
const SocialPaywallContentModelFunc = models.getModel;
const SocialPaywallContentModel = () => {
  const model = SocialPaywallContentModelFunc(MongoDB.Social);
  return model;
};

export default SocialPaywallContentModel;
