import { ClipboardList, GitBranch, Orbit } from 'lucide-react';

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
  const Icon =
    context.role === 'BOUT'
      ? Orbit
      : context.role === 'MISSION'
        ? ClipboardList
        : GitBranch;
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
      className="flex flex-wrap items-center gap-2 text-xs font-medium"
    >
      <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2 py-1 text-brand-text">
        <Icon aria-hidden="true" className="size-3.5 shrink-0" />
        {roleLabel}
      </span>
      {roundState && (
        <span
          data-slot="post-bout-round-status"
          aria-label={ui('posts.boutRoundStatus', {
            status: ui(roundLabelKeys[roundState]),
          })}
          className="rounded-md bg-neutral-soft px-2 py-1 text-neutral-text"
        >
          {ui(roundLabelKeys[roundState])}
        </span>
      )}
    </div>
  );
}
