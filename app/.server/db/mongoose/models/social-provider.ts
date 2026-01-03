import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { SocialType } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';
import type { SymbolImage } from './child-schemas/symbol-image';
import symbolImageSchema from './child-schemas/symbol-image';

export interface SocialProvider extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  slug: string;
  name: string;
  nameKo?: string;
  nameJa?: string;
  baseUrl?: string;
  type: SocialType;
  categories: string[]; // ex) ['news', 'article']
  tags: string[]; // ex) ['crypto', 'bitcoin']
  supportedLanguages: string[]; // ex) ['en', 'ko']
  logo?: SymbolImage;
  logoSvg?: string; // default or light
  logoDarkSvg?: string; // dark mode
  createdAt: Date;
  updatedAt: Date;
}

const socialProviderSchema = new Schema<SocialProvider>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  nameKo: { type: String },
  nameJa: { type: String },
  baseUrl: { type: String },
  type: { type: String, enum: Object.values(SocialType), required: true },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  supportedLanguages: { type: [String], default: [] },
  logo: { type: symbolImageSchema },
  logoSvg: { type: String },
  logoDarkSvg: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const models = generateModel<SocialProvider>(
  [MongoDB.Social],
  'SocialProvider',
  socialProviderSchema,
);
const SocialProviderModelFunc = models.getModel;
const SocialProviderModel = () => {
  const model = SocialProviderModelFunc(MongoDB.Social);
  return model;
};

export default SocialProviderModel;
