import type { Prisma, PrismaClient } from '@prisma/client';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import type { SignalComposeRewardInfo } from '~/lib/posts/compose/signal-compose';

/** Narrow read projection for displaying already-published reward conditions. */
export const signalComposeRewardInfoSelect = {
  id: true,
  boutId: true,
  missionId: true,
  seasonId: true,
  seasonBoutId: true,
  activePolicyVersionId: true,
  title: true,
  description: true,
  status: true,
  opensAt: true,
  submissionsCloseAt: true,
  reviewsCloseAt: true,
  budgetUnits: true,
  maxAwardUnits: true,
  awardEnvironment: true,
  seasonBout: {
    select: {
      id: true,
      boutId: true,
      seasonId: true,
      status: true,
      season: {
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          startsAt: true,
          submissionsEndAt: true,
          reviewsEndAt: true,
          unitSymbol: true,
          unitDecimals: true,
        },
      },
    },
  },
  activePolicyVersion: {
    select: {
      id: true,
      bountyId: true,
      seasonId: true,
      seasonPolicyVersionId: true,
      missionIdSnapshot: true,
      publishedAt: true,
      rubric: true,
      eligibilityRules: true,
      deliverableSnapshot: true,
      minimumScoreBps: true,
      requireEvidence: true,
      minimumEvidenceCount: true,
      appealWindowSeconds: true,
      seasonPolicyVersion: {
        select: {
          id: true,
          seasonId: true,
          publishedAt: true,
          termsText: true,
          i18n: true,
          participantCapUnits: true,
          eligibilityRules: true,
        },
      },
    },
  },
} as const satisfies Prisma.BountySelect;

export type SignalComposeRewardInfoSource = Prisma.BountyGetPayload<{
  select: typeof signalComposeRewardInfoSelect;
}>;
const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
/** Display only supported translations; malformed or oversized terms fall back to the original. */
function termsTranslations(
  i18n: unknown,
): Partial<Record<'en' | 'ja' | 'ko', string>> | undefined {
  const source = object(object(i18n)?.termsText);
  const translations: Partial<Record<'en' | 'ja' | 'ko', string>> = {};
  for (const locale of ['en', 'ja', 'ko'] as const) {
    const value = source?.[locale];
    if (typeof value !== 'string') continue;
    const text = value.trim();
    if (text && text.length <= 50_000) translations[locale] = text;
  }
  return Object.keys(translations).length ? translations : undefined;
}
const proseFields = ['label', 'title', 'description', 'instructions'] as const;
function prose(value: unknown, fields: readonly string[] = proseFields): string[] {
  const row = object(value);
  return fields.flatMap((key) =>
    typeof row?.[key] === 'string' && row[key].trim()
      ? [(row[key] as string).trim().slice(0, 50_000)]
      : [],
  );
}
function strings(value: unknown, allowed?: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is string =>
        typeof item === 'string' &&
        Boolean(item.trim()) &&
        (!allowed || allowed.includes(item)),
    )
    .slice(0, 100);
}
const unique = (value: string[]) => [...new Set(value)].slice(0, 100);

/** Integer ledger units remain exact even beyond JavaScript's safe integer range. */
export function formatSignalRewardUnits(
  units: string,
  decimals: number,
  symbol: string,
): string {
  if (
    !/^[0-9]{1,78}$/.test(units) ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 18 ||
    !symbol.trim() ||
    symbol.length > 32
  )
    throw new TypeError('Invalid reward denomination');
  const digits = BigInt(units)
    .toString()
    .padStart(decimals + 1, '0');
  const whole = (decimals ? digits.slice(0, -decimals) : digits).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ',',
  );
  const fraction = decimals ? digits.slice(-decimals).replace(/0+$/, '') : '';
  return `${whole}${fraction ? `.${fraction}` : ''} ${symbol.trim()}`;
}

/** Only published policy display paths are returned; private actor/participant/audit data never enters this DTO. */
export function buildSignalComposeRewardInfo(
  round: SignalComposeRewardInfoSource,
  target: SignalComposeRewardInfo['target'],
): SignalComposeRewardInfo {
  const season = round.seasonBout.season;
  const policy = round.activePolicyVersion!;
  const rubric = object(policy.rubric);
  const deliverable = object(policy.deliverableSnapshot);
  const eligibility = object(policy.eligibilityRules);
  const seasonEligibility = object(policy.seasonPolicyVersion.eligibilityRules);
  const termsTextI18n = termsTranslations(policy.seasonPolicyVersion.i18n);
  const ledgerUnits = (value: Prisma.Decimal | string) =>
    typeof value === 'string' ? value : value.toFixed(0);
  const budgetUnits = ledgerUnits(round.budgetUnits);
  const maxAwardUnits = ledgerUnits(round.maxAwardUnits);
  const format = (units: string) =>
    formatSignalRewardUnits(units, season.unitDecimals, season.unitSymbol);
  const criteria = Array.isArray(rubric?.criteria) ? rubric.criteria.slice(0, 100) : [];
  const rubricLines = criteria.flatMap((value) => {
    const criterion = object(value);
    const texts = prose(criterion);
    const weight = criterion?.weightBps;
    return texts.map((text, index) =>
      index === 0 &&
      Number.isInteger(weight) &&
      Number(weight) >= 0 &&
      Number(weight) <= 10_000
        ? `${text} (${Number(weight) / 100}%)`
        : text,
    );
  });
  const responsibleActorKind =
    eligibility?.responsibleActorKind ?? seasonEligibility?.responsibleActorKind;
  return {
    id: round.id,
    title: round.title,
    description: round.description,
    seasonTitle: season.title,
    season: {
      description: season.description?.trim().slice(0, 50_000) || null,
      status: season.status,
      startsAt: season.startsAt.toISOString(),
      submissionsEndAt: season.submissionsEndAt.toISOString(),
      reviewsEndAt: season.reviewsEndAt.toISOString(),
    },
    target,
    budget: {
      budgetUnits,
      maxAwardUnits,
      unitSymbol: season.unitSymbol,
      unitDecimals: season.unitDecimals,
      displayBudget: format(budgetUnits),
      displayMaxAward: format(maxAwardUnits),
      displaySeasonParticipantCap:
        policy.seasonPolicyVersion.participantCapUnits == null
          ? null
          : format(ledgerUnits(policy.seasonPolicyVersion.participantCapUnits)),
    },
    opensAt: round.opensAt.toISOString(),
    submissionsCloseAt: round.submissionsCloseAt.toISOString(),
    reviewsCloseAt: round.reviewsCloseAt.toISOString(),
    awardEnvironment: round.awardEnvironment,
    policy: {
      rubric: unique([...prose(rubric), ...rubricLines]),
      eligibility: unique([...prose(eligibility), ...prose(seasonEligibility)]),
      deliverables: unique([
        ...prose(deliverable, [...proseFields, 'task', 'reproducibility']),
        ...strings(deliverable?.requiredSections),
      ]),
      termsText: policy.seasonPolicyVersion.termsText?.trim() || null,
      ...(termsTextI18n ? { termsTextI18n } : {}),
      minimumScoreBps: policy.minimumScoreBps,
      requireEvidence: policy.requireEvidence,
      minimumEvidenceCount: policy.minimumEvidenceCount,
      appealWindowSeconds: policy.appealWindowSeconds,
      acceptedEvidenceKinds: strings(deliverable?.acceptedEvidenceKinds, [
        'LINK',
        'FILE',
        'DATASET',
        'EXPERIMENT',
        'ONCHAIN',
      ]),
      responsibleActorKind: ['HUMAN', 'AGENT'].includes(String(responsibleActorKind))
        ? String(responsibleActorKind)
        : null,
      allowedAuthorKinds: strings(
        eligibility?.allowedAuthorKinds ?? seasonEligibility?.allowedAuthorKinds,
        ['HUMAN', 'AGENT'],
      ),
      excludedAffiliations: unique([
        ...strings(eligibility?.excludedAffiliations, [
          'INDEPENDENT',
          'PLATFORM',
          'PARTNER',
        ]),
        ...strings(seasonEligibility?.excludedAffiliations, [
          'INDEPENDENT',
          'PLATFORM',
          'PARTNER',
        ]),
      ]),
    },
  };
}

const PUBLIC_ROUND_STATUSES = ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED'];
const PUBLIC_SEASON_STATUSES = ['ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED'];

/** Read the exact already-visible Bout or Mission round, without selecting a replacement reward. */
export async function readPostDetailRewardInfo(
  reader: Pick<PrismaClient, 'bounty'>,
  context: PostBoutContext | null,
  now: Date = new Date(),
): Promise<SignalComposeRewardInfo | null> {
  if (
    !context ||
    (context.role !== 'BOUT' && context.role !== 'MISSION') ||
    !context.round ||
    !context.season ||
    (context.role === 'MISSION' && !context.mission?.id)
  )
    return null;
  const missionId = context.role === 'MISSION' ? context.mission!.id : null;
  const round = await reader.bounty.findUnique({
    where: {
      id: context.round.id,
      boutId: context.topic.id,
      missionId,
      seasonId: context.season.id,
      status: { in: ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED'] },
      opensAt: { lte: now },
      seasonBout: {
        status: { in: ['ACTIVE', 'CLOSED'] },
        season: {
          status: { in: ['ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED'] },
          startsAt: { lte: now },
        },
      },
      activePolicyVersion: {
        publishedAt: { not: null, lte: now },
        seasonPolicyVersion: { publishedAt: { not: null, lte: now } },
      },
    },
    select: signalComposeRewardInfoSelect,
  });
  if (!round) return null;
  const selection = round.seasonBout;
  const season = selection.season;
  const policy = round.activePolicyVersion;
  // Revalidate relationship ownership and publication after the access-filtered
  // context read. A changed/private policy must not make old conditions visible.
  if (
    round.id !== context.round.id ||
    round.boutId !== context.topic.id ||
    round.missionId !== missionId ||
    round.seasonId !== context.season.id ||
    !PUBLIC_ROUND_STATUSES.includes(round.status) ||
    round.opensAt > now ||
    selection.id !== round.seasonBoutId ||
    selection.boutId !== round.boutId ||
    selection.seasonId !== round.seasonId ||
    !['ACTIVE', 'CLOSED'].includes(selection.status) ||
    season.id !== round.seasonId ||
    !PUBLIC_SEASON_STATUSES.includes(season.status) ||
    season.startsAt > now ||
    !policy?.publishedAt ||
    policy.publishedAt > now ||
    policy.id !== round.activePolicyVersionId ||
    policy.bountyId !== round.id ||
    policy.seasonId !== round.seasonId ||
    policy.missionIdSnapshot !== missionId ||
    policy.seasonPolicyVersion.id !== policy.seasonPolicyVersionId ||
    policy.seasonPolicyVersion.seasonId !== round.seasonId ||
    !policy.seasonPolicyVersion.publishedAt ||
    policy.seasonPolicyVersion.publishedAt > now ||
    round.budgetUnits.toFixed(0) !== context.round.budgetUnits ||
    round.maxAwardUnits.toFixed(0) !== context.round.maxAwardUnits ||
    round.submissionsCloseAt.toISOString() !== context.round.submissionsCloseAt ||
    season.unitSymbol !== context.round.unitSymbol ||
    season.unitDecimals !== context.round.unitDecimals
  )
    return null;
  return buildSignalComposeRewardInfo(round, {
    kind: context.role,
    id: missionId ?? context.topic.id,
    title: missionId ? context.mission!.title : context.topic.title,
  });
}
