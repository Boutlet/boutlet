import { Schema } from 'mongoose';

import type {
  ContentBlock,
  SocialBlockStyle,
} from '~/lib/social-note/types/social-block';

import {
  codeBlockSchema,
  dividerBlockSchema,
  embedBlockSchema,
  headingBlockSchema,
  htmlBlockSchema,
  imageBlockSchema,
  listBlockSchema,
  listItemSchema,
  paragraphBlockSchema,
  paywallBlockSchema,
  quoteBlockSchema,
  tableBlockSchema,
  videoBlockSchema,
} from './schemas';

export type SocialBlock<T = ContentBlock> = {
  _id: Schema.Types.ObjectId;
  type: string;
  style?: SocialBlockStyle;
  createdAt: Date;
  updatedAt: Date;
} & T;

const socialBlockSchema = new Schema<SocialBlock>(
  {
    _id: { type: Schema.Types.ObjectId, auto: true },
    type: { type: String, required: true },
    style: {
      textAlign: { type: String, enum: ['left', 'center', 'right', 'justify'] },
      width: { type: Number },
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { discriminatorKey: 'type' },
);

socialBlockSchema.discriminator('paragraph', paragraphBlockSchema);
socialBlockSchema.discriminator('heading', headingBlockSchema);
socialBlockSchema.discriminator('quote', quoteBlockSchema);
socialBlockSchema.discriminator('listItem', listItemSchema);
socialBlockSchema.discriminator('list', listBlockSchema);
socialBlockSchema.discriminator('code', codeBlockSchema);
socialBlockSchema.discriminator('image', imageBlockSchema);
socialBlockSchema.discriminator('video', videoBlockSchema);
socialBlockSchema.discriminator('divider', dividerBlockSchema);
socialBlockSchema.discriminator('html', htmlBlockSchema);
socialBlockSchema.discriminator('table', tableBlockSchema);
socialBlockSchema.discriminator('embed', embedBlockSchema);
socialBlockSchema.discriminator('paywall', paywallBlockSchema);

export { socialBlockSchema };
