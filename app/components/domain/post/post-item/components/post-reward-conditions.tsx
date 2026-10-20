import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import { SignalRewardConditionsDialog } from '~/components/domain/post/editor/signal-reward-conditions-dialog';
import { RewardGuideIcon } from '~/components/icons';
import { DialogTrigger } from '~/components/ui/primitives/dialog';
import { useUiTranslation } from '~/lib/i18n';
import { getPostDetailRewardInfo } from '~/lib/posts/post-detail-reward-info';

export type PostRewardConditionsProps = {
  context: PostBoutContext;
  snapshotAt?: number;
};

/** A public reward guide beside the current Bout/Mission participation action. */
export function PostRewardConditions({ context, snapshotAt }: PostRewardConditionsProps) {
  const ui = useUiTranslation();
  const bounty = getPostDetailRewardInfo(context);
  if (!bounty) return null;
  return (
    <SignalRewardConditionsDialog
      key={bounty.id}
      bounty={{ ...bounty, status: context.round!.status }}
      snapshotAt={snapshotAt}
      referenceKind={bounty.target.kind}
      description={null}
    >
      <span data-slot="post-reward-conditions" className="inline-flex">
        <DialogTrigger
          appearance="outline"
          tone="neutral"
          size="lg"
          className="font-normal"
        >
          <RewardGuideIcon aria-hidden="true" />
          {ui('editor.rewardConditions')}
        </DialogTrigger>
      </span>
    </SignalRewardConditionsDialog>
  );
}
