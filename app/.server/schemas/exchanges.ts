import type { FromSchema } from 'json-schema-to-ts';

import { Exchange, ExchangeType } from '~/common/constants';

export const tickerListLoaderSchema = {
  type: 'object',
  properties: {
    exchanges: {
      type: 'array',
      items: {
        type: 'string',
        enum: Object.values(Exchange),
      },
      description: '거래소 필터링',
    },
    markets: {
      type: 'array',
      items: {
        type: 'string',
        description: '마켓 ID 목록',
      },
      description: '특정 마켓 ID 필터링',
    },
    type: {
      type: 'string',
      enum: Object.values(ExchangeType),
      description: '거래 유형 필터링',
    },
    pairs: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '거래쌍 필터링 (예: BTC-USD)',
    },
    bases: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '기준 통화 필터링 (예: BTC)',
    },
    quotes: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '상대 통화 필터링 (예: USD)',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type TickerListLoader = FromSchema<typeof tickerListLoaderSchema>;

export const candleListLoaderSchema = {
  type: 'object',
  properties: {
    exchange: {
      type: 'string',
      enum: Object.values(Exchange),
      description: '거래소',
    },
    type: {
      type: 'string',
      enum: Object.values(ExchangeType),
      description: '거래 유형',
    },
    base: {
      type: 'string',
      description: '기준 통화 (예: BTC)',
    },
    quote: {
      type: 'string',
      description: '상대 통화 (예: USD)',
    },
    unit: {
      type: 'string',
      enum: [
        '1m',
        '3m',
        '5m',
        '10m',
        '15m',
        '30m',
        '1h',
        '2h',
        '4h',
        '6h',
        '12h',
        '1d',
        '3d',
        '1w',
        '1M',
        '1y',
      ],
      description: '캔들 단위',
    },
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 200,
      description: '가져올 캔들 수',
    },
  },
  required: ['exchange', 'base', 'quote', 'unit'],
  additionalProperties: false,
} as const;

export type CandleListLoader = FromSchema<typeof candleListLoaderSchema>;
