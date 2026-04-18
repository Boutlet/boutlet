import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import {
  type AgentsDiscoverPageLoaderSchema,
  agentsDiscoverPageLoaderSchema,
} from '~/.server/schemas/agents';
import { OrderBy } from '~/common/constants';
import { withRetry } from '~/lib/fetch';
import {
  fetchErc8004Agent,
  fetchErc8004AgentsList,
} from '~/lib/warehouse/warehouse-agents';

export const AgentsDiscoverPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'agents-discover');
  const { orderBy, networks, keyword, details, group } =
    validateSearchParams<AgentsDiscoverPageLoaderSchema>(
      request,
      agentsDiscoverPageLoaderSchema,
    );
  if (!orderBy) return redirect('/agents/discover?orderBy=platform-score');
  const orderByValue =
    orderBy === OrderBy.PLATFORM_SCORE
      ? 'platformScore'
      : orderBy === OrderBy.LIFETIME_AVG_SCORE
        ? 'lifetimeAvgScore'
        : orderBy === OrderBy.FEEDBACK_COUNT
          ? 'feedbackCount'
          : orderBy || 'lifetimeAvgScore';
  const itemDetails = details ? await fetchErc8004Agent(details) : null;
  if (details && !itemDetails) {
    return redirect('/agents/discover?orderBy=platform-score');
  }

  return {
    t,
    erc8004Agents: withRetry(
      () =>
        fetchErc8004AgentsList({
          orderBy: orderByValue,
          network: networks,
          group,
          keyword,
          limit: 60,
        }),
      { retries: 5 },
    ),
    details: itemDetails,
  };
};
