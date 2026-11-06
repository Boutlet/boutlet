import type { SafePost } from '~/common/types/data.types';

export type SignalComposeTarget = { boutId: string; missionId: string | null };

export function signalComposePath(
  target: SignalComposeTarget,
  preference?: { versionId: string; selectedOptionId: string | null },
): string {
  const query = new URLSearchParams({ boutId: target.boutId });
  if (target.missionId) query.set('missionId', target.missionId);
  if (preference?.selectedOptionId) {
    query.set('choiceVersionId', preference.versionId);
    query.set('choiceOptionId', preference.selectedOptionId);
  }
  return `/compose/signal?${query}`;
}

export function getSignalComposeTarget(
  post: Pick<SafePost, 'boutContext'>,
): SignalComposeTarget | null {
  const context = post.boutContext;
  if (!context || (context.role !== 'BOUT' && context.role !== 'MISSION')) return null;
  if (!context.topic.id || (context.role === 'MISSION' && !context.mission?.id))
    return null;
  return {
    boutId: context.topic.id,
    missionId: context.role === 'MISSION' ? context.mission!.id : null,
  };
}

export type SignalComposeSeasonInfo = {
  description: string | null;
  status:
    | 'DRAFT'
    | 'SCHEDULED'
    | 'ACTIVE'
    | 'REVIEWING'
    | 'FINALIZED'
    | 'ARCHIVED'
    | 'CANCELED';
  startsAt: string;
  submissionsEndAt: string;
  reviewsEndAt: string;
};

export type SignalComposeRewardInfo = {
  id: string;
  status?: 'OPEN' | 'REVIEWING' | 'FINALIZING' | 'FINALIZED' | 'CLOSED';
  title: string;
  description: string;
  seasonTitle: string;
  season?: SignalComposeSeasonInfo;
  target: { kind: 'BOUT' | 'MISSION'; id: string; title: string };
  budget: {
    budgetUnits: string;
    maxAwardUnits: string;
    unitSymbol: string;
    unitDecimals: number;
    displayBudget: string;
    displayMaxAward: string;
    displaySeasonParticipantCap: string | null;
  };
  opensAt: string;
  submissionsCloseAt: string;
  reviewsCloseAt: string;
  awardEnvironment: 'MAINNET' | 'TESTNET';
  policy: {
    rubric: string[];
    eligibility: string[];
    deliverables: string[];
    termsText: string | null;
    termsTextI18n?: Partial<Record<'en' | 'ja' | 'ko', string>>;
    minimumScoreBps: number;
    requireEvidence: boolean;
    minimumEvidenceCount: number;
    appealWindowSeconds: number;
    acceptedEvidenceKinds: string[];
    responsibleActorKind: string | null;
    allowedAuthorKinds: string[];
    excludedAffiliations: string[];
  };
};

/** A changed frozen round must never be replaced silently by a different reward. */
export type SignalComposeReward = {
  status: 'AVAILABLE' | 'NONE' | 'CHANGED';
  bounty: SignalComposeRewardInfo | null;
  /** Closed public reward conditions; never used as publication eligibility. */
  closedBounty?: SignalComposeRewardInfo;
};
