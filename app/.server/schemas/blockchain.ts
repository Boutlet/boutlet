import type { FromSchema } from 'json-schema-to-ts';

export const blockchainLoaderSchema = {
  type: 'object',
  properties: {
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
  },
  required: ['keyword'],
  additionalProperties: false,
} as const;

export type BlockchainLoader = FromSchema<typeof blockchainLoaderSchema>;

export const evmWalletHistoryLoaderSchema = {
  type: 'object',
  properties: {
    order: {
      type: 'string',
      description: '정렬 방식',
      enum: ['ASC', 'DESC'],
    },
    limit: {
      type: 'number',
      description: '가져올 내역 수',
    },
    cursor: {
      type: 'string',
      description: '다음 페이지 커서',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type EvmWalletHistoryLoader = FromSchema<typeof evmWalletHistoryLoaderSchema>;
