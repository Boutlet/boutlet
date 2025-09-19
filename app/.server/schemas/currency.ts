import type { FromSchema } from 'json-schema-to-ts';

import { Currency } from '~/common/config';

export const updateCurrencySchema = {
  type: 'object',
  properties: {
    currency: {
      type: 'string',
      enum: Object.values(Currency),
      description: '변경하려는 통화',
    },
  },
  required: ['currency'],
  additionalProperties: false,
} as const;

export type UpdateCurrency = FromSchema<typeof updateCurrencySchema>;
