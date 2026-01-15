import type { FromSchema } from 'json-schema-to-ts';

export const paywallContentSchema = {
  type: 'object',
  properties: {
    key: {
      type: 'string',
      description: '페이월 블록 키',
    },
  },
  required: ['key'],
  additionalProperties: false,
} as const;

export type PaywallContentSchema = FromSchema<typeof paywallContentSchema>;
