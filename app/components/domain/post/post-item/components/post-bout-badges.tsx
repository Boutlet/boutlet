import { BoutIcon, MissionIcon, SignalIcon } from '~/components/icons';
import { useUiTranslation } from '~/lib/i18n';
import {
  getPostBoutBountyAmount,
  getPostBoutRoundState,
  type PostBoutContext,
} from '~/lib/posts/post-bout-presentation';

export function PostBoutBadges({
  context,
  snapshotAt,
}: {
  context: PostBoutContext | null | undefined;
  snapshotAt: number;
}) {
  const ui = useUiTranslation();
  if (!context) return null;
  const RoleIcon =
    context.role === 'BOUT'
      ? BoutIcon
      : context.role === 'MISSION'
        ? MissionIcon
        : SignalIcon;
  const roleLabel = ui(
    context.role === 'BOUT'
      ? 'posts.boutRoleTopic'
      : context.role === 'MISSION'
        ? 'posts.boutRoleMission'
        : 'posts.boutRoleSignal',
  );
  const roundState =
    context.role === 'SIGNAL' ? null : getPostBoutRoundState(context.round, snapshotAt);
  const bountyAmount = getPostBoutBountyAmount(context);
  return (
    <div
      data-slot="post-bout-badges"
      className="flex flex-wrap items-center gap-2 text-xs"
    >
      <span
        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium ${
          context.role === 'BOUT'
            ? 'bg-brand-soft text-brand-text'
            : 'bg-neutral-soft text-neutral-text'
        }`}
      >
        <RoleIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {roleLabel}
      </span>
      {bountyAmount && (
        <span
          data-slot="post-bout-bounty-amount"
          title={ui('posts.boutBountyBudget', { amount: bountyAmount })}
          aria-label={ui('posts.boutBountyBudget', { amount: bountyAmount })}
          className="min-w-0 font-medium wrap-anywhere text-foreground/75"
        >
          {ui('posts.boutBountyAmount', { amount: bountyAmount })}
        </span>
      )}
      {roundState === 'closed' && (
        <span
          data-slot="post-bout-round-status"
          aria-label={ui('posts.boutRoundStatus', {
            status: ui('posts.boutRoundClosed'),
          })}
          className="font-normal text-muted-foreground"
        >
          {ui('posts.boutRoundClosed')}
        </span>
      )}
    </div>
  );
}
