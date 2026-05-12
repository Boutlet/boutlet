import type { FromSchema } from 'json-schema-to-ts';

import { Exchange } from '~/common/constants';

export const cryptoTickerSchema = {
  type: 'object',
  properties: {
    exchanges: {
      type: 'array',
      items: {
        type: 'string',
        enum: Object.values(Exchange),
      },
      description: '사용할 거래소 목록',
    },
    bookmarks: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '즐겨찾기 심볼 목록',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type CryptoTickerSchema = FromSchema<typeof cryptoTickerSchema>;
