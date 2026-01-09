import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import type { ArticleType } from '~/common/constants';
import { SocialLang, SocialStatus, SocialType } from '~/common/constants';
import type { SocialImage } from '~/lib/social-note/types/social-block';

import { generateModel, MongoDB } from '../mongoose';
import type { ExternalPost } from './child-schemas/external-post';
import externalPostSchema from './child-schemas/external-post';
import socialImageSchema from './child-schemas/social-image';
import type { SocialRef } from './child-schemas/social-ref';
import socialRefSchema from './child-schemas/social-ref';
import type { SocialStructure } from './child-schemas/social-structure/social-structure';
import socialStructureSchema from './child-schemas/social-structure/social-structure';
import type { SocialProvider } from './social-provider';

export interface Social extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  authorId?: string; // PostgreSQL User ID
  authorName?: string;
  authors?: string[];
  updaterId?: string; // PostgreSQL User ID
  type: SocialType;
  hash: string; // 콘텐츠 해시 (SHA-256)
  versionHash?: string; // 문서 버전 해시 (SHA-256)
  lang: SocialLang; // 원문 언어
  title?: string; // 원문 제목
  titleEn?: string; // 영어 제목 (AI가 번역, 선택적)
  titleKo?: string; // 한국어 제목 (AI가 번역, 선택적)
  titleJa?: string; // 일본어 제목 (AI가 번역, 선택적)
  preview?: string; // 간단 미리보기 텍스트
  content?: string; // 전체 텍스트
  markdown?: string[]; // 마크다운 원문
  structure?: SocialStructure; // 구조화된 문서
  thumbnail?: SocialImage;
  ref?: SocialRef;
  categories: string[];
  tags: string[];
  repost: boolean;
  social?: Social; // 원본 포스트 (repost인 경우)
  provider?: SocialProvider; // 외부 제공자
  externalPost?: ExternalPost; // 외부 원본 포스트
  trendingScore?: number;
  trendedAt?: Date;
  visibility: boolean;
  isTranslated: boolean; // AI 제목, 요약 번역 여부 (본문은 번역 X)
  status: SocialStatus;
  publishedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// MeiliSearch 인터페이스
export interface SearchableSocial {
  _id: string;
  id?: number; // ObjectId의 숫자형
  postId?: string; // postgreSQL ID
  authorId?: string;
  authorName?: string;
  authors?: string[];
  type?: SocialType;
  lang?: SocialLang;
  title?: string; // 원문 제목
  titleEn?: string; // 영어 번역 제목
  titleKo?: string; // 한국어 번역 제목
  titleJa?: string; // 일본어 번역 제목
  exchanges?: string[];
  symbols?: string[];
  keywords?: string[];
  categories?: string[];
  tags?: string[];
  urgency?: number;
  provider?: string; // provider slug
  articleType?: ArticleType;
  visibility?: boolean;
  isTranslated?: boolean;
  status?: SocialStatus;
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
  type: { type: String, enum: Object.values(SocialType), required: true },
  hash: { type: String, required: true, unique: true },
  versionHash: { type: String },
  lang: { type: String, enum: Object.values(SocialLang), required: true },
  title: { type: String },
  titleEn: { type: String },
  titleKo: { type: String },
  titleJa: { type: String },
  preview: { type: String },
  content: { type: String },
  markdown: { type: [String] },
  structure: { type: socialStructureSchema },
  thumbnail: { type: socialImageSchema },
  ref: { type: socialRefSchema },
  categories: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  repost: { type: Boolean, default: false },
  social: { type: Schema.Types.ObjectId, ref: 'Social' },
  provider: { type: Schema.Types.ObjectId, ref: 'SocialProvider' },
  externalPost: { type: externalPostSchema },
  trendingScore: { type: Number },
  trendedAt: { type: Date },
  visibility: { type: Boolean, default: true },
  isTranslated: { type: Boolean, default: false },
  status: {
    type: String,
    enum: Object.values(SocialStatus),
    default: SocialStatus.DRAFT,
  },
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
