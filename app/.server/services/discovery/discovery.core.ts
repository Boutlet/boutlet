import { createHash } from 'node:crypto';

import type { DiscoveryPostsArgs } from './discovery.types';
import {
  type AnnouncementCursorState,
  isHomeAnnouncementFeed,
} from './discovery-announcements';
import { type CurationFeedPolicy, curationFeedPolicy } from './discovery-curation';
import { isHomeRecommendedFeed } from './discovery-home-recommended';
import {
  isRecruitmentMixFeed,
  type RecruitmentMixCursorState,
} from './discovery-recruitment-mix';

export const DISCOVERY_VERSION = 1;
export const DISCOVERY_SNAPSHOT_TTL_MS = 30 * 60 * 1000;
export const DISCOVERY_MAX_LIMIT = 100;
export const discoveryHash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function normalizedDiscoveryFilters(args: DiscoveryPostsArgs) {
  const sorted = (values?: string[]) => [...new Set(values ?? [])].sort();
  return {
    surface: args.surface,
    sort: args.sort ?? 'recommended',
    type: args.type ?? 'all',
    topic: args.topic ?? 'all',
    openOnly: args.openOnly === true,
    rewardOnly: args.rewardOnly === true,
    keyword: args.keyword?.normalize('NFKC').trim().toLowerCase() || '',
    channelId: args.channelId ?? '',
    channelSlug: args.channelSlug ?? '',
    channelSlugs: sorted(args.channelSlugs),
    relatedAssets: sorted(args.relatedAssets?.map((v) => v.toUpperCase())),
    hasAssets: args.hasAssets === true,
    recentDays: args.recentDays ?? null,
    authorId: args.authorId ?? '',
    excludeIds: sorted(args.excludeIds),
    excludeAuthorIds: sorted(args.excludeAuthorIds),
    // Keep existing non-sidebar cache keys and pagination cursors unchanged.
    ...(args.surface === 'sidebar' || args.excludeOfficialPosts
      ? { excludeOfficialPosts: true }
      : {}),
    distinctAuthors: args.distinctAuthors === true,
    requireReaction: args.requireReaction === true,
    requireVisibleAuthor: args.requireVisibleAuthor === true,
    connectedToPostId: args.connectedToPostId ?? '',
    connectedPostType: args.connectedPostType ?? 'all',
  };
}

export interface DiscoveryCursor {
  v: 1;
  snapshot: string;
  scope: string;
  position: number;
  expires: number;
  announcements?: AnnouncementCursorState;
  recruitmentMix?: RecruitmentMixCursorState;
  /** State stays in the durable DB cache, so cursor size is independent of scroll depth. */
  homeRecommended?: { v: 1; checkpoint: string };
}
export function encodeDiscoveryCursor(value: DiscoveryCursor) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
export function decodeDiscoveryCursor(
  raw: string,
  scope: string,
  now = Date.now(),
): DiscoveryCursor {
  if (raw.length > 1500 || !/^[a-zA-Z0-9_-]+$/.test(raw))
    throw new Error('INVALID_DISCOVERY_CURSOR');
  let value: DiscoveryCursor;
  try {
    value = JSON.parse(Buffer.from(raw, 'base64url').toString());
  } catch {
    throw new Error('INVALID_DISCOVERY_CURSOR');
  }
  if (
    !value ||
    value.v !== 1 ||
    !/^[a-f0-9-]{36}$/.test(value.snapshot) ||
    value.scope !== scope ||
    !Number.isSafeInteger(value.position) ||
    value.position < 0 ||
    !Number.isSafeInteger(value.expires) ||
    (value.homeRecommended !== undefined &&
      (!value.homeRecommended ||
        value.homeRecommended.v !== 1 ||
        !/^[a-f0-9-]{36}$/.test(value.homeRecommended.checkpoint) ||
        value.announcements !== undefined ||
        value.recruitmentMix !== undefined)) ||
    (value.announcements !== undefined &&
      (!value.announcements ||
        !Number.isSafeInteger(value.announcements.position) ||
        value.announcements.position < 0 ||
        !Number.isSafeInteger(value.announcements.emitted) ||
        value.announcements.emitted < 0)) ||
    (value.recruitmentMix !== undefined &&
      (!value.recruitmentMix ||
        value.announcements !== undefined ||
        value.recruitmentMix.v !== 1 ||
        !Number.isSafeInteger(value.recruitmentMix.recruitmentPosition) ||
        value.recruitmentMix.recruitmentPosition < 0 ||
        !Number.isSafeInteger(value.recruitmentMix.announcementPosition) ||
        value.recruitmentMix.announcementPosition < 0 ||
        !Number.isSafeInteger(value.recruitmentMix.emitted) ||
        value.recruitmentMix.emitted < 0 ||
        typeof value.recruitmentMix.windowHasRecruitment !== 'boolean' ||
        (value.recruitmentMix.emitted % 9 === 0 &&
          value.recruitmentMix.windowHasRecruitment)))
  )
    throw new Error('INVALID_DISCOVERY_CURSOR');
  if (value.expires <= now) throw new Error('DISCOVERY_CURSOR_EXPIRED');
  return value;
}

export class DiscoveryBusyError extends Error {
  readonly status = 503;
  constructor() {
    super('DISCOVERY_BUSY');
  }
}
export function discoverySnapshotKey(
  filters: ReturnType<typeof normalizedDiscoveryFilters>,
  visibility: unknown = 'public',
  legacy = false,
  recruitmentMix = true,
  homeRecommended = true,
  curationPolicy: CurationFeedPolicy | null = curationFeedPolicy(filters.sort),
) {
  // Old cursors explicitly select their original immutable ranking contract.
  const version =
    !legacy && homeRecommended && isHomeRecommendedFeed(filters)
      ? 4
      : !legacy && recruitmentMix && isRecruitmentMixFeed(filters)
        ? 3
        : !legacy && isHomeAnnouncementFeed(filters)
          ? 2
          : 1;
  return `${filters.keyword ? 'search:' : ''}${discoveryHash({ version, filters, visibility, ...(curationPolicy ? { curationPolicy } : {}) })}`;
}
/** Accept still-live snapshots across a ranking flag rollout without reordering or refetching candidates. */
export function discoveryCursorSnapshotKeys(
  filters: ReturnType<typeof normalizedDiscoveryFilters>,
  visibility: unknown,
  legacy: boolean,
  recruitmentMix: boolean,
  homeRecommended: boolean,
) {
  const policies: (CurationFeedPolicy | null)[] =
    filters.sort === 'recommended'
      ? [null, 'curation-v1:MAINNET', 'curation-v1:TESTNET']
      : [null];
  return policies.map((policy) =>
    discoverySnapshotKey(
      filters,
      visibility,
      legacy,
      recruitmentMix,
      homeRecommended,
      policy,
    ),
  );
}
export function discoverySnapshotPolicy(
  key: string,
  env: Record<string, string | undefined> = process.env,
) {
  const search = key.startsWith('search:');
  const number = (
    value: string | undefined,
    fallback: number,
    min: number,
    max: number,
  ) => {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max
      ? parsed
      : fallback;
  };
  return {
    search,
    ttlMs: search
      ? number(
          env.DISCOVERY_SEARCH_SNAPSHOT_TTL_MS,
          300000,
          60000,
          DISCOVERY_SNAPSHOT_TTL_MS,
        )
      : DISCOVERY_SNAPSHOT_TTL_MS,
    capacity: number(env.DISCOVERY_SEARCH_SNAPSHOT_CAP, 256, 1, 4096),
    totalCapacity: number(env.DISCOVERY_SNAPSHOT_CAP, 8192, 1, 100000),
    itemCapacity: number(env.DISCOVERY_SNAPSHOT_ITEM_CAP, 10000000, 1, 1000000000),
  };
}
