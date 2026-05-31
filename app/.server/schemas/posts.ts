import type { FromSchema } from 'json-schema-to-ts';

export const bookmarksLoaderSchema = {
  type: 'object',
  properties: {
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type BookmarksLoader = FromSchema<typeof bookmarksLoaderSchema>;

export const channelPostsLoaderSchema = {
  type: 'object',
  properties: {},
  required: [],
  additionalProperties: true,
} as const;

export type ChannelPostsLoader = FromSchema<typeof channelPostsLoaderSchema>;
