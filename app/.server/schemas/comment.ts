import type { FromSchema } from 'json-schema-to-ts';

export const commentSocialSchema = {
  type: 'object',
  properties: {
    content: {
      type: 'string',
      description: '댓글 내용',
      minLength: 1,
      maxLength: 1000,
    },
  },
  required: ['content'],
  additionalProperties: false,
} as const;

export type CommentSocialSchema = FromSchema<typeof commentSocialSchema>;

export const findCommentsSchema = {
  type: 'object',
  properties: {
    limit: {
      type: 'number',
      minimum: 1,
      maximum: 100,
      description: '가져올 댓글 수',
    },
    offset: {
      type: 'number',
      minimum: 0,
      description: '건너뛸 댓글 수',
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type FindCommentSchema = FromSchema<typeof findCommentsSchema>;

export const removeCommentSchema = {
  type: 'object',
  properties: {
    commentId: {
      type: 'string',
      description: '삭제할 댓글 ID',
    },
  },
  required: ['commentId'],
  additionalProperties: false,
} as const;

export type RemoveCommentSchema = FromSchema<typeof removeCommentSchema>;

export const addCommentFlagSchema = {
  type: 'object',
  properties: {
    reason: {
      type: 'string',
      description: '신고 사유',
      maxLength: 200,
    },
  },
  required: [],
  additionalProperties: false,
} as const;

export type AddCommentFlagSchema = FromSchema<typeof addCommentFlagSchema>;
