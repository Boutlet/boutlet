import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { SocialType } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';
import type { AssetStat } from './asset-stat';
import type { ExternalPost } from './child-schemas/external-post';
import externalPostSchema from './child-schemas/external-post';
import type { SocialStructure } from './child-schemas/social-structure/social-structure';
import socialStructureSchema from './child-schemas/social-structure/social-structure';
import type { Collectible } from './collectible';
import type { Collection } from './collection';
import type { SocialProvider } from './social-provider';

export interface Social extends Document {
  _id: Schema.Types.ObjectId;
  authorId?: string;
  authorName?: string;
  authors?: string[];
  updaterId?: string;
  slug: string;
  type: SocialType;
  lang: 'en' | 'ko';
  title?: string;
  preview?: string;
  content?: string;
  structure?: SocialStructure;
  thumbnail?: string; // medium, base
  thumbnailSm?: string;
  thumbnailLg?: string;
  relatedMarkets: string[];
  relatedSymbols: string[];
  relatedAssetStats: AssetStat[];
  relatedCollections?: Collection[];
  relatedCollectibles?: Collectible[];
  categories: string[];
  tags: string[];
  urgency: number;
  scp?: boolean; // 스크랩 여부
  repost: boolean;
  social?: Social; // 원본 포스트 (repost인 경우)
  provider?: SocialProvider;
  externalPost?: ExternalPost;
  aiSummary?: string; // AI 요약
  aiSummaryKo?: string; // AI 요약 (한국어)
  aiRelatedSymbols?: string[]; // AI 관련 심볼
  trendingScore: number;
  likeCount: number;
  viewCount: number;
  shareCount: number;
  quoteCount: number;
  visibility: boolean;
  status: 'draft' | 'published' | 'archived';
  trendedAt: Date;
  publishedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// MeiliSearch 인터페이스
export interface SearchableSocial {
  _id: string;
  id: number; // ObjectId의 숫자형
  authorId?: string;
  authorName?: string;
  authors?: string[];
  type: SocialType;
  lang: 'en' | 'ko';
  title?: string;
  preview?: string;
  relatedSymbols: string[];
  categories: string[];
  tags: string[];
  urgency?: number;
  provider?: string; // provider slug
  aiSummary?: string;
  aiRelatedSymbols?: string[];
  visibility?: boolean;
  status: 'draft' | 'published' | 'archived';
  trendingScore?: number;
  trendedAt?: number;
  publishedAt?: number;
}

const socialSchema = new Schema<Social>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  authorId: { type: String },
  authorName: { type: String },
  authors: { type: [String] },
  updaterId: { type: String },
  slug: { type: String, required: true, unique: true },
  type: { type: String, enum: Object.values(SocialType), required: true },
  lang: { type: String, enum: ['en', 'ko'], default: 'en' },
  title: { type: String },
  preview: { type: String },
  content: { type: String },
  structure: { type: socialStructureSchema },
  thumbnail: { type: String },
  thumbnailSm: { type: String },
  thumbnailLg: { type: String },
  relatedMarkets: { type: [String], default: [] },
  relatedSymbols: { type: [String], default: [] },
  relatedAssetStats: {
    type: [{ type: Schema.Types.ObjectId, ref: 'AssetStat' }],
    default: [],
  },
  relatedCollections: {
    type: [{ type: Schema.Types.ObjectId, ref: 'Collection' }],
  },
  relatedCollectibles: {
    type: [{ type: Schema.Types.ObjectId, ref: 'Collectible' }],
  },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  urgency: { type: Number, default: 0 },
  scp: { type: Boolean },
  repost: { type: Boolean, default: false },
  social: { type: Schema.Types.ObjectId, ref: 'Social' },
  provider: { type: Schema.Types.ObjectId, ref: 'SocialProvider' },
  externalPost: { type: externalPostSchema },
  aiSummary: { type: String },
  aiSummaryKo: { type: String },
  aiRelatedSymbols: { type: [String], default: [] },
  trendingScore: { type: Number, default: 0 },
  likeCount: { type: Number, default: 0 },
  viewCount: { type: Number, default: 0 },
  shareCount: { type: Number, default: 0 },
  quoteCount: { type: Number, default: 0 },
  visibility: { type: Boolean, default: true },
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'draft',
  },
  trendedAt: { type: Date, default: new Date(0) },
  publishedAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

socialSchema.index({ visibility: -1 });

const models = generateModel<Social>([MongoDB.Social], 'Social', socialSchema);
const SocialModelFunc = models.getModel;
const SocialModel = () => {
  const model = SocialModelFunc(MongoDB.Social);
  return model;
};

export default SocialModel;
