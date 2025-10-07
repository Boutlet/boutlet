import { Schema } from 'mongoose';

import { type SocialBlock, socialBlockSchema } from './social-block';

export interface SocialStructure {
  blocks: SocialBlock[]; // 구조화 본문
}

const socialStructureSchema = new Schema<SocialStructure>(
  {
    blocks: {
      type: [{ type: socialBlockSchema }],
      default: [],
    },
  },
  { _id: false },
);

export default socialStructureSchema;
