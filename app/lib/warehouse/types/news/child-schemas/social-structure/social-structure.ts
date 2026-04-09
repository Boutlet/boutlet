export const socialStructureJsonSchema = {
  type: 'object',
  properties: {
    blocks: { type: 'array', items: { type: 'object' }, default: [] },
  },
  required: ['blocks'],
  additionalProperties: false,
} as const;
