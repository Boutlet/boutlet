import { prisma } from '~/.server/db/prisma/prisma';

/** Public, materialized counts only. One batched read, no wallet or chain RPC. */
export async function readPostCurationSummaries(postIds: string[]) {
  const result = new Map<
    string,
    {
      participantCount: number;
      supportParticipantCount: number;
      revenueParticipantCount: number;
      scoreBP: number;
      environment: string;
    }
  >();
  if (!postIds.length) return result;
  const environment =
    process.env.SUPPORT_CURATION_ENVIRONMENT === 'MAINNET' ? 'MAINNET' : 'TESTNET';
  const rows = await prisma.postCurationStats.findMany({
    where: {
      postId: { in: [...new Set(postIds)] },
      environment,
      policyVersion: 'curation-v1',
      calculatedAt: { not: null },
    },
    select: {
      postId: true,
      uniqueActorCount: true,
      supportActorCount: true,
      revenueActorCount: true,
      combinedScoreBP: true,
    },
  });
  for (const row of rows)
    result.set(row.postId, {
      participantCount: row.uniqueActorCount,
      supportParticipantCount: row.supportActorCount,
      revenueParticipantCount: row.revenueActorCount,
      scoreBP: row.combinedScoreBP,
      environment,
    });
  return result;
}
