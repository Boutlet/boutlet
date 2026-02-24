import { memo, useMemo } from 'react';

import { Language } from '~/common/config';
import Ai from '~/components/svg/ai-sparkle.svg?react';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
// import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';
import AgentReviewTopicMeter from './agent-review-topic-meter';

interface Props {
  agent: Erc8004Agent;
}

export default memo(function AgentReviewSummary({ agent }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();
  const reviewSummary = agent.reviewSummaries.find(
    (summary) => summary.lang === Language.EN,
  );
  const [summaryText] = useCachedTranslate(
    reviewSummary?.summaryText,
    language !== Language.EN && language,
  );

  const topics = useMemo(() => {
    if (!reviewSummary) return [];
    reviewSummary.topics.sort((a, b) => b.scoreAvg - a.scoreAvg);
    return reviewSummary.topics.slice(0, 5);
  }, [reviewSummary]);

  return (
    <section className="space-y-3.5 rounded-xl border bg-accent/80 px-4 py-5 dark:bg-accent/60">
      <h4 className="mb-2.5 flex items-center gap-1.5 text-[13px] font-medium tracking-tight">
        <Ai className="size-3 text-primary/80" />
        <span className="pt-px text-primary/80">{t.aiFeedbackReviewSummary}</span>
      </h4>
      {reviewSummary && summaryText ? (
        <p>{summaryText}</p>
      ) : (
        <p className="text-sm text-muted-foreground/80 italic">{t.noAiFeedbackReview}</p>
      )}
      {topics.length > 0 && (
        <div className="mt-4.5 space-y-4 rounded-xl border bg-background/60 p-4 @4xl:px-5.5 @4xl:py-5">
          {topics.map((topic) => (
            <AgentReviewTopicMeter key={topic.topic} topic={topic} />
          ))}
        </div>
      )}
    </section>
  );
});
