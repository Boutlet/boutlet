import { Prisma } from '@prisma/client';

import { normalizedDiscoveryFilters } from './discovery.core';
import type { DiscoveryPostsArgs } from './discovery.types';
import { isHomeAnnouncementFeed } from './discovery-announcements';
import { CURATION_FEED_MAX_BOOST, curationFeedPolicy } from './discovery-curation';
import { isHomeRecommendedFeed } from './discovery-home-recommended';
import {
  HOME_DAILY_DECAY,
  HOME_FRESH_DAYS,
  HOME_WEEKLY_DECAY,
} from './discovery-home-score';
import { isRecruitmentMixFeed } from './discovery-recruitment-mix';
import { discoveryTopicKeys } from './discovery-topics';

/** Pure SQL contract mirrored to the Worker for shared, scheduled public prewarming. */
export function buildDiscoveryCandidateSql(
  args: DiscoveryPostsArgs,
  options: {
    privateChannels?: string[];
    homeRecommended?: boolean;
    connectedTarget?: { postId: string; boutId: string | null; missionId: string | null };
  } = {},
): Prisma.Sql {
  const filters = normalizedDiscoveryFilters(args);
  const clauses: Prisma.Sql[] = [
    Prisma.sql`d."isEligible" = true`,
    Prisma.sql`d."publishedAt" <= NOW()`,
  ];
  if (options.privateChannels)
    clauses.push(
      Prisma.sql`(d."isPublic" = true OR (d."isPublic" = false AND (d."authorId" = ${args.userId ?? ''} OR d."channelId" = ANY(${options.privateChannels}::text[]))))`,
    );
  else clauses.push(Prisma.sql`d."isPublic" = true`);
  const roles = {
    all: ['POST', 'BOUT', 'MISSION', 'SIGNAL'],
    post: ['POST'],
    stories: ['POST', 'SIGNAL'],
    recruitment: ['BOUT', 'MISSION'],
    signal: ['SIGNAL'],
  }[filters.type];
  clauses.push(Prisma.sql`d.role = ANY(${roles}::text[])`);
  const topicKeys = discoveryTopicKeys(filters.topic);
  if (topicKeys.length > 1)
    clauses.push(Prisma.sql`d."topicKeys" && ${topicKeys}::varchar[]`);
  else if (topicKeys.length)
    clauses.push(Prisma.sql`d."topicKeys" @> ARRAY[${topicKeys[0]}]::varchar[]`);
  if (filters.channelId) clauses.push(Prisma.sql`d."channelId" = ${filters.channelId}`);
  const slugs = [
    ...filters.channelSlugs,
    ...(filters.channelSlug ? [filters.channelSlug] : []),
  ];
  if (slugs.length)
    clauses.push(
      Prisma.sql`d."channelId" IN (SELECT id FROM channels WHERE slug = ANY(${slugs}::text[]))`,
    );
  if (filters.relatedAssets.length)
    clauses.push(Prisma.sql`d."relatedAssets" && ${filters.relatedAssets}::varchar[]`);
  if (filters.hasAssets) clauses.push(Prisma.sql`cardinality(d."relatedAssets") > 0`);
  if (filters.authorId) clauses.push(Prisma.sql`d."authorId" = ${filters.authorId}`);
  if (filters.excludeIds.length)
    clauses.push(Prisma.sql`NOT (d."postId" = ANY(${filters.excludeIds}::text[]))`);
  if (filters.excludeAuthorIds.length)
    clauses.push(
      Prisma.sql`(d."authorId" IS NULL OR NOT (d."authorId" = ANY(${filters.excludeAuthorIds}::text[])))`,
    );
  if (filters.excludeOfficialPosts)
    clauses.push(
      Prisma.sql`NOT EXISTS (SELECT 1 FROM users official WHERE official.id = d."authorId" AND official.handle = 'boutlet')`,
    );
  if (filters.recentDays)
    clauses.push(
      Prisma.sql`d."publishedAt" >= NOW() - (${filters.recentDays} * interval '1 day')`,
    );
  if (filters.requireReaction) clauses.push(Prisma.sql`d."reactionCount" > 0`);
  if (filters.openOnly) clauses.push(Prisma.sql`d."recruitmentOpen" = true`);
  if (filters.rewardOnly) clauses.push(Prisma.sql`d."hasBounty" = true`);
  if (filters.keyword) {
    const pattern = '%' + filters.keyword.replace(/[\\%_]/g, '\\$&') + '%';
    clauses.push(Prisma.sql`d."searchText" LIKE ${pattern} ESCAPE '\\'`);
  }
  if (filters.requireVisibleAuthor || filters.distinctAuthors)
    clauses.push(
      Prisma.sql`d."authorId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM bouts b WHERE b."rootPostId" = d."postId" AND b."publicationOrigin" <> 'USER_CREATED') AND NOT EXISTS (SELECT 1 FROM missions m WHERE m."postId" = d."postId" AND m."publicationOrigin" <> 'USER_CREATED')`,
    );
  if (options.connectedTarget) {
    const target = options.connectedTarget;
    const sources: Prisma.Sql[] = [Prisma.sql`p."originalPostId" = ${target.postId}`];
    if (target.boutId && target.missionId === null)
      sources.push(
        Prisma.sql`(p."originalPostId" IS NULL AND d.role = 'MISSION' AND d."boutId" = ${target.boutId})`,
      );
    if (target.boutId)
      sources.push(
        Prisma.sql`(p."originalPostId" IS NULL AND d.role = 'SIGNAL' AND d."boutId" = ${target.boutId} AND d."missionId" IS NOT DISTINCT FROM ${target.missionId})`,
      );
    clauses.push(
      Prisma.sql`d."postId" <> ${target.postId} AND EXISTS (SELECT 1 FROM posts p WHERE p.id = d."postId" AND (${Prisma.join(sources, ' OR ')}))`,
    );
    if (filters.connectedPostType === 'signal')
      clauses.push(Prisma.sql`d.role = 'SIGNAL'`);
    if (filters.connectedPostType === 'mission')
      clauses.push(Prisma.sql`d.role = 'MISSION'`);
    if (filters.connectedPostType === 'quote')
      clauses.push(Prisma.sql`d.role NOT IN ('MISSION','SIGNAL')`);
  }
  const homeRecommended =
    options.homeRecommended !== false && isHomeRecommendedFeed(args);
  const ageDays = Prisma.sql`GREATEST(0, EXTRACT(EPOCH FROM (NOW() - d."publishedAt")) / 86400.0)::double precision`;
  const curationPolicy = curationFeedPolicy(filters.sort);
  // Only new recommendation snapshots read this bounded projection. Existing cursors keep their materialized order.
  const curationJoin = curationPolicy
    ? Prisma.sql`LEFT JOIN post_curation_stats cs ON cs."postId" = d."postId" AND cs.environment = ${curationPolicy.split(':')[1]} AND cs."policyVersion" = 'curation-v1' AND cs."dirtyAt" IS NULL AND cs."calculatedAt" >= NOW() - interval '10 minutes'`
    : Prisma.empty;
  const curationBoost = curationPolicy
    ? Prisma.sql`(${CURATION_FEED_MAX_BOOST}::double precision * LEAST(10000, GREATEST(0, COALESCE(cs."combinedScoreBP", 0))) / 10000.0)`
    : Prisma.sql`0::double precision`;
  const quality =
    filters.type === 'recruitment'
      ? Prisma.sql`d."recruitmentScore"`
      : Prisma.sql`(4 * LN(1 + LEAST(GREATEST(d."reactionCount", 0), 10000)) + 3 * LN(1 + LEAST(GREATEST(d."commentCount", 0), 10000)) + 2 * LN(1 + LEAST(GREATEST(d."readCount", 0), 100000)) + 0.15 * LN(1 + LEAST(GREATEST(d."viewCount", 0), 1000000)))`;
  const homeScore = Prisma.sql`((${quality} + ${curationBoost}) * POWER(${HOME_DAILY_DECAY}::double precision, LEAST(${ageDays}, 7)) * POWER(${HOME_WEEKLY_DECAY}::double precision, GREATEST(0, ${ageDays} - 7) / 7) + 2 * EXP(-${ageDays} / 2))`;
  const baseScore = homeRecommended
    ? homeScore
    : filters.sort === 'popular'
      ? Prisma.sql`d."popularScore"`
      : filters.type === 'recruitment'
        ? Prisma.sql`d."recruitmentScore"`
        : Prisma.sql`d."recommendedScore"`;
  const score =
    curationPolicy && !homeRecommended
      ? Prisma.sql`(${baseScore} + ${curationBoost} * EXP(-${ageDays} / 7))`
      : baseScore;
  // Smooth author/Bout concentration without allowing a tiny signal to dominate the entire list.
  const adjusted =
    filters.sort === 'recommended' && filters.type !== 'recruitment'
      ? Prisma.sql`score / (1 + CASE WHEN "authorId" IS NULL THEN 0 ELSE 0.18 * LN(1 + author_rank) END + CASE WHEN "boutId" IS NULL THEN 0 ELSE 0.12 * LN(1 + bout_rank) END)`
      : Prisma.sql`score`;
  const order =
    filters.sort === 'latest'
      ? Prisma.sql`"publishedAt" DESC, "postId" ASC`
      : filters.type === 'recruitment'
        ? Prisma.sql`cohort DESC, ${adjusted} DESC, "publishedAt" DESC, "postId" ASC`
        : Prisma.sql`${adjusted} DESC, "publishedAt" DESC, "postId" ASC`;
  const announcementsEnabled = isHomeAnnouncementFeed(args);
  const isAnnouncement = announcementsEnabled
    ? Prisma.sql`(d."isPublic" = true AND d.role = 'POST' AND d."publishedAt" >= NOW() - interval '28 days' AND d."authorId" = (SELECT id FROM users WHERE handle = 'boutlet'))`
    : Prisma.sql`false`;
  const isRecruitmentCandidate = isRecruitmentMixFeed(args)
    ? Prisma.sql`(d.role IN ('BOUT', 'MISSION') AND d."recruitmentOpen" = true AND d."publishedAt" >= NOW() - interval '28 days')`
    : Prisma.sql`false`;
  const candidateCtes = Prisma.sql`WITH candidates AS (
    SELECT d."postId", d."authorId", d."boutId", d."publishedAt", ${score} AS score, d."recruitmentCohort" AS cohort,
      COALESCE(${isAnnouncement}, false) AS "isAnnouncement",
      COALESCE(${isRecruitmentCandidate}, false) AS "recruitmentCandidate"
    FROM post_discovery_index d ${curationJoin} WHERE ${Prisma.join(clauses, ' AND ')}
  ), diversity AS (
    SELECT *, ROW_NUMBER() OVER(PARTITION BY "authorId" ORDER BY score DESC, "publishedAt" DESC, "postId" ASC) - 1 AS author_rank,
      ROW_NUMBER() OVER(PARTITION BY "boutId" ORDER BY score DESC, "publishedAt" DESC, "postId" ASC) - 1 AS bout_rank
    FROM candidates WHERE NOT "isAnnouncement"
  ), ranked_posts AS (
    SELECT "postId", "authorId", "recruitmentCandidate", ROW_NUMBER() OVER(ORDER BY ${order}) AS base_ordinal
    FROM diversity ${filters.distinctAuthors ? Prisma.sql`WHERE author_rank = 0` : Prisma.empty}
  )`;
  const ranked = !announcementsEnabled
    ? Prisma.sql`${candidateCtes}
      SELECT "postId", "authorId", base_ordinal::integer AS ordinal, NULL::integer AS "announcementSlot", "recruitmentCandidate" FROM ranked_posts`
    : Prisma.sql`${candidateCtes}, announcements AS (
    SELECT "postId", "authorId", "publishedAt",
      ROW_NUMBER() OVER(ORDER BY "publishedAt" DESC, "postId" ASC) AS announcement_rank,
      MAX(CASE WHEN "publishedAt" >= NOW() - interval '14 days' THEN 1 ELSE 0 END) OVER() AS has_recent
    FROM candidates WHERE "isAnnouncement"
  ), scheduled_announcements AS (
    SELECT *, (CASE WHEN announcement_rank = 1 AND has_recent = 1 THEN 6
      ELSE 18 + 12 * (announcement_rank - 1 - has_recent) END)::integer AS "announcementSlot"
    FROM announcements
  ), combined AS (
    SELECT "postId", "authorId", base_ordinal * 2 AS position, 0::bigint AS announcement_rank,
      NULL::integer AS "announcementSlot", "recruitmentCandidate" FROM ranked_posts
    UNION ALL
    SELECT "postId", "authorId",
      LEAST("announcementSlot" - announcement_rank, (SELECT COUNT(*) FROM ranked_posts)) * 2 + 1 AS position,
      announcement_rank, "announcementSlot", false AS "recruitmentCandidate" FROM scheduled_announcements
  ) SELECT "postId", "authorId", ROW_NUMBER() OVER(ORDER BY position, announcement_rank)::integer AS ordinal,
      "announcementSlot", "recruitmentCandidate" FROM combined`;

  if (!homeRecommended)
    return Prisma.sql`SELECT ranked.*,
    NULL::varchar AS "homeLane", NULL::varchar AS "homeAuthorKey",
    NULL::integer AS "homeAuthorRank", NULL::integer AS "homeLaneOrdinal", NULL::varchar AS "homeRole", NULL::integer AS "homeAuthorCount"
    FROM (${ranked}) ranked`;

  // Freeze lane membership at snapshot creation. A fresh Signal belongs to one
  // lane and can satisfy both freshness and Signal targets without a duplicate.
  // Hidden system authors are distinct entities, rather than one internal user.
  return Prisma.sql`WITH base AS (${ranked}), classified AS (
    SELECT base.*, d.role AS "homeRole", d."publishedAt",
      CASE WHEN base."announcementSlot" IS NOT NULL THEN 'announcements'
        WHEN base."recruitmentCandidate" THEN 'recruitment'
        WHEN d.role = 'SIGNAL' AND d."publishedAt" >= NOW() - (${HOME_FRESH_DAYS} * interval '1 day') THEN 'fresh-signal'
        WHEN d.role = 'SIGNAL' THEN 'signal'
        WHEN d.role = 'POST' AND d."publishedAt" >= NOW() - (${HOME_FRESH_DAYS} * interval '1 day') THEN 'fresh-post'
        ELSE 'ranked' END AS "homeLane",
      CASE WHEN d."authorId" IS NULL
        OR (d.role = 'BOUT' AND EXISTS(SELECT 1 FROM bouts b WHERE b."rootPostId" = d."postId" AND b."publicationOrigin" <> 'USER_CREATED'))
        OR (d.role = 'MISSION' AND EXISTS(SELECT 1 FROM missions m WHERE m."postId" = d."postId" AND m."publicationOrigin" <> 'USER_CREATED'))
        THEN 'post:' || d."postId" ELSE 'user:' || d."authorId" END AS "homeAuthorKey"
    FROM base JOIN post_discovery_index d ON d."postId" = base."postId"
  ), lane_order AS (
    SELECT *, ROW_NUMBER() OVER(PARTITION BY
      CASE WHEN "homeLane" IN ('fresh-post', 'fresh-signal') THEN 'fresh' ELSE "homeLane" END ORDER BY
      CASE WHEN "homeLane" IN ('fresh-post', 'fresh-signal') THEN "publishedAt" END DESC,
      ordinal ASC)::integer AS "homeLaneOrdinal" FROM classified
  ) SELECT "postId", "authorId", ordinal, "announcementSlot", "recruitmentCandidate",
    "homeLane", "homeAuthorKey", "homeRole", "homeLaneOrdinal",
    ROW_NUMBER() OVER(PARTITION BY "homeLane", "homeAuthorKey" ORDER BY "homeLaneOrdinal")::integer AS "homeAuthorRank",
    COUNT(*) OVER(PARTITION BY "homeLane", "homeAuthorKey")::integer AS "homeAuthorCount"
  FROM lane_order`;
}
