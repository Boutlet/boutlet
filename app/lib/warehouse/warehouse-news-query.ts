export type NewsDirection = 'up' | 'down' | 'neutral';

export interface NewsListQueryArgs {
  orderBy?: 'desc' | 'asc' | 'top';
  limit?: number;
  cursor?: string | null;
  lang?: 'en' | 'ko' | 'ja';
  symbols?: string[];
  categories?: string[];
  tags?: string[];
  direction?: NewsDirection;
  urgency?: number;
  keyword?: string;
  from?: number;
  to?: number;
}

/** Encode opaque PostgreSQL cursors and repeated filters exactly once. */
export function formatNewsQuery(args: NewsListQueryArgs) {
  return serializeNewsQuery(args, false);
}

/** /api/posts/news uses Server's legacy qs.parse + decodeURIComponent parser.
 * Keep its extra string encoding local to that proxy's existing wire protocol. */
export function formatPostsNewsQuery(args: NewsListQueryArgs) {
  return serializeNewsQuery(args, true);
}

function serializeNewsQuery(args: NewsListQueryArgs, encodeProxyStrings: boolean) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined || value === null) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      query.append(
        key,
        encodeProxyStrings && typeof item === 'string'
          ? encodeURIComponent(item)
          : String(item),
      );
    }
  }
  return query.toString();
}
