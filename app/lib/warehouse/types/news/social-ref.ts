import { ArticleType, LengthType } from '~/common/constants';

export const socialRefJsonSchema = {
  type: 'object',
  properties: {
    scp: { type: 'boolean' },
    markets: { type: 'array', items: { type: 'string' } },
    exchanges: { type: 'array', items: { type: 'string' } },
    symbols: { type: 'array', items: { type: 'string' } },

    // mongoose에선 ObjectId ref 배열들
    assetStats: { type: 'array', items: { type: 'string' } },
    collections: { type: 'array', items: { type: 'string' } },
    collectibles: { type: 'array', items: { type: 'string' } },

    urgency: { type: 'number' },
    keywords: { type: 'array', items: { type: 'string' } },

    articleType: { type: 'string', enum: Object.values(ArticleType) },
    lengthType: { type: 'string', enum: Object.values(LengthType) },

    summary: { type: 'string' },
    summaryEn: { type: 'string' },
    summaryKo: { type: 'string' },
    summaryJa: { type: 'string' },

    review: { type: 'string' },
    reviewEn: { type: 'string' },
    reviewKo: { type: 'string' },
    reviewJa: { type: 'string' },
  },
  required: [],
  additionalProperties: false,
} as const;
