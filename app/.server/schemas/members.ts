import type { FromSchema } from 'json-schema-to-ts';

export const membersLoaderSchema = {
  type: 'object',
  properties: {
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
    status: {
      type: 'string',
      description: '멤버 상태',
      enum: ['PENDING', 'ACTIVE', 'REJECTED', 'BANNED', 'LEFT', 'INVITED'],
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type MembersLoader = FromSchema<typeof membersLoaderSchema>;
