import type { FromSchema } from 'json-schema-to-ts';

import { OrderBy } from '~/common/constants';
import { Network } from '~/common/network';

export const cryptoLoaderSchema = {
  type: 'object',
  properties: {
    orderBy: {
      type: 'string',
      enum: [
        OrderBy.VOLUME,
        OrderBy.MARKET_CAP,
        OrderBy.PERFORMANCE,
        OrderBy.GAINERS,
        OrderBy.LOSERS,
        OrderBy.TVL,
        OrderBy.ADDRESSES_ACTIVE,
        OrderBy.ADDRESSES_NEW,
        OrderBy.TXS_COUNT,
        OrderBy.TXS_VOLUME,
      ],
      description: '정렬 기준',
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
    group: {
      type: 'string',
      description: '그룹(카테고리, 태그) 필터링',
    },
    details: {
      type: 'string',
      description: '상세 페이지 아이디',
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

export type CryptoLoader = FromSchema<typeof cryptoLoaderSchema>;

export const assetStatsLoaderSchema = {
  type: 'object',
  properties: {
    cursor: {
      type: 'string',
      description: '다음 페이지 커서',
    },
    orderBy: {
      type: 'string',
      enum: [
        OrderBy.VOLUME,
        OrderBy.MARKET_CAP,
        OrderBy.PERFORMANCE,
        OrderBy.GAINERS,
        OrderBy.LOSERS,
        OrderBy.TVL,
        OrderBy.ADDRESSES_ACTIVE,
        OrderBy.ADDRESSES_NEW,
        OrderBy.TXS_COUNT,
        OrderBy.TXS_VOLUME,
      ],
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
    symbols: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '심볼 필터링',
    },
    networks: {
      type: 'array',
      items: {
        type: 'string',
        enum: Object.values(Network),
      },
      description: '네트워크 필터링',
    },
    group: {
      type: 'string',
      description: '그룹(카테고리, 태그) 필터링',
    },
  },
  required: ['orderBy'],
  additionalProperties: false,
} as const;

export type AssetStatsLoader = FromSchema<typeof assetStatsLoaderSchema>;
