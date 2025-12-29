import type { FromSchema } from 'json-schema-to-ts';

export const updateUserSchema = {
  type: 'object',
  properties: {
    avatarId: {
      type: ['string', 'null'],
      description: '사용자 아바타 ID',
      maxLength: 100,
    },
    name: {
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
