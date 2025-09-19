import type { FromSchema } from 'json-schema-to-ts';

export const healthCheckSchema = {
  type: 'object',
  properties: {
    content: {
      type: 'string',
      enum: ['ping'],
      description: '헬스체크',
    },
  },
  required: ['content'],
  additionalProperties: false,
} as const;

export type HealthCheck = FromSchema<typeof healthCheckSchema>;
