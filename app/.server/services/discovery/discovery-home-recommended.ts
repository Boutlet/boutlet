import type { DiscoveryPostsArgs, DiscoverySnapshotItem } from './discovery.types';

export type HomeLane =
  | 'ranked'
  | 'fresh-post'
  | 'signal'
  | 'fresh-signal'
  | 'recruitment'
  | 'announcements';

export type HomeRow = DiscoverySnapshotItem & {
  homeLane: HomeLane;
  homeAuthorKey: string;
  homeAuthorRank: number;
  homeAuthorCount: number;
  homeLaneOrdinal: number;
  homeRole: 'POST' | 'BOUT' | 'MISSION' | 'SIGNAL';
};

export const HOME_RECOMMENDED_POLICY = {
  authorWindow: 6,
  freshInterval: 5,
  signalInterval: 8,
  signalSeparation: 6,
  firstRecruitmentBy: 6,
  recruitmentWindow: 9,
  recruitmentTarget: 8,
  authorCandidateDepth: 6,
  laneCandidateLimit: 100,
} as const;

export interface HomeRecommendedState {
  v: 1;
  emitted: number;
  recentAuthors: string[];
  /** Last consumed rank for JSON.stringify([lane, authorKey]). */
  consumed: Record<string, number>;
  lastFresh: number;
  lastSignal: number;
  windowHasRecruitment: boolean;
  /** A bounded, immutable-snapshot metadata pool survives page boundaries. */
  buffer?: HomeRow[];
}

export type HomeRecommendedItem = HomeRow & { promotable: boolean };

export function initialHomeRecommendedState(): HomeRecommendedState {
  return {
    v: 1,
    emitted: 0,
    recentAuthors: [],
    consumed: {},
    lastFresh: 0,
    lastSignal: 0,
    windowHasRecruitment: false,
  };
}

/** Explicit sorts, searches, profile lists and author discovery keep their own order. */
export function isHomeRecommendedFeed(args: DiscoveryPostsArgs): boolean {
  return (
    args.surface === 'home' &&
    (args.sort ?? 'recommended') === 'recommended' &&
    !args.keyword?.trim() &&
    !args.authorId &&
    !args.connectedToPostId &&
    !args.distinctAuthors &&
    !args.requireVisibleAuthor
  );
}

export const homeRecommendedConsumedKey = (
  row: Pick<HomeRow, 'homeLane' | 'homeAuthorKey'>,
) => JSON.stringify([row.homeLane, row.homeAuthorKey]);

const byRank = (left: HomeRow, right: HomeRow) =>
  left.ordinal - right.ordinal ||
  left.homeLaneOrdinal - right.homeLaneOrdinal ||
  left.postId.localeCompare(right.postId);
const byLaneRank = (left: HomeRow, right: HomeRow) =>
  left.homeLaneOrdinal - right.homeLaneOrdinal || byRank(left, right);
const isFresh = (row: HomeRow) =>
  row.homeLane === 'fresh-post' || row.homeLane === 'fresh-signal';
const isSignal = (row: HomeRow) => row.homeRole === 'SIGNAL';

/** Only consume an author/lane prefix. A blocked visible head is retained, never
 * advanced past: that is what makes promotion and author spacing lossless. */
export async function readHomeRecommendedPage({
  limit,
  state: previous,
  readCandidates,
  visibleIds,
  promotableIds,
  signal,
}: {
  limit: number;
  state: HomeRecommendedState;
  readCandidates: (state: HomeRecommendedState) => Promise<HomeRow[]>;
  visibleIds: (rows: HomeRow[]) => Promise<string[]>;
  promotableIds: (rows: HomeRow[]) => Promise<string[]>;
  signal?: AbortSignal;
}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
    throw new Error('INVALID_HOME_RECOMMENDED_LIMIT');
  const state: HomeRecommendedState = {
    ...previous,
    recentAuthors: [...previous.recentAuthors],
    consumed: { ...previous.consumed },
    buffer: previous.buffer?.map((row) => ({ ...row })),
  };
  let pool = state.buffer;
  let visible = new Set<string>();
  let promotable = new Set<string>();
  let needsAuthorization = true;
  const items: HomeRecommendedItem[] = [];

  function heads() {
    const first = new Map<string, HomeRow>();
    for (const row of pool ?? []) {
      const key = homeRecommendedConsumedKey(row);
      if (row.homeAuthorRank <= (state.consumed[key] ?? 0)) continue;
      const existing = first.get(key);
      if (!existing || existing.homeAuthorRank > row.homeAuthorRank) first.set(key, row);
    }
    for (const [key, row] of first)
      if (row.homeAuthorRank !== (state.consumed[key] ?? 0) + 1)
        throw new Error('INVALID_HOME_RECOMMENDED_CANDIDATE_PREFIX');
    return [...first.values()].sort(byRank);
  }

  function consume(row: HomeRow, hidden = false) {
    const key = homeRecommendedConsumedKey(row);
    state.consumed[key] = row.homeAuthorRank;
    pool = pool!.filter((candidate) => candidate.postId !== row.postId);
    // Visible heads refill at a fixed consumption point, independently of page
    // size. Invisible author prefixes must not drain an entire blocked author's
    // archive before other authorized heads in this pool can be returned. Their
    // next ranks remain in the snapshot and rejoin on the next normal refill;
    // retaining this exact pool across checkpoints keeps that deferral stable.
    if (
      !hidden &&
      row.homeAuthorRank < row.homeAuthorCount &&
      !pool.some((candidate) => homeRecommendedConsumedKey(candidate) === key)
    ) {
      pool = undefined;
      needsAuthorization = true;
    }
  }

  async function availableHeads(): Promise<HomeRow[]> {
    while (true) {
      signal?.throwIfAborted();
      if (pool === undefined || pool.length === 0) {
        state.buffer = undefined;
        pool = (await readCandidates(state)).map((row) => ({ ...row }));
        needsAuthorization = true;
        if (pool.length > 600) throw new Error('HOME_RECOMMENDED_POOL_TOO_LARGE');
        if (!pool.length) return [];
      }
      if (needsAuthorization) {
        const [allowed, open] = await Promise.all([
          visibleIds(pool),
          pool.some((row) => row.homeLane === 'recruitment')
            ? promotableIds(pool.filter((row) => row.homeLane === 'recruitment'))
            : Promise.resolve([]),
        ]);
        visible = new Set(allowed);
        promotable = new Set(open);
        needsAuthorization = false;
      }
      const candidates = heads();
      const hidden = candidates.filter((row) => !visible.has(row.postId));
      if (!hidden.length) return candidates;
      for (const row of hidden) {
        consume(row, true);
        if (pool === undefined) break;
      }
    }
  }

  function select(candidates: HomeRow[]): HomeRow {
    const nextSlot = state.emitted + 1;
    const notice = candidates
      .filter((row) => row.homeLane === 'announcements')
      .sort(
        (left, right) =>
          (left.announcementSlot ?? Infinity) - (right.announcementSlot ?? Infinity) ||
          byRank(left, right),
      )[0];
    const ordinary = candidates.filter((row) => row.homeLane !== 'announcements');
    if (notice && (!ordinary.length || (notice.announcementSlot ?? Infinity) <= nextSlot))
      return notice;

    const recent = new Set(state.recentAuthors);
    const windowEnd = Math.floor(state.emitted / 9) * 9 + 9;
    const firstWindow = state.emitted < HOME_RECOMMENDED_POLICY.firstRecruitmentBy;
    const recruitmentDue = firstWindow
      ? notice && (notice.announcementSlot ?? Infinity) <= 6
        ? Math.max(1, notice.announcementSlot! - 1)
        : 6
      : windowEnd - (notice?.announcementSlot === windowEnd ? 2 : 1);
    const upcomingNotice =
      notice &&
      notice.announcementSlot! > nextSlot &&
      notice.announcementSlot! - nextSlot <= 5
        ? notice
        : undefined;
    const openRecruitments = ordinary.filter(
      (row) => row.homeLane === 'recruitment' && promotable.has(row.postId),
    );
    // An official recruitment and an imminent notice by the same author cannot
    // occupy this first window together under the six-card spacing policy.
    const targetRecruitment = !state.windowHasRecruitment
      ? openRecruitments.find(
          (row) => !upcomingNotice || row.homeAuthorKey !== upcomingNotice.homeAuthorKey,
        )
      : undefined;
    const eligible = ordinary.filter((row) => !recent.has(row.homeAuthorKey));
    if (
      targetRecruitment &&
      ordinary[0]?.postId === targetRecruitment.postId &&
      !recent.has(targetRecruitment.homeAuthorKey)
    )
      return targetRecruitment;
    if (targetRecruitment && nextSlot >= recruitmentDue) {
      const due =
        eligible.find((row) => row.postId === targetRecruitment.postId) ??
        eligible.find(
          (row) =>
            row.homeLane === 'recruitment' &&
            promotable.has(row.postId) &&
            (!upcomingNotice || row.homeAuthorKey !== upcomingNotice.homeAuthorKey),
        );
      if (due) return due;
    }

    const reserved = new Set<string>();
    if (upcomingNotice) reserved.add(upcomingNotice.homeAuthorKey);
    if (targetRecruitment && recruitmentDue > nextSlot && recruitmentDue - nextSlot <= 5)
      reserved.add(targetRecruitment.homeAuthorKey);
    let choices = eligible.filter((row) => !reserved.has(row.homeAuthorKey));
    // If only the reserved recruitment can fill the current slot without an
    // author repeat, displaying it early satisfies its target just as well.
    if (!choices.length)
      choices = eligible.filter(
        (row) => !upcomingNotice || row.homeAuthorKey !== upcomingNotice.homeAuthorKey,
      );
    if (!choices.length) {
      // At most five recent authors (six rows each per lane) cannot fill a
      // lane-100 pool. Thus no unobserved distinct-author head can be concealed
      // behind this bounded pool once invisible prefixes have been consumed.
      // Keep finite/small-author feeds readable, without dropping deferred rows.
      return (
        [...ordinary].sort((left, right) => {
          const age = (row: HomeRow) =>
            state.recentAuthors.lastIndexOf(row.homeAuthorKey);
          return age(left) - age(right) || byRank(left, right);
        })[0] ?? notice!
      );
    }

    const freshTarget = state.lastFresh + HOME_RECOMMENDED_POLICY.freshInterval;
    const reservedSlots = [
      notice?.announcementSlot,
      targetRecruitment ? recruitmentDue : undefined,
    ];
    // Pull freshness forward when its nominal fifth slot is reserved, rather
    // than letting the first recruitment + sixth-slot notice defer it twice.
    let freshDue = freshTarget;
    while (reservedSlots.includes(freshDue)) freshDue -= 1;
    const wantsFresh = nextSlot >= freshDue;
    const wantsSignal =
      nextSlot - state.lastSignal >= HOME_RECOMMENDED_POLICY.signalInterval;
    if (wantsFresh && wantsSignal) {
      const both = choices
        .filter((row) => isFresh(row) && isSignal(row))
        .sort(byLaneRank)[0];
      if (both) return both;
    }
    if (wantsSignal) {
      const row = choices.find(isSignal);
      if (row) return row;
    }
    if (wantsFresh) {
      const row = choices.filter(isFresh).sort(byLaneRank)[0];
      if (row) return row;
    }
    if (nextSlot - state.lastSignal < HOME_RECOMMENDED_POLICY.signalSeparation) {
      const nonSignal = choices.filter((row) => !isSignal(row));
      if (nonSignal.length) choices = nonSignal;
    }
    return choices[0];
  }

  while (items.length < limit) {
    const candidates = await availableHeads();
    if (!candidates.length) break;
    const row = select(candidates);
    const isPromotable = row.homeLane === 'recruitment' && promotable.has(row.postId);
    consume(row);
    state.emitted += 1;
    state.recentAuthors = [...state.recentAuthors, row.homeAuthorKey].slice(-5);
    if (isFresh(row)) state.lastFresh = state.emitted;
    if (isSignal(row)) state.lastSignal = state.emitted;
    state.windowHasRecruitment =
      state.emitted % 9 !== 0 && (state.windowHasRecruitment || isPromotable);
    items.push({ ...row, promotable: isPromotable });
  }
  const remaining = await availableHeads();
  state.buffer = pool ?? [];
  return {
    ids: items.map((item) => item.postId),
    items,
    state,
    hasMore: remaining.length > 0,
  };
}
