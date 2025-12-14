import type { FromSchema } from 'json-schema-to-ts';

import { OrderBy } from '~/common/constants';
import { Network } from '~/common/network';

export const discoverLoaderSchema = {
  type: 'object',
  properties: {
    orderBy: {
      type: 'string',
      enum: [OrderBy.TRENDING, OrderBy.HIGHEST_PRICE, OrderBy.LOWEST_PRICE],
      description: '정렬 기준',
    },
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 100,
      description: '페이지당 아이템 수',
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
    collections: {
      type: 'array',
      items: {
        type: 'string',
        description: '컬렉션 ID 목록',
      },
      description: '특정 컬렉션 필터링',
    },
    collectionName: {
      type: 'string',
      description: '컬렉션 이름',
    },
    details: {
      type: 'string',
      description: '상세 다이얼로그용 아이템 ID',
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

export type DiscoverLoader = FromSchema<typeof discoverLoaderSchema>;

export const collectiblesLoaderSchema = {
  type: 'object',
  properties: {
    cursor: {
      type: 'string',
      description: '다음 페이지 커서',
    },
    orderBy: {
      type: 'string',
      enum: [OrderBy.TRENDING, OrderBy.HIGHEST_PRICE, OrderBy.LOWEST_PRICE],
      description: '정렬 기준',
    },
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 100,
      description: '페이지당 아이템 수',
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
    collections: {
      type: 'array',
      items: {
        type: 'string',
        description: '컬렉션 ID 목록',
      },
      description: '특정 컬렉션 필터링',
    },
  },
  required: ['orderBy'],
  additionalProperties: false,
} as const;

export type CollectiblesLoader = FromSchema<typeof collectiblesLoaderSchema>;
