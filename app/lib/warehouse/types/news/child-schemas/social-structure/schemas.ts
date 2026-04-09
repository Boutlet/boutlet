import { socialImageJsonSchema } from '../social-image';
import { socialResourceJsonSchema } from '../social-resource';

/**
 * -----------------------------
 * Inline node (recursive) schema
 * -----------------------------
 */

const inlineNodeDefinitions = {
  InlineMark: {
    type: 'object',
    properties: {
      bold: { type: 'boolean' },
      italic: { type: 'boolean' },
      underline: { type: 'boolean' },
      strike: { type: 'boolean' },
      code: { type: 'boolean' },
    },
    additionalProperties: false,
  },
  InlineStyle: {
    type: 'object',
    properties: {
      textColor: { type: 'string' },
      backgroundColor: { type: 'string' },
    },
    additionalProperties: false,
  },
  InlineNode: {
    oneOf: [
      // text
      {
        type: 'object',
        properties: {
          type: { const: 'text' },
          text: { type: 'string' },
          mark: { $ref: '#/definitions/InlineMark' },
          style: { $ref: '#/definitions/InlineStyle' },
          // mention 관련 필드가 text 노드에도 올 수 있게 스키마에 포함(실제 schema에 handle/name/avatarUrl 존재)
          handle: { type: 'string' },
          name: { type: 'string' },
          avatarUrl: { type: 'string' },
        },
        required: ['type', 'text'],
        additionalProperties: false,
      },

      // link
      {
        type: 'object',
        properties: {
          type: { const: 'link' },
          href: { type: 'string' },
          title: { type: 'string' },
          children: {
            type: 'array',
            items: { $ref: '#/definitions/InlineNode' },
          },
        },
        required: ['type', 'href', 'children'],
        additionalProperties: false,
      },

      // br
      {
        type: 'object',
        properties: {
          type: { const: 'br' },
        },
        required: ['type'],
        additionalProperties: false,
      },

      // mention (schema.ts 에선 type enum에 mention 포함)
      {
        type: 'object',
        properties: {
          type: { const: 'mention' },
          handle: { type: 'string' },
          name: { type: 'string' },
          avatarUrl: { type: 'string' },
        },
        required: ['type', 'handle'],
        additionalProperties: false,
      },
    ],
  },
} as const;

export const inlineNodeJsonSchema = {
  $ref: '#/definitions/InlineNode',
  definitions: inlineNodeDefinitions,
} as const;

/**
 * -----------------------------
 * Block schemas (discriminator → oneOf)
 * -----------------------------
 */

const socialBlockBaseJsonSchema = {
  type: 'object',
  properties: {
    _id: { type: 'string' },
    type: { type: 'string' },
    style: {
      type: 'object',
      properties: {
        textAlign: { type: 'string', enum: ['left', 'center', 'right', 'justify'] },
        width: { type: 'number' },
      },
      additionalProperties: false,
    },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: ['_id', 'type', 'createdAt', 'updatedAt'],
  additionalProperties: true, // 각 블록별 추가 필드가 있으므로 base는 true로 두고, variant에서 false로 닫음
} as const;

const inlineNodeArray = {
  type: 'array',
  items: { $ref: '#/definitions/InlineNode' },
} as const;

export const socialBlockJsonSchema = {
  // InlineNode 재귀를 blocks에서도 쓰기 위해 definitions 포함
  definitions: inlineNodeDefinitions,

  oneOf: [
    // paragraph
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'paragraph' },
            children: { ...inlineNodeArray, default: [] },
          },
          required: ['type', 'children'],
          additionalProperties: false,
        },
      ],
    },

    // heading
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'heading' },
            level: { type: 'number', enum: [1, 2, 3, 4, 5, 6] },
            children: { ...inlineNodeArray, default: [] },
            id: { type: 'string' },
          },
          required: ['type', 'level', 'children'],
          additionalProperties: false,
        },
      ],
    },

    // quote
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'quote' },
            children: { ...inlineNodeArray, default: [] },
            cite: { type: 'string' },
          },
          required: ['type', 'children'],
          additionalProperties: false,
        },
      ],
    },

    // listItem (discriminator 등록되어 있음)
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'listItem' },
            children: { ...inlineNodeArray, default: [] },
            checked: { type: 'boolean' },
            // mongoose schema에선 sublists: { type: [{}], default: [] } (후처리 validate)
            sublists: { type: 'array', items: { type: 'object' }, default: [] },
          },
          required: ['type', 'children'],
          additionalProperties: false,
        },
      ],
    },

    // list
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'list' },
            kind: { type: 'string', enum: ['bullet', 'ordered', 'check'] },
            ordered: { type: 'boolean' },
            start: { type: 'number' },
            tight: { type: 'boolean' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  children: { ...inlineNodeArray, default: [] },
                  checked: { type: 'boolean' },
                  sublists: { type: 'array', items: { type: 'object' }, default: [] },
                },
                required: ['children'],
                additionalProperties: false,
              },
              default: [],
            },
          },
          required: ['type', 'items'],
          additionalProperties: false,
        },
      ],
    },

    // code
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'code' },
            language: { type: 'string' },
            code: { type: 'string' },
            filename: { type: 'string' },
          },
          required: ['type', 'code'],
          additionalProperties: false,
        },
      ],
    },

    // image
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'image' },
            image: socialImageJsonSchema,
            alt: { type: 'string' },
            caption: { ...inlineNodeArray, default: [] },
            align: { type: 'string', enum: ['left', 'center', 'right', 'stretch'] },
          },
          required: ['type', 'image'],
          additionalProperties: false,
        },
      ],
    },

    // video
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'video' },
            resource: socialResourceJsonSchema,
            caption: { ...inlineNodeArray, default: [] },
            autoplay: { type: 'boolean' },
            loop: { type: 'boolean' },
            muted: { type: 'boolean' },
            controls: { type: 'boolean' },
          },
          required: ['type', 'resource'],
          additionalProperties: false,
        },
      ],
    },

    // divider
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'divider' },
          },
          required: ['type'],
          additionalProperties: false,
        },
      ],
    },

    // html
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'html' },
            html: { type: 'string' },
          },
          required: ['type', 'html'],
          additionalProperties: false,
        },
      ],
    },

    // table
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'table' },
            headers: { type: 'array', items: { type: 'string' } },
            rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
            caption: { ...inlineNodeArray, default: [] },
          },
          required: ['type'],
          additionalProperties: false,
        },
      ],
    },

    // embed
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'embed' },
            provider: {
              type: 'string',
              enum: ['twitter', 'youtube', 'instagram', 'custom'],
            },
            url: { type: 'string' },
            html: { type: 'string' },
            title: { type: 'string' },
            width: { type: 'number' },
            height: { type: 'number' },
          },
          required: ['type', 'provider'],
          additionalProperties: false,
        },
      ],
    },

    // paywall
    {
      allOf: [
        socialBlockBaseJsonSchema,
        {
          type: 'object',
          properties: {
            type: { const: 'paywall' },
            key: { type: 'string' },
            config: {
              type: 'object',
              properties: {
                price: { type: 'string' },
                token: { type: 'string', enum: ['USDC', 'USDT'] },
                network: { type: 'string' },
                payTo: { type: 'string' },
                title: { type: 'string' },
                contentDescription: { type: 'string' },
              },
              required: ['price', 'token', 'network'],
              additionalProperties: false,
            },
            contentRef: { type: 'string' }, // ObjectId string
            preview: { ...inlineNodeArray, default: [] },
          },
          required: ['type', 'key', 'config'],
          additionalProperties: false,
        },
      ],
    },
  ],
} as const;
