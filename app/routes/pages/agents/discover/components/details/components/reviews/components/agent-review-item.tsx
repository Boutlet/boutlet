/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from 'react';

import { Language } from '~/common/config';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import Link from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import { Skeleton } from '~/components/ui/skeleton';
import { StarRating } from '~/components/ui/star-rating';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { getTimeAgo } from '~/lib/date';
import { cn, normalizeScoreToFive, truncateString } from '~/lib/utils';
import type { Erc8004Feedback } from '~/lib/warehouse/types/erc8004/warehouse-feedback';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';
import { formatTagKeyLabel } from '~/routes/pages/agents/utils/tags/tag-key-format';

interface AgentReviewItemProps {
  feedback: Erc8004Feedback;
  language: Language;
  className?: string;
}

export default function AgentReviewItem({
  feedback,
  language,
  className,
}: AgentReviewItemProps) {
  const { t } = useAgentsDiscoverLoaderData();
  const [isTranslated, setIsTranslated] = useState(false);

  return (
    <div
      className={cn(
        'flex min-h-36 w-full flex-col items-start justify-start gap-2 overflow-hidden rounded-xl border bg-accent/30 px-4 py-5 hover:bg-accent/30 @lg:px-5 @lg:py-6 @4xl:px-6 @4xl:py-6.5',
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
            <div className="flex items-center gap-2">
              <p className="pb-0.5 text-sm tracking-tight text-foreground/60">
                {truncateString(feedback.clientAddress, 12, true)}
              </p>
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
          </div>
          <time className="mt-1 text-xs text-muted-foreground">
            {getTimeAgo(feedback.blockTime, language)}
          </time>
        </div>
        <div className="mt-3">
          {feedback.comment && (
            <div className="mb-4">
              <p className="text-left text-[15px] font-normal whitespace-pre-wrap text-foreground/80">
                {isTranslated ? (
                  <TranslatedComment comment={feedback.comment} language={language} />
                ) : (
                  feedback.comment
                )}
              </p>
              {language !== Language.EN && !isTranslated && (
                <p
                  role="button"
                  className="mt-1 inline-block cursor-default py-1 text-[13px] text-brand/90 select-none hover:underline"
                  onClick={() => setIsTranslated(true)}
                >
                  {t.overview.latestReviews.seeTranslation}
                </p>
              )}
            </div>
          )}
          <div className="flex gap-2">
            {feedback.tag1?.key && (
              <Badge variant="secondary">{formatTagKeyLabel(feedback.tag1.key)}</Badge>
            )}
            {feedback.tag2?.key && (
              <Badge variant="secondary">{formatTagKeyLabel(feedback.tag2.key)}</Badge>
            )}
          </div>
        </div>
      </div>
    </div>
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

export function ReviewSkeleton() {
  return (
    <div className="flex min-h-36 w-full shrink-0 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6">
      <div className="w-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="mt-0.5 h-4.5 w-30 rounded-md bg-muted/80" />
          </div>
        </div>
      </div>
      <Skeleton className="mt-0.5 h-4 w-17 rounded-md bg-muted/80" />
      <Skeleton className="mt-1 h-5 w-60 rounded-md bg-muted/80" />
    </div>
  );
}
