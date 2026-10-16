import type { DiscoveryPostsArgs, DiscoverySnapshotItem } from './discovery.types';

/** Shared by live readers and Worker snapshot generation. */
export function isHomeAnnouncementFeed(args: DiscoveryPostsArgs): boolean {
  return (
    args.surface === 'home' &&
    (args.sort ?? 'recommended') === 'recommended' &&
    ['all', 'post', 'stories'].includes(args.type ?? 'all') &&
    !args.keyword?.trim() &&
    !args.openOnly &&
    !args.rewardOnly &&
    !args.distinctAuthors &&
    !args.connectedToPostId
  );
}

export interface AnnouncementCursorState {
  /** Last consumed announcement ordinal in the same immutable snapshot. */
  position: number;
  /** Items actually returned across both streams, independent of raw ordinals. */
  emitted: number;
}

/**
 * Keep separate offsets so a deferred announcement never skips ordinary posts,
 * even with one-item pages or when live access checks remove earlier candidates.
 * Only ordinal counters enter the cursor; visibility decisions are never cached.
 */
export async function readHomeAnnouncementPage({
  limit,
  position,
  announcements,
  readBatch,
  visibleIds,
  signal,
}: {
  limit: number;
  position: number;
  announcements: AnnouncementCursorState;
  readBatch: (after: number, announcements: boolean) => Promise<DiscoverySnapshotItem[]>;
  visibleIds: (rows: DiscoverySnapshotItem[]) => Promise<string[]>;
  signal?: AbortSignal;
}) {
  function stream(initialPosition: number, isAnnouncement: boolean) {
    let consumed = initialPosition;
    let rows: DiscoverySnapshotItem[] = [];
    let visible = new Set<string>();
    let offset = 0;
    let ended = false;
    return {
      get position() {
        return consumed;
      },
      async peek(): Promise<DiscoverySnapshotItem | null> {
        while (!ended) {
          signal?.throwIfAborted();
          if (offset === rows.length) {
            rows = await readBatch(consumed, isAnnouncement);
            offset = 0;
            if (!rows.length) {
              ended = true;
              return null;
            }
            visible = new Set(await visibleIds(rows));
          }
          const row = rows[offset];
          if (visible.has(row.postId)) return row;
          consumed = row.ordinal;
          offset += 1;
        }
        return null;
      },
      consume() {
        const row = rows[offset++];
        consumed = row.ordinal;
        return row.postId;
      },
    };
  }

  const ordinary = stream(position, false);
  const notices = stream(announcements.position, true);
  const ids: string[] = [];
  while (ids.length < limit) {
    const [post, notice] = await Promise.all([ordinary.peek(), notices.peek()]);
    if (!post && !notice) break;
    const nextSlot = announcements.emitted + ids.length + 1;
    // If ordinary content is exhausted, append the remaining notices without gaps.
    ids.push(
      notice && (!post || notice.announcementSlot! <= nextSlot)
        ? notices.consume()
        : ordinary.consume(),
    );
  }
  const [post, notice] = await Promise.all([ordinary.peek(), notices.peek()]);
  return {
    ids,
    position: ordinary.position,
    announcements: {
      position: notices.position,
      emitted: announcements.emitted + ids.length,
    },
    hasMore: !!(post || notice),
  };
}
