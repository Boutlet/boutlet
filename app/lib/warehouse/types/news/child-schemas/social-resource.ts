export const socialResourceJsonSchema = {
  type: 'object',
  properties: {
    isPublic: { type: 'boolean' },
    contentType: { type: 'string' },
    key: { type: 'string' },
    url: { type: 'string' },
    width: { type: 'number' },
    height: { type: 'number' },
    bytes: { type: 'number' },
    durationSec: { type: 'number' },
    posterKey: { type: 'string' },
    posterUrl: { type: 'string' },
    meta: { type: 'object', additionalProperties: true },
  },
  required: ['isPublic', 'contentType', 'url'],
  additionalProperties: false,
} as const;
