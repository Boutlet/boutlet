import type { DiscoveryPostsArgs, DiscoverySnapshotItem } from './discovery.types';

/** Keep the discovery mix out of explicit sorting, sidebar and author feeds. */
export function isRecruitmentMixFeed(args: DiscoveryPostsArgs): boolean {
  return (
    (args.surface === 'home' || args.surface === 'channel') &&
    (args.sort ?? 'recommended') === 'recommended' &&
    (args.type ?? 'all') === 'all' &&
    !args.keyword?.trim() &&
    !args.openOnly &&
    !args.rewardOnly &&
    !args.distinctAuthors &&
    !args.requireVisibleAuthor &&
    !args.connectedToPostId &&
    !args.authorId &&
    !args.excludeOfficialPosts
  );
}

export interface RecruitmentMixCursorState {
  v: 1;
  recruitmentPosition: number;
  announcementPosition: number;
  /** Number of items returned to the viewer, across all three streams. */
  emitted: number;
  /** Whether the unfinished nine-item window already contains an open recruitment. */
  windowHasRecruitment: boolean;
}

export interface RecruitmentMixItem {
  postId: string;
  ordinal: number;
  promotable: boolean;
  checkpoint: { position: number; mix: RecruitmentMixCursorState };
}

export type RecruitmentMixStream = 'ordinary' | 'recruitment' | 'announcements';

/**
 * Streams are disjoint in the immutable snapshot. A promoted item advances only
 * its own stream, so it cannot skip ordinary items or reappear at its old rank.
 * Cursors contain fixed-size counters, never a growing set of already-seen IDs.
 */
export async function readRecruitmentMixPage({
  limit,
  position,
  mix,
  readBatch,
  visibleIds,
  promotableIds,
  signal,
}: {
  limit: number;
  position: number;
  mix: RecruitmentMixCursorState;
  readBatch: (
    after: number,
    stream: RecruitmentMixStream,
  ) => Promise<DiscoverySnapshotItem[]>;
  visibleIds: (rows: DiscoverySnapshotItem[]) => Promise<string[]>;
  /** Recheck the publication age and participation status against live data. */
  promotableIds: (rows: DiscoverySnapshotItem[]) => Promise<string[]>;
  signal?: AbortSignal;
}) {
  function stream(initialPosition: number, kind: RecruitmentMixStream) {
    let consumed = initialPosition;
    let rows: DiscoverySnapshotItem[] = [];
    let visible = new Set<string>();
    let promotable = new Set<string>();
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
            rows = await readBatch(consumed, kind);
            offset = 0;
            if (!rows.length) {
              ended = true;
              return null;
            }
            const [allowed, open] = await Promise.all([
              visibleIds(rows),
              kind === 'recruitment' ? promotableIds(rows) : Promise.resolve([]),
            ]);
            visible = new Set(allowed);
            promotable = new Set(open);
          }
          const row = rows[offset];
          if (visible.has(row.postId)) return row;
          consumed = row.ordinal;
          offset += 1;
        }
        return null;
      },
      isPromotable(row: DiscoverySnapshotItem) {
        return promotable.has(row.postId);
      },
      consume() {
        const row = rows[offset++];
        consumed = row.ordinal;
        return row;
      },
    };
  }

  const ordinary = stream(position, 'ordinary');
  const recruitment = stream(mix.recruitmentPosition, 'recruitment');
  const announcements = stream(mix.announcementPosition, 'announcements');
  const items: RecruitmentMixItem[] = [];
  let emitted = mix.emitted;
  let windowHasRecruitment = mix.windowHasRecruitment;

  function cursor(): RecruitmentMixCursorState {
    return {
      v: 1,
      recruitmentPosition: recruitment.position,
      announcementPosition: announcements.position,
      emitted,
      windowHasRecruitment,
    };
  }

  while (items.length < limit) {
    const [post, recruit, notice] = await Promise.all([
      ordinary.peek(),
      recruitment.peek(),
      announcements.peek(),
    ]);
    if (!post && !recruit && !notice) break;
    const nextSlot = emitted + 1;
    const windowSlot = (emitted % 9) + 1;
    const windowEnd = nextSlot + 9 - windowSlot;
    // A notice at the ninth slot moves the recruitment target from eight to seven.
    const promotionSlot = notice?.announcementSlot === windowEnd ? 7 : 8;
    const noticeDue =
      notice && ((!post && !recruit) || notice.announcementSlot! <= nextSlot);
    // Only the head can be advanced with a bounded cursor. A recruitment that
    // closes during scrolling keeps its natural rank; jumping past it would lose
    // that post unless every deferred ordinal were retained in a growing cursor.
    const promote =
      recruit &&
      !windowHasRecruitment &&
      windowSlot >= promotionSlot &&
      recruitment.isPromotable(recruit);
    const nextStream = noticeDue
      ? announcements
      : recruit && (promote || !post || recruit.ordinal < post.ordinal)
        ? recruitment
        : ordinary;
    const row = nextStream.consume();
    const promotable = nextStream === recruitment && recruitment.isPromotable(row);
    emitted += 1;
    windowHasRecruitment = emitted % 9 !== 0 && (windowHasRecruitment || promotable);
    items.push({
      postId: row.postId,
      ordinal: row.ordinal,
      promotable,
      checkpoint: { position: ordinary.position, mix: cursor() },
    });
  }

  const remaining = await Promise.all([
    ordinary.peek(),
    recruitment.peek(),
    announcements.peek(),
  ]);
  return {
    ids: items.map((item) => item.postId),
    items,
    position: ordinary.position,
    mix: cursor(),
    hasMore: remaining.some(Boolean),
  };
}
