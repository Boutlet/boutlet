import { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { HttpException, InvalidException } from '~/.server/lib/exceptions';

import { buildQuotePostPolicy } from '../posts/utils/build-quote-post-policy';
import { readConnectedPostTarget } from '../posts/utils/read-connected-post-target';
import {
  decodeDiscoveryCursor,
  DISCOVERY_MAX_LIMIT,
  DiscoveryBusyError,
  discoveryCursorSnapshotKeys,
  discoveryHash,
  discoverySnapshotKey,
  encodeDiscoveryCursor,
  normalizedDiscoveryFilters,
} from './discovery.core';
import type { DiscoveryPostsArgs, DiscoverySnapshot } from './discovery.types';
import {
  type AnnouncementCursorState,
  isHomeAnnouncementFeed,
  readHomeAnnouncementPage,
} from './discovery-announcements';
import {
  getDiscoverySnapshot,
  readDiscoverySnapshot,
  readDiscoverySnapshotItems,
} from './discovery-cache';
import { filterCurrentDiscoveryClassification } from './discovery-classification';
import {
  readHomeRecommendedCandidates,
  readHomeRecommendedCheckpoint,
  saveHomeRecommendedCheckpoint,
} from './discovery-home.store';
import { isHomeDiscoverySchemaReady } from './discovery-home-ready';
import {
  type HomeRecommendedState,
  initialHomeRecommendedState,
  isHomeRecommendedFeed,
  readHomeRecommendedPage,
} from './discovery-home-recommended';
import { hydrateDiscoveryRows } from './discovery-hydrate';
import { discoveryAccessWhere, discoveryRecruitmentWhere } from './discovery-policy';
import { buildDiscoveryCandidateSql } from './discovery-query';
import {
  isRecruitmentMixFeed,
  readRecruitmentMixPage,
  type RecruitmentMixCursorState,
} from './discovery-recruitment-mix';
import { materializeDiscoverySnapshot } from './discovery-snapshot.store';
export type { DiscoveryPostsArgs } from './discovery.types';

const db = () => prisma;
let readyUntil = 0;
export async function isDiscoveryReady(): Promise<boolean> {
  if (process.env.DISCOVERY_FEED_ENABLED === 'false') return false;
  if (Date.now() < readyUntil) return true;
  try {
    const rows = await db().$queryRaw<Array<{ ready: boolean }>>(
      Prisma.sql`SELECT ("readyAt" IS NOT NULL) AS ready FROM post_discovery_state WHERE id = 'repair'`,
    );
    if (rows[0]?.ready) {
      readyUntil = Date.now() + 10000;
      return true;
    }
  } catch {
    /* Deployment gate: missing migration must not fall back to the heavy legacy query. */
  }
  return false;
}
async function channelMemberships(userId?: string): Promise<string[]> {
  if (!userId) return [];
  return (
    await db().channelMember.findMany({
      where: { userId, status: 'ACTIVE' },
      select: { channelId: true },
    })
  )
    .map((item) => item.channelId)
    .sort();
}
function validate(args: DiscoveryPostsArgs) {
  if (
    !['home', 'explore', 'search', 'channel', 'sidebar'].includes(args.surface) ||
    (args.sort && !['recommended', 'latest', 'popular'].includes(args.sort)) ||
    (args.type &&
      !['all', 'post', 'stories', 'recruitment', 'signal'].includes(args.type)) ||
    (args.topic &&
      !['all', 'crypto', 'finance', 'crypto-economy', 'ai', 'society'].includes(
        args.topic,
      )) ||
    (args.keyword && args.keyword.length > 200) ||
    (args.limit !== undefined &&
      (!Number.isInteger(args.limit) ||
        args.limit < 1 ||
        args.limit > DISCOVERY_MAX_LIMIT)) ||
    (args.recentDays !== undefined &&
      (!Number.isInteger(args.recentDays) ||
        args.recentDays < 1 ||
        args.recentDays > 3650))
  )
    throw new InvalidException('Invalid discovery filters');
}

export async function hydrateDiscoveryPostIds(
  ids: string[],
  args: DiscoveryPostsArgs & { allowAccessibleSource?: boolean },
) {
  validate(args);
  const memberships = await channelMemberships(args.userId);
  const where = await discoveryAccessWhere(args, db(), memberships);
  return hydrateDiscoveryRows([...new Set(ids)].slice(0, 100), where, {
    ...args,
    accessibleChannelIds: memberships,
  });
}

export async function searchDiscoveryPosts(args: DiscoveryPostsArgs) {
  validate(args);
  const startedAt = Date.now();
  if (process.env.DISCOVERY_FEED_ENABLED === 'false')
    throw new HttpException(503, 'DISCOVERY_DISABLED');
  args.signal?.throwIfAborted();
  if (!(await isDiscoveryReady()))
    throw new HttpException(503, 'DISCOVERY_INDEX_NOT_READY');
  const memberships = await channelMemberships(args.userId);
  const filters = normalizedDiscoveryFilters(args);
  const filterHash = discoveryHash(filters);
  const scope = discoveryHash({ filters, viewer: args.userId ?? null, memberships });
  const connectedTarget = args.connectedToPostId
    ? await readConnectedPostTarget(
        db(),
        args.connectedToPostId,
        buildQuotePostPolicy({ userId: args.userId, accessibleChannelIds: memberships }),
      )
    : undefined;
  let snapshot: DiscoverySnapshot;
  let position = 0;
  let announcementState: AnnouncementCursorState | undefined;
  let recruitmentMix: RecruitmentMixCursorState | undefined;
  let homeRecommended: HomeRecommendedState | undefined;
  let homeCheckpoint: string | undefined;
  const enableHomeRecommended =
    process.env.DISCOVERY_HOME_RECOMMENDED_V2 !== 'false' &&
    isHomeRecommendedFeed(args) &&
    (await isHomeDiscoverySchemaReady(db()));
  if (args.cursor) {
    let cursor;
    try {
      cursor = decodeDiscoveryCursor(args.cursor, scope);
    } catch (error) {
      throw new HttpException(
        409,
        error instanceof Error ? error.message : 'INVALID_DISCOVERY_CURSOR',
      );
    }
    if (cursor.homeRecommended && !isHomeRecommendedFeed(args))
      throw new HttpException(409, 'INVALID_DISCOVERY_CURSOR');
    if (cursor.announcements && !isHomeAnnouncementFeed(args))
      throw new HttpException(409, 'INVALID_DISCOVERY_CURSOR');
    if (cursor.recruitmentMix && !isRecruitmentMixFeed(args))
      throw new HttpException(409, 'INVALID_DISCOVERY_CURSOR');
    const saved = await readDiscoverySnapshot(cursor.snapshot);
    if (
      !saved ||
      saved.filterHash !== filterHash ||
      ![
        ...discoveryCursorSnapshotKeys(
          filters,
          'public',
          !cursor.announcements && !cursor.recruitmentMix && !cursor.homeRecommended,
          !!cursor.recruitmentMix,
          !!cursor.homeRecommended,
        ),
        ...(args.userId && ['home', 'channel', 'search'].includes(args.surface)
          ? [
              ...discoveryCursorSnapshotKeys(
                filters,
                { viewer: args.userId, memberships },
                !cursor.announcements &&
                  !cursor.recruitmentMix &&
                  !cursor.homeRecommended,
                !!cursor.recruitmentMix,
                !!cursor.homeRecommended,
              ),
            ]
          : []),
      ].includes(saved.key) ||
      saved.expiresAt !== cursor.expires ||
      cursor.position > saved.count ||
      (cursor.announcements &&
        (cursor.announcements.position > saved.count ||
          cursor.announcements.emitted > saved.count)) ||
      (cursor.recruitmentMix &&
        (cursor.recruitmentMix.recruitmentPosition > saved.count ||
          cursor.recruitmentMix.announcementPosition > saved.count ||
          cursor.recruitmentMix.emitted > saved.count ||
          (!isHomeAnnouncementFeed(args) &&
            cursor.recruitmentMix.announcementPosition !== 0)))
    )
      throw new HttpException(409, 'DISCOVERY_CURSOR_EXPIRED');
    snapshot = saved;
    position = cursor.position;
    announcementState = cursor.announcements;
    recruitmentMix = cursor.recruitmentMix;
    if (cursor.homeRecommended) {
      const savedState = await readHomeRecommendedCheckpoint(
        snapshot,
        scope,
        cursor.homeRecommended.checkpoint,
      );
      if (!savedState || savedState.emitted !== cursor.position)
        throw new HttpException(409, 'DISCOVERY_CURSOR_EXPIRED');
      homeRecommended = savedState;
    }
  } else {
    if (enableHomeRecommended) homeRecommended = initialHomeRecommendedState();
    else if (isRecruitmentMixFeed(args))
      recruitmentMix = {
        v: 1,
        recruitmentPosition: 0,
        announcementPosition: 0,
        emitted: 0,
        windowHasRecruitment: false,
      };
    else if (isHomeAnnouncementFeed(args))
      announcementState = { position: 0, emitted: 0 };
    const freshness = filters.keyword
      ? 20000
      : filters.sort === 'latest'
        ? 12000
        : filters.type === 'recruitment' || args.surface === 'sidebar'
          ? 30000
          : 60000;
    let privateChannels: string[] | undefined;
    if (args.userId && ['home', 'channel', 'search'].includes(args.surface)) {
      const rows = await db().$queryRaw<Array<{ exists: boolean }>>(
        Prisma.sql`SELECT EXISTS(SELECT 1 FROM post_discovery_index d WHERE d."isEligible" = true AND d."isPublic" = false AND (d."authorId" = ${args.userId} OR d."channelId" = ANY(${memberships}::text[]))) AS exists`,
      );
      if (rows[0]?.exists) privateChannels = memberships;
    }
    const key = discoverySnapshotKey(
      filters,
      privateChannels ? { viewer: args.userId, memberships } : 'public',
      false,
      true,
      enableHomeRecommended,
    );
    try {
      snapshot = await getDiscoverySnapshot(key, freshness, () =>
        materializeDiscoverySnapshot(
          key,
          filterHash,
          freshness,
          buildDiscoveryCandidateSql(args, {
            privateChannels,
            connectedTarget,
            homeRecommended: enableHomeRecommended,
          }),
          enableHomeRecommended,
        ),
      );
    } catch (error) {
      if (error instanceof DiscoveryBusyError)
        throw new HttpException(503, error.message);
      throw error;
    }
  }
  const where = await discoveryAccessWhere(args, db(), memberships);
  const limit = args.limit ?? 20;
  let accepted: string[] = [];
  // Author discovery is a single short page; do not leak internal operators through author cards.
  const seenAuthors = new Set<string | null>();
  let nextPosition = position;
  let hasMore = false;
  let mixedResult: Awaited<ReturnType<typeof hydrateDiscoveryRows>> | undefined;
  if (homeRecommended) {
    const initialState = homeRecommended;
    // Exclude whole blocked authors before reading bounded lane heads. Live
    // hydration still rechecks blocks, including rows retained in a checkpoint.
    const blockedAuthorIds = args.userId
      ? (
          await db().userBlock.findMany({
            where: { blockerId: args.userId },
            select: { blockedUserId: true },
          })
        ).map((row) => row.blockedUserId)
      : [];
    const dropped = new Set<string>();
    const now = new Date();
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const page = await readHomeRecommendedPage({
          limit,
          state: initialState,
          readCandidates: (state) =>
            readHomeRecommendedCandidates(snapshot.id, state, db(), blockedAuthorIds),
          visibleIds: async (rows) => {
            args.signal?.throwIfAborted();
            const visible = await db().post.findMany({
              where: { AND: [where, { id: { in: rows.map((row) => row.postId) } }] },
              select: { id: true },
            });
            return filterCurrentDiscoveryClassification(
              visible.map((row) => row.id).filter((id) => !dropped.has(id)),
              args,
              db(),
            );
          },
          promotableIds: async (rows) => {
            if (!rows.length) return [];
            args.signal?.throwIfAborted();
            const open = await db().post.findMany({
              where: {
                AND: [
                  where,
                  { id: { in: rows.map((row) => row.postId) } },
                  {
                    signal: { is: null },
                    publishedAt: {
                      gte: new Date(now.getTime() - 28 * 86400000),
                      lte: now,
                    },
                  },
                  discoveryRecruitmentWhere(now),
                ],
              },
              select: { id: true },
            });
            return open.map((row) => row.id);
          },
          signal: args.signal,
        });
        accepted = page.ids;
        mixedResult = await hydrateDiscoveryRows(accepted, where, {
          ...args,
          accessibleChannelIds: memberships,
        });
        const hydrated = new Set(mixedResult.items.map((item) => item.id));
        if (hydrated.size !== accepted.length) {
          for (const id of accepted) if (!hydrated.has(id)) dropped.add(id);
          if (attempt === 2) throw new DiscoveryBusyError();
          continue;
        }
        homeRecommended = page.state;
        nextPosition = homeRecommended.emitted;
        hasMore = page.hasMore;
        if (hasMore)
          homeCheckpoint = await saveHomeRecommendedCheckpoint(
            snapshot,
            scope,
            homeRecommended,
          );
        break;
      }
    } catch (error) {
      if (error instanceof DiscoveryBusyError)
        throw new HttpException(503, error.message);
      throw error;
    }
  } else if (recruitmentMix) {
    const initialMix = recruitmentMix;
    const dropped = new Set<string>();
    const now = new Date();
    // Usually one pass. If a post disappears during final hydration, recompose
    // from the same snapshot/counters so notices and recruitment keep their slots.
    for (let attempt = 0; attempt < 3; attempt++) {
      const page = await readRecruitmentMixPage({
        limit,
        position,
        mix: initialMix,
        readBatch: (after, stream) => readDiscoverySnapshotItems(snapshot, after, stream),
        visibleIds: async (rows) => {
          args.signal?.throwIfAborted();
          const visible = await db().post.findMany({
            where: { AND: [where, { id: { in: rows.map((row) => row.postId) } }] },
            select: { id: true },
          });
          return filterCurrentDiscoveryClassification(
            visible.map((row) => row.id).filter((id) => !dropped.has(id)),
            args,
            db(),
          );
        },
        promotableIds: async (rows) => {
          args.signal?.throwIfAborted();
          const open = await db().post.findMany({
            where: {
              AND: [
                where,
                { id: { in: rows.map((row) => row.postId) } },
                {
                  signal: { is: null },
                  publishedAt: { gte: new Date(now.getTime() - 28 * 86400000), lte: now },
                },
                discoveryRecruitmentWhere(now),
              ],
            },
            select: { id: true },
          });
          return open.map((row) => row.id);
        },
        signal: args.signal,
      });
      accepted = page.ids;
      mixedResult = await hydrateDiscoveryRows(accepted, where, {
        ...args,
        accessibleChannelIds: memberships,
      });
      const hydrated = new Set(mixedResult.items.map((item) => item.id));
      nextPosition = page.position;
      hasMore = page.hasMore;
      recruitmentMix = { ...page.mix };
      // Even repeated concurrent deletions cannot count as displayed cards.
      let emitted = initialMix.emitted;
      let windowHasRecruitment = initialMix.windowHasRecruitment;
      for (const item of page.items) {
        if (!hydrated.has(item.postId)) {
          dropped.add(item.postId);
          continue;
        }
        emitted += 1;
        windowHasRecruitment =
          emitted % 9 !== 0 && (windowHasRecruitment || item.promotable);
      }
      recruitmentMix.emitted = emitted;
      recruitmentMix.windowHasRecruitment = windowHasRecruitment;
      if (hydrated.size === accepted.length) break;
    }
  } else if (announcementState) {
    const page = await readHomeAnnouncementPage({
      limit,
      position,
      announcements: announcementState,
      readBatch: (after, announcements) =>
        readDiscoverySnapshotItems(snapshot, after, announcements),
      visibleIds: async (rows) => {
        args.signal?.throwIfAborted();
        const visible = await db().post.findMany({
          where: { AND: [where, { id: { in: rows.map((row) => row.postId) } }] },
          select: { id: true },
        });
        return filterCurrentDiscoveryClassification(
          visible.map((row) => row.id),
          args,
          db(),
        );
      },
      signal: args.signal,
    });
    accepted = page.ids;
    nextPosition = page.position;
    announcementState = page.announcements;
    hasMore = page.hasMore;
  } else {
    while (position < snapshot.count && accepted.length <= limit) {
      args.signal?.throwIfAborted();
      const batch = await readDiscoverySnapshotItems(snapshot, position);
      if (!batch.length) throw new HttpException(409, 'DISCOVERY_CURSOR_EXPIRED');
      const visibleIds = (
        await db().post.findMany({
          where: { AND: [where, { id: { in: batch.map((row) => row.postId) } }] },
          select: { id: true },
        })
      ).map((row) => row.id);
      const allowed = new Set(
        await filterCurrentDiscoveryClassification(visibleIds, args, db()),
      );
      for (const row of batch) {
        position = row.ordinal;
        if (
          !allowed.has(row.postId) ||
          (args.distinctAuthors && seenAuthors.has(row.authorId))
        ) {
          if (accepted.length < limit) nextPosition = position;
          continue;
        }
        if (accepted.length === limit) {
          hasMore = true;
          break;
        }
        accepted.push(row.postId);
        seenAuthors.add(row.authorId);
        nextPosition = position;
      }
      if (hasMore) break;
    }
  }
  const result =
    mixedResult ??
    (await hydrateDiscoveryRows(accepted, where, {
      ...args,
      accessibleChannelIds: memberships,
    }));
  // Hydration rechecks visibility; a concurrent deletion must not count as a shown item.
  if (announcementState)
    announcementState.emitted -= accepted.length - result.items.length;
  args.signal?.throwIfAborted();
  if (process.env.DISCOVERY_QUERY_LOG === 'true')
    console.info(
      JSON.stringify({
        event: 'discovery.query',
        version: homeRecommended ? 4 : recruitmentMix ? 3 : announcementState ? 2 : 1,
        surface: args.surface,
        sort: filters.sort,
        type: filters.type,
        topic: filters.topic,
        hasSearch: !!filters.keyword,
        snapshot: snapshot.id,
        count: result.items.length,
        durationMs: Date.now() - startedAt,
      }),
    );
  return {
    ...result,
    cursor: hasMore
      ? encodeDiscoveryCursor({
          v: 1,
          snapshot: snapshot.id,
          scope,
          position: nextPosition,
          expires: snapshot.expiresAt,
          ...(announcementState ? { announcements: announcementState } : {}),
          ...(recruitmentMix ? { recruitmentMix } : {}),
          ...(homeCheckpoint
            ? { homeRecommended: { v: 1 as const, checkpoint: homeCheckpoint } }
            : {}),
        })
      : null,
  };
}
