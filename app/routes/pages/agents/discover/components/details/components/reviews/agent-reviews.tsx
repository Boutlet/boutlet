import { useEffect } from 'react';

import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useLanguage } from '~/hooks/use-language';
import { formatQuery, interpolate, toComma } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';
import type { loader } from '~/routes/apis/agents/erc8004-feedbacks';

import useAgentsDiscoverLoaderData from '../../../../hooks/use-agents-discover-loader-data';
import { useAgentDetailsStore } from '../../stores/use-agent-details-store';
import AgentReviewItem, { ReviewSkeleton } from './components/agent-review-item';
import AgentReviewsOrder from './components/agent-reviews-order';

interface Props {
  agent: Erc8004Agent;
}

export default function AgentReviews({ agent }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const { feedbacks, setFeedbacks, feedbackOrderBy } = useAgentDetailsStore();
  const [language] = useLanguage();

  const { fetcher } = useEasyFetcher<typeof loader>((data) => {
    if ('error' in data) return console.error(data.error.message);
    if (data.items) {
      setFeedbacks(data.items);
    }
  });
  useEffect(() => {
    setFeedbacks(null);
    if (agent) {
      const query = formatQuery({
        limit: 30,
        orderBy: feedbackOrderBy,
      });
      fetcher.load(`/api/agents/erc8004/${agent.id}/feedbacks?${query}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent, feedbackOrderBy]);

  return (
    <div className="min-h-100">
      <div className="flex items-end justify-between gap-4 pt-2 pb-4">
        <div>
          <h3 className="text-[15px] text-foreground/70">
            {interpolate(t.reviewsTab.totalReviews, {
              count: toComma(agent.stats.feedbackCount ?? 0),
            })}
          </h3>
        </div>
        <AgentReviewsOrder />
      </div>
      <div className="space-y-4">
        {feedbacks?.map((feedback) => (
          <AgentReviewItem key={feedback.id} feedback={feedback} language={language} />
        ))}
        {feedbacks === null &&
          Array.from({ length: 5 }).map((_, i) => <ReviewSkeleton key={i} />)}
        {feedbacks?.length === 0 && (
          <p className="grid h-30 w-full place-items-center text-sm text-muted-foreground/80">
            {t.overview.capabilities.notYetSpecified}
          </p>
        )}
      </div>
    </div>
  );
}
