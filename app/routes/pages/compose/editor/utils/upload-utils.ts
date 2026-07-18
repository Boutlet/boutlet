import type { HandledError } from '~/common/types/common.types';

export const VIDEO_MAX_BYTES = 300 * 1024 * 1024; // 300MB
export const VIDEO_MAX_DURATION_MS = 10 * 60 * 1000; // 10 minutes
export const VIDEO_ALLOWED_MIME = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
} as const;
export const VIDEO_ALLOWED_MIME_SET = new Set(Object.keys(VIDEO_ALLOWED_MIME));
export const IMAGE_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
] as const;

export function isVideoFile(file: File) {
  return VIDEO_ALLOWED_MIME_SET.has(file.type);
}

export function isImageFile(file: File, accept: readonly string[] = IMAGE_ACCEPT) {
  return accept.includes(file.type);
}

export function assertVideoDurationWithinLimit(
  file: File,
  maxMs: number = VIDEO_MAX_DURATION_MS,
): Promise<void> {
  const url = URL.createObjectURL(file);

  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };

    video.onloadedmetadata = () => {
      const durationMs = video.duration * 1000;
      cleanup();
      if (!Number.isFinite(durationMs) || durationMs <= 0) {
        reject(new Error('Failed to read video duration'));
        return;
      }
      if (durationMs > maxMs) {
        reject(
          new Error(
            `Video too long: maximum ${Math.floor(maxMs / 60000)} minutes allowed`,
          ),
        );
        return;
      }
      resolve();
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Failed to read video metadata'));
    };

    video.src = url;
  });
}

export function assertFileAllowed(file: File, accept?: string[], maxSizeBytes?: number) {
  if (accept?.length && !accept.includes(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }
  if (maxSizeBytes != null && file.size > maxSizeBytes) {
    throw new Error(`File too large: ${file.size} bytes`);
  }
}

export function getErrorMessage(error: HandledError | undefined, fallback: string) {
  return error?.error?.message || fallback;
}
