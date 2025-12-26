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
