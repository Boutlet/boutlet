import type { FromSchema } from 'json-schema-to-ts';

import { SideBarPosition, SideBarTab } from '~/stores/use-side-bar-store';

export const updateSideBarSchema = {
  type: 'object',
  properties: {
    tab: {
      enum: [...Object.values(SideBarTab), null],
      description: '변경하려는 사이드바 탭',
    },
    width: {
      type: 'number',
      description: '변경하려는 사이드바 너비 (픽셀 단위)',
    },
    position: {
      type: 'string',
      enum: Object.values(SideBarPosition),
      description: '변경하려는 사이드바 위치',
    },
    feedTabs: {
      type: 'array',
      items: { type: 'string' },
      description: '변경하려는 피드 탭 슬러그 목록',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type UpdateSideBar = FromSchema<typeof updateSideBarSchema>;
