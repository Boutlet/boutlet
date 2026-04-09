import { LinkName } from '~/common/constants';

export const externalLinkJsonSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', enum: Object.values(LinkName) },
    link: { type: 'string' },
  },
  required: ['name', 'link'],
  additionalProperties: false,
} as const;
