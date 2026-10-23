import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import { RewardSubmissionClosedNotice } from '~/components/domain/post/reward-submission-closed-notice';
import { useRewardSubmissionClosed } from '~/hooks/use-reward-submission-state';
import { useUiTranslation } from '~/lib/i18n';
import type { SignalComposeReward } from '~/lib/posts/compose/signal-compose';

import {
  SignalRewardConditionsDialog,
  SignalRewardConditionsTrigger,
} from './signal-reward-conditions-dialog';

export { SignalRewardDetails } from './signal-reward-conditions-dialog';

type SignalComposeReferenceProps = {
  quote: PostBoutQuote;
  reward: SignalComposeReward;
  snapshotAt?: number;
};
export function SignalComposeReference(props: SignalComposeReferenceProps) {
  return (
    <SignalComposeReferenceCard
      key={`${props.reward.status}:${props.reward.bounty?.id ?? props.reward.closedBounty?.id ?? ''}`}
      {...props}
    />
  );
}
function SignalComposeReferenceCard({
  quote,
  reward,
  snapshotAt,
}: SignalComposeReferenceProps) {
  const ui = useUiTranslation();
  // An expired round is informational only; it never replaces the frozen reward context.
  const bounty =
    reward.status === 'AVAILABLE' ? reward.bounty : (reward.closedBounty ?? null);
  const closed = useRewardSubmissionClosed(bounty, snapshotAt);
  const card = (
    <PostQuotePreview
      quote={quote}
      showRoleIcon
      roleAccessory={
        bounty ? (
          <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
            {!closed && (
              <span
                data-slot="signal-reference-reward"
                title={ui('editor.rewardBudgetAmount', {
                  amount: bounty.budget.displayBudget,
                })}
                aria-label={ui('editor.rewardBudgetAmount', {
                  amount: bounty.budget.displayBudget,
                })}
                className="font-medium wrap-anywhere text-foreground/75"
              >
                {bounty.budget.displayBudget}
              </span>
            )}
            <SignalRewardConditionsTrigger
              appearance="ghost"
              tone="neutral"
              size="xs"
              className="relative z-10 h-auto min-h-6 px-1 py-0 font-normal text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-brand-text"
            >
              {ui('editor.rewardConditions')}
            </SignalRewardConditionsTrigger>
          </span>
        ) : reward.status === 'CHANGED' ? (
          <span className="text-xs text-muted-foreground" role="status">
            {ui('editor.rewardChangedNotice')}
          </span>
        ) : undefined
      }
    />
  );
  return bounty ? (
    <div className="space-y-3">
      <SignalRewardConditionsDialog
        bounty={bounty}
        referenceKind={quote.kind}
        snapshotAt={snapshotAt}
      >
        {card}
      </SignalRewardConditionsDialog>
      {closed && <RewardSubmissionClosedNotice />}
      {reward.status === 'CHANGED' && (
        <p className="text-xs text-muted-foreground" role="status">
          {ui('editor.rewardChangedNotice')}
        </p>
      )}
    </div>
  ) : (
    card
  );
}
