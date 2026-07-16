import type { FromSchema } from 'json-schema-to-ts';

export const updateUserSchema = {
  type: 'object',
  properties: {
    avatarId: {
      type: ['string', 'null'],
      description: '사용자 아바타 ID',
      maxLength: 100,
    },
    displayName: {
      type: 'string',
      description: '사용자 이름',
      minLength: 2,
      maxLength: 20,
    },
    bio: {
      type: 'string',
      description: '사용자 소개',
      maxLength: 200,
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type UpdateUser = FromSchema<typeof updateUserSchema>;

export const findUsersListSchema = {
  type: 'object',
  properties: {
    ids: {
      type: 'array',
      description: '사용자 ID 목록',
      items: {
        type: 'string',
      },
      maxItems: 100,
    },
    handles: {
      type: 'array',
      description: '사용자 핸들 목록',
      items: {
        type: 'string',
      },
      maxItems: 100,
    },
    handle: {
      type: 'string',
      description: '사용자 핸들',
      maxLength: 20,
    },
    name: {
      type: 'string',
      description: '사용자 이름 검색어',
      maxLength: 20,
    },
    orderBy: {
      type: 'string',
      description: '정렬 순서',
      enum: ['asc', 'desc'],
    },
    offset: {
      type: 'number',
      description: '건너뛸 사용자 수',
      minimum: 0,
    },
    limit: {
      type: 'number',
      description: '가져올 사용자 수',
      minimum: 1,
      maximum: 100,
    },
    isActive: {
      type: 'boolean',
      description: '활성 사용자 여부',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type FindUsersList = FromSchema<typeof findUsersListSchema>;

export const userPostsDataSchema = {
  type: 'object',
  properties: {
    handle: {
      type: 'string',
      description: '사용자 핸들',
      minLength: 1,
      maxLength: 20,
    },
  },
  required: ['handle'],
  additionalProperties: false,
} as const;

export type UserPostsData = FromSchema<typeof userPostsDataSchema>;

export const userAccountsLoaderSchema = {
  type: 'object',
  properties: {
    kind: {
      type: 'string',
      description: '계정 종류',
      enum: ['EOA', 'SMART_ACCOUNT'],
    },
    keyword: {
      type: 'string',
      description: '검색 키워드 (label, address)',
    },
    orderBy: {
      type: 'string',
      description: '정렬 순서',
      enum: ['asc', 'desc'],
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type UserAccountsLoader = FromSchema<typeof userAccountsLoaderSchema>;
