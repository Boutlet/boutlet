import type { FromSchema } from 'json-schema-to-ts';

import { OrderBy } from '~/common/constants';

export const agentsDiscoverPageLoaderSchema = {
  type: 'object',
  properties: {
    orderBy: {
      type: 'string',
      enum: [OrderBy.DESC, OrderBy.ASC, OrderBy.LIFETIME_AVG_SCORE],
      description: '정렬 기준',
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type AgentsDiscoverPageLoaderSchema = FromSchema<
  typeof agentsDiscoverPageLoaderSchema
>;
