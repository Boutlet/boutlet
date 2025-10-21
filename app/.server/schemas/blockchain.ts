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
