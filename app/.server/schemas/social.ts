import type { FromSchema } from 'json-schema-to-ts';

import { Language } from '~/common/config';
import { OrderBy, SocialType } from '~/common/constants';
import { REACTION_KINDS } from '~/routes/layouts/components/side-bar/feed/components/feed-actions/data/reactions';

export const socialsLoaderSchema = {
  type: 'object',
  properties: {
    cursor: {
      type: 'string',
      description: '다음 페이지 커서',
    },
    orderBy: {
      type: 'string',
      enum: [OrderBy.DESC, OrderBy.ASC],
      description: '정렬 기준',
    },
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 500,
      description: '페이지당 아이템 수',
    },
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
    types: {
      type: 'array',
      items: {
        type: 'string',
        enum: Object.values(SocialType),
      },
      description: '소셜 타입 필터링',
    },
    lang: {
      type: 'string',
      description: '언어 필터링 (예: en, ko)',
      enum: Object.values(Language),
    },
    symbols: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '심볼 필터링',
    },
    urgency: {
      type: 'number',
      minimum: 1,
      maximum: 10,
      description: '긴급도 필터링',
    },
    categories: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '카테고리 필터링',
    },
    select: {
      type: 'string',
      description: '선택적 필드 로딩',
    },
    from: {
      type: 'string',
      description: '시작 날짜 필터링',
    },
    to: {
      type: 'string',
      description: '종료 날짜 필터링',
    },
  },
  required: ['orderBy'],
  additionalProperties: false,
} as const;

export type SocialsLoaderSchema = FromSchema<typeof socialsLoaderSchema>;

export const socialsByIdsLoaderSchema = {
  type: 'object',
  properties: {
    ids: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '소셜 ID 배열',
    },
    orderBy: {
      type: 'string',
      enum: [OrderBy.DESC, OrderBy.ASC],
      description: '정렬 기준',
    },
  },
  required: ['ids'],
  additionalProperties: false,
} as const;

export type SocialsByIdsLoaderSchema = FromSchema<typeof socialsByIdsLoaderSchema>;

export const addReactionSchema = {
  type: 'object',
  properties: {
    reactionKind: {
      type: 'string',
      enum: Object.keys(REACTION_KINDS),
      description: '반응 종류',
    },
  },
  required: ['reactionKind'],
  additionalProperties: false,
} as const;

export type AddReactionSchema = FromSchema<typeof addReactionSchema>;

export const socialCreateSchema = {
  type: 'object',
  properties: {
    structure: {
      type: 'object',
      description: '소셜 블록 구조',
      properties: {
        blocks: {
          type: 'array',
          description: '소셜 콘텐츠 블록 배열',
        },
      },
      required: ['blocks'],
      additionalProperties: false,
    },
    lang: {
      type: 'string',
      enum: Object.values(Language),
      description: '원문 핵심 언어',
    },
  },
  required: ['structure', 'lang'],
  additionalProperties: false,
} as const;

export type SocialCreateSchema = FromSchema<typeof socialCreateSchema>;

export const socialSaveSchema = {
  type: 'object',
  properties: {
    structure: {
      type: 'object',
      description: '소셜 블록 구조',
      properties: {
        blocks: {
          type: 'array',
          description: '소셜 콘텐츠 블록 배열',
        },
      },
      required: ['blocks'],
      additionalProperties: false,
    },
    lang: {
      type: 'string',
      enum: Object.values(Language),
      description: '원문 핵심 언어',
    },
    socialId: {
      type: 'string',
      description: '소셜 포스트 ID',
    },
  },
  required: ['structure', 'lang'],
  additionalProperties: false,
} as const;

export type SocialSaveSchema = FromSchema<typeof socialSaveSchema>;
