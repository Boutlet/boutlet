import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { SignalRewardConditionsDialog } from '~/components/domain/post/editor/signal-reward-conditions-dialog';
import { DialogTrigger } from '~/components/ui/primitives/dialog';
import { useUiTranslation } from '~/lib/i18n';
import { getPostDetailRewardInfo } from '~/lib/posts/post-detail-reward-info';

export type PostRewardConditionsProps = {
  context: PostBoutContext;
};

/** The current Bout's public round, next to its displayed reward amount. */
export function PostRewardConditions({ context }: PostRewardConditionsProps) {
  const ui = useUiTranslation();
  const bounty = getPostDetailRewardInfo(context);
  if (!bounty) return null;
  return (
    <SignalRewardConditionsDialog
      key={bounty.id}
      bounty={bounty}
      referenceKind="BOUT"
      description={null}
    >
      <span data-slot="post-reward-conditions" className="inline-flex">
        <DialogTrigger
          appearance="ghost"
          tone="neutral"
          size="xs"
          className="h-auto min-h-6 px-1 py-0 font-normal text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-brand-text"
        >
          {ui('editor.rewardConditions')}
        </DialogTrigger>
      </span>
    </SignalRewardConditionsDialog>
  );
}
