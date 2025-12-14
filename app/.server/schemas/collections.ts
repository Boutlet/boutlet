import type { FromSchema } from 'json-schema-to-ts';

import { OrderBy, Timeframe } from '~/common/constants';
import { Network } from '~/common/network';

import { CollectionActivityType } from '../db/mongoose/models/collection-activity';

export const collectionPageLoaderSchema = {
  type: 'object',
  properties: {
    collection: {
      type: 'string',
      description: '컬렉션 ID',
    },
    // 사이드바 쿼리
    feed: {
      type: 'string',
      description: '피드 아이디',
    },
    feedSymbols: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '피드 심볼 리스트',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type CollectionPageLoader = FromSchema<typeof collectionPageLoaderSchema>;

export const collectionListLoaderSchema = {
  type: 'object',
  properties: {
    cursor: {
      type: 'string',
      description: '다음 페이지 커서',
    },
    orderBy: {
      type: 'string',
      enum: [OrderBy.TRENDING, OrderBy.VOLUME, OrderBy.SALES, OrderBy.FLOOR_PRICE],
      description: '정렬 기준',
    },
    limit: {
      type: 'number',
      minimum: 15,
      maximum: 1000,
      description: '페이지당 아이템 수',
    },
    timeframe: {
      type: 'string',
      enum: Object.values(Timeframe),
      description: '시간 프레임 (24시간, 7일, 30일)',
    },
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
    networks: {
      type: 'array',
      items: {
        type: 'string',
        enum: Object.values(Network),
      },
      description: '네트워크 필터링',
    },
    categories: {
      type: 'array',
      items: {
        type: 'string',
        description: '카테고리 목록',
      },
      description: '특정 카테고리 필터링',
    },
  },
  required: ['orderBy'],
  additionalProperties: false,
} as const;

export type CollectionListLoader = FromSchema<typeof collectionListLoaderSchema>;

export const collectionActivityListLoaderSchema = {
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
      minimum: 15,
      maximum: 1000,
      description: '페이지당 아이템 수',
    },
    collection: {
      type: 'string',
      description: '컬렉션 아이디',
    },
    itemId: {
      type: 'string',
      description: '아이템 아이디',
    },
    type: {
      type: 'string',
      enum: Object.values(CollectionActivityType),
      description: '액티비티 타입',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type CollectionActivityListLoader = FromSchema<
  typeof collectionActivityListLoaderSchema
>;
