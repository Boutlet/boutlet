import { BoutIcon, MissionIcon, SignalIcon } from '~/components/icons';
import { useUiTranslation } from '~/lib/i18n';
import {
  getPostBoutRoundState,
  type PostBoutContext,
  type PostBoutRoundState,
} from '~/lib/posts/post-bout-presentation';

const roundLabelKeys: Record<PostBoutRoundState, string> = {
  open: 'posts.boutRoundOpen',
  reviewing: 'posts.boutRoundReviewing',
  finalizing: 'posts.boutRoundFinalizing',
  closed: 'posts.boutRoundClosed',
};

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
      {roundState && (
        <span
          data-slot="post-bout-round-status"
          aria-label={ui('posts.boutRoundStatus', {
            status: ui(roundLabelKeys[roundState]),
          })}
          className="font-normal text-muted-foreground"
        >
          {ui(roundLabelKeys[roundState])}
        </span>
      )}
    </div>
  );
}
