import type { FromSchema } from 'json-schema-to-ts';

export const geminiGenerateContent = {
  type: 'object',
  properties: {
    prompt: {
      type: 'string',
      description: '프롬프트',
    },
  },
  required: ['prompt'],
  additionalProperties: false,
} as const;

export type GeminiGenerateContent = FromSchema<typeof geminiGenerateContent>;
