import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import {
  ParticipationChoiceBadge,
  ParticipationChoiceResult,
} from '~/components/domain/post/participation-choice';
import { ActivityIcon, BoutIcon, MissionIcon } from '~/components/icons';
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';
import { Button } from '~/components/ui/primitives/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '~/components/ui/primitives/collapsible';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from '~/components/ui/primitives/tabs';
import type {
  ActivityEntry,
  ActivityPageData,
  ActivityQuery,
  ActivityReward,
  ActivityRewardTotal,
  ActivitySubmission,
  ActivityTarget,
} from '~/lib/activity/types';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiTranslation } from '~/lib/i18n';
import { formatLeaderboardAmount } from '~/lib/leaderboard/queries';
import { BOUT_CLAIM_PATH } from '~/lib/rewards/bout-claim';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { ActivityAppealDialog } from './activity-appeal-dialog';

const statuses = [
  'all',
  'submitted',
  'reviewing',
  'results',
  'completed',
  'draft',
  'withdrawn',
] as const;
const verdicts = [
  'ACCEPTED',
  'DUPLICATE',
  'INSUFFICIENT_EVIDENCE',
  'INELIGIBLE',
  'REJECTED',
  'MANUAL_REVIEW',
];
const linkClass =
  'rounded-sm outline-none transition-colors hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring';

function TargetBadge({ target }: { target: ActivityTarget }) {
  const ui = useUiTranslation();
  const Icon = target.kind === 'MISSION' ? MissionIcon : BoutIcon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${target.kind === 'MISSION' ? 'bg-transparent text-brand-text ring-1 ring-brand-border ring-inset' : 'bg-brand-soft text-brand-text'}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {ui(target.kind === 'MISSION' ? 'posts.boutRoleMission' : 'posts.boutRoleTopic')}
    </span>
  );
}

function TargetTitle({ target }: { target: ActivityTarget }) {
  const ui = useUiTranslation();
  const title = target.title || ui('activity.unavailablePost');
  return (
    <h3 className="text-base leading-6 font-semibold wrap-anywhere">
      {target.href ? (
        <Link to={target.href} className={linkClass}>
          {title}
        </Link>
      ) : (
        title
      )}
    </h3>
  );
}

function Amount({
  reward,
  language,
  signed = false,
}: {
  reward: ActivityRewardTotal;
  language: string;
  signed?: boolean;
}) {
  const negative = reward.amountUnits.startsWith('-');
  const amount = formatLeaderboardAmount(
    negative ? reward.amountUnits.slice(1) : reward.amountUnits,
    reward.unitDecimals,
    language,
  );
  const prefix = negative ? '−' : signed && BigInt(reward.amountUnits) > 0n ? '+' : '';
  return (
    <span className="wrap-anywhere tabular-nums">
      {prefix}
      {amount}{' '}
      <span className="inline-block text-xs font-normal text-muted-foreground">
        {reward.unitSymbol}
      </span>
    </span>
  );
}

function DiscoverButton() {
  const ui = useUiTranslation();
  return (
    <Button appearance="soft" nativeButton={false} render={<Link to="/explore" />}>
      {ui('activity.discover')}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Button>
  );
}

function Summary({ data }: { data: ActivityPageData }) {
  const ui = useUiTranslation();
  const count = (n: number) => new Intl.NumberFormat(data.scope.language).format(n);
  return (
    <dl className="grid grid-cols-2 gap-y-4 rounded-2xl border border-border-subtle bg-surface-raised p-4 @min-[600px]:grid-cols-4 @min-[600px]:p-5">
      <div className="min-w-0 px-1">
        <dt className="text-xs text-muted-foreground">{ui('activity.inProgress')}</dt>
        <dd className="mt-2 text-2xl font-semibold tabular-nums">
          {count(data.summary.inProgressCount)}
        </dd>
      </div>
      <div className="min-w-0 border-l border-border-subtle pl-5">
        <dt className="text-xs text-muted-foreground">{ui('activity.draftCount')}</dt>
        <dd className="mt-2 text-2xl font-semibold tabular-nums">
          {count(data.summary.draftCount)}
        </dd>
      </div>
      <div className="min-w-0 border-t border-border-subtle px-1 pt-4 @min-[600px]:border-t-0 @min-[600px]:border-l @min-[600px]:pt-0 @min-[600px]:pl-5">
        <dt className="text-xs text-muted-foreground">
          {ui('activity.provisionalReward')}
        </dt>
        <SummaryRewardAmounts
          data={data}
          rewards={data.summary.provisionalRewardTotals ?? []}
          emptyLabel={ui('activity.noProvisionalReward')}
        />
      </div>
      <div className="min-w-0 border-t border-l border-border-subtle pt-4 pl-5 @min-[600px]:border-t-0 @min-[600px]:pt-0">
        <dt className="text-xs text-muted-foreground">
          {ui('activity.confirmedReward')}
        </dt>
        <SummaryRewardAmounts
          data={data}
          rewards={data.summary.rewardTotals}
          emptyLabel={ui('activity.noConfirmedReward')}
        />
      </div>
    </dl>
  );
}

function SummaryRewardAmounts({
  data,
  rewards,
  emptyLabel,
}: {
  data: ActivityPageData;
  rewards: ActivityRewardTotal[];
  emptyLabel: string;
}) {
  return (
    <dd className="mt-2 space-y-2">
      {rewards.length ? (
        rewards.map((reward) => (
          <div key={reward.seasonId}>
            {data.query.season === 'all' && (
              <p className="text-xs text-muted-foreground">{reward.seasonTitle}</p>
            )}
            <p className="text-xl font-semibold">
              <Amount reward={reward} language={data.scope.language} />
            </p>
          </div>
        ))
      ) : data.season ? (
        <span className="text-xl font-semibold">
          <Amount
            reward={{
              seasonId: data.season.id,
              seasonTitle: data.season.title,
              unitSymbol: data.season.unitSymbol,
              unitDecimals: data.season.unitDecimals,
              amountUnits: '0',
            }}
            language={data.scope.language}
          />
        </span>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      )}
    </dd>
  );
}

export function ActivityRewardDetails({
  reward,
  language,
}: {
  reward: ActivityReward;
  language: string;
}) {
  const ui = useUiTranslation();
  const dates = useClientDateTime(language);
  return (
    <div className="space-y-4">
      <dl className="space-y-2 text-sm">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
          <dt>{ui('activity.baseReward')}</dt>
          <dd className="font-medium text-foreground">
            <Amount
              reward={{ ...reward, amountUnits: reward.baseAmountUnits }}
              language={language}
            />
          </dd>
        </div>
        {reward.adjustmentUnits !== '0' && (
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
            <dt>{ui('activity.adjustment')}</dt>
            <dd className="font-medium text-foreground">
              <Amount
                reward={{ ...reward, amountUnits: reward.adjustmentUnits }}
                language={language}
                signed
              />
            </dd>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border-subtle pt-2">
          <dt>{ui('activity.totalReward')}</dt>
          <dd className="font-semibold text-foreground">
            <Amount reward={reward} language={language} />
          </dd>
        </div>
      </dl>
      <div className="space-y-1 text-xs text-muted-foreground">
        <p>{reward.seasonTitle}</p>
        <p>{ui('activity.confirmedAt', { date: dates.format(reward.finalizedAt) })}</p>
        {reward.submissionVersion !== null && (
          <p>{ui('activity.version', { version: reward.submissionVersion })}</p>
        )}
      </div>
      {reward.reason && <p className="text-sm whitespace-pre-wrap">{reward.reason}</p>}
      {reward.adjustments.length > 0 && (
        <ul className="space-y-2 border-t border-border-subtle pt-3 text-xs">
          {reward.adjustments.map((adjustment) => (
            <li key={adjustment.id} className="flex flex-wrap justify-between gap-2">
              <span>
                {ui('activity.adjustedAt', { date: dates.format(adjustment.appliedAt) })}
              </span>
              <Amount
                reward={{ ...reward, amountUnits: adjustment.deltaUnits }}
                language={language}
                signed
              />
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        {ui('activity.confirmedExplanation')}
      </p>
    </div>
  );
}

function SubmissionAppealDetails({
  submission,
  language,
}: {
  submission: ActivitySubmission;
  language: string;
}) {
  const ui = useUiTranslation();
  const dates = useClientDateTime(language);
  const appeal = submission.appeal;
  if (!appeal) return null;
  return (
    <div className="space-y-1 border-t border-border-subtle pt-3 text-xs text-muted-foreground">
      <p className="font-medium text-foreground">
        {ui(`activity.appealStatus_${appeal.status}`)}
      </p>
      <p>{ui('activity.appealReceivedAt', { date: dates.format(appeal.createdAt) })}</p>
      <p className="wrap-anywhere whitespace-pre-wrap">{appeal.reason}</p>
      {appeal.resolution && (
        <p className="wrap-anywhere whitespace-pre-wrap">
          {ui('activity.appealResolution')} · {appeal.resolution}
        </p>
      )}
      {appeal.resolvedAt && (
        <p>
          {ui('activity.appealResolvedAt', { date: dates.format(appeal.resolvedAt) })}
        </p>
      )}
    </div>
  );
}

function SubmissionDecisionDetails({
  submission,
  language,
}: {
  submission: ActivitySubmission;
  language: string;
}) {
  const ui = useUiTranslation();
  const decision = submission.decision;
  if (!decision) return null;
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <p className="font-medium text-foreground">
          {ui(
            decision.stage === 'FINAL'
              ? 'activity.reviewResult'
              : 'activity.provisionalReview',
          )}
          {verdicts.includes(decision.verdict)
            ? ` · ${ui(`activity.verdict_${decision.verdict}`)}`
            : ''}
        </p>
        <p className="text-muted-foreground">
          {ui('activity.reviewScore')} ·{' '}
          {ui('activity.score', {
            score: new Intl.NumberFormat(language, {
              maximumFractionDigits: 2,
            }).format(decision.scoreBps / 100),
          })}
        </p>
      </div>
      {decision.rationale && (
        <p className="leading-6 wrap-anywhere whitespace-pre-wrap">
          {decision.rationale}
        </p>
      )}
    </div>
  );
}

export function ActivityEntryDetails({
  entry,
  language,
  showPostLink = true,
}: {
  entry: ActivityEntry;
  language: string;
  showPostLink?: boolean;
}) {
  const ui = useUiTranslation();
  const dates = useClientDateTime(language);
  const latestReviews = entry.submissions.filter(
    (submission) => submission.isLatest && submission.decision,
  );
  return (
    <div className="space-y-5">
      {entry.kind === 'draft' && (
        <div>
          <h4 className="text-xs text-muted-foreground">{ui('activity.myDraft')}</h4>
          <p className="mt-1 font-medium wrap-anywhere text-foreground">
            {entry.title || entry.excerpt || ui('activity.untitled')}
          </p>
          {entry.title && entry.excerpt && (
            <p className="mt-1 line-clamp-3 text-sm wrap-anywhere">{entry.excerpt}</p>
          )}
          <p className="mt-2 text-xs">{ui('activity.draftPrivate')}</p>
        </div>
      )}
      {latestReviews.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">
            {ui('activity.reviewOpinion')}
          </h4>
          {latestReviews.map((submission) => (
            <div key={submission.id} className="space-y-3">
              {latestReviews.length > 1 && (
                <p className="text-xs text-muted-foreground">
                  {submission.seasonTitle}
                  {submission.bountyTitle ? ` · ${submission.bountyTitle}` : ''}
                  {' · '}
                  {ui('activity.version', { version: submission.version })}
                </p>
              )}
              <SubmissionDecisionDetails submission={submission} language={language} />
              <SubmissionAppealDetails submission={submission} language={language} />
            </div>
          ))}
        </section>
      )}
      {entry.submissions.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">
            {entry.hasMoreSubmissions
              ? ui('activity.recentHistory', { count: entry.submissions.length })
              : ui('activity.history')}
          </h4>
          <ol className="divide-y divide-border-subtle">
            {entry.submissions.map((submission) => (
              <li key={submission.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">
                    {ui('activity.version', { version: submission.version })}
                    {submission.isLatest && (
                      <span className="ml-2 text-brand-text">
                        {ui('activity.latestVersion')}
                      </span>
                    )}
                  </span>
                  <time dateTime={submission.submittedAt}>
                    {dates.format(submission.submittedAt)}
                  </time>
                </div>
                {submission.choice && (
                  <ParticipationChoiceBadge
                    choice={submission.choice}
                    language={language}
                  />
                )}
                <p className="text-xs wrap-anywhere">
                  {submission.seasonTitle}
                  {submission.bountyTitle ? ` · ${submission.bountyTitle}` : ''}
                </p>
                {(!submission.isLatest || !submission.decision) && (
                  <>
                    <SubmissionDecisionDetails
                      submission={submission}
                      language={language}
                    />
                    <SubmissionAppealDetails
                      submission={submission}
                      language={language}
                    />
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {entry.rewards.length > 0 ? (
        <section className="space-y-4">
          <h4 className="font-semibold text-foreground">
            {ui('activity.rewardBreakdown')}
          </h4>
          {entry.rewards.map((reward) => (
            <ActivityRewardDetails key={reward.id} reward={reward} language={language} />
          ))}
        </section>
      ) : (
        entry.kind !== 'draft' &&
        entry.status !== 'results' && (
          <p className="text-sm">
            {ui(
              entry.rewardState === 'none'
                ? 'activity.noRewardExplanation'
                : entry.rewardState === 'notApplicable'
                  ? 'activity.freeParticipationDescription'
                  : entry.status === 'completed'
                    ? 'activity.settlementPendingExplanation'
                    : 'activity.rewardPendingExplanation',
            )}
          </p>
        )
      )}
      <div className="flex flex-wrap gap-2">
        {showPostLink && entry.href && (
          <Button
            size="sm"
            appearance="outline"
            tone="neutral"
            nativeButton={false}
            render={<Link to={entry.href} />}
          >
            {ui('activity.viewPost')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}
        {entry.target.href && (
          <Button
            size="sm"
            appearance="ghost"
            tone="neutral"
            nativeButton={false}
            render={<Link to={entry.target.href} />}
          >
            {ui('activity.viewOriginal')}
          </Button>
        )}
      </div>
    </div>
  );
}

export function ActivityReviewResult({
  submission,
  language,
  targetTitle,
  onAppealSubmitted,
  showContext = false,
}: {
  submission: ActivitySubmission;
  language: string;
  targetTitle: string;
  onAppealSubmitted?: () => void;
  showContext?: boolean;
}) {
  const ui = useUiTranslation();
  const dates = useClientDateTime(language);
  const decision = submission.decision;
  if (
    !decision ||
    !verdicts.includes(decision.verdict) ||
    decision.verdict === 'MANUAL_REVIEW'
  )
    return null;
  const final = decision.stage === 'FINAL';
  const appeal = submission.appeal;
  const appealPending =
    appeal && (appeal.status === 'OPEN' || appeal.status === 'REVIEWING');
  const positive =
    !final &&
    submission.projectedReward &&
    BigInt(submission.projectedReward.amountUnits) > 0n;
  return (
    <section
      className="space-y-3"
      aria-label={ui(final ? 'activity.reviewResult' : 'activity.filter_results')}
    >
      {showContext && (
        <p className="text-xs wrap-anywhere text-muted-foreground">
          {submission.seasonTitle}
          {submission.bountyTitle ? ` · ${submission.bountyTitle}` : ''}
          {' · '}
          {ui('activity.version', { version: submission.version })}
        </p>
      )}
      {final ? (
        <p className="text-sm font-medium">
          <span className="text-muted-foreground">{ui('activity.reviewResult')}</span>
          {' · '}
          {ui(`activity.verdict_${decision.verdict}`)}
        </p>
      ) : (
        <div
          className={`flex min-w-0 flex-col gap-3 rounded-xl p-4 @min-[520px]:flex-row @min-[520px]:items-center @min-[520px]:justify-between @min-[520px]:gap-6 ${positive ? 'bg-brand-soft/55' : 'bg-neutral-soft/65'}`}
        >
          <div className="min-w-0">
            <p
              className={`text-xs font-medium ${positive ? 'text-brand-text' : 'text-muted-foreground'}`}
            >
              {ui('activity.provisionalReward')}
            </p>
            {submission.projectedReward ? (
              <p
                className={`mt-1 text-3xl leading-tight font-semibold tracking-tight @min-[520px]:text-4xl ${positive ? 'text-brand-text' : 'text-foreground'}`}
              >
                <Amount reward={submission.projectedReward} language={language} />
              </p>
            ) : (
              <p className="mt-2 text-base font-medium">
                {ui('activity.provisionalRewardPending')}
              </p>
            )}
          </div>
          <div className="min-w-0 border-t border-border-subtle pt-3 @min-[520px]:max-w-72 @min-[520px]:border-t-0 @min-[520px]:pt-0">
            <p className="text-sm font-semibold">
              {ui(`activity.verdict_${decision.verdict}`)}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {ui('activity.provisionalShortExplanation')}
            </p>
          </div>
        </div>
      )}
      {submission.choice && (
        <ParticipationChoiceResult choice={submission.choice} language={language} />
      )}
      {!final && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="min-w-0 space-y-1">
            {decision.appealDeadlineAt && (
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                <span className="text-xs text-muted-foreground">
                  {ui('activity.appealDeadline')}
                </span>
                <time
                  className="font-semibold wrap-anywhere text-foreground tabular-nums"
                  dateTime={decision.appealDeadlineAt}
                >
                  {dates.format(decision.appealDeadlineAt)}
                </time>
              </p>
            )}
            {appeal ? (
              <p role="status" className="text-xs font-medium text-brand-text">
                {ui(`activity.appealStatus_${appeal.status}`)}
              </p>
            ) : !submission.canAppeal &&
              submission.appealUnavailableReason === 'deadlinePassed' ? (
              <p className="text-xs text-muted-foreground">
                {ui('activity.appealExpiredAwaitingFinal')}
              </p>
            ) : null}
          </div>
          <ActivityAppealDialog
            submission={submission}
            targetTitle={targetTitle}
            onSubmitted={onAppealSubmitted}
          />
        </div>
      )}
      {final && appeal && (
        <p
          role="status"
          className={`text-xs ${appealPending ? 'text-brand-text' : 'text-muted-foreground'}`}
        >
          {ui(`activity.appealStatus_${appeal.status}`)}
        </p>
      )}
    </section>
  );
}

function EntryCard({
  entry,
  language,
  onAppealSubmitted,
  focused = false,
}: {
  entry: ActivityEntry;
  focused?: boolean;
  language: string;
  onAppealSubmitted?: () => void;
}) {
  const ui = useUiTranslation();
  const dates = useClientDateTime(language);
  const rewarded =
    entry.status === 'completed' &&
    entry.rewards.some((reward) => BigInt(reward.amountUnits) > 0n);
  // Latest is scoped to a reward round. Keep each result and appeal separate,
  // especially when one contribution has participated in more than one season.
  const reviewResults = entry.submissions.filter(
    (submission) =>
      submission.isLatest &&
      submission.decision &&
      verdicts.includes(submission.decision.verdict) &&
      submission.decision.verdict !== 'MANUAL_REVIEW',
  );
  const hasProvisionalResult = reviewResults.some(
    (submission) => submission.decision?.stage === 'PROVISIONAL',
  );
  const postLink = entry.kind === 'draft' ? entry.resumeHref : entry.href;
  return (
    <article
      id={`activity-entry-${entry.id}`}
      tabIndex={focused ? -1 : undefined}
      data-activity-focused={focused || undefined}
      className={`@container my-4 min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border border-border-subtle bg-surface-raised outline-none ${focused ? 'ring-2 ring-brand/40' : ''}`}
    >
      <div className="space-y-4 p-4 @min-[520px]:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <TargetBadge target={entry.target} />
            <ParticipationChoiceBadge choice={entry.choice} language={language} />
            <span
              className={`text-xs ${rewarded || entry.status === 'results' ? 'text-brand-text' : 'text-muted-foreground'}`}
            >
              {ui(
                rewarded ? 'activity.status_rewarded' : `activity.status_${entry.status}`,
              )}
            </span>
          </div>
          <div className="mt-3">
            <TargetTitle target={entry.target} />
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm leading-6 wrap-anywhere text-muted-foreground">
            <span className="mr-1.5 inline-flex items-center rounded-md bg-neutral-soft px-1.5 py-0.5 align-middle text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground">
              {ui(entry.kind === 'draft' ? 'activity.myDraft' : 'activity.myPost')}
            </span>
            {entry.title ||
              entry.excerpt ||
              ui(
                entry.kind === 'signal' && !entry.href
                  ? 'activity.unavailablePost'
                  : 'activity.untitled',
              )}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {ui(entry.kind === 'draft' ? 'activity.savedAt' : 'activity.submittedAt', {
              date: dates.format(entry.updatedAt),
            })}
          </p>
        </div>
        {reviewResults.map((submission) => (
          <ActivityReviewResult
            key={submission.id}
            submission={submission}
            language={language}
            targetTitle={entry.target.title || ui('activity.untitled')}
            onAppealSubmitted={onAppealSubmitted}
            showContext={reviewResults.length > 1}
          />
        ))}
        {entry.kind !== 'draft' &&
          (entry.rewards.length > 0 ? (
            <div className="space-y-3">
              {entry.rewards.map((reward) => (
                <div
                  key={reward.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-soft/65 p-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      {ui('activity.confirmedReward')}
                    </p>
                    <p className="mt-1 text-3xl leading-tight font-semibold tracking-tight">
                      <Amount reward={reward} language={language} />
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">{reward.seasonTitle}</p>
                </div>
              ))}
            </div>
          ) : (
            !hasProvisionalResult && (
              <p className="rounded-xl bg-neutral-soft/65 px-4 py-3 text-sm text-muted-foreground">
                {ui(
                  entry.rewardState === 'none'
                    ? 'activity.noReward'
                    : entry.rewardState === 'notApplicable'
                      ? 'activity.freeParticipation'
                      : entry.status === 'completed'
                        ? 'activity.settlementPending'
                        : entry.status === 'withdrawn'
                          ? 'activity.status_withdrawn'
                          : 'activity.rewardAfterReview',
                )}
              </p>
            )
          ))}
      </div>
      <Accordion
        defaultValue={[]}
        className="rounded-none border-0 border-t border-border-subtle bg-transparent shadow-none"
      >
        <AccordionItem value="details" className="data-open:bg-transparent">
          <div className="flex flex-wrap items-center justify-between gap-x-2 pr-3">
            <AccordionHeader
              className="min-w-0 flex-1"
              render={(props) => <h4 {...props}>{props.children}</h4>}
            >
              <AccordionTrigger
                className="min-h-12 gap-2 px-4 text-xs font-medium @min-[520px]:px-5 @min-[520px]:text-sm"
                indicator={
                  <ChevronDown
                    className="size-4 shrink-0 transition-transform group-data-[panel-open]/accordion-trigger:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                }
              >
                {ui('activity.reviewParticipationDetails')}
              </AccordionTrigger>
            </AccordionHeader>
            {postLink && (
              <Button
                size="sm"
                appearance="ghost"
                tone="neutral"
                className="my-1 min-h-10 max-w-full text-xs whitespace-normal @min-[520px]:text-sm"
                nativeButton={false}
                render={<Link to={postLink} />}
              >
                {ui(entry.kind === 'draft' ? 'activity.resume' : 'activity.viewPost')}
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Button>
            )}
          </div>
          <AccordionPanel>
            <AccordionContent className="border-t border-border-subtle px-4 pt-4 @min-[520px]:px-5">
              <ActivityEntryDetails
                entry={entry}
                language={language}
                showPostLink={false}
              />
            </AccordionContent>
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </article>
  );
}

function RewardCard({
  reward,
  language,
  focused = false,
}: {
  reward: ActivityReward;
  language: string;
  focused?: boolean;
}) {
  const ui = useUiTranslation();
  const dates = useClientDateTime(language);
  return (
    <article
      id={`activity-reward-${reward.id}`}
      tabIndex={focused ? -1 : undefined}
      data-activity-focused={focused || undefined}
      className={`scroll-mt-24 space-y-3 border-b border-border-subtle py-5 outline-none ${focused ? 'rounded-xl ring-2 ring-brand/40' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TargetBadge target={reward.target} />
        <p className="text-base font-semibold">
          <Amount reward={reward} language={language} />
        </p>
      </div>
      <TargetTitle target={reward.target} />
      <p className="line-clamp-2 text-sm text-muted-foreground">
        {reward.postHref ? (
          <Link className={linkClass} to={reward.postHref}>
            {reward.postTitle || ui('activity.untitled')}
          </Link>
        ) : (
          reward.postTitle || ui('activity.unavailablePost')
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        {reward.seasonTitle} ·{' '}
        {ui('activity.confirmedAt', { date: dates.format(reward.finalizedAt) })}
      </p>
      <Collapsible className="rounded-none border-0 bg-transparent data-open:border-transparent">
        <CollapsibleTrigger
          className="w-auto gap-1 px-0 py-1 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-brand-text data-panel-open:bg-transparent"
          indicator={<ChevronDown className="size-3.5" aria-hidden="true" />}
        >
          {ui('activity.rewardDetails')}
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <CollapsibleContent className="mt-3 rounded-xl border border-border-subtle bg-surface-raised p-4">
            <ActivityRewardDetails reward={reward} language={language} />
          </CollapsibleContent>
        </CollapsiblePanel>
      </Collapsible>
    </article>
  );
}

function EmptyActivity({ data }: { data: ActivityPageData }) {
  const ui = useUiTranslation();
  const kind =
    data.query.tab === 'rewards'
      ? 'Reward'
      : data.query.status === 'draft'
        ? 'Draft'
        : data.query.status !== 'all'
          ? 'Filter'
          : '';
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-4 py-12 text-center">
      <ActivityIcon className="mb-4 size-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-base font-semibold">{ui(`activity.empty${kind}Title`)}</h2>
      <p className="mt-2 mb-5 max-w-sm text-sm leading-6 text-muted-foreground">
        {ui(`activity.empty${kind}Description`)}
      </p>
      <DiscoverButton />
    </div>
  );
}

export function ActivityContent({
  data,
  loading = false,
  onQueryChange,
  onAppealSubmitted,
}: {
  data: ActivityPageData;
  loading?: boolean;
  onQueryChange: (changes: Partial<ActivityQuery>) => void;
  onAppealSubmitted?: () => void;
}) {
  const ui = useUiTranslation();
  if (!data.scope.viewerId) return <ActivityLogin />;
  const seasonOptions = [
    ...data.seasons.map((season) => ({ value: season.slug, label: season.title })),
    { value: 'all', label: ui('activity.allSeasons') },
  ];
  return (
    <div className="space-y-6" aria-busy={loading}>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="shrink-0 text-2xl font-bold tracking-tight">
            {ui('activity.title')}
          </h1>
          <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-3 text-xs">
            <Select
              items={seasonOptions}
              value={data.query.season === 'all' ? 'all' : (data.season?.slug ?? 'all')}
              onValueChange={(season) => {
                if (season !== null) onQueryChange({ season, page: 1 });
              }}
              disabled={loading}
            >
              <SelectTrigger size="sm" aria-label={ui('activity.selectSeason')}>
                <SelectValue />
              </SelectTrigger>
              <SelectPortal>
                <SelectPositioner sideOffset={6} align="end" alignItemWithTrigger={false}>
                  <SelectPopup>
                    <SelectList>
                      {seasonOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <SelectItemText>{option.label}</SelectItemText>
                          <SelectItemIndicator />
                        </SelectItem>
                      ))}
                    </SelectList>
                  </SelectPopup>
                </SelectPositioner>
              </SelectPortal>
            </Select>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{ui('activity.subtitle')}</p>
      </header>
      <Summary data={data} />
      <div className="flex justify-end">
        <Button
          appearance="outline"
          nativeButton={false}
          render={<Link to={BOUT_CLAIM_PATH} />}
        >
          {ui('activity.claimTitle')}
        </Button>
      </div>
      <Tabs
        value={data.query.tab}
        onValueChange={(value) =>
          onQueryChange({
            tab: value === 'rewards' ? 'rewards' : 'participation',
            page: 1,
          })
        }
        appearance="underline"
        tone="neutral"
        size="lg"
      >
        <TabsList aria-label={ui('activity.recordTabs')} className="w-full">
          <TabsTab value="participation" disabled={loading}>
            {ui('activity.participation')}
            <span className="ml-1 text-xs text-muted-foreground tabular-nums">
              {data.summary.participationCount}
            </span>
          </TabsTab>
          <TabsTab value="rewards" disabled={loading}>
            {ui('activity.rewards')}
            <span className="ml-1 text-xs text-muted-foreground tabular-nums">
              {data.summary.confirmedRewardCount}
            </span>
          </TabsTab>
          <TabsIndicator />
        </TabsList>
        <div className="grid min-w-0 overflow-hidden">
          <TabsPanel
            value="participation"
            className={data.query.tab === 'participation' ? 'pt-4' : 'hidden'}
          >
            <div
              aria-label={ui('activity.statusFilter')}
              className="mb-1 flex [scrollbar-width:thin] gap-2 overflow-x-auto pb-2 @min-[600px]:flex-wrap"
            >
              {statuses.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  appearance={data.query.status === status ? 'solid' : 'outline'}
                  tone="neutral"
                  aria-pressed={data.query.status === status}
                  disabled={loading}
                  onClick={() => onQueryChange({ status, page: 1 })}
                  className="h-10 shrink-0 rounded-full px-4 shadow-none @min-[600px]:h-8"
                >
                  {ui(`activity.filter_${status}`)}
                  {(data.summary.statusCounts?.[status] ?? 0) > 0 && (
                    <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft px-1.5 text-xs leading-5 text-brand-text tabular-nums">
                      {new Intl.NumberFormat(data.scope.language).format(
                        data.summary.statusCounts[status],
                      )}
                    </span>
                  )}
                </Button>
              ))}
            </div>
            {data.entries.length ? (
              data.entries.map((entry) => (
                <EntryCard
                  key={entry.id}
                  entry={entry}
                  focused={data.focus?.entryId === entry.id}
                  language={data.scope.language}
                  onAppealSubmitted={onAppealSubmitted}
                />
              ))
            ) : (
              <EmptyActivity data={data} />
            )}
          </TabsPanel>
          <TabsPanel
            value="rewards"
            className={data.query.tab === 'rewards' ? 'pt-1' : 'hidden'}
          >
            {data.rewards.length ? (
              data.rewards.map((reward) => (
                <RewardCard
                  key={reward.id}
                  reward={reward}
                  focused={data.focus?.rewardId === reward.id}
                  language={data.scope.language}
                />
              ))
            ) : (
              <EmptyActivity data={data} />
            )}
          </TabsPanel>
        </div>
      </Tabs>
      {(data.hasPreviousPage || data.hasNextPage) && (
        <nav
          aria-label={ui('activity.pagination')}
          className="flex items-center justify-between gap-3"
        >
          <Button
            size="sm"
            appearance="outline"
            tone="neutral"
            disabled={!data.hasPreviousPage || loading}
            onClick={() => onQueryChange({ page: data.query.page - 1 })}
          >
            <ChevronLeft aria-hidden="true" />
            {ui('activity.previous')}
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {ui('activity.page', {
              page: data.query.page,
              pages: Math.ceil(data.totalCount / data.pageSize),
            })}
          </span>
          <Button
            size="sm"
            appearance="outline"
            tone="neutral"
            disabled={!data.hasNextPage || loading}
            onClick={() => onQueryChange({ page: data.query.page + 1 })}
          >
            {ui('activity.next')}
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}

function ActivityListSkeleton() {
  const ui = useUiTranslation();
  return (
    <div role="status" className="divide-y divide-border-subtle">
      <span className="sr-only">{ui('activity.loading')}</span>
      {[0, 1, 2].map((id) => (
        <div key={id} className="space-y-3 py-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
  );
}

export function ActivitySkeleton() {
  const ui = useUiTranslation();
  return (
    <div aria-busy="true" className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{ui('activity.title')}</h1>
      <div className="grid grid-cols-2 gap-4 rounded-2xl border border-border-subtle p-5 @min-[600px]:grid-cols-4">
        {[0, 1, 2, 3].map((id) => (
          <div key={id} className="space-y-3">
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-7 w-3/5" />
          </div>
        ))}
      </div>
      <ActivityListSkeleton />
    </div>
  );
}

export function ActivityLogin() {
  const ui = useUiTranslation();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{ui('activity.title')}</h1>
      <div className="flex min-h-80 flex-col items-center justify-center px-4 py-12 text-center">
        <ActivityIcon className="mb-5 size-8 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-base font-semibold">{ui('activity.loginTitle')}</h2>
        <p className="mt-2 mb-5 max-w-sm text-sm leading-6 text-muted-foreground">
          {ui('activity.loginDescription')}
        </p>
        <Button appearance="soft" onClick={openLoginDialog}>
          {ui('activity.login')}
        </Button>
      </div>
    </div>
  );
}

export function ActivityError({
  retry,
  loading = false,
  unavailable = false,
}: {
  retry: () => void;
  loading?: boolean;
  unavailable?: boolean;
}) {
  const ui = useUiTranslation();
  return (
    <div role="alert" className="space-y-3 py-16 text-center">
      <ActivityIcon className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
      <h1 className="text-base font-semibold">
        {ui(unavailable ? 'activity.unavailableTitle' : 'activity.errorTitle')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {ui(
          unavailable ? 'activity.unavailableDescription' : 'activity.errorDescription',
        )}
      </p>
      {unavailable ? (
        <Button
          appearance="outline"
          tone="neutral"
          nativeButton={false}
          render={<Link to="/activity" />}
        >
          {ui('activity.backToActivity')}
        </Button>
      ) : (
        <Button appearance="outline" tone="neutral" loading={loading} onClick={retry}>
          {ui('activity.retry')}
        </Button>
      )}
    </div>
  );
}
