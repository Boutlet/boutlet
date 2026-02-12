import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import type { CryptoJson } from '~/.server/locales/types';
import {
  type AgentsDiscoverPageLoaderSchema,
  agentsDiscoverPageLoaderSchema,
} from '~/.server/schemas/agents';
import { OrderBy } from '~/common/constants';
import { fetchErc8004AgentsList } from '~/lib/warehouse/warehouse-agents';

export const AgentsDiscoverPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<CryptoJson>(request, 'crypto');
  const { orderBy, networks } = validateSearchParams<AgentsDiscoverPageLoaderSchema>(
    request,
    agentsDiscoverPageLoaderSchema,
  );
  const orderByValue =
    orderBy === OrderBy.LIFETIME_AVG_SCORE
      ? 'lifetimeAvgScore'
      : orderBy || 'lifetimeAvgScore';
  return {
    t,
    erc8004Agents: fetchErc8004AgentsList({
      orderBy: orderByValue,
      network: networks ? networks[0] : undefined,
      limit: 100,
    }),
  };
};
