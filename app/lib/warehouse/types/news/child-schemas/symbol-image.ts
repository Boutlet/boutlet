export const symbolImageJsonSchema = {
  type: 'object',
  properties: {
    contentType: { type: 'string' },
    tiny: { type: 'string' },
    small: { type: 'string' },
    medium: { type: 'string' },
    large: { type: 'string' },
  },
  required: ['contentType', 'tiny', 'small', 'medium', 'large'],
  additionalProperties: false,
} as const;
