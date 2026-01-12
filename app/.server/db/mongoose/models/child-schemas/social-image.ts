import { Schema } from 'mongoose';

import type { SocialImage } from '~/lib/social-note/types/social-block';

const socialImageSchema = new Schema<SocialImage>(
  {
    isPublic: { type: Boolean, default: true },
    contentType: { type: String, required: true },
    originalKey: String,
    originalUrl: String,
    width: Number, // 원본
    height: Number, // 원본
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
