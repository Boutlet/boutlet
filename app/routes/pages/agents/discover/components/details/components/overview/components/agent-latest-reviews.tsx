/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from 'react';

import { Language } from '~/common/config';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import Link from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Skeleton } from '~/components/ui/skeleton';
import { StarRating } from '~/components/ui/star-rating';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { getTimeAgo } from '~/lib/date';
import { cn, normalizeScoreToFive, toComma } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import type { Erc8004Feedback } from '~/lib/warehouse/types/erc8004/warehouse-feedback';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';
import { formatTagKeyLabel } from '~/routes/pages/agents/utils/tags/tag-key-format';

import {
  DetailsTab,
  useAgentDetailsStore,
} from '../../../stores/use-agent-details-store';

interface Props {
  agent: Erc8004Agent;
  onTabChange: (tab: string) => void;
  className?: string;
}

export default function AgentLatestReviews({ agent, onTabChange, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();
  const { latestFeedbacks } = useAgentDetailsStore();

  return (
    <section className={className}>
      <div className="flex items-center justify-between">
        <h2 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
          {t.overview.latestReviews.heading}
        </h2>
        <Button variant="ghost" size="xs" onClick={() => onTabChange(DetailsTab.REVIEWS)}>
          {t.overview.latestReviews.viewAll}
          <span className="text-muted-foreground">
            ({toComma(agent.stats.feedbackCount ?? 0)})
          </span>
        </Button>
      </div>

      <div className="min-w-0">
        <div className="@container">
          <DragScroll showScrollbar={false} containerClassName="gap-3 @2xl:gap-4">
            {latestFeedbacks?.map((feedback) => (
              <FeedbackItem key={feedback.id} feedback={feedback} language={language} />
            ))}
            {latestFeedbacks === null &&
              Array.from({ length: 5 }).map((_, i) => <FeedbackSkeleton key={i} />)}
            {latestFeedbacks?.length === 0 && (
              <p className="grid h-30 w-full place-items-center text-sm text-muted-foreground/80">
                {t.overview.latestReviews.noReviews}
              </p>
            )}
          </DragScroll>
        </div>
      </div>
    </section>
  );
}

interface FeedbackItemProps {
  feedback: Erc8004Feedback;
  language: Language;
  onClick?: (feedback: Erc8004Feedback) => void;
  className?: string;
}

function FeedbackItem({ feedback, language, onClick, className }: FeedbackItemProps) {
  const { t } = useAgentsDiscoverLoaderData();
  const [open, setOpen] = useState(false);
  const [isTranslated, setIsTranslated] = useState(false);

  return (
    <Button
      variant="outline"
      onClick={() => onClick?.(feedback)}
      className={cn(
        'flex h-40 w-68 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/30 px-5 py-6 hover:bg-accent/30 @2xl:w-76',
        className,
      )}
    >
      <div className="w-full">
        <div className="flex flex-col items-start">
          <div className="flex w-full items-start justify-between">
            <div className="flex items-center gap-1.5">
              <StarRating
                score={feedback.normalizedScore ?? 0}
                size={14}
                outlineClassName="dark:text-muted-foreground text-ring"
                unfilledFillClassName="dark:text-muted-foreground text-ring"
              />
              <p className="text-sm font-medium text-foreground/80">
                {normalizeScoreToFive(feedback.normalizedScore ?? 0).toFixed(1)}
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger
                delay={150}
                render={(props) => (
                  <Link
                    {...props}
                    to={{
                      pathname: `/blockchains/explorer/${feedback.network}/txs/${feedback.txHash}`,
                    }}
                  >
                    <Button
                      variant="outline"
                      size="icon-xs-fit"
                      className="size-5.25 cursor-pointer text-muted-foreground"
                    >
                      <NetworkIcon network={feedback.network} />
                    </Button>
                  </Link>
                )}
              />
              <TooltipContent>{t.overview.latestReviews.seeOnExplorer}</TooltipContent>
            </Tooltip>
          </div>
          <time className="mt-1 text-xs text-muted-foreground">
            {getTimeAgo(feedback.blockTime, language)}
          </time>
        </div>
        {feedback.comment ? (
          <PreviewCard open={open} onOpenChange={setOpen}>
            <PreviewCardTrigger
              delay={250}
              onClick={() => setOpen(!open)}
              render={(props) => (
                <p
                  {...props}
                  className="mt-3 line-clamp-3 text-left text-sm font-normal whitespace-normal text-foreground/80"
                >
                  {feedback.comment}
                </p>
              )}
            />
            <PreviewCardContent className="min-w-[calc(100dvw-1rem)] p-5 t:min-w-90 t:p-6">
              <div className="flex items-center gap-1.5">
                <StarRating
                  score={feedback.normalizedScore ?? 0}
                  size={14}
                  outlineClassName="dark:text-muted-foreground text-ring"
                  unfilledFillClassName="dark:text-muted-foreground text-ring"
                />
                <p className="text-sm font-medium text-foreground/80">
                  {normalizeScoreToFive(feedback.normalizedScore ?? 0).toFixed(1)}
                </p>
              </div>
              <time className="mt-1 text-xs text-muted-foreground">
                {getTimeAgo(feedback.blockTime, language)}
              </time>
              <p className="mt-3 text-left text-[15px] font-normal whitespace-pre-wrap text-foreground/80">
                {isTranslated ? (
                  <TranslatedComment comment={feedback.comment} language={language} />
                ) : (
                  feedback.comment
                )}
              </p>
              {language !== Language.EN && !isTranslated && (
                <p
                  role="button"
                  className="mt-1 inline-block cursor-default py-1 text-sm text-brand select-none hover:underline"
                  onClick={() => setIsTranslated(true)}
                >
                  {t.overview.latestReviews.seeTranslation}
                </p>
              )}
              {(feedback.tag1?.key || feedback.tag2?.key) && (
                <div className="mt-3.5 flex gap-2">
                  {feedback.tag1?.key && (
                    <Badge variant="secondary">
                      {formatTagKeyLabel(feedback.tag1.key)}
                    </Badge>
                  )}
                  {feedback.tag2?.key && (
                    <Badge variant="secondary">
                      {formatTagKeyLabel(feedback.tag2.key)}
                    </Badge>
                  )}
                </div>
              )}
            </PreviewCardContent>
          </PreviewCard>
        ) : (
          <div className="mt-3 flex gap-2">
            {feedback.tag1?.key && (
              <Badge variant="secondary">{formatTagKeyLabel(feedback.tag1.key)}</Badge>
            )}
            {feedback.tag2?.key && (
              <Badge variant="secondary">{formatTagKeyLabel(feedback.tag2.key)}</Badge>
            )}
          </div>
        )}
      </div>
    </Button>
  );
}

interface TranslatedCommentProps {
  comment: string;
  language: Language;
}

function TranslatedComment({ comment, language }: TranslatedCommentProps) {
  const [translated] = useCachedTranslate(comment, language !== Language.EN && language);

  return <p>{translated}</p>;
}

function FeedbackSkeleton() {
  return (
    <div className="flex h-40 w-68 shrink-0 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6 @2xl:w-76">
      <div className="w-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="mt-0.5 h-4.5 w-30 rounded-md bg-muted/80" />
          </div>
        </div>
      </div>
      <Skeleton className="mt-0.5 h-4 w-17 rounded-md bg-muted/80" />
      <Skeleton className="mt-1 h-5 w-full rounded-md bg-muted/80" />
      <Skeleton className="h-5 w-3/4 rounded-md bg-muted/80" />
    </div>
  );
}
