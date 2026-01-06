import type { FromSchema } from 'json-schema-to-ts';

export const notificationsListSchema = {
  type: 'object',
  properties: {
    orderBy: {
      type: 'string',
      description: '정렬 순서',
      enum: ['asc', 'desc'],
    },
    offset: {
      type: 'number',
      description: '건너뛸 알림 수',
      minimum: 0,
    },
    limit: {
      type: 'number',
      description: '가져올 알림 수',
      minimum: 1,
      maximum: 100,
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type NotificationsListSchema = FromSchema<typeof notificationsListSchema>;
