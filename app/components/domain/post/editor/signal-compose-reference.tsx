import { type ReactNode, useRef, useState } from 'react';

import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import { Markdown } from '~/components/ui/patterns/markdown';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import type {
  SignalComposeReward,
  SignalComposeRewardInfo,
} from '~/lib/posts/compose/signal-compose';

type SignalComposeReferenceProps = {
  quote: PostBoutQuote;
  reward: SignalComposeReward;
};
export function SignalComposeReference(props: SignalComposeReferenceProps) {
  return (
    <SignalComposeReferenceCard
      key={`${props.reward.status}:${props.reward.bounty?.id ?? ''}`}
      {...props}
    />
  );
}
function SignalComposeReferenceCard({ quote, reward }: SignalComposeReferenceProps) {
  const ui = useUiTranslation();
  const [open, setOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bounty = reward.status === 'AVAILABLE' ? reward.bounty : null;
  return (
    <Dialog open={open && !!bounty} onOpenChange={setOpen}>
      <PostQuotePreview
        quote={quote}
        showRoleIcon
        roleAccessory={
          bounty ? (
            <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
              <span
                data-slot="signal-reference-reward"
                title={ui('editor.rewardBudgetAmount', {
                  amount: bounty.budget.displayBudget,
                })}
                aria-label={ui('editor.rewardBudgetAmount', {
                  amount: bounty.budget.displayBudget,
                })}
                className="font-medium wrap-anywhere text-foreground/75"
              >
                {bounty.budget.displayBudget}
              </span>
              <DialogTrigger
                appearance="ghost"
                tone="neutral"
                size="xs"
                className="relative z-10 h-auto min-h-6 px-1 py-0 font-normal text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-brand-text"
              >
                {ui('editor.rewardConditions')}
              </DialogTrigger>
            </span>
          ) : reward.status === 'CHANGED' ? (
            <span className="text-xs text-muted-foreground" role="status">
              {ui('editor.rewardChangedNotice')}
            </span>
          ) : undefined
        }
      />
      {bounty && (
        <DialogContent
          size="lg"
          initialFocus={() => titleRef.current}
          className="max-h-[calc(100dvh-2rem)] t:max-h-[calc(100dvh-3rem)]"
        >
          <DialogHeader className="shrink-0">
            <DialogTitle ref={titleRef} tabIndex={-1}>
              {ui('editor.rewardConditions')}
            </DialogTitle>
            <DialogDescription>{ui('editor.rewardSubmissionInfo')}</DialogDescription>
          </DialogHeader>
          <DialogBody className="min-h-0 overflow-y-auto pr-1">
            <SignalRewardDetails bounty={bounty} referenceKind={quote.kind} />
          </DialogBody>
          <DialogFooter className="shrink-0 border-t border-border-subtle pt-4">
            <DialogClose appearance="ghost" tone="neutral">
              {ui('shared.close')}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

/** The published round selected by compose; viewing it does not record consent. */
export function SignalRewardDetails({
  bounty,
  referenceKind,
}: {
  bounty: SignalComposeRewardInfo;
  referenceKind: PostBoutQuote['kind'];
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const list = (values: string[], labels: Record<string, string>) =>
    new Intl.ListFormat(language, { style: 'short', type: 'conjunction' }).format(
      values.map((value) => labels[value]).filter(Boolean),
    );
  const actors = {
    HUMAN: ui('editor.rewardActorHuman'),
    AGENT: ui('editor.rewardActorAgent'),
  };
  const affiliations = {
    INDEPENDENT: ui('editor.rewardAffiliationIndependent'),
    PLATFORM: ui('editor.rewardAffiliationPlatform'),
    PARTNER: ui('editor.rewardAffiliationPartner'),
  };
  const evidenceKinds = {
    LINK: ui('editor.rewardEvidenceLink'),
    FILE: ui('editor.rewardEvidenceFile'),
    DATASET: ui('editor.rewardEvidenceDataset'),
    EXPERIMENT: ui('editor.rewardEvidenceExperiment'),
    ONCHAIN: ui('editor.rewardEvidenceOnchain'),
  };
  const allowedActors = list(bounty.policy.allowedAuthorKinds, actors);
  const excludedAffiliations = list(bounty.policy.excludedAffiliations, affiliations);
  const acceptedEvidenceKinds = list(bounty.policy.acceptedEvidenceKinds, evidenceKinds);
  const responsibleActor = bounty.policy.responsibleActorKind
    ? actors[bounty.policy.responsibleActorKind as keyof typeof actors]
    : null;
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(language, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date(value));
  const duration = (seconds: number) => {
    const options = [
      [86400, 'editor.rewardDurationDays'],
      [3600, 'editor.rewardDurationHours'],
      [60, 'editor.rewardDurationMinutes'],
      [1, 'editor.rewardDurationSeconds'],
    ] as const;
    const [divisor, label] = options.find(([unit]) => seconds % unit === 0)!;
    return ui(label, { count: seconds / divisor });
  };
  return (
    <div className="space-y-6" data-slot="signal-reward-details">
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">{ui('editor.rewardRoundLabel')}</p>
        <h2 className="text-base font-semibold wrap-anywhere">{bounty.title}</h2>
        {bounty.description && (
          <p className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">
            {bounty.description}
          </p>
        )}
        {bounty.awardEnvironment === 'TESTNET' && (
          <p className="text-xs text-muted-foreground">{ui('editor.rewardTestnet')}</p>
        )}
      </div>
      {referenceKind === 'MISSION' && bounty.target.kind === 'BOUT' && (
        <p className="rounded-lg bg-neutral-soft px-3 py-2 text-sm text-muted-foreground">
          {ui('editor.rewardParentBout')}
        </p>
      )}
      <dl className="grid grid-cols-1 gap-3 t:grid-cols-2">
        <div className="rounded-xl border border-border-subtle p-3">
          <dt className="text-xs text-muted-foreground">
            {ui('editor.rewardTotalBudget')}
          </dt>
          <dd className="mt-1 text-lg font-semibold wrap-anywhere">
            {bounty.budget.displayBudget}
          </dd>
        </div>
        <div className="rounded-xl border border-border-subtle p-3">
          <dt className="text-xs text-muted-foreground">{ui('editor.rewardMaxAward')}</dt>
          <dd className="mt-1 text-lg font-semibold wrap-anywhere">
            {bounty.budget.displayMaxAward}
          </dd>
        </div>
      </dl>
      <p className="text-sm text-muted-foreground">{ui('editor.rewardAwardInfo')}</p>
      <dl className="space-y-3">
        <DetailRow label={ui('editor.rewardSeason')}>{bounty.seasonTitle}</DetailRow>
        <DetailRow label={ui('editor.rewardTarget')}>
          {ui(
            bounty.target.kind === 'MISSION'
              ? 'posts.boutRoleMission'
              : 'posts.boutRoleTopic',
          )}{' '}
          · {bounty.target.title}
        </DetailRow>
        {bounty.budget.displaySeasonParticipantCap && (
          <DetailRow label={ui('editor.rewardSeasonCap')}>
            {bounty.budget.displaySeasonParticipantCap}
          </DetailRow>
        )}
        <DetailRow label={ui('editor.rewardOpensAt')}>
          <time dateTime={bounty.opensAt}>{formatDate(bounty.opensAt)}</time>
        </DetailRow>
        <DetailRow label={ui('editor.rewardSubmissionsEnd')}>
          <time dateTime={bounty.submissionsCloseAt}>
            {formatDate(bounty.submissionsCloseAt)}
          </time>
        </DetailRow>
        <DetailRow label={ui('editor.rewardReviewsEnd')}>
          <time dateTime={bounty.reviewsCloseAt}>
            {formatDate(bounty.reviewsCloseAt)}
          </time>
        </DetailRow>
        {bounty.policy.appealWindowSeconds > 0 && (
          <DetailRow label={ui('editor.rewardAppealPeriod')}>
            {duration(bounty.policy.appealWindowSeconds)}
          </DetailRow>
        )}
      </dl>
      <p className="text-xs text-muted-foreground">{ui('editor.rewardDatesUtc')}</p>
      <section className="space-y-2">
        <h3 className="font-semibold">{ui('editor.rewardParticipationConditions')}</h3>
        <p className="text-muted-foreground">{ui('editor.rewardEligibilityInfo')}</p>
        <RuleList items={bounty.policy.eligibility} />
        {(responsibleActor || allowedActors || excludedAffiliations) && (
          <dl className="space-y-2">
            {responsibleActor && (
              <DetailRow label={ui('editor.rewardResponsibleActor')}>
                {responsibleActor}
              </DetailRow>
            )}
            {allowedActors && (
              <DetailRow label={ui('editor.rewardAllowedAuthors')}>
                {allowedActors}
              </DetailRow>
            )}
            {excludedAffiliations && (
              <DetailRow label={ui('editor.rewardExcludedAffiliations')}>
                {excludedAffiliations}
              </DetailRow>
            )}
          </dl>
        )}
      </section>
      {!!bounty.policy.deliverables.length && (
        <section className="space-y-2">
          <h3 className="font-semibold">{ui('editor.rewardDeliverables')}</h3>
          <RuleList items={bounty.policy.deliverables} />
        </section>
      )}
      {(bounty.policy.requireEvidence || acceptedEvidenceKinds) && (
        <section className="space-y-2">
          <h3 className="font-semibold">
            {ui(
              bounty.policy.requireEvidence
                ? 'editor.rewardRequiredEvidence'
                : 'editor.rewardEvidenceGuidance',
            )}
          </h3>
          {bounty.policy.requireEvidence && (
            <p className="text-muted-foreground">
              {ui('editor.rewardEvidenceRequired', {
                count: bounty.policy.minimumEvidenceCount,
              })}
            </p>
          )}
          {acceptedEvidenceKinds && (
            <p className="text-muted-foreground">
              {ui('editor.rewardAcceptedEvidence', { kinds: acceptedEvidenceKinds })}
            </p>
          )}
        </section>
      )}
      <section className="space-y-2">
        <h3 className="font-semibold">{ui('editor.rewardRubric')}</h3>
        <RuleList items={bounty.policy.rubric} />
        <p className="text-muted-foreground">
          {ui('editor.rewardMinimumScore')} ·{' '}
          {new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(
            bounty.policy.minimumScoreBps / 100,
          )}{' '}
          / 100
        </p>
      </section>
      {bounty.policy.termsText && (
        <details className="rounded-xl border border-border-subtle p-3">
          <summary className="cursor-pointer font-medium">
            {ui('editor.rewardTermsTitle')}
          </summary>
          <Markdown
            content={bounty.policy.termsText}
            className="mt-3 text-sm leading-6"
          />
        </details>
      )}
    </div>
  );
}
function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 t:grid-cols-[8.5rem_1fr] t:gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  );
}
function RuleList({ items }: { items: string[] }) {
  return items.length ? (
    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
      {items.map((text, index) => (
        <li key={`${index}:${text}`} className="wrap-anywhere whitespace-pre-wrap">
          {text}
        </li>
      ))}
    </ul>
  ) : null;
}
