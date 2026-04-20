import { SocialLang, SocialStatus, SocialType } from '~/common/constants';

import { externalPostJsonSchema } from './child-schemas/external-post';
import { socialImageJsonSchema } from './child-schemas/social-image';
import { socialStructureJsonSchema } from './child-schemas/social-structure/social-structure';
import {
  noIdSocialProviderJsonSchema,
  socialProviderJsonSchema,
} from './social-provider';
import { socialRefJsonSchema } from './social-ref';

export const socialJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    authorId: { type: 'string' },
    authorName: { type: 'string' },
    authors: { type: 'array', items: { type: 'string' } },
    updaterId: { type: 'string' },
    type: { type: 'string', enum: Object.values(SocialType) },
    hash: { type: 'string' },
    versionHash: { type: 'string' },
    lang: { type: 'string', enum: Object.values(SocialLang) },
    title: { type: 'string' },
    titleEn: { type: 'string' },
    titleKo: { type: 'string' },
    titleJa: { type: 'string' },
    preview: { type: 'string' },
    content: { type: 'string' },
    markdown: { type: 'array', items: { type: 'string' } },
    structure: socialStructureJsonSchema,
    thumbnail: socialImageJsonSchema,
    ref: socialRefJsonSchema,
    categories: { type: 'array', items: { type: 'string' } },
    tags: { type: 'array', items: { type: 'string' } },
    repost: { type: 'boolean' },
    // repost 원본 포스트(몽구스에선 ObjectId ref: 'Social')
    social: { type: 'string' },
    provider: socialProviderJsonSchema,
    externalPost: externalPostJsonSchema,
    trendingScore: { type: 'number' },
    trendedAt: { type: 'string', format: 'date-time' },
    visibility: { type: 'boolean' },
    isTranslated: { type: 'boolean' },
    status: { type: 'string', enum: Object.values(SocialStatus) },
    publishedAt: { type: 'string', format: 'date-time' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'type',
    'hash',
    'lang',
    'categories',
    'tags',
    'repost',
    'visibility',
    'isTranslated',
    'status',
    'createdAt',
    'updatedAt',
  ],
  additionalProperties: false,
} as const;

export const resSocialJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    type: { type: 'string', enum: Object.values(SocialType) },
    lang: { type: 'string', enum: Object.values(SocialLang) },
    title: { type: 'string' },
    titleEn: { type: 'string' },
    titleKo: { type: 'string' },
    titleJa: { type: 'string' },
    preview: { type: 'string' },
    content: { type: 'string' },
    markdown: { type: 'array', items: { type: 'string' } },
    thumbnail: socialImageJsonSchema,
    ref: socialRefJsonSchema,
    categories: { type: 'array', items: { type: 'string' } },
    tags: { type: 'array', items: { type: 'string' } },
    provider: noIdSocialProviderJsonSchema,
    externalPost: externalPostJsonSchema,
    visibility: { type: 'boolean' },
    isTranslated: { type: 'boolean' },
    status: { type: 'string', enum: Object.values(SocialStatus) },
    publishedAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'type',
    'lang',
    'categories',
    'tags',
    'visibility',
    'isTranslated',
    'status',
    'updatedAt',
  ],
  additionalProperties: false,
} as const;

export const resSocialDetailsJsonSchema = {
  type: 'object',
  properties: {
    social: resSocialJsonSchema,
    assetStatsBySymbol: {
      type: 'object',
    },
  },
  required: ['social', 'provider'],
  additionalProperties: false,
} as const;
