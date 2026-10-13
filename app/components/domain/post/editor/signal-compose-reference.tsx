import { type ReactNode, useRef, useState } from 'react';

import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import { Markdown } from '~/components/ui/patterns/markdown';
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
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
        </DialogContent>
      )}
    </Dialog>
  );
}

/** A concise view of the public round; source navigation remains on the reference card. */
export function SignalRewardDetails({
  bounty,
  referenceKind,
}: {
  bounty: SignalComposeRewardInfo;
  referenceKind: PostBoutQuote['kind'];
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const dates = useClientDateTime(language);
  const seasonStatusLabels = {
    DRAFT: ui('editor.rewardSeasonDraft'),
    SCHEDULED: ui('editor.rewardSeasonScheduled'),
    ACTIVE: ui('editor.rewardSeasonActive'),
    REVIEWING: ui('editor.rewardSeasonReviewing'),
    FINALIZED: ui('editor.rewardSeasonFinalized'),
    ARCHIVED: ui('editor.rewardSeasonArchived'),
    CANCELED: ui('editor.rewardSeasonCanceled'),
  };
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
    <div className="space-y-5" data-slot="signal-reward-details">
      <div className="space-y-2">
        <h2 className="text-base font-semibold wrap-anywhere">{bounty.title}</h2>
        {bounty.description && bounty.description.trim() !== bounty.title.trim() && (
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
      <dl className="grid grid-cols-2 gap-3">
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
      <Accordion multiple>
        <AccordionItem value="season" className="data-open:bg-transparent">
          <AccordionHeader>
            <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
              {ui('editor.rewardSeasonInfo')}
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel keepMounted>
            <AccordionContent>
              <dl className="space-y-3">
                <DetailRow label={ui('editor.rewardSeason')}>
                  {bounty.seasonTitle}
                </DetailRow>
                {bounty.season && (
                  <>
                    {bounty.season.description && (
                      <DetailRow label={ui('editor.rewardSeasonDescription')}>
                        <p className="whitespace-pre-wrap">{bounty.season.description}</p>
                      </DetailRow>
                    )}
                    <DetailRow label={ui('editor.rewardSeasonStatus')}>
                      {seasonStatusLabels[bounty.season.status]}
                    </DetailRow>
                    <DetailRow label={ui('editor.rewardSeasonStartsAt')}>
                      <time dateTime={bounty.season.startsAt}>
                        {dates.format(bounty.season.startsAt)}
                      </time>
                    </DetailRow>
                    <DetailRow label={ui('editor.rewardSeasonSubmissionsEnd')}>
                      <time dateTime={bounty.season.submissionsEndAt}>
                        {dates.format(bounty.season.submissionsEndAt)}
                      </time>
                    </DetailRow>
                    <DetailRow label={ui('editor.rewardSeasonReviewsEnd')}>
                      <time dateTime={bounty.season.reviewsEndAt}>
                        {dates.format(bounty.season.reviewsEndAt)}
                      </time>
                    </DetailRow>
                  </>
                )}
                {bounty.budget.displaySeasonParticipantCap && (
                  <DetailRow label={ui('editor.rewardSeasonCap')}>
                    {bounty.budget.displaySeasonParticipantCap}
                  </DetailRow>
                )}
              </dl>
              {bounty.season && (
                <p className="mt-3 text-xs text-muted-foreground">
                  {ui('editor.rewardDatesLocal', { timeZone: dates.timeZone })}
                </p>
              )}
            </AccordionContent>
          </AccordionPanel>
        </AccordionItem>
        <AccordionItem value="recruitment" className="data-open:bg-transparent">
          <AccordionHeader>
            <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
              {ui('editor.rewardRecruitmentInfo')}
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel keepMounted>
            <AccordionContent className="space-y-3">
              <dl className="space-y-3">
                <DetailRow label={ui('editor.rewardOpensAt')}>
                  <time dateTime={bounty.opensAt}>{dates.format(bounty.opensAt)}</time>
                </DetailRow>
                <DetailRow label={ui('editor.rewardSubmissionsEnd')}>
                  <time dateTime={bounty.submissionsCloseAt}>
                    {dates.format(bounty.submissionsCloseAt)}
                  </time>
                </DetailRow>
                <DetailRow label={ui('editor.rewardReviewsEnd')}>
                  <time dateTime={bounty.reviewsCloseAt}>
                    {dates.format(bounty.reviewsCloseAt)}
                  </time>
                </DetailRow>
                {bounty.policy.appealWindowSeconds > 0 && (
                  <DetailRow label={ui('editor.rewardAppealPeriod')}>
                    {duration(bounty.policy.appealWindowSeconds)}
                  </DetailRow>
                )}
              </dl>
              <p className="text-xs text-muted-foreground">
                {ui('editor.rewardDatesLocal', { timeZone: dates.timeZone })}
              </p>
            </AccordionContent>
          </AccordionPanel>
        </AccordionItem>
        {bounty.policy.termsText && (
          <AccordionItem value="season-terms" className="data-open:bg-transparent">
            <AccordionHeader>
              <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
                {ui('editor.rewardTermsTitle')}
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel keepMounted>
              <AccordionContent>
                <Markdown
                  content={bounty.policy.termsText}
                  className="text-sm leading-6"
                />
              </AccordionContent>
            </AccordionPanel>
          </AccordionItem>
        )}
      </Accordion>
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
