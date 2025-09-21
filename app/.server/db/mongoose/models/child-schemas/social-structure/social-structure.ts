import { Schema } from 'mongoose';

import { SocialType } from '~/common/constants';

import { resourceSchema } from './schemas';
import { type SocialBlock, socialBlockSchema } from './social-block';
import type { Resource } from './types';

// 문서 메타
export interface SocialStructure {
  type: SocialType;
  title?: string;
  excerpt?: string;
  slug?: string;

  sourceUrl?: string; // 스크랩 원문
  canonicalUrl?: string; // 정규화 URL
  authors?: string[];
  tags?: string[];
  lang?: string; // 'ko','en'...
  site?: string; // 도메인/출처 식별자

  og?: {
    // Open Graph / 메타
    title?: string;
    description?: string;
    image?: Resource;
    publishedTime?: Date;
  };

  cover?: Resource; // 대표 썸네일
  blocks: SocialBlock[]; // 본문

  // 원문 보존(선택)
  raw?: {
    data?: string; // 원문 JSON
    markdown?: string; // 원문 마크다운
    html?: string; // 전체 HTML (sanitize 전/후 택1)
    mdast?: unknown; // 파서 AST(필요시)
  };

  // 검색/정렬/크롤링 관리
  textContent?: string; // 전체 plain text(색인용)
  etag?: string;
  lastModified?: string;
  checksum?: string;

  // 상태
  status?: 'draft' | 'published' | 'archived';
  fetchedAt: Date;
  publishedAt?: Date;
  updatedAt: Date;
}

const socialStructureSchema = new Schema<SocialStructure>(
  {
    type: { type: String, enum: Object.values(SocialType), default: SocialType.POST },
    title: String,
    excerpt: String,
    slug: { type: String },

    sourceUrl: String,
    canonicalUrl: String,
    authors: [String],
    tags: { type: [String] },
    lang: String,
    site: String,

    og: {
      title: String,
      description: String,
      image: resourceSchema,
      publishedTime: Date,
    },

    cover: resourceSchema,

    blocks: {
      type: [{ type: socialBlockSchema }],
      default: [],
    },

    raw: {
      data: String,
      markdown: String,
      html: String,
      mdast: Schema.Types.Mixed,
    },

    textContent: { type: String },
    fetchedAt: { type: Date, default: Date.now() },
    publishedAt: Date,
    updatedAt: { type: Date, default: Date.now() },
    etag: String,
    lastModified: String,
    checksum: String,

    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
    },
  },
  { _id: false },
);

export default socialStructureSchema;
