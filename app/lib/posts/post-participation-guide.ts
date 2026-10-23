import type { PostBoutContext } from '~/common/types/post-bout-context.types';

import { getPostDetailRewardInfo } from './post-detail-reward-info';

/** Missing/stale conditions are not evidence that a public reward does not exist. */
export function getPostParticipationGuideReward(context: PostBoutContext) {
  const bounty = getPostDetailRewardInfo(context);
  if (bounty) {
    return {
      kind: 'reward' as const,
      bounty: { ...bounty, status: context.round!.status },
    };
  }
  if (context.round || context.bountyBudget || context.rewardInfo) {
    return { kind: 'unavailable' as const, bounty: null };
  }
  // This describes only this Post's direct recruitment. Mission publication can
  // still select an eligible parent Bout reward in the authoritative composer.
  return { kind: 'none' as const, bounty: null };
}
