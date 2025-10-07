import { Schema } from 'mongoose';

export interface SocialResource {
  isPublic: boolean; // 공개 여부
  contentType: string;
  key?: string; // 저장소 키(예: S3 객체 키)
  url: string; // 원본/저장소 URL(예: S3/CloudFront)
  width?: number;
  height?: number;
  bytes?: number;
  durationSec?: number; // 비디오
  posterKey?: string; // 비디오 썸네일 저장소 키(예: S3 객체 키)
  posterUrl?: string; // 비디오 썸네일
  meta?: Record<string, unknown>; // EXIF, codec 등
}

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
