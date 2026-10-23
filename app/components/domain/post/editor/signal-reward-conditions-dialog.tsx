import {
  createContext,
  type ReactNode,
  type RefCallback,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import { RewardSubmissionClosedNotice } from '~/components/domain/post/reward-submission-closed-notice';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  type DialogTriggerProps,
} from '~/components/ui/primitives/dialog';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import { MediaQuery } from '~/hooks/use-media-query';
import { useRewardSubmissionClosed } from '~/hooks/use-reward-submission-state';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { uiLanguage, useUiLanguage, useUiTranslation } from '~/lib/i18n';
import type { SignalComposeRewardInfo } from '~/lib/posts/compose/signal-compose';
import { rewardSubmissionDeadline } from '~/lib/posts/reward-submission-state';

export type SignalRewardConditionsDialogProps = {
  bounty: SignalComposeRewardInfo | null;
  referenceKind: PostBoutQuote['kind'];
  children: ReactNode;
  /** Detail pages can omit compose-specific publication instructions. */
  description?: ReactNode;
  snapshotAt?: number;
  /** The caller supplies the actual compose link, including its Bout/Mission target. */
  participationAction?: ReactNode;
};

const RewardGuideMobileContext = createContext(false);
const RewardGuideTriggerContext = createContext<RefCallback<HTMLButtonElement> | null>(
  null,
);
const subscribeMobile = (listener: () => void) => {
  const query = window.matchMedia(MediaQuery.MOBILE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const mobileSnapshot = () => window.matchMedia(MediaQuery.MOBILE).matches;
const serverSnapshot = () => false;

/** Keep every entry point bound to the same responsive overlay primitive. */
export function SignalRewardConditionsTrigger(
  props: Omit<DialogTriggerProps, 'handle' | 'payload'>,
) {
  const mobile = useContext(RewardGuideMobileContext);
  const setTrigger = useContext(RewardGuideTriggerContext);
  if (!setTrigger) {
    throw new Error(
      'SignalRewardConditionsTrigger requires SignalRewardConditionsDialog',
    );
  }
  const Trigger = mobile ? DrawerTrigger : DialogTrigger;
  return <Trigger {...props} ref={setTrigger} />;
}

/** Shared public reward presentation for the composer and the Post detail. */
export function SignalRewardConditionsDialog({
  bounty,
  referenceKind,
  children,
  description,
  snapshotAt,
  participationAction,
}: SignalRewardConditionsDialogProps) {
  const ui = useUiTranslation();
  const [open, setOpen] = useState(false);
  // Match server markup during hydration, then follow BUI's 800px tablet boundary.
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, serverSnapshot);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const setTrigger = useCallback((element: HTMLButtonElement | null) => {
    triggerRef.current = element;
  }, []);
  const closed = useRewardSubmissionClosed(bounty, snapshotAt);
  const descriptionContent = closed
    ? null
    : description === undefined
      ? ui(bounty ? 'editor.rewardSubmissionInfo' : 'editor.participationGuideIntro')
      : description;
  const title = ui(
    bounty ? 'editor.participationRewardGuideTitle' : 'editor.participationGuideTitle',
  );
  const details = (
    <SignalRewardDetails
      bounty={bounty}
      referenceKind={referenceKind}
      snapshotAt={snapshotAt}
    />
  );
  // An explicit trigger ref also restores focus after switching shells on resize.
  const finalFocus = () => triggerRef.current ?? false;
  return (
    <RewardGuideMobileContext.Provider value={mobile}>
      <RewardGuideTriggerContext.Provider value={setTrigger}>
        {mobile ? (
          <Drawer open={open} onOpenChange={setOpen} swipeDirection="down">
            {children}
            {/* Keep Drawer's default popup focus with preventScroll. Focusing the title
                during its slide-in can scroll the viewport and displace the sheet in WebKit. */}
            <DrawerPanel
              className="data-[swipe-direction=down]:max-h-[90dvh]"
              finalFocus={finalFocus}
            >
              <DrawerContent className="overflow-hidden">
                <DrawerHeader>
                  <DrawerTitle ref={titleRef} tabIndex={-1} className="outline-none">
                    {title}
                  </DrawerTitle>
                  {descriptionContent && (
                    <DrawerDescription>{descriptionContent}</DrawerDescription>
                  )}
                </DrawerHeader>
                <DrawerBody className="min-h-0 overflow-y-auto overscroll-contain">
                  {details}
                </DrawerBody>
                {participationAction && (
                  <DrawerFooter className="border-t border-border-subtle [&>*]:w-full">
                    {participationAction}
                  </DrawerFooter>
                )}
              </DrawerContent>
            </DrawerPanel>
          </Drawer>
        ) : (
          <Dialog open={open} onOpenChange={setOpen}>
            {children}
            <DialogContent
              size="lg"
              initialFocus={() => titleRef.current}
              finalFocus={finalFocus}
              className="max-h-[calc(100dvh-2rem)] t:max-h-[calc(100dvh-3rem)]"
            >
              <DialogHeader className="shrink-0">
                <DialogTitle ref={titleRef} tabIndex={-1} className="outline-none">
                  {title}
                </DialogTitle>
                {descriptionContent && (
                  <DialogDescription>{descriptionContent}</DialogDescription>
                )}
              </DialogHeader>
              <DialogBody className="min-h-0 overflow-y-auto pr-1">{details}</DialogBody>
              {participationAction && (
                <DialogFooter className="shrink-0 border-t border-border-subtle pt-4 [&>*]:w-full t:[&>*]:w-auto">
                  {participationAction}
                </DialogFooter>
              )}
            </DialogContent>
          </Dialog>
        )}
      </RewardGuideTriggerContext.Provider>
    </RewardGuideMobileContext.Provider>
  );
}

/** A concise view of the public round; source navigation remains on the reference card. */
export function SignalRewardDetails({
  bounty,
  referenceKind,
  snapshotAt,
}: {
  bounty: SignalComposeRewardInfo | null;
  referenceKind: PostBoutQuote['kind'];
  snapshotAt?: number;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const closed = useRewardSubmissionClosed(bounty, snapshotAt);
  const dates = useClientDateTime(language);
  if (!bounty) return <FreeParticipationGuide referenceKind={referenceKind} />;
  // The effective reward cutoff is the earlier of the round and season cutoffs.
  // Keep the original round date in the schedule below for a transparent comparison.
  const deadline = rewardSubmissionDeadline(bounty);
  const effectiveDeadline = deadline === null ? null : new Date(deadline).toISOString();
  const seasonClosesFirst =
    deadline !== null && deadline < Date.parse(bounty.submissionsCloseAt);
  const translatedTerms = bounty.policy.termsTextI18n?.[uiLanguage(language)];
  const termsText = translatedTerms?.trim() ? translatedTerms : bounty.policy.termsText;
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
      {closed && <RewardSubmissionClosedNotice showExistingSubmissions />}
      <dl
        className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl bg-neutral-soft/40 p-4 dark:bg-neutral-soft"
        data-slot="reward-guide-summary"
      >
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">
            {ui(closed ? 'editor.rewardClosedMaxAward' : 'editor.rewardMaxAward')}
          </dt>
          <dd className="mt-1 text-xl font-semibold wrap-anywhere">
            {bounty.budget.displayMaxAward}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">
            {ui(closed ? 'editor.rewardClosedTotalBudget' : 'editor.rewardTotalBudget')}
          </dt>
          <dd className="mt-1 text-xl font-semibold wrap-anywhere">
            {bounty.budget.displayBudget}
          </dd>
        </div>
        {effectiveDeadline && (
          <div className="col-span-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border-subtle pt-3 text-sm">
            <dt className="text-muted-foreground">{ui('editor.rewardSubmissionsEnd')}</dt>
            <dd className="min-w-0 wrap-anywhere">
              <time dateTime={effectiveDeadline}>{dates.format(effectiveDeadline)}</time>
            </dd>
          </div>
        )}
        {seasonClosesFirst && (
          <div className="col-span-2 text-xs leading-relaxed text-muted-foreground">
            <dt className="sr-only">{ui('editor.rewardGuideCutoffLabel')}</dt>
            <dd>{ui('editor.rewardGuideSeasonCutoff')}</dd>
          </div>
        )}
      </dl>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {ui('editor.rewardGuideAmountExplanation')}
      </p>
      {bounty.awardEnvironment === 'TESTNET' && (
        <p className="text-xs text-muted-foreground">{ui('editor.rewardTestnet')}</p>
      )}
      {referenceKind === 'MISSION' && bounty.target.kind === 'BOUT' && (
        <p className="rounded-lg bg-neutral-soft px-3 py-2 text-sm text-muted-foreground">
          {ui(closed ? 'editor.rewardParentBoutClosed' : 'editor.rewardParentBout')}
        </p>
      )}
      <RewardJourney closed={closed} hasAppeal={bounty.policy.appealWindowSeconds > 0} />
      <Accordion multiple>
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
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {ui('editor.rewardGuideIndividualAppealDeadline')}
                    </p>
                  </DetailRow>
                )}
              </dl>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {ui('editor.rewardGuideReviewDeadlineExplanation')}
              </p>
            </AccordionContent>
          </AccordionPanel>
        </AccordionItem>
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
            </AccordionContent>
          </AccordionPanel>
        </AccordionItem>
        {termsText && (
          <AccordionItem value="season-terms" className="data-open:bg-transparent">
            <AccordionHeader>
              <AccordionTrigger className="hover:bg-transparent data-panel-open:text-foreground">
                {ui('editor.rewardTermsTitle')}
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel keepMounted>
              <AccordionContent>
                <Markdown content={termsText} className="text-sm leading-6" />
              </AccordionContent>
            </AccordionPanel>
          </AccordionItem>
        )}
      </Accordion>
      <p className="text-xs text-muted-foreground">
        {ui('editor.rewardDatesLocal', { timeZone: dates.timeZone })}
      </p>
    </div>
  );
}

function RewardJourney({ closed, hasAppeal }: { closed: boolean; hasAppeal: boolean }) {
  const ui = useUiTranslation();
  const steps = [
    {
      title: 'editor.rewardGuideSubmitTitle',
      description: closed
        ? 'editor.rewardGuideSubmittedBeforeClose'
        : 'editor.rewardGuideSubmitDescription',
    },
    {
      title: 'editor.rewardGuideReviewTitle',
      description: 'editor.rewardGuideReviewDescription',
    },
    ...(hasAppeal
      ? [
          {
            title: 'editor.rewardGuideAppealTitle',
            description: 'editor.rewardGuideAppealDescription',
          },
        ]
      : []),
    {
      title: 'editor.rewardGuideFinalTitle',
      description: 'editor.rewardGuideFinalDescription',
    },
  ] as const;
  return (
    <section className="space-y-4" data-slot="reward-guide-journey">
      <h3 className="font-semibold">{ui('editor.rewardGuideJourneyTitle')}</h3>
      <ol className="space-y-4">
        {steps.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-text"
            >
              {index + 1}
            </span>
            <div className="min-w-0 space-y-1">
              <p className="font-medium">{ui(step.title)}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {ui(step.description)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function FreeParticipationGuide({
  referenceKind,
}: {
  referenceKind: PostBoutQuote['kind'];
}) {
  const ui = useUiTranslation();
  return (
    <div className="space-y-5" data-slot="free-participation-guide">
      <div className="space-y-2 rounded-xl bg-neutral-soft/40 p-4 dark:bg-neutral-soft">
        <h3 className="font-semibold">{ui('editor.participationGuideNoRewardTitle')}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {ui('editor.participationGuideNoRewardDescription')}
        </p>
        {referenceKind === 'MISSION' && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {ui('editor.participationGuideParentReward')}
          </p>
        )}
      </div>
      <section className="space-y-4">
        <h3 className="font-semibold">{ui('editor.participationGuideStepsTitle')}</h3>
        <ol className="space-y-3">
          {(
            [
              'editor.participationGuideStepThink',
              'editor.participationGuideStepWrite',
              'editor.participationGuideStepPublish',
            ] as const
          ).map((key, index) => (
            <li key={key} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-text"
              >
                {index + 1}
              </span>
              <p className="min-w-0 pt-0.5 text-sm leading-relaxed">{ui(key)}</p>
            </li>
          ))}
        </ol>
      </section>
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
