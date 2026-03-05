import type { FromSchema } from 'json-schema-to-ts';

import { OrderBy } from '~/common/constants';
import { Network } from '~/common/network';
import { Erc8004Group } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

export const agentsDiscoverPageLoaderSchema = {
  type: 'object',
  properties: {
    orderBy: {
      type: 'string',
      enum: [
        OrderBy.DESC,
        OrderBy.ASC,
        OrderBy.PLATFORM_SCORE,
        OrderBy.LIFETIME_AVG_SCORE,
        OrderBy.FEEDBACK_COUNT,
      ],
      description: '정렬 기준',
    },
    networks: {
      type: 'string',
      enum: [Network.ETHEREUM, Network.BASE],
      description: '네트워크 필터',
    },
    group: {
      type: 'string',
      enum: Object.values(Erc8004Group),
      description: '그룹 필터',
    },
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
    details: {
      type: 'string',
      description: '상세 페이지 아이디',
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type AgentsDiscoverPageLoaderSchema = FromSchema<
  typeof agentsDiscoverPageLoaderSchema
>;

export const erc8004ListSchema = {
  type: 'object',
  properties: {
    orderBy: {
      type: 'string',
      enum: [
        OrderBy.DESC,
        OrderBy.ASC,
        OrderBy.PLATFORM_SCORE,
        OrderBy.LIFETIME_AVG_SCORE,
        OrderBy.FEEDBACK_COUNT,
      ],
      description: '정렬 기준',
    },
    networks: {
      type: 'string',
      enum: [Network.ETHEREUM, Network.BASE],
      description: '네트워크 필터',
    },
    group: {
      type: 'string',
      enum: Object.values(Erc8004Group),
      description: '그룹 필터',
    },
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 100,
      description: '페이지당 아이템 수',
    },
    cursor: {
      type: 'string',
      description: '다음페이지 커서',
    },
    keyword: {
      type: 'string',
      description: '검색 키워드',
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type Erc8004ListSchema = FromSchema<typeof erc8004ListSchema>;

export const erc8004FeedbacksListSchema = {
  type: 'object',
  properties: {
    includeComment: {
      type: 'boolean',
      description: '댓글 포함 여부',
    },
    orderBy: {
      type: 'string',
      enum: [OrderBy.DESC, OrderBy.ASC, OrderBy.HIGHEST_SCORE, OrderBy.LOWEST_SCORE],
      description: '정렬 기준',
    },
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 100,
      description: '페이지당 아이템 수',
    },
    cursor: {
      type: 'string',
      description: '다음페이지 커서',
    },
  },
  required: [],
  additionalProperties: true,
} as const;

export type Erc8004FeedbacksListSchema = FromSchema<typeof erc8004FeedbacksListSchema>;

export const agentChatPromptSchema = {
  type: 'object',
  properties: {
    agentId: {
      type: 'string',
      description: '대화할 에이전트 ID',
    },
    prompt: {
      type: 'string',
      description: '에이전트 프롬프트 입력',
    },
  },
  required: ['agentId', 'prompt'],
  additionalProperties: false,
} as const;

export type AgentChatPromptSchema = FromSchema<typeof agentChatPromptSchema>;

export const agentGenContentPromptSchema = {
  type: 'object',
  properties: {
    prompt: {
      type: 'string',
      description: '에이전트 프롬프트 입력',
    },
    size: {
      type: 'string',
      description: '생성할 이미지 크기',
    },
    style: {
      type: 'string',
      description: '생성할 이미지 스타일',
    },
  },
  required: ['prompt'],
  additionalProperties: false,
} as const;

export type AgentGenContentPromptSchema = FromSchema<typeof agentGenContentPromptSchema>;
