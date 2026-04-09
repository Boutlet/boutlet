export const externalPostJsonSchema = {
  type: 'object',
  properties: {
    source: { type: 'string' },
    baseUrl: { type: 'string' },
    link: { type: 'string' },
  },
  required: ['source', 'link'],
  additionalProperties: false,
} as const;
