import type { ServiceThumbnail } from './types';

export function parseServiceThumbnail(value: unknown): ServiceThumbnail | null {
  if (!value || typeof value !== 'object') return null;
  const { fileId, url } = value as Partial<ServiceThumbnail>;
  if (
    typeof fileId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,32}$/.test(fileId) ||
    typeof url !== 'string' ||
    url.length > 8192
  )
    return null;
  try {
    const parsed = new URL(url);
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password
    )
      return null;
    return { fileId, url: parsed.href };
  } catch {
    return null;
  }
}
