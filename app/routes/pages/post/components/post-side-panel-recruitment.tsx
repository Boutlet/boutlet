import { type ReactNode, useId } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { SignalRewardConditionsDialog } from '~/components/domain/post/editor/signal-reward-conditions-dialog';
import { PostBoutBadges } from '~/components/domain/post/post-item/components/post-bout-badges';
import { RewardSubmissionClosedNotice } from '~/components/domain/post/reward-submission-closed-notice';
import { RewardGuideIcon } from '~/components/icons';
import { DialogTrigger } from '~/components/ui/primitives/dialog';
import { useRewardSubmissionClosed } from '~/hooks/use-reward-submission-state';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getPostBoutBountyAmount,
  getPostBoutContextPath,
  getPostBoutRoundState,
} from '~/lib/posts/post-bout-presentation';
import { connectedPostsPath } from '~/lib/posts/post-connections';
import { getPostDetailRewardInfo } from '~/lib/posts/post-detail-reward-info';
import { postRewardSubmissionSource } from '~/lib/posts/reward-submission-state';

import { getSidePanelMaxAward, getSidePanelParent } from './post-side-panel-context';

/** The current Post's public round is authoritative; a Signal never displays an award of its own. */
export function PostSidePanelRecruitment({
  post,
  snapshotAt,
}: {
  post: SafePost;
  snapshotAt: number;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const headingId = useId();
  const context = post.boutContext;
  const rewardSubmissionsClosed = useRewardSubmissionClosed(
    postRewardSubmissionSource(context),
    snapshotAt,
  );
  if (!context) return null;
  const parent = getSidePanelParent(post, language);
  const isSignal = context.role === 'SIGNAL';
  const budget = !isSignal && getPostBoutBountyAmount(context);
  const maxAward = !isSignal && getSidePanelMaxAward(context);
  const reward = getPostDetailRewardInfo(context);
  const roundState = getPostBoutRoundState(context.round, snapshotAt);
  if (!parent && !context.round && !budget) return null;
  const statusLabels = {
    open: ui('posts.sidePanelRecruitmentOpen'),
    reviewing: ui('posts.sidePanelRecruitmentReviewing'),
    finalizing: ui('posts.sidePanelRecruitmentFinalizing'),
    closed: ui('posts.boutRoundClosed'),
  };
  const title = ui(
    isSignal
      ? 'posts.sidePanelSignalParent'
      : context.role === 'MISSION'
        ? 'posts.sidePanelMissionRecruitment'
        : 'posts.sidePanelBoutRecruitment',
  );
  // A missing direct Mission Post must not silently send a Signal to its ancestor Bout.
  if (isSignal && !parent) return null;
  return (
    <section aria-labelledby={headingId} data-slot="post-side-panel-recruitment">
      <h2 id={headingId} className="mb-3 text-sm font-semibold">
        {title}
      </h2>
      <div className="space-y-4 rounded-xl border border-border-subtle bg-neutral-soft/30 p-4">
        {parent && (
          <Link
            to={getPostBoutContextPath(parent)}
            className="block space-y-2 rounded-sm hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand-border"
          >
            <PostBoutBadges
              context={{ ...context, role: parent.role, round: null, bountyBudget: null }}
              snapshotAt={snapshotAt}
            />
            <p lang={parent.lang} className="line-clamp-2 text-sm leading-5 font-medium">
              {parent.title}
            </p>
          </Link>
        )}
        {roundState && (
          <p className="text-xs font-medium text-muted-foreground">
            {rewardSubmissionsClosed
              ? ui('editor.rewardSubmissionsClosed')
              : statusLabels[roundState]}
          </p>
        )}
        {rewardSubmissionsClosed && <RewardSubmissionClosedNotice compact />}
        {(budget || maxAward || context.season) && (
          <dl className="space-y-2 text-xs">
            {budget && (
              <SummaryRow
                label={ui(
                  rewardSubmissionsClosed
                    ? 'editor.rewardClosedTotalBudget'
                    : 'editor.rewardTotalBudget',
                )}
              >
                {budget}
              </SummaryRow>
            )}
            {maxAward && (
              <SummaryRow label={ui('editor.rewardMaxAward')}>{maxAward}</SummaryRow>
            )}
            {context.season && (
              <SummaryRow label={ui('editor.rewardSeason')}>
                {context.season.name}
              </SummaryRow>
            )}
          </dl>
        )}
        {reward && (
          <SignalRewardConditionsDialog
            key={reward.id}
            bounty={{ ...reward, status: context.round!.status }}
            snapshotAt={snapshotAt}
            referenceKind={context.role}
            description={null}
          >
            <DialogTrigger
              appearance="outline"
              tone="neutral"
              size="sm"
              className="w-full"
            >
              <RewardGuideIcon aria-hidden="true" />
              {ui('editor.rewardConditions')}
            </DialogTrigger>
          </SignalRewardConditionsDialog>
        )}
        {isSignal && parent && (
          <Link
            to={connectedPostsPath(parent.id)}
            className="inline-flex text-xs font-medium text-brand-text hover:underline"
          >
            {ui('posts.sidePanelViewConnections')}
          </Link>
        )}
      </div>
    </section>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  );
}
