import { Schema } from 'mongoose';

import type { SocialImage } from '~/lib/social-note/types/social-block';

const socialImageSchema = new Schema<SocialImage>(
  {
    isPublic: { type: Boolean, default: true },
    contentType: { type: String, required: true },
    originalKey: String,
    originalUrl: String,
    width: Number,
    height: Number,
    bytes: Number,
    hash: { type: String, required: true },
    blurhash: String,
    dominantColorHex: String,
    smallKey: String,
    smallUrl: String,
    mediumKey: String,
    mediumUrl: String,
    largeKey: String,
    largeUrl: String,
    xLargeKey: String,
    xLargeUrl: String,
    previewKey: String,
    previewUrl: String,
  },
  { _id: false },
);

export default socialImageSchema;
