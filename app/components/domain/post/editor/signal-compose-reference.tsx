import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import { DialogTrigger } from '~/components/ui/primitives/dialog';
import { useUiTranslation } from '~/lib/i18n';
import type { SignalComposeReward } from '~/lib/posts/compose/signal-compose';

import { SignalRewardConditionsDialog } from './signal-reward-conditions-dialog';

export { SignalRewardDetails } from './signal-reward-conditions-dialog';

type SignalComposeReferenceProps = {
  quote: PostBoutQuote;
  reward: SignalComposeReward;
};
export function SignalComposeReference(props: SignalComposeReferenceProps) {
  return (
    <SignalComposeReferenceCard
      key={`${props.reward.status}:${props.reward.bounty?.id ?? ''}`}
      {...props}
    />
  );
}
function SignalComposeReferenceCard({ quote, reward }: SignalComposeReferenceProps) {
  const ui = useUiTranslation();
  const bounty = reward.status === 'AVAILABLE' ? reward.bounty : null;
  const card = (
    <PostQuotePreview
      quote={quote}
      showRoleIcon
      roleAccessory={
        bounty ? (
          <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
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
            <DialogTrigger
              appearance="ghost"
              tone="neutral"
              size="xs"
              className="relative z-10 h-auto min-h-6 px-1 py-0 font-normal text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-brand-text"
            >
              {ui('editor.rewardConditions')}
            </DialogTrigger>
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
    <SignalRewardConditionsDialog bounty={bounty} referenceKind={quote.kind}>
      {card}
    </SignalRewardConditionsDialog>
  ) : (
    card
  );
}
