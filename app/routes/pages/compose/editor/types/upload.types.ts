export type ImageUploadPurpose =
  | 'post_block_image'
  | 'paywall_thumbnail'
  | 'channel_cover';

export type UploadImageParams = {
  purpose?: ImageUploadPurpose;
  paywallKey?: string;
  channelId?: string;
};

export type PresignResponse = {
  uploadUrl: string;
  key: string;
  fileId?: string;
  url?: string; // 서버가 최종 공개 URL 또는 임시 표시용 URL을 줄 수 있음
};

export type CompleteResponse = {
  status?: 'processing' | 'ready';
  blurhash?: string | null;
  dominantColorHex?: string | null;
  width?: number | null;
  height?: number | null;
  variants?: Record<string, string> | null;
  url?: string;
};

export type UploadedImageAsset = {
  key: string;
  url: string;
  contentType: string;
  fileId?: string;
  status?: 'processing' | 'ready';
  blurhash?: string | null;
  dominantColorHex?: string | null;
  width?: number | null;
  height?: number | null;
};

export type BlockNoteUploadResult = {
  key: string;
  url: string;
  contentType: string;
  fileId?: string;
};

export type UseImageUploadOptions = {
  presignPath?: string;
  completePath?: string;
  credentials?: RequestCredentials;
  accept?: string[];
  maxSizeBytes?: number;
};

export type VideoUploadPurpose = 'post_block_video' | 'paywall_block_video';

export type UploadVideoParams = {
  purpose?: VideoUploadPurpose;
  paywallKey?: string;
  isProtected?: boolean;
};

export type VideoCompleteResponse = {
  fileId: string;
  status: 'processing' | 'ready';
  url: string;
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

export type UploadedVideoAsset = {
  key: string;
  url: string;
  contentType: string;
  fileId: string;
  status: 'processing' | 'ready';
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

export type UseVideoUploadOptions = {
  presignPath?: string;
  completePath?: string;
  credentials?: RequestCredentials;
  maxSizeBytes?: number;
};
