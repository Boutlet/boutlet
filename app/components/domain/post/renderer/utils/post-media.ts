import type { CSSProperties } from 'react';

import type { RenderFile, RenderFileVariant } from '../types/post-renderer.types';

function positiveNumber(value?: number | null) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

export function resolvePostMediaLayout({
  width,
  height,
  requestedWidth,
  maxHeight,
  fitWithinMaxHeight,
  stretch = false,
  fallbackAspectRatio,
}: {
  width?: number | null;
  height?: number | null;
  requestedWidth?: number;
  maxHeight?: number;
  fitWithinMaxHeight: boolean;
  stretch?: boolean;
  fallbackAspectRatio?: string;
}): {
  targetWidth: number;
  cover: boolean;
  containerStyle: CSSProperties;
  frameStyle: CSSProperties;
} {
  const validWidth = positiveNumber(width);
  const validHeight = positiveNumber(height);
  const naturalWidth = positiveNumber(requestedWidth) ?? validWidth ?? 720;
  const heightLimit = positiveNumber(maxHeight);
  const ratio = validWidth && validHeight ? validHeight / validWidth : undefined;
  const exceedsLimit = !!(ratio && heightLimit && naturalWidth * ratio > heightLimit);
  const targetWidth =
    exceedsLimit && fitWithinMaxHeight && ratio && heightLimit
      ? Math.max(1, Math.floor(heightLimit / ratio))
      : naturalWidth;
  const cover = exceedsLimit && !fitWithinMaxHeight;

  return {
    targetWidth,
    cover,
    containerStyle: {
      width: stretch && !fitWithinMaxHeight ? '100%' : targetWidth,
      maxWidth: '100%',
    } satisfies CSSProperties,
    frameStyle: {
      ...(cover
        ? { height: heightLimit }
        : { aspectRatio: ratio ? `${validWidth}/${validHeight}` : fallbackAspectRatio }),
    } satisfies CSSProperties,
  };
}

export function resolvePostImage(file?: RenderFile) {
  const cache = file?.renderCache;
  const isNsfwBlocked =
    file?.nsfwStatus === 'BLOCKED' ||
    cache?.nsfwStatus === 'BLOCKED' ||
    file?.blockedReason === 'NSFW' ||
    cache?.blockedReason === 'NSFW';
  const original = file?.renderCache?.original;
  const variants = file?.renderCache?.imageVariants;
  const candidates = new Map<number, string>();
  const add = (variant: RenderFileVariant | undefined | null, fallbackWidth: number) => {
    if (!isNsfwBlocked && variant?.url)
      candidates.set(positiveNumber(variant.width) ?? fallbackWidth, variant.url);
  };
  add(variants?.small, 360);
  add(variants?.medium, 720);
  add(variants?.large, 1200);
  add(variants?.xlarge, 1920);
  const originalUrl = isNsfwBlocked ? undefined : original?.url || file?.publicUrl;
  if (originalUrl) {
    candidates.set(
      positiveNumber(original?.width) ?? positiveNumber(file?.width) ?? 2000,
      originalUrl,
    );
  }
  const sources = [...candidates]
    .map(([width, url]) => ({ width, url }))
    .sort((a, b) => a.width - b.width);
  const dimensions = [
    original,
    variants?.xlarge,
    variants?.large,
    variants?.medium,
    variants?.small,
    file,
  ].find(
    (candidate) => positiveNumber(candidate?.width) && positiveNumber(candidate?.height),
  );
  return {
    isNsfwBlocked,
    nsfwStatus: file?.nsfwStatus ?? cache?.nsfwStatus,
    sources,
    width: dimensions?.width,
    height: dimensions?.height,
    blurhash: original?.blurhash || file?.blurhash,
    fullscreenUrl: originalUrl || sources.at(-1)?.url,
  };
}

export function resolvePostVideo(file?: RenderFile) {
  const cache = file?.renderCache;
  const variant = cache?.videoVariants?.['720p'];
  const original = cache?.original;
  const poster = cache?.thumbnails?.md ?? cache?.thumbnail?.md;
  const dimensions = [variant, original, cache?.preview, poster, file].find(
    (candidate) => positiveNumber(candidate?.width) && positiveNumber(candidate?.height),
  );
  return {
    src: variant?.url || original?.url || file?.publicUrl || undefined,
    width: dimensions?.width,
    height: dimensions?.height,
    blurhash: original?.blurhash || file?.blurhash,
    posterUrl: cache?.preview?.url || poster?.url || undefined,
  };
}
