import { Prisma, type PrismaClient } from '@prisma/client';

export type BoutRoundTarget = { boutId: string; missionId: string | null };

/** Return one representative round ID per target, without loading round history into the feed. */
export async function selectPostBoutRoundIds(
  reader: Pick<PrismaClient, '$queryRaw'>,
  targets: BoutRoundTarget[],
  now: Date,
): Promise<string[]> {
  if (!targets.length) return [];
  const targetWhere = Prisma.join(
    targets.map(
      (target) => Prisma.sql`(b."boutId" = ${target.boutId}
        AND b."missionId" IS NOT DISTINCT FROM ${target.missionId}::text)`,
    ),
    ' OR ',
  );
  const rows = await reader.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT ranked.id
    FROM (
      SELECT b.id, ROW_NUMBER() OVER (
        PARTITION BY b."boutId", b."missionId"
        ORDER BY CASE
          WHEN b.status = 'OPEN'
            AND b."submissionsCloseAt" > ${now}
            AND sb.status = 'ACTIVE'
            AND s.status = 'ACTIVE'
            AND s."submissionsEndAt" > ${now} THEN 0
          WHEN b.status = 'REVIEWING' THEN 1
          WHEN b.status = 'FINALIZING' THEN 2
          ELSE 3
        END,
        b."opensAt" DESC, b.id ASC
      ) AS rank
      FROM bounties b
      JOIN season_bouts sb ON sb.id = b."seasonBoutId"
        AND sb."seasonId" = b."seasonId" AND sb."boutId" = b."boutId"
      JOIN seasons s ON s.id = b."seasonId"
      JOIN bounty_policy_versions p ON p.id = b."activePolicyVersionId"
        AND p."bountyId" = b.id
      WHERE (${targetWhere})
        AND b.status IN ('OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED')
        AND b."opensAt" <= ${now}
        AND sb.status IN ('ACTIVE', 'CLOSED')
        AND s.status IN ('ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED')
        AND s."startsAt" <= ${now}
        AND p."publishedAt" <= ${now}
    ) ranked
    WHERE ranked.rank = 1
  `);
  return rows.map((row) => row.id);
}
