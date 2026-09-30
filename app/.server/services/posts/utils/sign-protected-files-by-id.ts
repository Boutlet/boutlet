import { signCfUrl } from '~/.server/lib/aws/sign-url';
import { env } from '~/.server/lib/utils';
import type { RenderFile } from '~/components/domain/post/renderer/types/post-renderer-resources.types';

import { projectNsfwFile } from '../../files/nsfw-response';

const CF_DOMAIN = env('AWS_CF_DOMAIN_URL');

function isProtectedUrl(url?: string | null) {
  return typeof url === 'string' && url.startsWith(`${CF_DOMAIN}/protected/`);
}

async function maybeSignUrl(url?: string | null, ttlSeconds = 120) {
  if (!isProtectedUrl(url)) return url ?? null;
  return signCfUrl(url, ttlSeconds);
}

export async function signProtectedFilesById<T extends RenderFile>(
  filesById: Record<string, T>,
  ttlSeconds = 120,
): Promise<Record<string, T>> {
  const entries = await Promise.all(
    Object.entries(filesById).map(async ([fileId, file]) => {
      if (file.nsfwStatus === 'BLOCKED') return [fileId, projectNsfwFile(file)] as const;
      const nextRenderCache = file.renderCache ? structuredClone(file.renderCache) : null;

      const nextPublicUrl = await maybeSignUrl(file.publicUrl, ttlSeconds);

      if (nextRenderCache?.original?.url) {
        nextRenderCache.original.url = await maybeSignUrl(
          nextRenderCache.original.url,
          ttlSeconds,
        );
      }

      if (nextRenderCache?.preview?.url) {
        nextRenderCache.preview.url = await maybeSignUrl(
          nextRenderCache.preview.url,
          ttlSeconds,
        );
      }

      if (nextRenderCache?.thumbnails?.sm?.url) {
        nextRenderCache.thumbnails.sm.url = await maybeSignUrl(
          nextRenderCache.thumbnails.sm.url,
          ttlSeconds,
        );
      }
      if (nextRenderCache?.thumbnails?.md?.url) {
        nextRenderCache.thumbnails.md.url = await maybeSignUrl(
          nextRenderCache.thumbnails.md.url,
          ttlSeconds,
        );
      }
      if (nextRenderCache?.thumbnails?.lg?.url) {
        nextRenderCache.thumbnails.lg.url = await maybeSignUrl(
          nextRenderCache.thumbnails.lg.url,
          ttlSeconds,
        );
      }

      if (nextRenderCache?.imageVariants?.small?.url) {
        nextRenderCache.imageVariants.small.url = await maybeSignUrl(
          nextRenderCache.imageVariants.small.url,
          ttlSeconds,
        );
      }
      if (nextRenderCache?.imageVariants?.medium?.url) {
        nextRenderCache.imageVariants.medium.url = await maybeSignUrl(
          nextRenderCache.imageVariants.medium.url,
          ttlSeconds,
        );
      }
      if (nextRenderCache?.imageVariants?.large?.url) {
        nextRenderCache.imageVariants.large.url = await maybeSignUrl(
          nextRenderCache.imageVariants.large.url,
          ttlSeconds,
        );
      }
      if (nextRenderCache?.imageVariants?.xlarge?.url) {
        nextRenderCache.imageVariants.xlarge.url = await maybeSignUrl(
          nextRenderCache.imageVariants.xlarge.url,
          ttlSeconds,
        );
      }

      return [
        fileId,
        {
          ...file,
          publicUrl: nextPublicUrl,
          renderCache: nextRenderCache,
        },
      ] as const;
    }),
  );

  return Object.fromEntries(entries);
}
