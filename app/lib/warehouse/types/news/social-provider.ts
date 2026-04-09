import { SocialType } from '~/common/constants';

import { symbolImageJsonSchema } from './child-schemas/symbol-image';

export const socialProviderJsonSchema = {
  type: 'object',
  properties: {
    _id: { type: 'string' },
    slug: { type: 'string' },
    name: { type: 'string' },
    nameKo: { type: 'string' },
    nameJa: { type: 'string' },
    baseUrl: { type: 'string' },
    type: { type: 'string', enum: Object.values(SocialType) },
    categories: { type: 'array', items: { type: 'string' } },
    tags: { type: 'array', items: { type: 'string' } },
    supportedLanguages: { type: 'array', items: { type: 'string' } },
    logo: symbolImageJsonSchema,
    logoSvg: { type: 'string' },
    logoDarkSvg: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: [
    '_id',
    'slug',
    'name',
    'type',
    'categories',
    'tags',
    'supportedLanguages',
    'createdAt',
    'updatedAt',
  ],
  additionalProperties: false,
} as const;

export const noIdSocialProviderJsonSchema = {
  type: 'object',
  properties: {
    slug: { type: 'string' },
    name: { type: 'string' },
    nameKo: { type: 'string' },
    nameJa: { type: 'string' },
    baseUrl: { type: 'string' },
    type: { type: 'string', enum: Object.values(SocialType) },
    categories: { type: 'array', items: { type: 'string' } },
    tags: { type: 'array', items: { type: 'string' } },
    supportedLanguages: { type: 'array', items: { type: 'string' } },
    logo: symbolImageJsonSchema,
    logoSvg: { type: 'string' },
    logoDarkSvg: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'slug',
    'name',
    'type',
    'categories',
    'tags',
    'supportedLanguages',
    'createdAt',
    'updatedAt',
  ],
  additionalProperties: false,
} as const;
