import type { FromSchema } from 'json-schema-to-ts';

import { OrderBy } from '~/common/constants';

export const bazaarLoaderSchema = {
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
    categories: {
      type: 'array',
      items: {
        type: 'string',
      },
      description: '카테고리 필터링',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type BazaarLoaderSchema = FromSchema<typeof bazaarLoaderSchema>;
