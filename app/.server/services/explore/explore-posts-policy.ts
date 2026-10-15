import type { Prisma } from '@prisma/client';

import { parseCursor } from '~/.server/db/prisma/search/cursor';
import type {
  ExploreCategory,
  ExplorePostsRequest,
  ExploreSection,
} from '~/lib/explore/explore.types';
import { EXPLORE_TOPIC_DEFINITIONS } from '~/lib/explore/explore-filters';

import { buildConnectedPostPolicy } from '../posts/utils/build-connected-post-where';
import {
  discoverableSidebarPostWhere,
  sidebarRecruitmentWhere,
} from '../side-panel/side-panel-policy';

const unclassified: Prisma.PostWhereInput = {
  categories: { isEmpty: true },
  tags: { isEmpty: true },
};

/** Topics constrain the database query before ranking/pagination, never the returned slice. */
export function exploreTopicWhere(
  category: ExploreCategory,
  userId: string | undefined,
  now: Date,
  section?: ExploreSection,
): Prisma.PostWhereInput {
  if (category === 'all') return {};
  const definition = EXPLORE_TOPIC_DEFINITIONS[category];
  const classified: Prisma.PostWhereInput = {
    OR: [
      { categories: { hasSome: [...definition.categories] } },
      {
        tags: {
          hasSome: [...definition.tags, ...definition.tags.map((tag) => `#${tag}`)],
        },
      },
    ],
  };
  const direct: Prisma.PostWhereInput = definition.channelSlugs.length
    ? {
        OR: [
          classified,
          {
            AND: [
              unclassified,
              { channel: { slug: { in: [...definition.channelSlugs] } } },
            ],
          },
        ],
      }
    : classified;
  // A Bout never inherits from a Mission or Signal. Avoid expanding impossible
  // relation branches: PostgreSQL otherwise plans each repeated access subtree.
  if (section === 'bout') return direct;
  // The outer discovery predicate already validates each parent Bout/Mission's
  // status, redaction, and representative visibility. Repeat its direct post
  // access gate here, not the recursive connected-role policy: the latter can
  // multiply dozens of relation subqueries for every inherited topic branch.
  const { accessiblePostWhere } = buildConnectedPostPolicy({ userId, now });
  const representativeAccess: Prisma.PostWhereInput = {
    AND: [accessiblePostWhere, { type: { in: ['NOTE', 'ARTICLE'] } }],
  };
  const representative: Prisma.PostWhereInput = { AND: [representativeAccess, direct] };
  const parentBout: Prisma.BoutWhereInput = {
    rootPost: { is: representative },
  };
  const inheritedMission: Prisma.PostWhereInput = {
    mission: { is: { bout: parentBout } },
  };
  if (section === 'mission')
    return {
      OR: [direct, { AND: [unclassified, inheritedMission] }],
    };
  // A Signal can inherit its Mission's topic. When that Mission has no own
  // classification, the public Bout representative remains a valid fallback.
  const parentMission: Prisma.MissionWhereInput = {
    OR: [
      { post: { is: representative } },
      { postId: null, bout: parentBout },
      {
        post: { is: { AND: [representativeAccess, unclassified] } },
        bout: parentBout,
      },
    ],
  };
  return {
    OR: [
      direct,
      {
        AND: [
          unclassified,
          {
            OR: [
              ...(section === 'issues' ? [] : [inheritedMission]),
              {
                signal: {
                  is: {
                    OR: [
                      { missionId: null, bout: parentBout },
                      { mission: { is: parentMission } },
                    ],
                  },
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

export function explorePostsWhere(
  request: ExplorePostsRequest,
  userId: string | undefined,
  now: Date,
): Prisma.PostWhereInput {
  const role: Prisma.PostWhereInput =
    request.section === 'issues'
      ? { boutRoot: { is: null }, mission: { is: null } }
      : request.section === 'bout'
        ? { boutRoot: { isNot: null }, mission: { is: null }, signal: { is: null } }
        : { mission: { isNot: null }, boutRoot: { is: null }, signal: { is: null } };
  return {
    AND: [
      discoverableSidebarPostWhere(userId, now),
      role,
      ...(request.section === 'issues' ? [] : [sidebarRecruitmentWhere(userId, now)]),
      exploreTopicWhere(request.category, userId, now, request.section),
    ],
  };
}

/** Recruitment pages use the exact deterministic cursor emitted by searchPostsList. */
export function isValidExplorePostsCursor(
  cursor: string | null | undefined,
  section: ExploreSection,
  now = new Date(),
): boolean {
  if (cursor == null) return true;
  if (
    section === 'issues' ||
    !cursor ||
    cursor.length > 2048 ||
    !/^[A-Za-z0-9_-]+$/.test(cursor)
  )
    return false;
  try {
    const value = parseCursor<Record<string, unknown>>(cursor);
    const isDate = (date: unknown) =>
      date instanceof Date &&
      Number.isFinite(date.getTime()) &&
      date.getTime() >= 0 &&
      date.getTime() <= now.getTime() + 60_000;
    return (
      !!value &&
      typeof value === 'object' &&
      Object.keys(value).sort().join(',') === 'createdAt,id,publishedAt' &&
      typeof value.id === 'string' &&
      /^[A-Za-z0-9_-]{1,32}$/.test(value.id) &&
      isDate(value.createdAt) &&
      isDate(value.publishedAt)
    );
  } catch {
    return false;
  }
}

export function parseExplorePostsQuery(
  params: URLSearchParams,
  now = new Date(),
): { request: ExplorePostsRequest; cursor: string | null } | null {
  if (
    [...params.keys()].some(
      (key) =>
        !['category', 'section', 'cursor'].includes(key) ||
        params.getAll(key).length !== 1,
    )
  )
    return null;
  const category = params.get('category') ?? 'all';
  const section = params.get('section') ?? 'issues';
  if (
    !['all', 'crypto', 'finance', 'ai', 'society'].includes(category) ||
    !['issues', 'bout', 'mission'].includes(section)
  )
    return null;
  const request = { category, section } as ExplorePostsRequest;
  const cursor = params.get('cursor');
  return isValidExplorePostsCursor(cursor, request.section, now)
    ? { request, cursor }
    : null;
}
