import { toHomePostsPage as normalizeHomePostsPage } from '~/lib/posts/home-posts.dto';

export const PRIVATE_LIST_HEADERS = { 'Cache-Control': 'private, no-store' };

/** JSON's native Date/Decimal toJSON support plus lossless BigInt conversion. */
export function serializeListValue(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, entry) =>
      typeof entry === 'bigint' ? entry.toString() : entry,
    ),
  );
}

export function toHomePostsPage(result: unknown) {
  return normalizeHomePostsPage(serializeListValue(result));
}
