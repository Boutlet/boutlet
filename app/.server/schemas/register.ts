import type { FromSchema } from 'json-schema-to-ts';

export const checkHandleLoaderSchema = {
  type: 'object',
  properties: {
    handle: {
      type: 'string',
      description: '체크할 핸들',
      pattern: '^[a-z0-9_]+$',
      minLength: 3,
      maxLength: 20,
    },
  },
  required: ['handle'],
  additionalProperties: false,
} as const;

export type CheckHandleLoader = FromSchema<typeof checkHandleLoaderSchema>;

export const registerActionSchema = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: '사용자 이름',
      minLength: 2,
      maxLength: 20,
    },
    handle: {
      type: 'string',
      description: '체크할 핸들',
      minLength: 3,
      maxLength: 20,
    },
    agreeTermsAndPrivacy: {
      type: 'boolean',
      description: '약관 및 개인정보처리방침 동의 여부',
      const: true,
    },
  },
  required: ['name', 'handle', 'agreeTermsAndPrivacy'],
  additionalProperties: false,
} as const;

export type RegisterAction = FromSchema<typeof registerActionSchema>;
