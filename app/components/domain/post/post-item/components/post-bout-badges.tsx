import type { ReactNode } from 'react';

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
  actions,
  roleAccessory,
  presentation = 'badge',
}: {
  context: PostBoutContext | null | undefined;
  snapshotAt: number;
  actions?: ReactNode;
  /** Public reward conditions or other role controls adjacent to the amount. */
  roleAccessory?: ReactNode;
  /** Thread rails already identify the role, so their header needs only a label. */
  presentation?: 'badge' | 'text';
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
        {roleAccessory}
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
      {actions && (
        <div data-slot="post-bout-header-actions" className="shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
