import { Network } from '~/common/network';

export const contractJsonSchema = {
  type: 'object',
  properties: {
    label: { type: 'string' },
    network: { type: 'string', enum: Object.values(Network) },
    address: { type: 'string' },
    contract: { type: 'string' },
    extensions: { type: 'array', items: { type: 'string' } },
    decimals: { type: 'number' },
  },
  required: ['network', 'address'],
  additionalProperties: false,
} as const;
