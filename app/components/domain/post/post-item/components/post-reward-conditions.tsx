import type { ReactNode } from 'react';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import {
  SignalRewardConditionsDialog,
  SignalRewardConditionsTrigger,
} from '~/components/domain/post/editor/signal-reward-conditions-dialog';
import { RewardGuideIcon } from '~/components/icons';
import { useUiTranslation } from '~/lib/i18n';
import { getPostDetailRewardInfo } from '~/lib/posts/post-detail-reward-info';
import { getPostParticipationGuideReward } from '~/lib/posts/post-participation-guide';

export type PostRewardConditionsProps = {
  context: PostBoutContext;
  snapshotAt?: number;
  participationGuide?: boolean;
  participationAction?: ReactNode;
  className?: string;
};

/** A public reward guide beside the current Bout/Mission participation action. */
export function PostRewardConditions({
  context,
  snapshotAt,
  participationGuide = false,
  participationAction,
  className,
}: PostRewardConditionsProps) {
  const ui = useUiTranslation();
  const bounty = getPostDetailRewardInfo(context);
  const canShowFreeGuide =
    !bounty &&
    participationGuide &&
    (context.role === 'BOUT' || (context.role === 'MISSION' && !!context.mission?.id)) &&
    getPostParticipationGuideReward(context).kind === 'none';
  if (!bounty && !canShowFreeGuide) return null;
  return (
    <SignalRewardConditionsDialog
      key={bounty?.id ?? 'participation'}
      bounty={bounty ? { ...bounty, status: context.round!.status } : null}
      snapshotAt={snapshotAt}
      referenceKind={context.role}
      description={null}
      participationAction={participationAction}
    >
      <span data-slot="post-reward-conditions" className={className ?? 'inline-flex'}>
        <SignalRewardConditionsTrigger
          appearance="outline"
          tone="neutral"
          size="lg"
          className={participationGuide ? 'w-full font-medium' : 'font-normal'}
        >
          <RewardGuideIcon aria-hidden="true" />
          {ui(
            participationGuide
              ? bounty
                ? 'posts.participationGuideRewardAction'
                : 'posts.participationGuideFreeAction'
              : 'editor.rewardConditions',
          )}
        </SignalRewardConditionsTrigger>
      </span>
    </SignalRewardConditionsDialog>
  );
}
