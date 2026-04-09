export const socialImageJsonSchema = {
  type: 'object',
  properties: {
    // original
    isPublic: { type: 'boolean' },
    contentType: { type: 'string' },
    originalKey: { type: 'string' },
    originalUrl: { type: 'string' },
    width: { type: 'number' },
    height: { type: 'number' },
    bytes: { type: 'number' },
    hash: { type: 'string' },
    blurhash: { type: 'string' },
    dominantColorHex: { type: 'string' },

    // resized
    smallKey: { type: 'string' },
    smallUrl: { type: 'string' },
    mediumKey: { type: 'string' },
    mediumUrl: { type: 'string' },
    largeKey: { type: 'string' },
    largeUrl: { type: 'string' },
    xLargeKey: { type: 'string' },
    xLargeUrl: { type: 'string' },
    previewKey: { type: 'string' },
    previewUrl: { type: 'string' },
  },
  required: ['isPublic', 'contentType', 'hash'],
  additionalProperties: false,
} as const;
