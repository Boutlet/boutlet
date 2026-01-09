import { Schema } from 'mongoose';

import type { SocialResource } from '~/lib/social-note/types/social-block';

const socialResourceSchema = new Schema<SocialResource>(
  {
    isPublic: { type: Boolean, default: true },
    contentType: { type: String, required: true },
    key: { type: String },
    url: { type: String, required: true },
    width: { type: Number },
    height: { type: Number },
    bytes: { type: Number },
    durationSec: { type: Number },
    posterKey: { type: String },
    posterUrl: { type: String },
    meta: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

export default socialResourceSchema;
