import {
  ArticleType,
  LengthType,
  SocialLang,
  SocialStatus,
  SocialType,
} from '~/common/constants';

import { externalPostJsonSchema } from './child-schemas/external-post';
import { socialImageJsonSchema } from './child-schemas/social-image';
import { noIdSocialProviderJsonSchema } from './social-provider';

const cryptoStatsJsonSchema = {
  type: 'object',
  properties: {
    quoteAsset: { type: 'string' },
    price: { type: 'number' },
    price24hAgo: { type: 'number' },
    openPriceUtc: { type: 'number' },
    high24h: { type: 'number' },
    low24h: { type: 'number' },
    priceChange24h: { type: 'number' },
    priceChangePct24h: { type: 'number' },
    priceChangeDayUtc: { type: 'number' },
    priceChangePctDayUtc: { type: 'number' },
    priceChangePct7d: { type: 'number' },
    priceChangePct30d: { type: 'number' },
    volume24h: { type: 'number' },
    volumeQuote24h: { type: 'number' },
    volume30d: { type: 'number' },
    volumeQuote30d: { type: 'number' },
    circulatingSupply: { type: 'number' },
    totalSupply: { type: 'number' },
    maxSupply: { type: 'number' },
    marketCap: { type: 'number' },
    fdv: { type: 'number' },
    volume24hToMarketCap: { type: 'number' },
    exchangeCount: { type: 'number' },
    validExchangeCount: { type: 'number' },
    outlierExchangeCount: { type: 'number' },
    priceSpreadPct: { type: 'number' },
    priceStdDev: { type: 'number' },
    confidenceScore: { type: 'number' },
    extra: {
      type: 'object',
      properties: {
        display: {
          type: 'object',
          properties: {
            quoteAsset: { type: 'string' },
            selectedPriceDecimals: { type: 'number' },
            selectedTickSize: { type: 'number' },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
  },
  required: [
    'quoteAsset',
    'price',
    'exchangeCount',
    'validExchangeCount',
    'outlierExchangeCount',
  ],
  additionalProperties: false,
} as const;

const cryptoRefJsonSchema = {
  type: 'object',
  properties: {
    slug: { type: 'string' },
    symbol: { type: 'string' },
    name: { type: 'string' },
    nameI18n: { type: 'object', additionalProperties: true },
    types: {
      type: 'array',
      items: { type: 'string' },
    },
    networks: {
      type: 'array',
      items: { type: 'string' },
    },
    categories: {
      type: 'array',
      items: { type: 'string' },
    },
    tags: {
      type: 'array',
      items: { type: 'string' },
    },
    logo: { type: 'object', additionalProperties: true },
    logoSvg: { type: 'string' },
    stats: cryptoStatsJsonSchema,
  },
  required: [
    'slug',
    'symbol',
    'name',
    'types',
    'networks',
    'categories',
    'tags',
    'stats',
  ],
  additionalProperties: false,
} as const;

const socialRefWithCryptoJsonSchema = {
  type: 'object',
  properties: {
    markets: { type: 'array', items: { type: 'string' } },
    exchanges: { type: 'array', items: { type: 'string' } },
    symbols: { type: 'array', items: { type: 'string' } },
    urgency: { type: 'number' },
    keywords: { type: 'array', items: { type: 'string' } },
    articleType: { type: 'string', enum: Object.values(ArticleType) },
    lengthType: { type: 'string', enum: Object.values(LengthType) },
    summary: { type: 'string' },
    summaryEn: { type: 'string' },
    summaryKo: { type: 'string' },
    summaryJa: { type: 'string' },
    crypto: {
      type: 'array',
      items: cryptoRefJsonSchema,
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export const socialJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    type: { type: 'string', enum: Object.values(SocialType) },
    lang: { type: 'string', enum: Object.values(SocialLang) },
    title: { type: 'string' },
    titleEn: { type: 'string' },
    titleKo: { type: 'string' },
    titleJa: { type: 'string' },
    preview: { type: 'string' },
    content: { type: 'string' },
    markdown: { type: 'array', items: { type: 'string' } },
    thumbnail: socialImageJsonSchema,
    ref: socialRefWithCryptoJsonSchema,
    categories: { type: 'array', items: { type: 'string' } },
    tags: { type: 'array', items: { type: 'string' } },
    provider: noIdSocialProviderJsonSchema,
    externalPost: externalPostJsonSchema,
    visibility: { type: 'boolean' },
    isTranslated: { type: 'boolean' },
    status: { type: 'string', enum: Object.values(SocialStatus) },
    publishedAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'type',
    'lang',
    'categories',
    'tags',
    'visibility',
    'isTranslated',
    'status',
    'updatedAt',
  ],
  additionalProperties: false,
} as const;
