// Response contract mirrored from Server src/services/files/nsfw-response.ts.
// Storage adapters live separately so both implementations can share parity fixtures.
export const NSFW_BLOCKED_NOTICE = '성인 콘텐츠로 분류되어 표시할 수 없습니다.';

export const nsfwResponseProperties = {
  nsfwStatus: {
    type: 'string',
    enum: ['PENDING', 'ALLOWED', 'REVIEW', 'BLOCKED', 'FAILED'],
    nullable: true,
  },
  blockedReason: { type: 'string', enum: ['NSFW'], nullable: true },
} as const;

type JsonObject = Record<string, any>;
export type NsfwResponseFile = {
  id: string;
  key: string;
  nsfwStatus: string | null;
  blurhash?: string | null;
  width?: number | null;
  height?: number | null;
  dominantColorHex?: string | null;
  derivatives?: Array<{ key: string }>;
};
export type NsfwResponseReferences = { fileIds: string[]; keys: string[] };
export type NsfwResponseOptions = {
  loadFiles: (references: NsfwResponseReferences) => Promise<NsfwResponseFile[]>;
  cloudfrontDomain?: string;
};

function isObject(value: unknown): value is JsonObject {
  return (
    !!value &&
    typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null)
  );
}

const ADDRESS_FIELD =
  /^(?:key|url|publicUrl|imageUrl|downloadUrl|signedUrl|src|srcSet|href|bucket|region|storageProvider|originalKey|sourceKey|destinationKey|posterKey)$/i;
const INTERNAL_SCAN_FIELDS = new Set(['nsfwScanResult', 'nsfwScanError']);

/** Copy only the response; canonical storage metadata remains available for rescans. */
function redactAddresses(value: any): any {
  if (Array.isArray(value)) return value.map(redactAddresses);
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, child]) => [
      name,
      ADDRESS_FIELD.test(name) ? null : redactAddresses(child),
    ]),
  );
}

export function projectNsfwFile<T extends object>(file: T): T {
  const media = file as JsonObject;
  if (media.nsfwStatus !== 'BLOCKED') return file;
  const projected = redactAddresses(media);
  projected.nsfwStatus = 'BLOCKED';
  projected.blockedReason = 'NSFW';
  if ('renderCache' in media) {
    const cache = isObject(projected.renderCache)
      ? projected.renderCache
      : { version: 1 };
    const original = isObject(cache.original) ? cache.original : {};
    projected.renderCache = {
      ...cache,
      nsfwStatus: 'BLOCKED',
      blockedReason: 'NSFW',
      original: {
        ...original,
        key: null,
        url: null,
        blurhash: original.blurhash ?? media.blurhash ?? null,
        width: original.width ?? media.width ?? null,
        height: original.height ?? media.height ?? null,
        dominantColorHex: original.dominantColorHex ?? media.dominantColorHex ?? null,
      },
    };
  }
  // These fields are operational details, not part of the blocked placeholder.
  if ('nsfwScanResult' in projected) projected.nsfwScanResult = null;
  if ('nsfwScanError' in projected) projected.nsfwScanError = null;
  return projected;
}

/**
 * One batched lookup covers file maps, nested avatars/covers/thumbnails and old
 * notification snapshots. It also removes known blocked CDN links in free text.
 * Lookup failures propagate: an outage must not turn a blocked response public.
 */
export async function sanitizeNsfwPayload<T>(
  payload: T,
  options: NsfwResponseOptions,
): Promise<T> {
  const domain = (options.cloudfrontDomain ?? '').replace(/\/$/, '');
  const fileIds = new Set<string>();
  const keys = new Set<string>();
  const urls = new Map<string, string>();
  const envelopeRefs = new WeakMap<object, { ids: string[]; keys: string[] }>();

  function ownCdnKey(url: string): string | null {
    if (!domain) return null;
    try {
      const base = new URL(domain);
      const parsed = new URL(url, base);
      // Host names are case-insensitive. Protocol-relative links can occur in
      // historical Markdown/HTML and refer to the same stored image too.
      if (
        !['http:', 'https:'].includes(parsed.protocol) ||
        parsed.hostname !== base.hostname ||
        parsed.port !== base.port
      )
        return null;
      const prefix = `${base.pathname.replace(/\/$/, '')}/`;
      if (!parsed.pathname.startsWith(prefix)) return null;
      return decodeURIComponent(parsed.pathname.slice(prefix.length));
    } catch {
      return null;
    }
  }

  function collect(
    value: any,
    field?: string,
    scope?: { ids: string[]; keys: string[] },
  ) {
    if (typeof value === 'string') {
      if (
        (field === 'fileId' || field === 'thumbnailFileId' || field === 'coverFileId') &&
        value
      ) {
        fileIds.add(value);
        scope?.ids.push(value);
      }
      if (
        field &&
        /^(key|originalKey|sourceKey|posterKey)$/.test(field) &&
        value.includes('/')
      ) {
        keys.add(value);
        scope?.keys.push(value);
      }
      for (const match of value.matchAll(/(?:https?:)?\/\/[^\s<>"'`)\]]+/gi)) {
        const key = ownCdnKey(match[0]);
        if (key) {
          keys.add(key);
          scope?.keys.push(key);
          urls.set(match[0], key);
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((child) => collect(child, field, scope));
      return;
    }
    if (!isObject(value)) return;
    const isMedia =
      'renderCache' in value ||
      'publicUrl' in value ||
      'nsfwStatus' in value ||
      ('fileId' in value && ('url' in value || 'key' in value || 'mimeType' in value));
    const mediaScope = isMedia ? { ids: [] as string[], keys: [] as string[] } : scope;
    if (isMedia) {
      envelopeRefs.set(value, mediaScope);
      // An Avatar's id belongs to Avatar, so use its fileId and cache keys too.
      if (typeof value.id === 'string') {
        fileIds.add(value.id);
        mediaScope.ids.push(value.id);
      }
    }
    for (const [name, child] of Object.entries(value)) {
      if (!INTERNAL_SCAN_FIELDS.has(name)) collect(child, name, mediaScope);
    }
    if (isMedia && scope) {
      scope.ids.push(...mediaScope.ids);
      scope.keys.push(...mediaScope.keys);
    }
  }
  collect(payload);
  const files =
    fileIds.size || keys.size
      ? await options.loadFiles({
          fileIds: [...fileIds],
          keys: [...keys],
        })
      : [];
  const byId = new Map(files.map((file) => [file.id, file]));
  const byKey = new Map<string, NsfwResponseFile>();
  const indexKey = (key: string, file: NsfwResponseFile) => {
    // Historical buckets/caches can share a key. Never let an ALLOWED row win
    // over a BLOCKED owner simply because the database returned it last.
    if (byKey.get(key)?.nsfwStatus !== 'BLOCKED') byKey.set(key, file);
  };
  for (const file of files) {
    indexKey(file.key, file);
    for (const derivative of file.derivatives ?? []) indexKey(derivative.key, file);
  }
  const blockedUrls = [...urls]
    .filter(([, key]) => byKey.get(key)?.nsfwStatus === 'BLOCKED')
    .map(([url]) => url)
    .sort((a, b) => b.length - a.length);

  function transform(value: any, field?: string): any {
    if (typeof value === 'string') {
      if (byKey.get(value)?.nsfwStatus === 'BLOCKED') return null;
      if (field && ADDRESS_FIELD.test(field) && blockedUrls.includes(value.trim()))
        return null;
      let result = value;
      for (const url of blockedUrls) result = result.split(url).join(NSFW_BLOCKED_NOTICE);
      return result;
    }
    if (Array.isArray(value)) return value.map((child) => transform(child, field));
    if (!isObject(value)) return value;
    const references = envelopeRefs.get(value);
    const candidates = references
      ? [
          ...references.ids.map((id) => byId.get(id)),
          ...references.keys.map((key) => byKey.get(key)),
        ].filter(Boolean)
      : [];
    const blocked = candidates.find((file) => file.nsfwStatus === 'BLOCKED');
    const current = blocked ?? candidates[0];
    let result: JsonObject = Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        INTERNAL_SCAN_FIELDS.has(key) ? null : transform(child, key),
      ]),
    );
    if (current) {
      result.nsfwStatus = current.nsfwStatus;
      result.blockedReason = current.nsfwStatus === 'BLOCKED' ? 'NSFW' : null;
      if (isObject(result.renderCache)) {
        result.renderCache.nsfwStatus = current.nsfwStatus;
        result.renderCache.blockedReason = result.blockedReason;
      }
    }
    if (blocked || (value.nsfwStatus === 'BLOCKED' && !candidates.length)) {
      result = projectNsfwFile({
        ...result,
        ...(blocked
          ? {
              blurhash: result.blurhash ?? blocked.blurhash ?? null,
              width: result.width ?? blocked.width ?? null,
              height: result.height ?? blocked.height ?? null,
              dominantColorHex:
                result.dominantColorHex ?? blocked.dominantColorHex ?? null,
            }
          : {}),
        nsfwStatus: 'BLOCKED',
      });
    }
    return result;
  }
  return transform(payload);
}
