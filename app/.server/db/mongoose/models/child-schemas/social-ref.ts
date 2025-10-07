import { Schema } from 'mongoose';

import type { ArticleType, LengthType } from '~/common/constants';

import type { AssetStat } from '../asset-stat';
import type { Collectible } from '../collectible';
import type { Collection } from '../collection';

export interface SocialRef {
  scp?: boolean; // 스크랩 여부
  markets?: string[];
  exchanges?: string[];
  symbols?: string[];
  assetStats?: AssetStat[];
  collections?: Collection[];
  collectibles?: Collectible[];
  urgency?: number; // AI 긴급도
  keywords?: string[]; // AI 키워드
  articleType?: ArticleType; // 뉴스의 경우 기사 유형 (AI가 분류)
  lengthType?: LengthType; // 포스트 길이 유형 (AI input 토큰 수로 분류)
  summary?: string; // AI 요약
  summaryEn?: string; // AI 요약 (AI가 번역, 선택적)
  summaryKo?: string; // AI 요약 (AI가 번역, 선택적)
  summaryJa?: string; // AI 요약 (AI가 번역, 선택적)
  review?: string; // AI 리뷰
  reviewEn?: string; // AI 리뷰 (AI가 번역, 선택적)
  reviewKo?: string; // AI 리뷰 (AI가 번역, 선택적)
  reviewJa?: string; // AI 리뷰 (AI가 번역, 선택적)
}

const socialRefSchema = new Schema<SocialRef>(
  {
    scp: { type: Boolean },
    markets: { type: [String] },
    exchanges: { type: [String] },
    symbols: { type: [String] },
    assetStats: [{ type: Schema.Types.ObjectId, ref: 'AssetStat' }],
    collections: [{ type: Schema.Types.ObjectId, ref: 'Collection' }],
    collectibles: [{ type: Schema.Types.ObjectId, ref: 'Collectible' }],
    urgency: { type: Number },
    keywords: { type: [String] },
    summary: { type: String },
    summaryEn: { type: String },
    summaryKo: { type: String },
    summaryJa: { type: String },
    review: { type: String },
    reviewEn: { type: String },
    reviewKo: { type: String },
    reviewJa: { type: String },
  },
  { _id: false },
);

export default socialRefSchema;
