import { Schema } from 'mongoose';

export interface SocialImage {
  // 원본
  isPublic: boolean; // 공개 여부
  contentType: string;
  originalKey?: string;
  originalUrl?: string;
  width?: number; // 최대 w1920
  height?: number;
  bytes?: number;
  hash: string;
  blurhash?: string;
  dominantColorHex?: string;
  // 리사이즈
  smallKey?: string; // w480
  smallUrl?: string;
  mediumKey?: string; // w720
  mediumUrl?: string;
  largeKey?: string; // w1080
  largeUrl?: string;
  xLargeKey?: string; // w1440
  xLargeUrl?: string;
  previewKey?: string; // w240
  previewUrl?: string;
}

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
