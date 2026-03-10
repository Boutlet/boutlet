// import { AiChatMode } from '@prisma/client';
// import type { FromSchema } from 'json-schema-to-ts';

// export const aiPromptSchema = {
//   type: 'object',
//   properties: {
//     aiChatId: {
//       type: ['string', 'null'],
//       minLength: 25,
//       maxLength: 25,
//       description: 'AI 채팅 세션 아이디',
//     },
//     text: {
//       type: 'string',
//       minLength: 1,
//       maxLength: 1000,
//       description: '프롬프트',
//     },
//     mode: {
//       type: 'string',
//       enum: Object.values(AiChatMode),
//       description: 'AI 채팅 모드',
//     },
//     checkOnly: {
//       type: 'boolean',
//       description: '체크 전용 모드',
//     },
//   },
//   required: ['text'],
//   additionalProperties: false,
// } as const;

// export type AiPromptSchema = FromSchema<typeof aiPromptSchema>;

// export const getAiChatListSchema = {
//   type: 'object',
//   properties: {
//     aiChatIds: {
//       type: 'array',
//       items: {
//         type: 'string',
//         minLength: 25,
//         maxLength: 25,
//         description: 'AI 채팅 세션 아이디',
//       },
//     },
//     limit: {
//       type: 'integer',
//       minimum: 1,
//       maximum: 100,
//       description: '조회할 AI 채팅 세션 개수',
//     },
//     offset: {
//       type: 'integer',
//       minimum: 0,
//       description: '조회할 AI 채팅 세션 시작 위치',
//     },
//     keyword: {
//       type: 'string',
//       minLength: 1,
//       maxLength: 100,
//       description: 'AI 채팅 세션 검색 키워드',
//     },
//   },
//   required: [],
//   additionalProperties: false,
// } as const;

// export type GetAiChatListSchema = FromSchema<typeof getAiChatListSchema>;

// export const getAiChatSchema = {
//   type: 'object',
//   properties: {
//     includesMessages: {
//       type: 'boolean',
//       description: '메시지 포함 여부',
//     },
//   },
//   required: [],
//   additionalProperties: false,
// } as const;

// export type GetAiChatSchema = FromSchema<typeof getAiChatSchema>;

// export const updateAiChatSchema = {
//   type: 'object',
//   properties: {
//     mode: {
//       type: 'string',
//       enum: Object.values(AiChatMode),
//       description: 'AI 채팅 모드',
//     },
//   },
//   required: [],
//   additionalProperties: false,
// } as const;

// export type UpdateAiChatSchema = FromSchema<typeof updateAiChatSchema>;

// export const getAiMessageListSchema = {
//   type: 'object',
//   properties: {
//     aiChatId: {
//       type: 'string',
//       minLength: 25,
//       maxLength: 25,
//       description: 'AI 채팅 세션 아이디',
//     },
//     limit: {
//       type: 'integer',
//       minimum: 1,
//       maximum: 100,
//       description: '조회할 AI 메세지 개수',
//     },
//     cursor: {
//       type: 'string',
//       description: '다음 페이지 커서',
//     },
//   },
//   required: ['aiChatId'],
//   additionalProperties: false,
// } as const;

// export type GetAiMessageListSchema = FromSchema<typeof getAiMessageListSchema>;

// export const feedbackAiMessageSchema = {
//   type: 'object',
//   properties: {
//     feedback: {
//       type: ['string', 'null'],
//       minLength: 1,
//       maxLength: 1000,
//       description: '피드백 내용',
//     },
//   },
//   required: ['feedback'],
//   additionalProperties: false,
// } as const;

// export type FeedbackAiMessageSchema = FromSchema<typeof feedbackAiMessageSchema>;
