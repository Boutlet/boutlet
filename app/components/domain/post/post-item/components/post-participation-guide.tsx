import { useId, useState } from 'react';
import { Link } from 'react-router';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import {
  ParticipationChoiceResult,
  ParticipationChoiceSelector,
} from '~/components/domain/post/participation-choice';
import { RewardSubmissionClosedNotice } from '~/components/domain/post/reward-submission-closed-notice';
import { SignalIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useRewardSubmissionClosed } from '~/hooks/use-reward-submission-state';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  signalComposePath,
  type SignalComposeTarget,
} from '~/lib/posts/compose/signal-compose';
import { getPostParticipationGuideReward } from '~/lib/posts/post-participation-guide';
import {
  postRewardSubmissionSource,
  rewardSubmissionDeadline,
} from '~/lib/posts/reward-submission-state';

import { PostRewardConditions } from './post-reward-conditions';

/** A detail-only introduction; reward intake never disables writing a Signal. */
export function PostParticipationGuide({
  context,
  target,
  snapshotAt,
}: {
  context: PostBoutContext;
  target: SignalComposeTarget;
  snapshotAt: number;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const dates = useClientDateTime(language);
  const titleId = useId();
  const [selection, setSelection] = useState<{
    versionId: string;
    optionId: string | null;
  } | null>(null);
  const choice = context.choice;
  const selectedOptionId =
    selection?.versionId === choice?.versionId
      ? (selection?.optionId ?? null)
      : (choice?.selectedOptionId ?? null);
  const choiceRequired = Boolean(choice?.selectionRequired && !selectedOptionId);
  const reward = getPostParticipationGuideReward(context);
  const closed = useRewardSubmissionClosed(
    postRewardSubmissionSource(context),
    snapshotAt,
  );
  const deadline = rewardSubmissionDeadline(reward.bounty);
  const deadlineIso = deadline === null ? null : new Date(deadline).toISOString();
  const state = closed ? 'closed' : reward.kind === 'reward' ? 'open' : reward.kind;
  const participationAction = (
    <Button
      nativeButton={false}
      render={
        <Link
          to={signalComposePath(
            target,
            choice ? { versionId: choice.versionId, selectedOptionId } : undefined,
          )}
        />
      }
      disabled={choiceRequired}
      appearance="solid"
      tone="brand"
      size="lg"
      className="w-full t:w-auto"
    >
      <SignalIcon aria-hidden="true" />
      {ui(
        choice
          ? selectedOptionId
            ? 'posts.choiceWriteAction'
            : 'posts.choiceSelectAction'
          : 'editor.writeContribution',
      )}
    </Button>
  );
  const steps = [
    ['posts.participationGuideWrite', 'posts.participationGuideWriteDescription'],
    ['posts.participationGuideReview', 'posts.participationGuideReviewDescription'],
    ['posts.participationGuideFinal', 'posts.participationGuideFinalDescription'],
  ] as const;
  return (
    <section
      data-slot="post-detail-participation"
      data-reward-state={state}
      data-no-post-open
      aria-labelledby={titleId}
      className="pt-8"
    >
      <div className="space-y-5 rounded-2xl border border-t-2 border-border-subtle border-t-brand-border bg-surface p-5 t:p-6">
        <div className="space-y-3">
          <p
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-brand-text"
            aria-live="polite"
          >
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-current"
            />
            <span>
              {ui(
                state === 'closed'
                  ? 'posts.participationGuideClosed'
                  : state === 'open'
                    ? 'posts.participationGuideOpen'
                    : 'posts.participationGuideFree',
              )}
            </span>
            {state === 'open' && deadlineIso && (
              <span className="min-w-0 text-muted-foreground">
                {ui('editor.rewardSubmissionsEnd')}
                {' · '}
                <time dateTime={deadlineIso}>{dates.format(deadlineIso)}</time>
              </span>
            )}
          </p>
          <h2
            id={titleId}
            className="text-lg leading-snug font-semibold tracking-tight t:text-xl"
          >
            {ui('posts.participationGuideTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {ui(
              choice
                ? 'posts.choiceParticipationDescription'
                : 'posts.participationGuideDescription',
            )}
          </p>
        </div>
        {choice && (
          <div className="space-y-3">
            <ParticipationChoiceSelector
              choice={choice}
              value={selectedOptionId}
              onChange={(optionId) =>
                setSelection({ versionId: choice.versionId, optionId })
              }
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ui(state === 'open' ? 'posts.choiceRewardHint' : 'posts.choiceRecorded')}
            </p>
            {choice.resolution && (
              <ParticipationChoiceResult choice={choice} language={language} />
            )}
          </div>
        )}
        {state === 'closed' ? (
          <RewardSubmissionClosedNotice />
        ) : state === 'open' && reward.bounty ? (
          <>
            {!choice && (
              <ol
                className="flex flex-col gap-4 t:flex-row t:gap-5"
                aria-label={ui('posts.participationGuideSteps')}
              >
                {steps.map(([title, description], index) => (
                  <li
                    key={title}
                    className="flex min-w-0 flex-1 gap-3 t:flex-col t:gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-text"
                    >
                      {index + 1}
                    </span>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">{ui(title)}</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {ui(description)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <dl
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-neutral-soft/40 p-4 dark:bg-neutral-soft"
              data-slot="participation-guide-reward"
            >
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">
                  {ui('editor.rewardMaxAward')}
                </dt>
                <dd className="mt-1 text-xl font-semibold wrap-anywhere tabular-nums">
                  {reward.bounty.budget.displayMaxAward}
                </dd>
              </div>
              <div className="flex min-w-0 flex-wrap gap-x-2 text-xs text-muted-foreground">
                <dt>{ui('editor.rewardTotalBudget')}</dt>
                <dd className="font-medium wrap-anywhere tabular-nums">
                  {reward.bounty.budget.displayBudget}
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <div className="space-y-2 rounded-xl bg-neutral-soft/40 p-4 text-sm leading-relaxed text-muted-foreground dark:bg-neutral-soft">
            <p>
              {ui(
                reward.kind === 'none'
                  ? 'posts.participationGuideNoDirectReward'
                  : 'posts.participationGuideRewardUnavailable',
              )}
            </p>
            {reward.kind === 'none' && context.role === 'MISSION' && (
              <p className="text-xs">{ui('posts.participationGuideParentReward')}</p>
            )}
          </div>
        )}
        <div className="space-y-3">
          <div className="flex flex-col gap-3 t:flex-row t:flex-wrap t:items-center">
            {participationAction}
            <PostRewardConditions
              context={context}
              snapshotAt={snapshotAt}
              participationGuide
              participationAction={participationAction}
              className="w-full t:w-auto"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
