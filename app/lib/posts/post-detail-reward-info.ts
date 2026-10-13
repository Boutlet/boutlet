import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { isSignalComposeReward } from '~/lib/api/compose/signal-compose.api';
import type { SignalComposeRewardInfo } from '~/lib/posts/compose/signal-compose';

import { getPostBoutBountyAmount } from './post-bout-presentation';

/** A detail may explain only the public reward whose amount is already displayed. */
export function getPostDetailRewardInfo(
  context: PostBoutContext | null | undefined,
): SignalComposeRewardInfo | null {
  if (
    !context ||
    (context.role !== 'BOUT' && context.role !== 'MISSION') ||
    (context.role === 'MISSION' && !context.mission?.id) ||
    !context.round ||
    !getPostBoutBountyAmount(context) ||
    !['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED', 'CLOSED'].includes(
      context.round.status,
    )
  )
    return null;
  const reward = { status: 'AVAILABLE', bounty: context.rewardInfo };
  if (
    !isSignalComposeReward(reward, {
      boutId: context.topic.id,
      missionId: context.role === 'MISSION' ? context.mission!.id : null,
    })
  )
    return null;
  const bounty = reward.bounty!;
  const round = context.round;
  return bounty.id === round.id &&
    bounty.target.kind === context.role &&
    bounty.target.id ===
      (context.role === 'MISSION' ? context.mission!.id : context.topic.id) &&
    bounty.budget.budgetUnits === round.budgetUnits &&
    bounty.budget.maxAwardUnits === round.maxAwardUnits &&
    bounty.budget.unitSymbol === round.unitSymbol &&
    bounty.budget.unitDecimals === round.unitDecimals &&
    bounty.submissionsCloseAt === round.submissionsCloseAt
    ? bounty
    : null;
}
