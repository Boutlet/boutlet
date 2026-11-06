import type { Prisma, PrismaClient } from '@prisma/client';

import {
  parseChoiceRewardPolicy,
  publicChoiceContext,
} from '~/common/choices/participation-choice';
import type {
  BoutAuthorPresentation,
  BoutContextPost,
  BoutContextReference,
  BoutPublicationOrigin,
  PostBoutContext,
  PostBoutQuote,
} from '~/common/types/post-bout-context.types';
import { projectPostPreviewI18n } from '~/common/utils/post-preview-i18n';

import { buildConnectedPostCounts } from './build-connected-post-counts';
import { buildConnectedPostPolicy } from './build-connected-post-where';
import { readPublishedPostBoutBountyBudget } from './post-bout-budget';
import { selectPostBoutRoundIds } from './select-post-bout-rounds';

type Reader = Pick<
  PrismaClient,
  'bout' | 'mission' | 'signal' | 'bounty' | 'post' | '$queryRaw'
>;
type SourcePost = {
  id: string;
  updatedAt?: Date | string;
  originalPostId?: string | null;
  accessMode?: string;
  visibility?: string;
  deletedAt?: Date | string | null;
  document?: { structure?: unknown } | null;
  paywalls?: Array<{ structure?: unknown }>;
};

const PUBLIC_SEASON_STATUSES = ['ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED'] as const;
const PUBLIC_ROUND_STATUSES = ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED'] as const;
const MAX_REFERENCES = 3;
const MAX_REFERENCE_CANDIDATES = 12;

/** Only published display fields; observations and administrator identity never reach a feed. */
function publicChoiceVersionSelect(now: Date) {
  return {
    id: true,
    boutId: true,
    missionId: true,
    scope: true,
    targetId: true,
    ownerKey: true,
    configHash: true,
    prompt: true,
    selectionRequired: true,
    resolutionMode: true,
    resolutionDeadlineAt: true,
    resolutionCriteria: true,
    publishedAt: true,
    i18n: true,
    lang: true,
    options: {
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        key: true,
        label: true,
        description: true,
        displayOrder: true,
        i18n: true,
        lang: true,
      },
    },
    resolutions: {
      where: { publishedAt: { not: null, lte: now } },
      orderBy: { version: 'desc' },
      take: 1,
      select: {
        id: true,
        version: true,
        status: true,
        outcome: true,
        resolvedChoiceOptionId: true,
        resolvedChoiceKeySnapshot: true,
        rationale: true,
        publishedAt: true,
        invalidatedAt: true,
        i18n: true,
        lang: true,
      },
    },
  } as const satisfies Prisma.MissionChoiceVersionSelect;
}

export const publicQuoteFileSelect = {
  kind: true,
  mimeType: true,
  status: true,
  visibility: true,
  deletedAt: true,
  nsfwStatus: true,
  key: true,
  publicUrl: true,
  renderCache: true,
  width: true,
  height: true,
  blurhash: true,
} as const satisfies Prisma.UserFileSelect;

const seasonSelect = {
  id: true,
  ordinal: true,
  title: true,
  unitSymbol: true,
  unitDecimals: true,
  status: true,
  submissionsEndAt: true,
} as const satisfies Prisma.SeasonSelect;
const boutSelect = {
  id: true,
  rootPostId: true,
  publicationOrigin: true,
  title: true,
  summary: true,
  lang: true,
  seasons: {
    where: {
      status: { in: ['ACTIVE', 'CLOSED'] },
      season: { status: { in: [...PUBLIC_SEASON_STATUSES] } },
    },
    orderBy: [{ season: { ordinal: 'desc' } }, { id: 'asc' }],
    take: 1,
    select: { season: { select: seasonSelect } },
  },
} as const satisfies Prisma.BoutSelect;
const missionSelect = {
  id: true,
  postId: true,
  publicationOrigin: true,
  title: true,
  description: true,
  lang: true,
} as const satisfies Prisma.MissionSelect;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function protectedMediaPath(path: string): boolean {
  try {
    // Decode encoded slashes as well as normal paths; never sign a private URL here.
    const decoded = decodeURIComponent(decodeURIComponent(path)).replace(/\\/g, '/');
    return decoded
      .split('/')
      .some((segment) => ['protected', 'private'].includes(segment.toLowerCase()));
  } catch {
    return true;
  }
}

/** A cached URL must still be an unsigned public HTTPS asset. */
export function publicQuoteMediaUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      protectedMediaPath(url.pathname) ||
      [...url.searchParams.keys()].some((key) =>
        /^(?:x-amz-|x-goog-|signature$|sig$|policy$|key-pair-id$|expires$|token$|access_token$|authorization$)/i.test(
          key,
        ),
      )
    )
      return null;
    return value;
  } catch {
    return null;
  }
}

function publicQuoteFile(value: unknown): Record<string, unknown> | null {
  const file = record(value);
  const cache = record(file?.renderCache);
  return file &&
    file.status === 'READY' &&
    ['PUBLIC', 'UNLISTED'].includes(String(file.visibility)) &&
    !file.deletedAt &&
    file.nsfwStatus !== 'BLOCKED' &&
    cache?.nsfwStatus !== 'BLOCKED' &&
    cache?.blockedReason !== 'NSFW' &&
    typeof file.key === 'string' &&
    !protectedMediaPath(file.key)
    ? file
    : null;
}

function mediaVariantUrl(value: unknown): string | null {
  const variant = record(value);
  if (typeof variant?.key === 'string' && protectedMediaPath(variant.key)) return null;
  return publicQuoteMediaUrl(variant?.url);
}

function dimension(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

/** Project a preview without exposing cache keys, file metadata or blocked media. */
export function projectQuoteThumbnail(value: unknown): PostBoutQuote['thumbnail'] {
  const file = publicQuoteFile(value);
  if (!file) return null;
  const cache = record(file.renderCache);
  const thumbnails = record(cache?.thumbnails);
  const variants = record(cache?.imageVariants);
  const isImage = file.kind === 'IMAGE' || String(file.mimeType).startsWith('image/');
  for (const value of [
    thumbnails?.sm,
    thumbnails?.md,
    cache?.preview,
    variants?.small,
    record(cache?.video)?.poster,
    ...(isImage
      ? [cache?.original, { url: file.publicUrl, width: file.width, height: file.height }]
      : []),
  ]) {
    const variant = record(value);
    const url = mediaVariantUrl(variant);
    if (!url) continue;
    const hash = variant?.blurhash ?? record(cache?.original)?.blurhash ?? file.blurhash;
    return {
      url,
      width: dimension(variant?.width ?? file.width),
      height: dimension(variant?.height ?? file.height),
      blurhash: typeof hash === 'string' && hash.length <= 120 ? hash : null,
    };
  }
  return null;
}

function quoteAvatarUrl(value: unknown): string | null {
  const avatar = record(value);
  if (
    !avatar ||
    avatar.status !== 'READY' ||
    avatar.isPublic !== true ||
    avatar.deletedAt ||
    !publicQuoteFile(avatar.file)
  )
    return null;
  const cache = record(avatar.renderCache);
  if (cache?.nsfwStatus === 'BLOCKED' || cache?.blockedReason === 'NSFW') return null;
  const derivatives = record(cache?.derivatives);
  for (const variant of [
    derivatives?.xs,
    derivatives?.sm,
    derivatives?.md,
    cache?.original,
  ]) {
    const url = mediaVariantUrl(variant);
    if (url) return url;
  }
  return null;
}

function isoDate(value: unknown): string | null {
  if (!(value instanceof Date) && typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

/** Exact internal post URLs only; an ordinary quoted sentence is not a parent relationship. */
export function referencedPostId(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    if (!value.startsWith('/') && !/^https:\/\//i.test(value)) return null;
    if (value.startsWith('//')) return null;
    const url = new URL(value, 'https://boutlet.io');
    if (!['boutlet.io', 'www.boutlet.io'].includes(url.hostname.toLowerCase()))
      return null;
    if (url.port || url.username || url.password) return null;
    const match = url.pathname.match(/^\/posts\/([a-z0-9_-]{1,32})(?:\/[a-z]{2})?\/?$/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Only already accessible documents/paywalls may be passed here. Traversal is bounded. */
export function collectPostReferenceIds(post: SourcePost): string[] {
  const ids = new Set<string>();
  const add = (value: unknown) => {
    const id = referencedPostId(value);
    if (id && id !== post.id && ids.size < MAX_REFERENCE_CANDIDATES) ids.add(id);
  };
  if (post.originalPostId && post.originalPostId !== post.id)
    ids.add(post.originalPostId);
  let remaining = 1000;
  const visitInline = (values: unknown, depth = 0) => {
    if (!Array.isArray(values) || depth > 8) return;
    for (const value of values) {
      if (--remaining < 0) return;
      const node = record(value);
      if (node?.type === 'link') {
        add(node.href);
        visitInline(node.children, depth + 1);
      }
    }
  };
  const visitList = (values: unknown, depth = 0) => {
    if (!Array.isArray(values) || depth > 8) return;
    for (const value of values) {
      if (--remaining < 0) return;
      const item = record(value);
      visitInline(item?.content);
      visitList(item?.children, depth + 1);
    }
  };
  for (const structure of [
    post.document?.structure,
    ...(post.paywalls ?? []).map((paywall) => paywall.structure),
  ]) {
    const document = record(structure);
    if (document?.version !== 1 || !Array.isArray(document.blocks)) continue;
    for (const value of document.blocks) {
      if (--remaining < 0) break;
      const block = record(value);
      switch (block?.type) {
        case 'quote':
          add(block.cite);
          visitInline(block.content);
          break;
        case 'paragraph':
        case 'heading':
          visitInline(block.content);
          break;
        case 'linkPreview':
          add(block.url);
          break;
        case 'list':
          visitList(block.items);
          break;
        case 'table':
          for (const row of Array.isArray(block.rows) ? block.rows : []) {
            for (const cell of Array.isArray(record(row)?.cells)
              ? (record(row)!.cells as unknown[])
              : [])
              visitInline(record(cell)?.content);
          }
          break;
        default:
          break;
      }
    }
  }
  return [...ids].slice(0, MAX_REFERENCE_CANDIDATES);
}

type RoundRow = {
  id: string;
  status: string;
  opensAt: Date;
  submissionsCloseAt: Date;
  seasonBout?: {
    status: string;
    season: { status: string; submissionsEndAt: Date };
  };
};
export function roundDisplayStatus(
  round: RoundRow,
  now: Date,
): NonNullable<PostBoutContext['round']>['status'] {
  const recruiting =
    round.opensAt <= now &&
    round.submissionsCloseAt > now &&
    (!round.seasonBout ||
      (round.seasonBout.status === 'ACTIVE' &&
        round.seasonBout.season.status === 'ACTIVE' &&
        round.seasonBout.season.submissionsEndAt > now));
  return round.status === 'OPEN' && !recruiting
    ? 'CLOSED'
    : (round.status as NonNullable<PostBoutContext['round']>['status']);
}
/** Active recruitment first, then review/finalization, then the latest closed round. */
export function compareDisplayRounds(a: RoundRow, b: RoundRow, now: Date): number {
  const priority = { OPEN: 0, REVIEWING: 1, FINALIZING: 2, FINALIZED: 3, CLOSED: 3 };
  return (
    priority[roundDisplayStatus(a, now)] - priority[roundDisplayStatus(b, now)] ||
    b.opensAt.getTime() - a.opensAt.getTime() ||
    a.id.localeCompare(b.id)
  );
}

function isMissingBoutSchema(error: unknown): boolean {
  const failure = record(error);
  const meta = record(failure?.meta);
  if (failure?.code === 'P2010' && meta?.code === '42P01')
    return /relation ["`](?:public\.)?(?:bounties|season_bouts|seasons|bounty_policy_versions)["`] does not exist/i.test(
      String(meta.message ?? ''),
    );
  if (failure?.code !== 'P2021' && failure?.code !== 'P2022') return false;
  const missing = String(meta?.table ?? meta?.column ?? '');
  return /(?:^|[.\s"`])(?:bouts|missions|signals|signal_revisions|signal_evidence|bounties|bounty_policy_versions|season_bouts|seasons)(?:$|[.\s"`])/i.test(
    missing,
  );
}

type PreviewSourcePost = Omit<BoutContextReference, 'i18n'> & {
  i18n?: unknown;
  lastEditedAt?: Date | string | null;
  lastLocalizedAt?: Date | string | null;
};

function linkedPost(post: PreviewSourcePost | undefined): BoutContextPost | null {
  if (!post) return null;
  const i18n = projectPostPreviewI18n(post, { includePreviewText: false });
  return {
    id: post.id,
    title: post.title,
    lang: post.lang,
    ...(i18n ? { i18n } : {}),
  };
}

function referencePreview(post: PreviewSourcePost): BoutContextReference {
  const i18n = projectPostPreviewI18n(post);
  return {
    id: post.id,
    title: post.title,
    previewText: post.previewText,
    lang: post.lang,
    ...(i18n ? { i18n } : {}),
    author: post.author
      ? { displayName: post.author.displayName, handle: post.author.handle }
      : null,
  };
}

/** Conservative legacy fallback; creator identity and user privileges are not display policy. */
function normalizedPublicationOrigin(value: unknown): BoutPublicationOrigin {
  return value === 'USER_CREATED' || value === 'COMMUNITY_PROMOTED'
    ? value
    : 'PLATFORM_PREPARED';
}

function publicationAuthorPresentation(
  origin: BoutPublicationOrigin,
): BoutAuthorPresentation {
  return origin === 'USER_CREATED' ? 'PROFILE' : 'NONE';
}

/** Explicit quotes take priority. A rejected explicit target must never become a parent quote. */
export function selectPostQuoteId(
  post: Pick<SourcePost, 'id' | 'originalPostId'>,
  context: {
    role: PostBoutContext['role'];
    boutPostId?: string | null;
    missionPostId?: string | null;
    hasMission?: boolean;
  },
): string | null {
  const target =
    post.originalPostId ??
    (context.role === 'BOUT'
      ? null
      : context.hasMission
        ? context.missionPostId
        : context.boutPostId);
  return target && target !== post.id ? target : null;
}

/** Reusable shallow Post preview; callers must fetch it through the public access filter. */
export function buildPostQuotePreview(
  post: PreviewSourcePost & {
    accessMode?: string;
    paywalls?: Array<{ description?: string | null; thumbnailFile?: unknown }>;
    publishedAt?: unknown;
    thumbnailFile?: unknown;
    author:
      | (NonNullable<BoutContextReference['author']> & { currentAvatar?: unknown })
      | null;
  },
  {
    kind = 'POST',
    publicationOrigin,
  }: {
    kind?: PostBoutQuote['kind'];
    publicationOrigin?: BoutPublicationOrigin;
  } = {},
): PostBoutQuote {
  const i18n = projectPostPreviewI18n(post, {
    includePreviewText: post.accessMode !== 'PREMIUM',
  });
  return {
    kind,
    authorPresentation: publicationOrigin
      ? publicationAuthorPresentation(publicationOrigin)
      : 'PROFILE',
    ...(publicationOrigin ? { publicationOrigin } : {}),
    id: post.id,
    title: post.title,
    // PREMIUM previewText may be derived from the gated document. Only the
    // independently authored public paywall teaser is safe for a quote.
    previewText:
      post.accessMode === 'PREMIUM'
        ? (post.paywalls?.[0]?.description ?? null)
        : post.previewText,
    lang: post.lang,
    ...(i18n ? { i18n } : {}),
    publishedAt: isoDate(post.publishedAt),
    author: post.author
      ? {
          displayName: post.author.displayName,
          handle: post.author.handle,
          avatarUrl: quoteAvatarUrl(post.author.currentAvatar),
        }
      : null,
    thumbnail: projectQuoteThumbnail(
      post.accessMode === 'PREMIUM'
        ? post.paywalls?.[0]?.thumbnailFile
        : post.thumbnailFile,
    ),
  };
}

/** Fixed-size batched reads; never include policy, evaluation, ownership or proof JSON. */
export async function buildPostBoutContexts(
  reader: Reader,
  posts: SourcePost[],
  {
    userId,
    accessibleChannelIds,
    lockedPaywallPostIds = new Set<string>(),
    now = new Date(),
  }: {
    userId?: string;
    accessibleChannelIds?: string[];
    lockedPaywallPostIds?: Set<string>;
    now?: Date;
  } = {},
): Promise<Map<string, PostBoutContext>> {
  const contexts = new Map<string, PostBoutContext>();
  if (!posts.length) return contexts;
  const sourcePosts = posts.filter(
    (post) =>
      !post.deletedAt &&
      post.visibility === 'PUBLIC' &&
      post.accessMode === 'FREE' &&
      post.document != null &&
      !lockedPaywallPostIds.has(post.id),
  );
  if (!sourcePosts.length) return contexts;
  const { accessiblePostWhere, visibleBoutWhere, visibleMissionWhere } =
    buildConnectedPostPolicy({ userId, accessibleChannelIds, now });
  const choiceSelect = publicChoiceVersionSelect(now);
  const displayMissionSelect = {
    ...missionSelect,
    activeChoiceVersion: { select: choiceSelect },
  } as const;
  const displayBoutSelect = {
    ...boutSelect,
    activeChoiceVersion: { select: choiceSelect },
    seasons: {
      ...boutSelect.seasons,
      where: {
        status: { in: ['ACTIVE', 'CLOSED'] },
        season: { status: { in: [...PUBLIC_SEASON_STATUSES] }, startsAt: { lte: now } },
      },
    },
  } as const satisfies Prisma.BoutSelect;
  // Explicit quote targets need their own role/provenance, independent from the outer card.
  const postIds = [
    ...new Set(
      sourcePosts.flatMap((post) => [
        post.id,
        ...(post.originalPostId && post.originalPostId !== post.id
          ? [post.originalPostId]
          : []),
      ]),
    ),
  ];
  try {
    const [bouts, missions, signals] = await Promise.all([
      reader.bout.findMany({
        where: { ...visibleBoutWhere, rootPostId: { in: postIds } },
        select: displayBoutSelect,
      }),
      reader.mission.findMany({
        where: {
          ...visibleMissionWhere,
          post: accessiblePostWhere,
          postId: { in: postIds },
          bout: visibleBoutWhere,
        },
        select: { ...displayMissionSelect, bout: { select: displayBoutSelect } },
      }),
      reader.signal.findMany({
        where: {
          postId: { in: postIds },
          post: accessiblePostWhere,
          status: 'ACTIVE',
          bout: visibleBoutWhere,
          OR: [{ missionId: null }, { mission: visibleMissionWhere }],
        },
        select: {
          id: true,
          postId: true,
          missionId: true,
          bout: { select: displayBoutSelect },
          mission: { select: displayMissionSelect },
          revisions: {
            where: { redactedAt: null },
            orderBy: [{ version: 'desc' }],
            take: 1,
            select: {
              choiceVersion: { select: choiceSelect },
              selectedChoiceOptionId: true,
              sourcePostUpdatedAt: true,
              contributionDelta: true,
              _count: {
                select: {
                  evidence: {
                    where: {
                      redactedAt: null,
                      availability: 'AVAILABLE',
                      OR: [{ retainUntil: null }, { retainUntil: { gt: now } }],
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);
    const candidates = new Map<
      string,
      {
        role: PostBoutContext['role'];
        bout: (typeof bouts)[number];
        mission: (typeof missions)[number] | (typeof signals)[number]['mission'] | null;
        revision?: (typeof signals)[number]['revisions'][number];
      }
    >();
    for (const bout of bouts)
      if (bout.rootPostId)
        candidates.set(bout.rootPostId, { role: 'BOUT', bout, mission: null });
    for (const mission of missions)
      if (mission.postId)
        candidates.set(mission.postId, { role: 'MISSION', bout: mission.bout, mission });
    for (const signal of signals)
      if (signal.postId)
        candidates.set(signal.postId, {
          role: 'SIGNAL',
          bout: signal.bout,
          mission: signal.mission,
          revision: signal.revisions[0],
        });
    if (!candidates.size) return contexts;

    const refsByPostId = new Map<string, string[]>();
    const linkedIds = new Set<string>();
    const boutIds = new Set<string>();
    const targets = new Map<string, { boutId: string; missionId: string | null }>();
    for (const post of sourcePosts) {
      const candidate = candidates.get(post.id);
      if (!candidate) continue;
      const refs = collectPostReferenceIds(post);
      refsByPostId.set(post.id, refs);
      refs.forEach((id) => linkedIds.add(id));
      if (candidate.bout.rootPostId) linkedIds.add(candidate.bout.rootPostId);
      if (candidate.mission?.postId) linkedIds.add(candidate.mission.postId);
      boutIds.add(candidate.bout.id);
      const target = {
        boutId: candidate.bout.id,
        missionId: candidate.mission?.id ?? null,
      };
      targets.set(`${target.boutId}:${target.missionId ?? ''}`, target);
    }
    const [linkedPosts, rounds, counts, connectedPostCounts] = await Promise.all([
      linkedIds.size
        ? reader.post.findMany({
            where: { ...accessiblePostWhere, id: { in: [...linkedIds] } },
            select: {
              id: true,
              title: true,
              previewText: true,
              i18n: true,
              lastEditedAt: true,
              lastLocalizedAt: true,
              lang: true,
              publishedAt: true,
              extra: true,
              author: {
                select: {
                  displayName: true,
                  handle: true,
                  currentAvatar: {
                    select: {
                      status: true,
                      isPublic: true,
                      deletedAt: true,
                      renderCache: true,
                      file: { select: publicQuoteFileSelect },
                    },
                  },
                },
              },
              thumbnailFile: { select: publicQuoteFileSelect },
            },
          })
        : Promise.resolve([]),
      (async () => {
        const selectedIds = await selectPostBoutRoundIds(
          reader,
          [...targets.values()],
          now,
        );
        if (!selectedIds.length) return [];
        return reader.bounty.findMany({
          where: {
            id: { in: selectedIds },
            OR: [...targets.values()],
            status: { in: [...PUBLIC_ROUND_STATUSES] },
            opensAt: { lte: now },
            activePolicyVersion: { publishedAt: { not: null, lte: now } },
            seasonBout: {
              status: { in: ['ACTIVE', 'CLOSED'] },
              season: {
                status: { in: [...PUBLIC_SEASON_STATUSES] },
                startsAt: { lte: now },
              },
            },
          },
          take: targets.size,
          orderBy: [{ opensAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            boutId: true,
            missionId: true,
            title: true,
            status: true,
            opensAt: true,
            submissionsCloseAt: true,
            budgetUnits: true,
            maxAwardUnits: true,
            activePolicyVersion: {
              select: {
                choiceVersionId: true,
                choiceRewardPolicy: true,
                choiceVersion: { select: choiceSelect },
              },
            },
            seasonBout: { select: { status: true, season: { select: seasonSelect } } },
          },
        });
      })(),
      reader.signal.groupBy({
        by: ['boutId'],
        where: {
          boutId: { in: [...boutIds] },
          status: 'ACTIVE',
          bout: visibleBoutWhere,
          post: accessiblePostWhere,
          OR: [{ missionId: null }, { mission: visibleMissionWhere }],
        },
        _count: { _all: true },
      }),
      buildConnectedPostCounts(
        reader,
        sourcePosts.flatMap((post) => {
          const candidate = candidates.get(post.id);
          return candidate && candidate.role !== 'SIGNAL'
            ? [
                {
                  postId: post.id,
                  boutId: candidate.bout.id,
                  missionId: candidate.mission?.id ?? null,
                },
              ]
            : [];
        }),
        { accessiblePostWhere, visibleBoutWhere, visibleMissionWhere },
      ),
    ]);
    const linkedById = new Map(linkedPosts.map((post) => [post.id, post] as const));
    const announcedBudgets = new Map(
      sourcePosts.flatMap((post) => {
        const candidate = candidates.get(post.id);
        if (!candidate || candidate.role === 'SIGNAL') return [];
        const budget = readPublishedPostBoutBountyBudget(
          linkedById.get(post.id)?.extra,
          {
            boutId: candidate.bout.id,
            missionId: candidate.mission?.id ?? null,
          },
          now,
        );
        return budget ? [[post.id, budget] as const] : [];
      }),
    );
    // Announcement metadata never makes a draft public. Validate its exact bounty
    // against the same public eligibility conditions as recruitment rounds.
    const announcedBounties = announcedBudgets.size
      ? await reader.bounty.findMany({
          where: {
            OR: [...announcedBudgets.values()].map(({ bountyId, boutId, missionId }) => ({
              id: bountyId,
              boutId,
              missionId,
            })),
            status: { in: [...PUBLIC_ROUND_STATUSES] },
            opensAt: { lte: now },
            activePolicyVersion: { publishedAt: { not: null, lte: now } },
            seasonBout: {
              status: { in: ['ACTIVE', 'CLOSED'] },
              season: {
                status: { in: [...PUBLIC_SEASON_STATUSES] },
                startsAt: { lte: now },
              },
            },
          },
          take: announcedBudgets.size,
          select: {
            id: true,
            boutId: true,
            missionId: true,
            status: true,
            opensAt: true,
            submissionsCloseAt: true,
            seasonBout: {
              select: {
                status: true,
                season: {
                  select: {
                    unitSymbol: true,
                    unitDecimals: true,
                    status: true,
                    submissionsEndAt: true,
                  },
                },
              },
            },
          },
        })
      : [];
    const announcedById = new Map(announcedBounties.map((bounty) => [bounty.id, bounty]));
    const countsByBoutId = new Map(counts.map((row) => [row.boutId, row._count._all]));
    const roundsByTarget = new Map<string, (typeof rounds)[number]>();
    for (const round of rounds) {
      const key = `${round.boutId}:${round.missionId ?? ''}`;
      const previous = roundsByTarget.get(key);
      if (!previous || compareDisplayRounds(round, previous, now) < 0)
        roundsByTarget.set(key, round);
    }

    for (const post of sourcePosts) {
      const candidate = candidates.get(post.id);
      if (!candidate) continue;
      const { bout, mission, role, revision } = candidate;
      // Metadata tied to a blocked/private/deleted representative Post is not a bypass.
      if (bout.rootPostId && !linkedById.has(bout.rootPostId)) continue;
      if (mission?.postId && !linkedById.has(mission.postId)) continue;
      const round = roundsByTarget.get(`${bout.id}:${mission?.id ?? ''}`);
      const season = round?.seasonBout.season ?? bout.seasons[0]?.season;
      const announcement = announcedBudgets.get(post.id);
      const announcedBounty = announcement
        ? announcedById.get(announcement.bountyId)
        : undefined;
      const bountyBudget =
        announcement &&
        announcedBounty &&
        PUBLIC_ROUND_STATUSES.some((status) => status === announcedBounty.status) &&
        announcedBounty.boutId === bout.id &&
        announcedBounty.missionId === (mission?.id ?? null) &&
        announcedBounty.seasonBout.season.unitSymbol === announcement.unitSymbol &&
        announcedBounty.seasonBout.season.unitDecimals === announcement.unitDecimals
          ? {
              budgetUnits: announcement.budgetUnits,
              unitSymbol: announcement.unitSymbol,
              unitDecimals: announcement.unitDecimals,
              status: roundDisplayStatus(announcedBounty, now),
              // A budget-only fallback must retain its eligibility boundary: the
              // season may end before this recruitment round's own deadline.
              submissionsCloseAt: new Date(
                Math.min(
                  announcedBounty.submissionsCloseAt.getTime(),
                  announcedBounty.seasonBout.season.submissionsEndAt.getTime(),
                ),
              ).toISOString(),
            }
          : null;
      const boutOrigin = normalizedPublicationOrigin(bout.publicationOrigin);
      const missionOrigin = mission
        ? normalizedPublicationOrigin(mission.publicationOrigin)
        : null;
      const cardOrigin =
        role === 'BOUT' ? boutOrigin : role === 'MISSION' ? missionOrigin : null;
      const quoteId = selectPostQuoteId(post, {
        role,
        boutPostId: bout.rootPostId,
        missionPostId: mission?.postId,
        hasMission: role === 'SIGNAL' && mission != null,
      });
      const quotePost = quoteId ? linkedById.get(quoteId) : undefined;
      const quoteTarget = quoteId ? candidates.get(quoteId) : undefined;
      // Legacy parent links already carry visible provenance even when not part of this page.
      const quoteRole =
        quoteTarget?.role ??
        (quoteId && quoteId === mission?.postId
          ? 'MISSION'
          : quoteId && quoteId === bout.rootPostId
            ? 'BOUT'
            : 'POST');
      const quoteOrigin =
        quoteRole === 'BOUT'
          ? normalizedPublicationOrigin(quoteTarget?.bout.publicationOrigin ?? boutOrigin)
          : quoteRole === 'MISSION'
            ? normalizedPublicationOrigin(
                quoteTarget?.mission?.publicationOrigin ?? missionOrigin,
              )
            : undefined;
      const quote = quotePost
        ? buildPostQuotePreview(quotePost, {
            kind: quoteRole,
            publicationOrigin: quoteOrigin,
          })
        : null;
      const currentRevision =
        revision &&
        post.document != null &&
        !lockedPaywallPostIds.has(post.id) &&
        Number.isFinite(new Date(post.updatedAt).getTime()) &&
        revision.sourcePostUpdatedAt.getTime() === new Date(post.updatedAt).getTime()
          ? revision
          : null;
      const projectedChoice = publicChoiceContext(
        role === 'SIGNAL'
          ? revision?.choiceVersion
          : (round?.activePolicyVersion?.choiceVersion ??
              (mission ? mission.activeChoiceVersion : bout.activeChoiceVersion)),
        role === 'SIGNAL' ? (revision?.selectedChoiceOptionId ?? null) : null,
        // A Signal's displayed choice is historical. Today's representative round
        // must not attach a different policy/weight table to that frozen selection.
        role === 'SIGNAL'
          ? null
          : parseChoiceRewardPolicy(round?.activePolicyVersion?.choiceRewardPolicy),
        now,
      );
      const expectedChoiceOwner = mission ? `MISSION:${mission.id}` : `BOUT:${bout.id}`;
      const choice =
        projectedChoice?.ownerKey === expectedChoiceOwner ? projectedChoice : null;
      contexts.set(post.id, {
        role,
        ...(choice ? { choice } : {}),
        authorPresentation: cardOrigin
          ? publicationAuthorPresentation(cardOrigin)
          : 'PROFILE',
        ...(cardOrigin ? { publicationOrigin: cardOrigin } : {}),
        quote,
        topic: {
          id: bout.id,
          title: bout.title,
          summary: bout.summary,
          lang: bout.lang,
          publicationOrigin: boutOrigin,
          authorPresentation: publicationAuthorPresentation(boutOrigin),
          post: linkedPost(linkedById.get(bout.rootPostId)),
        },
        mission: mission
          ? {
              id: mission.id,
              title: mission.title,
              description: mission.description,
              publicationOrigin: missionOrigin!,
              authorPresentation: publicationAuthorPresentation(missionOrigin!),
              post: linkedPost(linkedById.get(mission.postId)),
            }
          : null,
        season: season
          ? { id: season.id, ordinal: season.ordinal, name: season.title }
          : null,
        bountyBudget,
        round: round
          ? {
              id: round.id,
              title: round.title,
              status: roundDisplayStatus(round, now),
              submissionsCloseAt: round.submissionsCloseAt.toISOString(),
              seasonSubmissionsEndAt:
                round.seasonBout.season.submissionsEndAt.toISOString(),
              budgetUnits: round.budgetUnits.toFixed(0),
              maxAwardUnits: round.maxAwardUnits?.toFixed(0) ?? null,
              unitSymbol: round.seasonBout.season.unitSymbol,
              unitDecimals: round.seasonBout.season.unitDecimals,
            }
          : null,
        ...(role !== 'SIGNAL'
          ? {
              connectedPostCount:
                connectedPostCounts.get(post.id)?.connectedPostCount ?? 0,
              ...(role === 'BOUT'
                ? {
                    connectedMissionCount:
                      connectedPostCounts.get(post.id)?.connectedMissionCount ?? 0,
                  }
                : {}),
              connectedSignalCount:
                connectedPostCounts.get(post.id)?.connectedSignalCount ?? 0,
            }
          : {}),
        signalCount: countsByBoutId.get(bout.id) ?? 0,
        contributionDelta: currentRevision?.contributionDelta ?? null,
        evidenceCount: currentRevision?._count.evidence ?? null,
        references: (refsByPostId.get(post.id) ?? [])
          .flatMap((id) => {
            const reference = linkedById.get(id);
            return reference ? [referencePreview(reference)] : [];
          })
          .slice(0, MAX_REFERENCES),
      });
    }
    return contexts;
  } catch (error) {
    // Existing deployments may intentionally have not installed the V2 tables yet.
    // Do not swallow permission, connection or other database failures.
    if (isMissingBoutSchema(error)) return contexts;
    throw error;
  }
}
