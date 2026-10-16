import { Prisma } from '@prisma/client';

import { normalizedDiscoveryFilters } from './discovery.core';
import type { DiscoveryPostsArgs } from './discovery.types';

/** Pure SQL contract mirrored to the Worker for shared, scheduled public prewarming. */
export function buildDiscoveryCandidateSql(
  args: DiscoveryPostsArgs,
  options: {
    privateChannels?: string[];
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
  if (filters.topic !== 'all')
    clauses.push(Prisma.sql`d."topicKeys" @> ARRAY[${filters.topic}]::varchar[]`);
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
  const score =
    filters.sort === 'popular'
      ? Prisma.sql`d."popularScore"`
      : filters.type === 'recruitment'
        ? Prisma.sql`d."recruitmentScore"`
        : Prisma.sql`d."recommendedScore"`;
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
  return Prisma.sql`WITH candidates AS (
    SELECT d."postId", d."authorId", d."boutId", d."publishedAt", ${score} AS score, d."recruitmentCohort" AS cohort
    FROM post_discovery_index d WHERE ${Prisma.join(clauses, ' AND ')}
  ), diversity AS (
    SELECT *, ROW_NUMBER() OVER(PARTITION BY "authorId" ORDER BY score DESC, "publishedAt" DESC, "postId" ASC) - 1 AS author_rank,
      ROW_NUMBER() OVER(PARTITION BY "boutId" ORDER BY score DESC, "publishedAt" DESC, "postId" ASC) - 1 AS bout_rank
    FROM candidates
  ) SELECT "postId", "authorId", (ROW_NUMBER() OVER(ORDER BY ${order}))::integer AS ordinal
    FROM diversity ${filters.distinctAuthors ? Prisma.sql`WHERE author_rank = 0` : Prisma.empty}`;
}
