import { Schema } from 'mongoose';

import type { ParagraphBlock } from './types';

export type SocialBlock<T = ParagraphBlock> = {
  _id: Schema.Types.ObjectId;
  type: string;
  createdAt: Date;
  updatedAt: Date;
} & T;

export const socialBlockSchema = new Schema<SocialBlock>(
  {
    type: { type: String, required: true, index: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false, discriminatorKey: 'type' },
);
