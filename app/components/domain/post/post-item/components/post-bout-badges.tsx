import type { ReactNode } from 'react';

import { ParticipationChoiceBadge } from '~/components/domain/post/participation-choice';
import { BoutIcon, MissionIcon, SignalIcon } from '~/components/icons';
import { useRewardSubmissionClosed } from '~/hooks/use-reward-submission-state';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getPostBoutBountyAmount,
  type PostBoutContext,
} from '~/lib/posts/post-bout-presentation';
import { postRewardSubmissionSource } from '~/lib/posts/reward-submission-state';

export function PostBoutBadges({
  context,
  snapshotAt,
  actions,
  roleAccessory,
  presentation = 'badge',
}: {
  context: PostBoutContext | null | undefined;
  snapshotAt: number;
  actions?: ReactNode;
  /** Public reward conditions or other role controls adjacent to the amount. */
  roleAccessory?: ReactNode;
  /** Compact metadata rows can opt into a plain role label. */
  presentation?: 'badge' | 'text';
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const rewardSource = postRewardSubmissionSource(context);
  const rewardSubmissionsClosed = useRewardSubmissionClosed(rewardSource, snapshotAt);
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
  // Advertise an amount only when current intake is verifiably open. A legacy
  // announcement without a deadline/status may be the remains of an expired round.
  const showRewardAmount =
    rewardSource?.status === 'OPEN' &&
    Number.isFinite(Date.parse(rewardSource.submissionsCloseAt)) &&
    !rewardSubmissionsClosed;
  const bountyAmount = showRewardAmount ? getPostBoutBountyAmount(context) : null;
  const bountyLabel = ui(
    context.round ? 'posts.boutBountyBudget' : 'posts.boutBountyPlannedBudget',
    { amount: bountyAmount },
  );
  return (
    <div
      data-slot="post-bout-badges"
      className="flex items-start justify-between gap-2 text-xs"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <span
          data-slot="post-bout-role-label"
          data-presentation={presentation}
          className={
            presentation === 'text'
              ? 'inline-flex min-h-8 items-center font-medium text-muted-foreground'
              : `inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium ${
                  context.role === 'BOUT'
                    ? 'bg-brand-soft text-brand-text'
                    : context.role === 'MISSION'
                      ? 'bg-transparent text-brand-text ring-1 ring-brand-border ring-inset'
                      : 'bg-neutral-soft text-neutral-text'
                }`
          }
        >
          {presentation === 'badge' && (
            <RoleIcon aria-hidden="true" className="size-3.5 shrink-0" />
          )}
          {roleLabel}
        </span>
        {bountyAmount && (
          <span
            data-slot="post-bout-bounty-amount"
            title={bountyLabel}
            aria-label={bountyLabel}
            className="min-w-0 font-medium wrap-anywhere text-foreground/75"
          >
            {ui('posts.boutBountyAmount', { amount: bountyAmount })}
          </span>
        )}
        {context.role === 'SIGNAL' && (
          <ParticipationChoiceBadge choice={context.choice} language={language} />
        )}
        {roleAccessory}
      </div>
      {actions && (
        <div data-slot="post-bout-header-actions" className="shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
